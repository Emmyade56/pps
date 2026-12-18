# PPS Pro — Player Performance System

Evolved from the BLAZE 17 tracker. Multi-player, installable, works offline. No build step, no dependencies.

## Run it
- **Quick test:** open `index.html` in Chrome/Edge. (Install-as-app and offline mode need a real web address, see below.)
- **Share with other players (recommended):** upload this whole folder to any free static host:
  - GitHub Pages: push the folder to a repo > Settings > Pages > deploy from main.
  - Netlify / Cloudflare Pages / Vercel: drag-and-drop the folder.
  Players open the link, create an account, and can "Install app" / "Add to Home Screen".
- **Local server:** `python3 -m http.server 8000` then visit http://localhost:8000

## How accounts and data work (important)
- Each player registers on their own device. Passwords are never stored, only a salted PBKDF2-SHA256 hash.
- A one-time **recovery key** is shown at sign-up (there is no email reset because there is no server).
- All data (sessions, tests, goals) lives in the browser's **IndexedDB** on that device, and stays private to it.
- Different devices do **not** sync automatically. Use Profile > Export backup, then Import on the other device.
- Automatic daily snapshots are kept in IndexedDB (last 8). Still export a file regularly: clearing browser data deletes everything.
- To add real cloud accounts + cross-device sync later, swap `js/db.js` and `js/auth.js` for a backend (Supabase, Firebase, etc.). The rest of the app only talks to `PPS.db` / `PPS.auth`.

## Updating a deployed copy
Edit files, then bump `VERSION` in `sw.js` (e.g. `pps-pro-v2`) so installed apps pick up the changes.

## Files
index.html, styles.css, manifest.webmanifest, sw.js, icons/, js/
js/db.js (IndexedDB) | auth.js (accounts) | stats.js (analytics) | charts.js (SVG charts) | pdf.js (PDF reports) | ui.js (shell, backups) | view-*.js (screens)
