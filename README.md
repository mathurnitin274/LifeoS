# LifeOS

A personal life-management system: one place for your day, your money, your job hunt, your documents and your habits — with an assistant that answers questions from your own records.

Built to the project specification in `LifeOS_Project_Description_Node_Express.pdf`.

## 🔗 Live demo

**https://campbell-relative-published-listing.trycloudflare.com**

Sign in with the seeded demo account:

| Email | Password |
|-------|----------|
| `demo@lifeos.app` | `lifeos123` |

> The demo runs on a Cloudflare quick tunnel to a local instance, so it is only
> available while that tunnel process is running. See **Deployment** below to
> host it permanently.

---

## What it does

| # | Module | What you get |
|---|--------|--------------|
| 01 | **Daily Planner** | Tasks with priority, category, recurrence and due dates; a month calendar; events; automatic reminders |
| 02 | **Habit Tracker** | Daily/weekly habits, a 12-week consistency grid, current and longest streaks |
| 03 | **Money Manager** | Income/expense ledger, category donut, monthly budget bars, CSV import with a preview step, month-over-month comparison |
| 04 | **Career Tracker** | Job-application pipeline by stage, interview scheduling, practice-log by topic |
| 05 | **Document Vault** | Upload PDFs/images/Word/text with tags and folders, expiry countdown, search across extracted text |
| 06 | **AI Assistant** | Answers about your tasks, money, career, documents and habits — with the records it used cited under every reply |

Plus a dashboard that pulls all six together, and a settings page with data export and account deletion.

---

## Stack

- **Frontend** — React 18, React Router 6, Vite 5. Hand-written CSS design system (no UI library, no chart library).
- **Backend** — Node.js, Express 4, Mongoose 8, MongoDB.
- **Auth** — JWT access token held in memory + refresh token in an `httpOnly` cookie. Passwords hashed with bcrypt.
- **AI** — a deterministic rules engine that works with **zero API key**. An OpenAI-compatible LLM is an optional overlay.

### 3D and motion layer

The UI is built as a physical, lit model rather than a flat sheet. `client/src/styles/depth.css` (loaded after the base design system) adds:

- **Pointer tilt** on cards, stat tiles and task rows, with a light-following highlight and a layered paper edge so surfaces read as physical objects.
- **The orrery** — the dashboard hero's CSS 3D orbital rings around a lit core, with two floating index cards at different depths and pointer parallax.
- **Transitions** — staggered 3D page entrances, a 3D modal dolly, button light sweeps, checkbox pop and hover lifts.

The tilt is disabled automatically on touch devices and under `prefers-reduced-motion`.

---

## Requirements

- Node.js 18+ (built and tested on 22.15)
- MongoDB running locally on `mongodb://127.0.0.1:27017`
  (or any MongoDB URI — see `server/.env`)

---

## Running it

```bash
# 1. install
cd server && npm install
cd ../client && npm install

# 2. configure the API
cd ../server
cp .env.example .env      # then edit JWT secrets if you like the defaults are fine for local use

# 3. seed demo data
npm run seed

# 4. start the API (terminal 1)
npm run dev               # http://localhost:4000

# 5. start the frontend (terminal 2)
cd ../client
npm run dev               # http://localhost:5173
```

Open **http://localhost:5173** and create an account, or sign in with one you've registered.

The seeded demo account works immediately (no registration needed):

| Email | Password |
|-------|----------|
| `demo@lifeos.app` | `lifeos123` |

If the database is empty, run `npm run seed` from the project root first.

To create a starter account from the terminal:

```bash
cd server
node src/register.js your@email.com "Your Name" "your-password"
```

The frontend proxies `/api` to `http://localhost:4000`, so the browser only ever talks to port 5173.

### One-command start

From the project root:

```bash
npm install      # installs the root helper only
npm start        # runs API + client together
```

---

## Configuration

`server/.env`:

| Variable | Purpose |
|----------|---------|
| `PORT` | API port (default `4000`) |
| `MONGODB_URI` | Mongo connection string (default `mongodb://127.0.0.1:27017/lifeos`) |
| `JWT_SECRET` / `JWT_REFRESH_SECRET` | Token signing keys — **change these for anything beyond local use** |
| `OPENAI_API_KEY` | Optional. Leave blank to use the built-in engine. |
| `OPENAI_BASE_URL` / `OPENAI_MODEL` | Optional. Point at any OpenAI-compatible endpoint. |

Nothing secret is ever sent to the browser. `JWT_SECRET` exists only on the server.

---

## How the AI assistant is kept honest

The brief for this project was explicit that AI must use **only data the user has authorised**. That constraint is enforced in code, not just documented:

1. **Consent gate** — `POST /api/assistant/message` refuses unless the user has `aiConsent` enabled.
2. **Minimal context** — `server/src/services/context.js` assembles a narrow slice: open tasks, upcoming events, this week's transactions, active applications, recent documents, habits and budgets. Nothing else is ever eligible to leave the server.
3. **Action gate** — the assistant may *suggest* a write, but `POST /api/assistant/action` returns `202 pendingConfirmation` until the user confirms. It cannot create, edit or delete anything on its own.
4. **Citations** — every reply carries the records it used, so answers can be checked against the source.
5. **Graceful degradation** — with no API key configured, the rules engine answers everything locally; the LLM path is optional.

---

## Project layout

```
LifeOs/
├─ client/                       React frontend
│  ├─ src/
│  │  ├─ api/client.js           fetch wrapper, in-memory token, single-flight refresh
│  │  ├─ components/             AppShell, Icon, ui primitives
│  │  ├─ context/                Auth, Toast
│  │  ├─ hooks/                  useFetch, useTheme
│  │  ├─ lib/format.js           ₹ formatting, date keys, palettes
│  │  ├─ pages/                  Dashboard, Planner, Habits, Money, Career, Vault, Assistant, Settings, Login, Register
│  │  └─ styles/index.css        the base design system
│  │     └─ depth.css            3D depth, lighting and motion layer
│  └─ vite.config.js             dev server + /api proxy
│
├─ server/                       Express API
│  ├─ src/
│  │  ├─ config/                 env, db
│  │  ├─ middleware/             auth, validation, error handling
│  │  ├─ models/                 User, Planner, Finance, Career, Documents, Habits, Assistant
│  │  ├─ modules/                one router per module + dashboard aggregation
│  │  ├─ services/               context builder, LLM adapter
│  │  ├─ utils/                  tokens, dates, http errors
│  │  ├─ app.js / server.js
│  │  └─ seed.js                 demo data
│  └─ uploads/                   stored files (git-ignored)
│
└─ LifeOS_Project_Description_Node_Express.pdf
```

---

## API surface

All routes are under `/api`. Everything except auth and health requires `Authorization: Bearer <token>`.

```
POST   /auth/register            POST /auth/login       POST /auth/refresh
POST   /auth/logout              GET  /auth/me          PATCH /auth/me
GET    /auth/export              DELETE /auth/account

GET    /tasks  /tasks/:id        POST /tasks            PUT  /tasks/:id
PATCH  /tasks/:id/toggle         DELETE /tasks/:id
GET/POST /categories             GET/POST/PUT/DELETE /events
GET    /reminders

GET    /transactions             POST /transactions     PUT/DELETE /transactions/:id
GET    /budgets  PUT /budgets/:id
GET    /finance/reports/monthly    GET /finance/reports/week
POST   /transactions/import      (CSV, with preview mode)

GET    /applications             POST /applications     PUT/DELETE /applications/:id
GET    /interviews               POST /interviews
GET    /practice                 POST /practice

GET    /documents                POST /documents        GET /documents/:id/download
PUT/DELETE /documents/:id

GET    /habits                   POST /habits           PUT/DELETE /habits/:id
POST   /habits/:id/log           DELETE /habits/:id/log

GET    /assistant/conversations  GET  /assistant/conversations/:id
POST   /assistant/message        POST /assistant/action
GET    /assistant/sources

GET    /dashboard/summary        GET  /dashboard/activity
GET    /health
```

---

## Security notes

- Every query is scoped to `req.userId` taken from the verified token — never from the request body or params. A second account is verified to see zero of the first account's records, and cross-user reads/writes return `404`.
- Auth endpoints are rate-limited (30 requests / 10 min); the assistant is limited to 20 requests / min.
- Uploads use a MIME allowlist and UUID filenames on disk; `.exe` and other types are rejected.
- Request bodies are validated with Joi and unknown fields are stripped.
- Access tokens live in memory only (never `localStorage`), so XSS cannot lift a long-lived credential. Refresh tokens are `httpOnly`.

---

## Notes and limits

- Bank, email and calendar integrations are deliberately **not** included — the specification flags them as requiring supported APIs, user consent and additional security work.
- OCR of scanned documents is not implemented; text search covers typed text, filenames and tags.
- Reminders are stored and surfaced in the UI; there is no push-notification delivery channel.
- Change the JWT secrets before exposing this publicly, and serve over HTTPS with `NODE_ENV=production`.

---

## Deployment

The Express server can serve the built client itself, so the whole app deploys
as **one service** — no separate static host, no CORS setup, and the browser's
relative `/api` calls just work.

#### Permanent hosting (Render, free tier)

The repo ships a `render.yaml` blueprint, so this is the whole setup:

1. Push to `main` (already public: `github.com/mathurnitin274/LifeoS`).
2. In Render: **New → Blueprint**, pick the `LifeoS` repo, apply.
3. Set `MONGODB_URI` to a **MongoDB Atlas** free-tier connection string
   (allow `0.0.0.0/0` in Atlas *Network Access*), and set `CLIENT_ORIGIN`
   to the Render URL once your service name is known.
4. One-time seed of the demo account:
   `MONGODB_URI="<atlas-uri>" npm run seed`.

Render builds with `npm run install:all && npm run build` and starts with
`npm --prefix server start`; `/api/health` is the health check. `JWT_SECRET`
and `JWT_REFRESH_SECRET` are generated per service by the blueprint.

A `Dockerfile` is included for any other container host (Fly.io, Railway,
a VPS). Uploaded documents live in `server/uploads` — attach a persistent
volume there so they survive redeploys.

#### Storing uploads

The free-tier filesystem is ephemeral. Documents uploaded through the vault
will be lost on redeploy unless `server/uploads` is on a mounted disk.

### Build and run in production

```bash
npm run install:all
npm run build                     # builds client/dist
cd server && NODE_ENV=production npm start
```

The server then serves `client/dist` at `/` (with SPA fallback for deep links
like `/planner`) and the API at `/api`.

### Environment

| Variable | Required | Notes |
|----------|----------|-------|
| `MONGODB_URI` | yes | e.g. a MongoDB Atlas connection string in the cloud |
| `JWT_SECRET` | yes | **change from the default** |
| `JWT_REFRESH_SECRET` | yes | **change from the default** |
| `CLIENT_ORIGIN` | split deploys only | only needed when the client is on a different origin |
| `COOKIE_SAMESITE` | no | defaults to `lax`; use `none` for split-origin deploys |
| `COOKIE_SECURE` | no | defaults to `true` when `NODE_ENV=production` |
| `OPENAI_API_KEY` | no | assistant falls back to the built-in rules engine when empty |

### Hosting options

Any host that runs a Node process with an outbound MongoDB connection works —
Render, Railway, Fly.io, or a VPS. Point the start command at
`server/src/server.js` after running `npm run build`, and set the variables
above. Because assets are served by Express, **no** `public` output directory
needs configuring.

For a database, use MongoDB Atlas (the free tier is enough) and put its URI in
`MONGODB_URI`.

### Quick public link without a host

```bash
cd server && NODE_ENV=production PORT=4100 node src/server.js
cloudflared tunnel --url http://localhost:4100
```

Cloudflare prints a `https://<random>.trycloudflare.com` URL that stays live
while the tunnel runs. This is how the demo link above is served. The URL is
ephemeral — for a permanent address, deploy to a host or use a named tunnel.
