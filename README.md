# GhostVault

## Start locally

1. Use Node 24. Open two PowerShell terminals in D:\4TH YR\GHOSTVAULT.
2. On a fresh copy, run `npm.cmd ci` once to restore packages from package-lock.json. This workspace already has them.
3. Run `npm.cmd run api` in terminal one. Express opens port 3100 and Drizzle creates the notes table in the local PGlite database under .local. Keep that directory private and preserve it between runs.
4. Run `npm.cmd run dev` in terminal two. Open http://localhost:5173. Vite serves React and forwards API calls to Express. Keep both terminals running. Ctrl+C stops each process.
5. Try a Vault with a unique passphrase. Bookmark the result, reopen it, unlock, edit, save, and refresh. Lost passwords cannot be reset.
6. Try Ghost with burn enabled. Opening the link shows a password prompt. The first authenticated retrieval deletes the row even if the connection drops before display. Refresh to verify. Recipients can still copy the message.
7. In a third terminal run `npm.cmd test` against the running local servers. It creates a disposable persistent test note per run. Run `npm.cmd run build` for type checks and a frontend build.

## Follow a note through the code

- main.tsx manages the editor, countdown, links and QR. The QR contains only the link. Share passwords separately. Localhost links work on this machine only.
- crypto.ts uses Web Crypto PBKDF2-SHA256 with a fresh salt and 600,000 iterations to derive separate AES-GCM and access key material. The note ID is authenticated with the ciphertext. Each save uses a fresh IV.
- server.ts receives ciphertext and an access token. It stores a hash of the token. URL names, expiration, burn flags and approximate lengths are visible. Use random URLs and unique, strong passphrases. Keep tokens out of logs.
- Expired notes are blocked by SQL immediately. Cleanup runs at startup, on creation and every minute locally. Deletion does not erase backups or copies.

## Later

For a separate Neon database set DATABASE_URL in a private .env file and restart the API. Never use a VITE_ prefix for secrets. Local records do not migrate automatically. Leave this unset for offline development.

Before public use review security, add abuse controls and rate limits, configure HTTPS, scheduled cleanup and Vercel routing for Express and the React frontend, and test Neon. This local prototype has not been independently audited. File sharing is deferred.
