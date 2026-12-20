<p align="center">
  <img src="public/keeper.svg" width="32%" alt="Vault ghost holding a padlock">
  <img src="public/phantom.svg" width="32%" alt="Ghost Mode mascot holding a timer">
</p>

# GhostVault

An account-free web app for encrypted notes and disappearing messages. Keep a note you can edit later or send a message that expires after its first unlock.

**[Open GhostVault](https://ghostvault-secure.vercel.app)** · [Run locally](#run-locally) · [Privacy and limits](#privacy-and-limits)

## Choose a mode

| | Vault Mode | Ghost Mode |
| --- | --- | --- |
| Best for | Notes you want to revisit | Time-sensitive messages |
| Editing | Anyone with the link and password can edit | Read-only after creation |
| Expiration | No automatic expiration | 5 minutes, 1 hour, 1 day or 7 days |
| Burn after reading | Unavailable | On by default, optional |
| Theme | Mint green with a padlock | Purple with a timer |

1. Write up to 20,000 characters. Choose a custom URL or let GhostVault generate one.
2. Set a unique passphrase of at least 12 characters and save. Your browser encrypts the text before it leaves your device.
3. Bookmark the link or share it using the copy button or downloadable SVG QR code. Send the password separately.

**Keep both the URL and the password.** GhostVault has no account history or password reset.

## Interactive dashboard

- The ghost follows the pointer, covers its eyes when the password field has focus, and hugs its padlock after a Vault save.
- Switching modes slides the selector and changes the mascot, colors, and background lighting. The interface respects reduced-motion preferences.
- Generate a 16–64 character password in the browser. Save it in a password manager before encrypting. The meter checks length and repetition only.
- The editor includes word and character counts, adjustable text size, Markdown preview, copy, clear and plaintext download. Preview ignores raw HTML and does not load external images. Exported text and clipboard copies are outside the vault.
- Open vaults lock after five idle minutes by default. Choose 1, 5, 10, 15 or 30 minutes, or select **Lock now**. Unsaved edits are encrypted in memory until you unlock again. Closing or refreshing the tab loses those edits. Save changes to keep them. This lock applies only to editable vaults.
- Watch the mascot doze off after 45 seconds of inactivity, wake on interaction, or shake after an incorrect password. Try tapping it five times.
- A checkmark confirms a successful save. The sharing screen includes a branded QR download, and Ghost messages show a live countdown.

## Run locally

Use Node.js 24 and npm. From the repository root, install the locked dependencies and start Express.

```sh
npm ci
npm run api
```

In a second terminal, start the React frontend.

```sh
npm run dev
```

Open [localhost:5173](http://localhost:5173). Vite forwards API requests to Express on port 3100. Keep both terminals open. In Windows PowerShell, use `npm.cmd` if script execution is restricted.

**Local database** — Leave `DATABASE_URL` unset to use PGlite. Data persists in the private `.local/` directory. Links and QR codes pointing to localhost work only on the same device.

**Neon** — To use a separate development database, put its connection string in `.env` as `DATABASE_URL="..."` and restart the API. Drizzle initializes the schema automatically. Switching databases does not migrate existing notes.

## Tests and build

| Command | What it checks |
| --- | --- |
| `npm test` | Encryption round trips, concurrent unlocks, stale edits, expiration, validation, headers, shared rate limits and authenticated cleanup |
| `npm run build` | TypeScript checks and the Vite production build in `dist/` |

The tests start temporary servers with in-memory PostgreSQL. They need no running app or Neon credentials. To check the UI manually, switch modes, focus the password field, save a dummy note, and reopen the link in a private window.

## Privacy and limits

- **Encryption.** [Web Crypto code](crypto.ts) uses PBKDF2-SHA-256 with a fresh salt and 600,000 iterations to derive an AES-256-GCM key and a separate access token. Each save uses a fresh IV and authenticates the note ID.
- **Server visibility.** The API receives encrypted text and an access token, then stores a hash of that token. URL names, expiration times, burn settings and approximate message sizes remain visible. Keep private details out of custom URLs and request logs.
- **Burn after reading.** Opening the link shows a password prompt. The first successful retrieval deletes the server copy, even if the connection drops before display. Recipients can still copy the text. Deletion cannot erase screenshots or backups.
- **Expiration.** Database queries block expired notes immediately. The local API schedules deletion at the next expiration and catches up on startup. Production removes expired rows in a daily job.
- **Rate limits.** Per source IP, the API allows 100 requests per minute, 10 creation attempts per 10 minutes and 8 failed unlock or update attempts per 15 minutes. Local counters reset on restart. The Vite proxy shares a loopback address.

GhostVault is a solo portfolio project and has not received an independent security audit.

## Project structure

| Files | Role |
| --- | --- |
| [main.tsx](main.tsx), [Mascot.tsx](Mascot.tsx), [style.css](style.css) | React, TypeScript, Tailwind CSS, interactive SVG and QR sharing |
| [app.ts](app.ts), [headers.ts](headers.ts) | Express routes, Drizzle queries, rate limits and security headers |
| [server.ts](server.ts), [local-db.ts](local-db.ts) | Local Node.js server and PGlite |
| [api/[id].ts](api/%5Bid%5D.ts), [vercel.json](vercel.json) | Vercel function, routing, region, headers and scheduled cleanup |

## Vercel deployment

Use the repository root, Vite preset and Node.js 24. The configuration targets Singapore (`sin1`). Review automatic deployments before pushing to a connected branch.

Set the following server-only variables in Vercel's Production environment. Never commit their values or prefix them with `VITE_`.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `CRON_SECRET` | Random secret for scheduled cleanup |
| `RATE_LIMIT_SECRET` | A different random secret for hashing client addresses |

Generate each secret independently using a password manager, with 64 random hexadecimal characters each. Preview APIs without these settings return HTTP 503. Use a separate database and secrets for previews.

Production instances share counters in Neon. The client address configuration assumes direct Vercel hosting. Review it before adding another proxy, and monitor database usage because rejected requests can also consume resources.

Vercel schedules `/api/cron.cleanup` daily at 18:00 UTC (02:00 the following day in the Philippines). Check execution logs for failures. After deploying, verify direct links, page refreshes, encrypted saves, one-time reads and production headers.

---

Designed and built by [@yorygoesrandom](https://github.com/yorygoesrandom).
