# PPS Pro: Player Performance System

A free, installable web app for footballers to track matches, training, fitness tests, workload and goals. It grew out of the BLAZE 17 tracker and is built for any player, in any position.

It is a static web app: no build step, no dependencies and no server. It works offline once installed.

## Table of contents

- [Features](#features)
- [Getting started](#getting-started)
- [Installing on a phone](#installing-on-a-phone)
- [Accounts and data](#accounts-and-data)
- [Backups](#backups)
- [How the numbers work](#how-the-numbers-work)
- [Project structure](#project-structure)
- [Updating a deployed copy](#updating-a-deployed-copy)
- [Browser support](#browser-support)
- [Limitations and roadmap](#limitations-and-roadmap)

## Features

| Area | What you get |
| --- | --- |
| **Accounts** | Register and sign in screen, per-player data, recovery key, password change, account deletion |
| **Match analytics** | Starts, sub appearances and unused-sub games, minutes played, yellow and red cards, xG and xA fields, attacking, passing, defending and duel stats, per-90 rates, custom stats |
| **Workload** | Weekly and monthly load, acute:chronic workload ratio (ACWR), monotony, strain, training-consistency heatmap |
| **Fitness testing** | 10/20/30 m sprints, agility, Yo-Yo IR1, jumps, squat/bench/deadlift, pull-ups, plank, resting heart rate, body weight, custom tests, personal-best badges |
| **Goals and plans** | Goals tied to a stat or test that update automatically, manual goals, deadlines, action-step checklists |
| **Trends** | Chart any metric by session, week or month, with smoothing and season comparison |
| **Tags and seasons** | Tag sessions, filter by tag, define seasons by date, filter every screen by season |
| **PWA** | Installs on phone or desktop, works offline |
| **Backup** | Data stored in IndexedDB, automatic daily snapshots, JSON export and import, CSV export |
| **PDF reports** | One-click A4 report for any period, with a monthly report reminder |

## Getting started

### Option 1: Quick look

Open `index.html` in Chrome or Edge. Everything works except installing as an app and offline mode, which need an `https://` address.

### Option 2: Run locally with a server

```bash
cd pps-pro
python3 -m http.server 8000
```

Then visit <http://localhost:8000>. Service workers and the install prompt work on `localhost`.

### Option 3: Publish for other players (recommended)

Upload the whole folder to any free static host:

- **Netlify Drop:** go to <https://app.netlify.com/drop> and drag the `pps-pro` folder onto the page.
- **GitHub Pages:** push the folder to a repository, then go to Settings, then Pages, and deploy from the main branch.
- **Cloudflare Pages or Vercel:** create a project and upload the folder (no build command, output directory is the folder itself).

Share the link. Each player creates their own account on their own device.

## Installing on a phone

Once the app is hosted over `https://`:

- **Android (Chrome):** menu, then **Install app**.
- **iPhone (Safari):** **Share**, then **Add to Home Screen**.
- **Desktop (Chrome or Edge):** click the install icon in the address bar, or use Profile, then **Install app on this device**.

Installed, it opens full-screen and works without a connection.

## Accounts and data

- Each player registers on their own device. Passwords are never stored. Only a salted PBKDF2-SHA256 hash is kept.
- A one-time **recovery key** is shown at sign-up. There is no email reset because there is no server. Save the key somewhere safe.
- Five wrong passwords lock sign-in for 30 seconds.
- All data (sessions, tests, goals, snapshots) lives in the browser's **IndexedDB** on that device and is private to it.
- Data does **not** sync between devices. To move to a new device, export a backup and import it there.

## Backups

Go to **Profile, then Data and backup**:

- **Export backup (.json):** a full copy of your data. Do this regularly.
- **Import backup:** merge into current data (duplicates are skipped) or replace everything. A safety snapshot is taken before any replace.
- **Snapshots:** the app keeps the last 8 automatic daily snapshots inside IndexedDB, and you can take one manually.
- **CSV export:** History, then **CSV**, for use in spreadsheets.

Clearing browser data deletes everything stored in the app, snapshots included. On iPhone, Safari may clear data for sites that are not used for about a week unless the app is added to the Home Screen. Export a file backup now and then.

## How the numbers work

- **Session load (AU)** = minutes x RPE (effort rating 1 to 10).
- **ACWR** compares this week's load with the average of the last four weeks. The 0.8 to 1.3 range is commonly treated as a sweet spot, and above 1.5 means a sharp rise.
- **Monotony** is average daily load divided by its spread. **Strain** is weekly load x monotony.
- **Per 90** = total divided by minutes played, x 90.
- **Estimated VO2max** comes from Yo-Yo IR1 distance: `distance x 0.0084 + 36.4` (Bangsbo et al., 2008).

These figures are self-monitoring guides based on what you log. They are not medical advice or injury predictions.

## Project structure

```
pps-pro/
├── index.html              App shell
├── styles.css              Theme (dark and light), layout, components
├── manifest.webmanifest    PWA manifest
├── sw.js                   Service worker (offline cache)
├── icons/                  App icons (192, 512, maskable)
└── js/
    ├── db.js               IndexedDB storage layer
    ├── auth.js             Registration, login, recovery
    ├── stats.js            Analytics engine (pure functions)
    ├── charts.js           Dependency-free SVG charts
    ├── pdf.js              PDF writer and report layout
    ├── ui.js               State, backups, shell, router, auth screens
    ├── view-dashboard.js   Dashboard
    ├── view-log.js         History and session form
    ├── view-workload.js    Weekly and monthly workload
    ├── view-fitness.js     Fitness testing
    ├── view-goals.js       Goals and development plans
    ├── view-trends.js      Trend explorer
    ├── view-reports.js     PDF reports
    ├── view-profile.js     Profile, seasons, custom metrics, backups, account
    └── app.js              Boot
```

All code is plain JavaScript attached to one `window.PPS` namespace. Fonts (Bebas Neue, Space Mono, Inter) load from Google Fonts and fall back to system fonts when offline.

## Updating a deployed copy

1. Edit the files.
2. Bump `VERSION` in `sw.js` (for example `pps-pro-v2`). Installed copies only refresh after this changes.
3. Re-upload the folder.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari (including iOS 16.4 and later for installed web apps). Private or incognito windows can block IndexedDB. If that happens, the app shows a "Storage unavailable" message.

## Limitations and roadmap

- No cloud accounts or cross-device sync. Accounts are local to each device.
- Not tested on physical iOS or Android devices, only in a headless browser emulating phone sizes.
- xG and xA are values you enter yourself. The app does not calculate them from shot data.

Possible next steps: cloud login and sync (for example Supabase or Firebase, by replacing `js/db.js` and `js/auth.js`), team or coach views, and push reminders.

To add cloud sync, the rest of the app only talks to `PPS.db` and `PPS.auth`, so those two files are the only ones that need replacing.
