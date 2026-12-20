import { drizzle } from "drizzle-orm/neon-http";
import { createApp } from "../app.ts";
import type { IncomingMessage, ServerResponse } from "node:http";

async function initialize() {
  const { DATABASE_URL, CRON_SECRET, RATE_LIMIT_SECRET } = process.env;
  if (
    !DATABASE_URL ||
    !CRON_SECRET ||
    !RATE_LIMIT_SECRET ||
    CRON_SECRET.length < 32 ||
    RATE_LIMIT_SECRET.length < 32 ||
    CRON_SECRET === RATE_LIMIT_SECRET
  )
    throw Error("Missing production settings");
  return (
    await createApp(drizzle(DATABASE_URL), {
      cronSecret: CRON_SECRET,
      rateSecret: RATE_LIMIT_SECRET,
    })
  ).app;
}
let ready: ReturnType<typeof initialize> | undefined;
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  try {
    const app = await (ready ??= initialize());
    return app(req, res);
  } catch {
    ready = undefined;
    res.writeHead(503, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify({ error: "Service unavailable." }));
  }
}
