import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { createApp } from "./app.ts";
import { localDb } from "./local-db.ts";
import { random } from "./crypto.ts";
import handler from "./api/[id].ts";
import { headers } from "./headers.ts";

const config = JSON.parse(readFileSync("vercel.json", "utf8"));
assert.deepEqual(
  config.headers[0].headers,
  Object.entries(headers).map(([key, value]) => ({ key, value })),
);
delete process.env.DATABASE_URL;
const configTest = createServer(handler).listen(0, "127.0.0.1");
async function address(server: typeof configTest) {
  if (!server.listening) await once(server, "listening");
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  return "http://127.0.0.1:" + addr.port;
}
try {
  assert.equal(
    (await fetch((await address(configTest)) + "/api/check")).status,
    503,
  );
} finally {
  configTest.close();
}

const db = localDb("memory://");
const secrets = { cronSecret: random(32), rateSecret: random(32) };
const servers = await Promise.all(
  [0, 1].map(async () =>
    createServer((await createApp(db, secrets)).app).listen(0, "127.0.0.1"),
  ),
);
try {
  const [a, b] = await Promise.all(servers.map(address));
  const path = config.crons[0].path;
  const call = (host: string, ip = "192.0.2.3") =>
    fetch(host + "/api/temporary", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": ip },
      body: JSON.stringify({ read: true, token: random(32) }),
    });
  const results = await Promise.all(
    Array.from({ length: 9 }, (_, i) => call(i % 2 ? a : b)),
  );
  assert.equal(results.filter((r) => r.status === 403).length, 8);
  assert.equal(results.filter((r) => r.status === 429).length, 1);
  assert.equal((await call(b, "192.0.2.4")).status, 403);
  await db.execute(sql`update request_limits set until_ms=0`);
  assert.equal((await call(a)).status, 403);
  await db.execute(
    sql`insert into notes(id,iv,salt,proof,body,burn,expires) values('gone','','','','',false,1),('keep','','','','',false,null)`,
  );
  assert.equal((await fetch(a + path)).status, 401);
  assert.equal(
    (
      await fetch(a + path, {
        headers: { Authorization: "Bearer " + random(32) },
      })
    ).status,
    401,
  );
  assert.equal((await db.execute(sql`select id from notes`)).rows.length, 2);
  for (const host of [a, b])
    assert.equal(
      (
        await fetch(host + path, {
          headers: { Authorization: "Bearer " + secrets.cronSecret },
        })
      ).status,
      204,
    );
  assert.deepEqual((await db.execute(sql`select id from notes`)).rows, [
    { id: "keep" },
  ]);
  assert.equal(
    (await db.execute(sql`select bucket from request_limits where until_ms=0`))
      .rows.length,
    0,
  );
  console.log(
    "Production settings, cross-instance limits, reset and authenticated cleanup passed",
  );
} finally {
  servers.forEach((s) => s.close());
  await db.$client.close();
}
