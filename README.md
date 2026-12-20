# GhostVault

## Start locally

1. Use Node 24. Open two PowerShell terminals in D:\4TH YR\GHOSTVAULT.
2. On a fresh copy, run `npm.cmd ci` once to restore packages from package-lock.json. This workspace already has them.
3. Run `npm.cmd run api` in terminal one. Express opens port 3100 and Drizzle initializes Neon when DATABASE_URL is set. Otherwise it creates a local PGlite database under .local. Keep that directory private and preserve it between runs.
4. Run `npm.cmd run dev` in terminal two. Open http://localhost:5173. Vite serves React and forwards API calls to Express. Keep both terminals running. Ctrl+C stops each process.
5. Try a Vault with a unique passphrase. Bookmark the result, reopen it, unlock, edit, save, and refresh. Lost passwords cannot be reset.
6. Try Ghost with burn enabled. Opening the link shows a password prompt. The first authenticated retrieval deletes the row even if the connection drops before display. Refresh to verify. Recipients can still copy the message.
7. Run `npm.cmd test` for isolated API tests in a temporary in-memory database. No running servers or Neon credentials are required. Run `npm.cmd run build` for type checks and a frontend build.

## Follow a note through the code

- main.tsx manages the editor, countdown, links and QR. The QR contains only the link. Share passwords separately. Localhost links work on this machine only.
- crypto.ts uses Web Crypto PBKDF2-SHA256 with a fresh salt and 600,000 iterations to derive separate AES-GCM and access key material. The note ID is authenticated with the ciphertext. Each save uses a fresh IV.
- app.ts receives ciphertext and an access token. It stores a hash of the token. URL names, expiration, burn flags and approximate lengths are visible. Use random URLs and unique, strong passphrases. Keep tokens out of logs.
- Expired notes are blocked by SQL immediately. The running API schedules removal at the next expiration and catches up on startup. Deletion does not erase backups or copies.

## Local safeguards

- Each API process limits a source IP to 100 requests per minute, 10 creation attempts per 10 minutes and 8 failed unlock or update requests per 15 minutes. The local Vite proxy shares a loopback address. Counters reset on restart.
- Keep request bodies out of logs. API responses disable caching. Vite permits inline development scripts for React refresh. Preview uses the stricter policy in headers.ts.
- Unsaved edits trigger a browser warning where supported. No draft is stored on disk by the app.

## Vercel preparation

1. Run `npm.cmd test` and `npm.cmd run build`. The tests simulate two production instances using in-memory PostgreSQL. They never use your Neon connection.
2. After approving publication, use the repository root, Vite preset, Node 24 and Singapore (sin1). Review the settings before the first deploy. Connecting Git can enable automatic deployments on future pushes.
3. In Vercel's Production environment only, add DATABASE_URL from your private Neon .env and two distinct random secrets called CRON_SECRET and RATE_LIMIT_SECRET. For each secret, use a password manager to generate 64 random hexadecimal characters. Never prefix these with VITE_ or commit them. Preview APIs without secrets intentionally return 503. Use a separate database for previews.
4. The function in api/[id].ts handles /api/<name>. The frontend rewrite covers single-segment note names. On first API initialization Drizzle creates any missing notes table, expiration index and request_limits table. Local records do not migrate.
5. Production uses Neon for atomic shared counters based on keyed hashes of the client address. The proxy setting assumes a direct Vercel deployment. Avoid additional proxies without reviewing it. Counter updates consume database resources including on rejected requests. Monitor Neon and Vercel usage.
6. The production cron requests /api/cron.cleanup daily at 18:00 UTC (02:00 the next day in the Philippines, within that hour on Hobby). It removes expired rows and stale counters. SQL blocks expired notes immediately even if cleanup is delayed. Check cron logs for failures.
7. After deployment, verify a direct note link and refresh, encrypted create and unlock, one-time reading, and the scheduled job. Check production headers. Never log note bodies, tokens, or environment values.

Until then, keep running locally. No paid add-ons are required by this configuration. This project has not had an independent security audit.
