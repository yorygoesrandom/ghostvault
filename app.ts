import { rateLimit } from "express-rate-limit";
import { headers } from "./headers.ts";
import express from "express";
import { createHash, timingSafeEqual, createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
type Database = {
  execute(query: SQL): PromiseLike<{ rows: Record<string, unknown>[] }>;
};
type Production = { cronSecret: string; rateSecret: string };

export async function createApp<T extends Database>(
  db: T,
  production?: Production,
) {
  await db.execute(sql`create table if not exists notes(
 id text primary key, salt text not null, proof text not null,
 iv text not null, body text not null, expires bigint, burn boolean not null,
 revision integer not null default 1)`);
  const live = sql`(expires is null or expires > extract(epoch from clock_timestamp())*1000)`;
  await db.execute(
    sql`create index if not exists notes_expiry on notes(expires) where expires is not null`,
  );
  // Wake only when a note is due. Polling a sleeping Neon database wastes compute.
  let timer: NodeJS.Timeout | undefined;
  let due = Infinity;
  let stopped = false;
  function schedule(time: number) {
    if (production || stopped || time >= due) return;
    clearTimeout(timer);
    due = time;
    timer = setTimeout(
      () => {
        due = Infinity;
        purge().catch(() => {
          console.error("Cleanup failed. Retrying.");
          schedule(Date.now() + 60000);
        });
      },
      Math.min(2147483647, Math.max(100, time - Date.now())),
    ).unref();
  }
  async function purge() {
    await db.execute(
      sql`delete from notes where expires <= extract(epoch from statement_timestamp())*1000`,
    );
    if (production) {
      await db.execute(
        sql`delete from request_limits where until_ms <= extract(epoch from statement_timestamp())*1000`,
      );
      return;
    }
    const { rows } = await db.execute(
      sql`select min(expires) as next from notes`,
    );
    if (rows[0].next != null) schedule(Number(rows[0].next));
  }
  if (production) {
    await db.execute(
      sql`create table if not exists request_limits(bucket text primary key,hits integer not null,until_ms bigint not null)`,
    );
  } else await purge();
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set(headers).set("Cache-Control", "no-store");
    next();
  });
  if (production) {
    // Vercel overwrites X-Forwarded-For. Never enable this on the local listener.
    app.set("trust proxy", 1);
    app.get("/api/cron.cleanup", async (req, res) => {
      const expected = Buffer.from("Bearer " + production.cronSecret);
      const actual = Buffer.from(req.get("authorization") ?? "");
      if (
        req.method !== "GET" ||
        actual.length !== expected.length ||
        !timingSafeEqual(actual, expected)
      )
        return res.sendStatus(401);
      await purge();
      return res.sendStatus(204);
    });
  }
  function throttle(
    scope: string,
    limit: number,
    windowMs: number,
    skipSuccessfulRequests = false,
  ) {
    return rateLimit({
      store: production
        ? postgresCounters(db, production.rateSecret, scope, windowMs)
        : undefined,
      limit,
      windowMs,
      skipSuccessfulRequests,
      legacyHeaders: false,
      standardHeaders: "draft-7",
      message: { error: "Too many requests." },
    });
  }
  const attempts = throttle("unlock", 8, 15 * 60000, true);
  const creates = throttle("create", 10, 10 * 60000);
  app.use(
    "/api",
    throttle("all", 100, 60000),
    express.json({ limit: "128kb", inflate: false }),
  );
  app.all(
    "/api/:id",
    (req, res, next) => {
      if (req.method === "GET") return next();
      if (!["POST", "PUT"].includes(req.method))
        return res.status(405).json({ error: "Method not supported." });
      if (!req.is("application/json"))
        return res.status(415).json({ error: "Expected JSON." });
      if (req.method === "PUT" || req.body?.read === true)
        return attempts(req, res, next);
      return creates(req, res, next);
    },
    async (req, res) => {
      const id = req.params.id;
      const fail = (status: number, error: string) =>
        res.status(status).json({ error });
      if (!/^[a-z0-9_-]{3,50}$/.test(id))
        return fail(
          400,
          "Use 3–50 lowercase letters, numbers, underscores or hyphens.",
        );
      if (req.method === "GET") {
        const { rows } = await db.execute(
          sql`select salt,expires,burn from notes where id=${id} and ${live}`,
        );
        return rows.length
          ? res.json(rows[0])
          : fail(404, "This note is missing, expired or already burned.");
      }
      const { token, iv, body, salt, ttl, burn, revision, read } =
        req.body ?? {};
      const valid = (v: unknown, min: number, max = min) => {
        if (typeof v !== "string" || v.length > 4 * Math.ceil(max / 3))
          return false;
        const bytes = Buffer.from(v, "base64");
        return (
          bytes.length >= min &&
          bytes.length <= max &&
          bytes.toString("base64") === v
        );
      };
      if (!valid(token, 32)) return fail(400, "Invalid key.");
      const proof = createHash("sha256").update(token).digest("hex");
      const match = sql`id=${id} and proof=${proof} and ${live}`;
      if (req.method === "POST" && read === true) {
        const result = await db.execute(
          sql`delete from notes where ${match} and burn returning iv,body,revision`,
        );
        const rows = result.rows.length
          ? result.rows
          : (
              await db.execute(
                sql`select iv,body,revision from notes where ${match} and not burn`,
              )
            ).rows;
        return rows.length
          ? res.json(rows[0])
          : fail(403, "Incorrect password or note no longer available.");
      }
      if (!valid(iv, 12) || !valid(body, 17, 60016))
        return fail(400, "Invalid encrypted note.");
      if (req.method === "POST") {
        if (
          !valid(salt, 16) ||
          ![0, 300, 3600, 86400, 604800].includes(ttl) ||
          typeof burn !== "boolean" ||
          (!ttl && burn)
        )
          return fail(400, "Invalid settings.");
        await db.execute(sql`delete from notes where id=${id} and not ${live}`);
        const expires = ttl ? Date.now() + ttl * 1000 : null;
        const { rows } = await db.execute(
          sql`insert into notes(id,salt,proof,iv,body,expires,burn) values(${id},${salt},${proof},${iv},${body},${expires},${burn}) on conflict do nothing returning revision,expires,burn,salt`,
        );
        if (rows.length && expires) schedule(expires);
        return rows.length
          ? res.status(201).json(rows[0])
          : fail(409, "That URL is taken. Choose another.");
      }
      if (
        req.method === "PUT" &&
        Number.isInteger(revision) &&
        revision > 0 &&
        revision < 2147483647
      ) {
        const { rows } = await db.execute(
          sql`update notes set iv=${iv},body=${body},revision=revision+1 where ${match} and expires is null and revision=${revision} returning revision`,
        );
        return rows.length
          ? res.json(rows[0])
          : fail(
              409,
              "Save failed. Keep a copy and reopen to check for changes.",
            );
      }
      return fail(400, "Invalid request.");
    },
  );
  app.use((req, res) => res.status(404).json({ error: "Unknown endpoint." }));
  app.use(((err, req, res, next) => {
    const status = [400, 413, 415].includes(err.status) ? err.status : 500;
    res.status(status).json({
      error:
        status === 413
          ? "Request too large."
          : status === 500
            ? "Service unavailable. Try again later."
            : "Invalid request.",
    });
  }) as express.ErrorRequestHandler);
  return {
    app,
    db,
    purge,
    stop: () => {
      stopped = true;
      clearTimeout(timer);
    },
  };
}

// One atomic upsert serializes increments from concurrent function instances.
function postgresCounters(
  db: Database,
  secret: string,
  scope: string,
  windowMs: number,
) {
  const bucket = (key: string) =>
    createHmac("sha256", secret)
      .update(scope + ":" + key)
      .digest("hex");
  const now = sql`floor(extract(epoch from statement_timestamp())*1000)::bigint`;
  return {
    prefix: scope + ":",
    async increment(key: string) {
      const { rows } = await db.execute(sql`
      insert into request_limits as r(bucket,hits,until_ms)
      values(${bucket(key)},1,${now}+${windowMs}::bigint)
      on conflict(bucket) do update set
        hits=case when r.until_ms<=${now} then 1 else r.hits+1 end,
        until_ms=case when r.until_ms<=${now} then excluded.until_ms else r.until_ms end
      returning hits,until_ms`);
      return {
        totalHits: Number(rows[0].hits),
        resetTime: new Date(Number(rows[0].until_ms)),
      };
    },
    async decrement(key: string) {
      await db.execute(
        sql`update request_limits set hits=greatest(hits-1,0) where bucket=${bucket(key)}`,
      );
    },
    async resetKey(key: string) {
      await db.execute(
        sql`delete from request_limits where bucket=${bucket(key)}`,
      );
    },
  };
}
