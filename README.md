> **This copy stores uploaded images in Workers KV, not R2.** Ignore the R2 steps below; the KV namespace is created on deploy.

# SMRITHI — Intercollegiate Sports Fest site + admin dashboard

A sports-fest website (design based on torquetmc.online) backed by your own database instead of
Firebase — so an admin can control **everything** from a password-protected dashboard. No third-party
account needed.

This copy is the **base version**: every section ships with exactly one example entry, so you can see
where things go and then replace it from the dashboard.

- **Public site** — home hero, live ticker, sponsor carousel, venue map + blueprint, live leaderboard,
  day-by-day fixtures with live scores, event results, gallery, about section, footer contacts.
- **Admin dashboard** (`/admin`) — teams, fest days, fixtures, results, sponsors, gallery uploads,
  every headline/paragraph/contact/colour on the site, password change and full JSON backup/restore.
- **Stack** — Cloudflare Worker (single ES module) + D1 (SQLite) + R2 (image storage) + static assets.
  No build step needed for day-to-day editing; the front end is plain HTML/CSS/JS.

## Run it locally

```bash
npm install
npm run dev          # http://localhost:3000  (dashboard: /admin)
```

The first API request creates the database schema and seeds one example of each record type
(1 college, 1 event, 1 day, 1 fixture, 1 result, 1 sponsor, 1 gallery image) plus placeholder site
text. Local data lives in `.wrangler/state` — delete that folder for a clean reseed.

**Default admin password: `smrithi2026`** — change it in *Security & backup* immediately.

## How the admin panel works

Sign in at `/admin`. Every section writes straight to D1, and the public site re-reads
`/api/site` every 20 seconds, so updates appear live without a rebuild.

| Tab | What it controls |
| --- | --- |
| Overview | Counts, live standings, activity log, upcoming fixtures |
| Teams | Colleges: name, short name, logo |
| Schedule | Fest days → fixtures (event, teams, time, round, live score, status, winner, scorecard link) |
| Results | Podium per event; leaderboard points recalculate automatically |
| Sponsors | Logo carousel (home + leaderboard), order and link |
| Gallery | Multi-upload photos (JPG/PNG/WebP/GIF/AVIF ≤ 8 MB), albums, captions |
| Site content | Brand, accent colour, hero, dates, live banner (on/off + label), ticker notice, map, blueprint, about, scoring weights, footer, contacts, social links |
| Security & backup | Password change, JSON backup download, restore |

Uploaded images are stored in R2 and served from `/media/...`; deleting a record removes its file.

## API

Public: `GET /api/site` (settings + all content + computed leaderboard), `GET /media/<key>`.

Admin (session cookie required, mutations also need the `x-requested-with` header):

```
POST   /api/admin/login              POST   /api/admin/logout
GET    /api/admin/session            GET    /api/admin/data
PUT    /api/admin/settings           POST   /api/admin/password
POST   /api/admin/upload             GET/POST /api/admin/backup
POST   /api/admin/{teams|events|days|fixtures|results|sponsors|gallery}
PUT    /api/admin/{table}/{id}       DELETE /api/admin/{table}/{id}
```

Auth is a PBKDF2-hashed password (in D1) and an HMAC-signed, HttpOnly session cookie (7 days).
Logins are rate-limited to 5 attempts per 10 minutes.

## Deploy to your own Cloudflare account

```bash
npx wrangler login
npx wrangler d1 create smrithi-db         # copy the database_id into wrangler.jsonc
npx wrangler r2 bucket create smrithi-files
npx wrangler secret put ADMIN_PASSWORD    # optional: fixes the password at deploy time
npm run deploy
```

Then open `https://<your-worker>.workers.dev/admin`. The schema and seed data install themselves on
the first request; nothing else to configure.

### Deploy through Freebuff Sites

`npm run build` bundles the Worker to `dist/worker.js`, and `deploy.json` is a ready manifest
(Worker module + `public/` assets). Create the site, add storage bindings named **DB** (D1) and
**FILES** (R2), then deploy with that manifest.

## Project layout

```
public/           index.html, app.js (public site)
                  admin.html, admin.js, admin.css (dashboard)
                  styles.css, assets/ (logo, blueprint)
worker/index.js   API, auth, CRUD, media, database bootstrap
worker/seed-data.js  default content (edit through the dashboard)
wrangler.jsonc    local + Cloudflare config
deploy.json       Sites deploy manifest (after npm run build)
```

## Notes

- Every list in the site starts with a single example row (one college, one event, one day, one
  fixture, one result, one sponsor, one photo, one contact, one Instagram and one WhatsApp link).
  Replace, rename or delete them from the dashboard.
- The two placeholder graphics (`assets/smriti-logo.svg`, `assets/photo-placeholder.svg`) are plain SVG,
  so you can swap them for real files or upload your own logo in *Site content → Brand*.
- Admin pages are `noindex` and every write is logged in the activity feed (last 120 entries).
- Images are validated by MIME type and size; SVG uploads are rejected.

## Sections and where to edit them

Everything below is optional: a section with no entries is removed from the public
site (and from the navigation) instead of showing an empty placeholder.

| Section | Where to edit |
| --- | --- |
| Logo, fest name, year, accent colour | Site content → Brand & theme |
| Dates, hero line, location, hero photo | Site content → Home hero |
| Convenor, co-convenor, organising committee | Site content → Contact people (role controls the label) |
| Fuego Sports Club / Mithra Students Union | Site content → Organising clubs |
| College map, directions from railway station / bus stand | Site content → Map & venue |
| Rule book and brochure links | Site content → Rule book & brochure |
| Briefing / "In loving memory" block | Site content → Tribute / briefing |
| Sponsor logos | Sponsors tab |
| Leaderboard | Teams + Results tabs |
| Fixture map (rounds) | Schedule tab (`Round` field on each fixture) |
| Live highlight of each day | Schedule → Days → "Highlight of the day" |
| Results | Results tab |
| Gallery | Gallery tab |
| Upcoming / finished fixtures | Schedule → fixture status |
| Registration fee and prize pool per game | Site content → Registration & prize pool |
| About SMRITHI and host college | Site content → About section |
| Venue blueprint | Site content → Map & venue |
| WhatsApp / Instagram / other links | Site content → Social links |

## Hosting it yourself (no visitor cap)

1. Create a Cloudflare account and add your domain.
2. `npm install`, then `npx wrangler login`.
3. `npx wrangler d1 create smrithi-db` — paste the printed `database_id` into `wrangler.jsonc`.
4. `npx wrangler r2 bucket create smrithi-files`.
5. Optional: `npx wrangler secret put ADMIN_PASSWORD`.
6. `npm run deploy`, then add your custom domain in Workers & Pages → Settings → Domains & Routes.
7. For no daily request limit, enable the Workers Paid plan ($5/month per account).

The database tables and the one-example content install themselves on the first visit.

## Interface behaviour added in the 2026 refresh

- **Live banner** follows the clock. It shows a match as LIVE only while its start time (fixture
  time plus the day's date) is within the last two hours, shows only "UP NEXT" matches when nothing
  is running, and disappears when every fixture is finished. Without a day date it falls back to the
  Live/Upcoming status set in the dashboard.
- **Results search** filters cards by sport, team or winner and lists related matches and teams
  underneath when nothing matches.
- **Registration cards** print only the entry fee, prize pool or register link that actually exists.
- Any card whose list is empty (stats, campus highlights, host note, map, documents) is removed
  together with its heading.
