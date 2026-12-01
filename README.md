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
| Hand-made links, one file per bubble | `js/data/bubbles/*.js` |
| Generated folders | `js/data/bubbles/generated/*.js` |
| Synonyms (cat -> pet, etc.) | `js/data/synonyms.js` |
| Blocked / off-topic searches | `js/data/blocklist.js` |
| Search ranking | `js/core/search-engine.js` |
| Safety check (photos, inappropriate) | `js/core/safety.js` |
| AI call | `js/core/ai.js` + `api/ai-search/index.js` |
| Activity log + storage | `js/core/store.js` |
| Admin page | `admin.html`, `js/admin/*` |

## How the tree is organised
Bubbles: Calendars & Hours, Schools, Human Resources, Budget & Finance, Board & Policies, Student Services,
Activities & Athletics, Technology, Professional Development, Staff Resources.
- **Calendars & Hours**: District-wide info, then Elementary / Middle / High -> school -> calendar.
- **Schools**: Elementary / Middle / High -> school -> forms (grouped by type when a school has many).
- **Every district form/file** is filed in ONE topic bubble by `tools/build_school_bubbles.py` (board agendas by year, policies by series, etc.).
Hand-made links live in `js/data/bubbles/*.js`. Generated folders live in `js/data/bubbles/generated/*.js` and are merged in by `js/data/bubbles/index.js`.

    python tools/build_school_bubbles.py  path/to/unzipped/export  .

Re-run it when the export changes. Do not hand-edit the files in `generated/`. To move a kind of file to a different bubble, edit the `TOPICS` and `SUBS` rules at the top of the tool and re-run it.
Skipped on purpose: directory, images, announcements/web pages, newsletters, teacher Google Sites (`gsites`), `smore`, board recordings, outside websites.

## No crawling
The AI never reads mpsomaha.org. It only sees the curated link list in `js/data/bubbles/` (title, folder path, keywords).
To make search smarter, add keywords to those links or rows to `synonyms.js`. Import your database links into the bubble files the same way.

## Deploy on Azure
1. Push this folder to GitHub, create an Azure Static Web App (app location `/`, api location `api`).
2. Turn on Ask AI with ONE of: `ANTHROPIC_API_KEY`, or the three Azure OpenAI settings `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_KEY`, `AZURE_OPENAI_DEPLOYMENT`.
3. Without a key, everything still works; the "Ask AI" buttons say AI hasn't been switched on.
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

## Two ways to host
1. **Azure Static Web Apps** (website + `/api` functions). Needs a region your subscription allows.
2. **Azure App Service (Web App)**: `server.js` serves the website and the same API from one Node app.
   Runtime stack Node 20 or 22, startup is automatic (`npm start`). Same environment variables as above.
   Use this if Static Web Apps is blocked by a region policy.
A plain Storage Account "static website" can show the pages but cannot save data or run the AI search.

## Admin page
Sign in with the admin account (demo: `admin` / `admin`). An **Admin** button appears in the header, or go straight to `/admin.html`. Staff accounts never see the button.
