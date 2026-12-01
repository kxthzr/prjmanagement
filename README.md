# MPS Staff Dashboard (modular version)

Static site (Azure Static Web Apps) + one small Azure Function for AI search.

## Where things live
| What | File |
|---|---|
| Staff page | `index.html`, `js/main.js` |
| Styles | `css/styles.css`, `css/admin.css` |
| Saved links section | `js/sections/saved.js` |
| Recently used section | `js/sections/recent.js` |
| Top search bar | `js/sections/search-bar.js` |
| Information tree + bubbles | `js/sections/tree.js` |
| Search inside each bubble | `js/sections/bubble-search.js` |
| Feedback form | `js/sections/feedback.js` |
| **One file per bubble (links)** | `js/data/bubbles/*.js` |
| Synonyms (cat -> pet, etc.) | `js/data/synonyms.js` |
| Blocked / off-topic searches | `js/data/blocklist.js` |
| Search ranking | `js/core/search-engine.js` |
| Safety check (photos, inappropriate) | `js/core/safety.js` |
| AI call | `js/core/ai.js` + `api/ai-search/index.js` |
| Activity log + storage | `js/core/store.js` |
| Admin page | `admin.html`, `js/admin/*` |

## School and district files (generated)
`tools/build_school_bubbles.py` reads the "MPS Parsed Content" export and writes four bubbles:
`elementary-schools.js`, `middle-schools.js`, `high-schools.js`, `district-forms-files.js` (about 2,700 links).
It keeps only forms/files and calendars, drops external sites (like booster clubs), and builds search keywords from each file's text.

    python tools/build_school_bubbles.py  path/to/unzipped/export  .

Re-run it when the export changes. Do not hand-edit those four files; edit the original 8 bubble files instead.
Skipped on purpose: directory, images, announcements/web pages, newsletters, teacher Google Sites (`gsites`), `smore`, board recordings.

## No crawling
The AI never reads mpsomaha.org. It only sees the curated link list in `js/data/bubbles/` (title, folder path, keywords).
To make search smarter, add keywords to those links or rows to `synonyms.js`. Import your database links into the bubble files the same way.

## Deploy on Azure
1. Push this folder to GitHub, create an Azure Static Web App (app location `/`, api location `api`).
2. In the Static Web App settings add `ANTHROPIC_API_KEY` (optional: `ANTHROPIC_MODEL`).
3. Without the key, everything still works; only the "Ask AI" buttons show an "unreachable" message.
Local testing: serve the folder over http (e.g. `python -m http.server`); ES modules do not work from `file://`.

## Demo logins (replace with SSO)
Staff `123 / 123`. Admin `admin / admin` (shows an Admin button in the header).

## Database (activity log)
Every sign-in, sign-out, search, click, save and feedback is sent to `/api/log` and stored in the MySQL table `event_log`
(`db/schema.sql`). The admin page reads it back through `/api/admin-data`, which needs the `ADMIN_PASSCODE` setting.
If the database is not reachable the site keeps working and the admin page shows this browser's copy with a yellow warning.

Azure settings (Static Web App > Settings > Environment variables):
`MPS_DB_HOST`, `MPS_DB_USER`, `MPS_DB_PASSWORD`, `ADMIN_PASSCODE`, optional `MPS_DB_PORT`, `MPS_DB_NAME`, `ANTHROPIC_API_KEY`.
Create the table once with `python tools/setup_azure_db.py` (same env vars as test_db.py).

Not yet recorded: a sign-out when someone just closes the tab (only the Sign out button logs it).
