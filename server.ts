import { localDb } from "./local-db.ts";
import { drizzle } from "drizzle-orm/neon-http";
import { createApp } from "./app.ts";
try {
  const { app } = await createApp(
    process.env.DATABASE_URL
      ? drizzle(process.env.DATABASE_URL)
      : localDb(".local"),
  );
  app.listen(3100, "127.0.0.1", (error) => {
    if (error) {
      console.error("Cannot start API. Check port 3100.");
      process.exitCode = 1;
      return;
    }
    console.log("GhostVault API ready on 3100");
  });
} catch {
  console.error(
    "Cannot initialize database. Check your connection and database configuration.",
  );
  process.exitCode = 1;
}
