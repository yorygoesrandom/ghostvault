import { localDb } from "./local-db.ts";
import assert from "node:assert/strict";
import { derive, random, seal, unseal } from "./crypto.ts";
import { createApp } from "./app.ts";
import { sql } from "drizzle-orm";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
const { app, db, purge, stop } = await createApp(localDb("memory://"));
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
try {
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const base = "http://127.0.0.1:" + address.port + "/api/";
  const salt = random(16);
  const { key, token } = await derive("example password", salt);
  for (const burn of [true, false]) {
    const id = crypto.randomUUID();
    const call = async (method: string, data?: object) =>
      fetch(base + id, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    const data = {
      salt,
      token,
      ...(await seal(key, id, "hello")),
      ttl: burn ? 300 : 0,
      burn,
    };
    assert.equal((await call("POST", data)).status, 201);
    assert.equal((await call("POST", data)).status, 409);
    assert.deepEqual(Object.keys(await (await call("GET")).json()).sort(), [
      "burn",
      "expires",
      "salt",
    ]);
    assert.equal(
      (await call("POST", { read: true, token: random(32) })).status,
      403,
    );
    const read = () => call("POST", { read: true, token });
    const results = await Promise.all([read(), read()]);
    assert.equal(results.filter((r) => r.ok).length, burn ? 1 : 2);
    assert.equal(
      await unseal(key, id, await results.find((r) => r.ok)!.json()),
      "hello",
    );
    if (!burn) {
      const update = { token, revision: 1, ...(await seal(key, id, "edited")) };
      assert.equal((await call("PUT", update)).status, 200);
      assert.equal((await call("PUT", update)).status, 409);
      assert.equal(
        await unseal(key, id, await (await read()).json()),
        "edited",
      );
    }
    console.log(burn ? "Burn race passed" : "Vault edit passed");
  }

  const endpoint = base + "cleanup";
  const post = (data: object) =>
    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  const valid = {
    salt,
    token,
    ...(await seal(key, "cleanup", "temporary")),
    ttl: 300,
    burn: false,
  };
  const response = await fetch(endpoint);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(response.headers.get("x-powered-by"), null);
  assert.match(
    response.headers.get("content-security-policy")!,
    /frame-ancestors 'none'/,
  );
  assert.equal((await post({ ...valid, iv: "*".repeat(16) })).status, 400);
  assert.equal((await post({ ...valid, body: "a".repeat(81000) })).status, 400);
  assert.equal((await post({ body: "a".repeat(140000) })).status, 413);
  assert.equal((await post(valid)).status, 201);
  await db.execute(sql`update notes set expires=0 where id='cleanup'`);
  assert.equal((await fetch(endpoint)).status, 404);
  await purge();
  assert.equal(
    (await db.execute(sql`select id from notes where id='cleanup'`)).rows
      .length,
    0,
  );
  await db.execute(
    sql`insert into notes(id,iv,salt,proof,body,burn,expires) values('scheduled','','','','',false,${Date.now() + 250})`,
  );
  await purge();
  await wait(550);
  assert.deepEqual((await db.execute(sql`select expires from notes`)).rows, [
    { expires: null },
  ]);
  console.log("Headers, validation, expiry and automatic cleanup passed");
  let result;
  for (let i = 0; i < 9; i++) {
    result = await post({ read: true, token: random(32) });
    if (result.status === 429) break;
    assert.equal(result.status, 403);
  }
  assert.equal(result?.status, 429);
  assert.ok(Number(result?.headers.get("retry-after")) > 0);
  for (let i = 0; i < 11; i++) {
    result = await post(valid);
    if (result.status === 429) break;
  }
  assert.equal(result?.status, 429);
  assert.equal((await fetch(endpoint)).status, 200);
  for (let i = 0; i < 100; i++) {
    result = await fetch(base + "x");
    if (result.status === 429) break;
    assert.equal(result.status, 400);
  }
  assert.equal(result?.status, 429);
  console.log("Unlock, creation and overall throttles passed");
} finally {
  stop();
  server.close();
  if ("close" in db.$client) await db.$client.close();
}
