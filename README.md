# DevPrep Hub

A personal **developer interview preparation portal**: 13 technology modules, 400+ questions with short/detailed answers,
syntax-highlighted code, outputs, tags, progress tracking, quick-revision flash-cards, random interview mode, CSV import/export
and an admin panel. Normal visitors can only read; everything that changes content is admin-only and enforced on the backend.

**Stack:** React 19 · TypeScript · Tailwind CSS v4 · Vite · TanStack Query · Node.js · Express 5 · PostgreSQL

```
devprep-hub/
├─ client/                 React + TS + Tailwind SPA
│  └─ src/{components,pages,state,lib}
├─ server/                 Express REST API
│  ├─ db/schema.sql        database schema
│  ├─ db/seed/             modules + 417 sample questions (JSON)
│  ├─ scripts/             migrate, seed, embedded-db (dev PostgreSQL)
│  └─ src/{routes,...}
├─ docker-compose.yml      PostgreSQL for local dev
└─ package.json            root scripts (dev / build / start)
```

## Quick start

Requirements: **Node.js 20+** and a **PostgreSQL 14+** database (Docker, a local install, or the zero-install option below).

```bash
# 1. install everything
npm run install:all

# 2. start PostgreSQL - choose ONE:
docker compose up -d                 # Docker (database "devprep")
#   ...or use your own server and put its URL in server/.env
#   ...or no Docker / no install, in a separate terminal:  npm run db:embedded

# 3. configure the API
cp server/.env.example server/.env   # Windows PowerShell: Copy-Item server\.env.example server\.env
#    edit DATABASE_URL, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD

# 4. create tables + load sample data + create the admin user
npm run db:setup

# 5. run API (http://localhost:4000) and web app (http://localhost:5173)
npm run dev
```

Open **http://localhost:5173**. Click **Admin sign in** and use `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `server/.env`
(defaults from `.env.example`: `admin@devprep.local` / `Admin@12345` - **change these**).

### Using the zero-install database (`npm run db:embedded`)
Runs [PGlite](https://pglite.dev) (real PostgreSQL compiled to WebAssembly) behind the normal Postgres wire protocol on port 5432, storing
data in `server/.pgdata`. Use it with
`DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/postgres` and `DB_POOL_MAX=1` in `server/.env`
(it serves one connection at a time). It is meant for local development only; use a real PostgreSQL server for anything else.

### Production
```bash
npm run build                          # builds client/dist and server/dist
NODE_ENV=production JWT_SECRET=<long random> DATABASE_URL=... COOKIE_SECURE=true npm start
```
The Express server serves the built React app and the API from a single origin on `PORT` (default 4000).
`JWT_SECRET` is mandatory in production; set `COOKIE_SECURE=true` when behind HTTPS.

## Features

| Area | What you get |
|---|---|
| **Technology tabs** | JavaScript, React.js, Vue.js, TypeScript, HTML & CSS, Tailwind CSS, Node.js, Express.js, Laravel / PHP, SQL / PostgreSQL, System Design, Git & CI/CD, AWS / Azure. Admin can add / edit / delete modules (name, colour, icon, description). Deleting a module can move its questions elsewhere. |
| **Questions** | Accordion cards with short answer, detailed answer (mini-markdown: lists, `inline code`, **bold**, fenced code), category, difficulty (Beginner/Intermediate/Advanced), importance (High/Medium/Low), highlighted code, practical output and tags. |
| **Admin** | Secure login; add / edit / delete questions; **move** one or many questions between modules; manage modules; CSV import. Admin controls are not rendered for visitors, and every write endpoint returns 401/403 without an admin session. |
| **Reusable form** | One `QuestionForm` for add + edit: module dropdown, question, short/detailed answer, category (autocomplete), difficulty, importance, code (+ language), output, tag chips. The question is saved under the selected module. |
| **Study tools** | Global search (title, answers, code, tags - `/` or `Ctrl+K` to focus) · filters by technology, difficulty, importance, category and status · bookmarks · completed marks · random interview (with timer) · quick-revision flash-cards (keyboard: ← → Space b c) · previous / next navigation inside the open list · module-wise progress. |
| **Dashboard** | Totals (questions, completed, bookmarks, remaining), per-module progress, progress by difficulty, "continue where you left off". |
| **CSV** | Export everything or one module; import with duplicate handling (skip / update), per-row error report, automatic creation of unknown modules, CSV-injection safe. |
| **UI** | Notion / Linear-inspired layout, sidebar with modules, light + dark mode (remembers your choice), responsive drawer navigation, accessible controls (labels, ARIA, focus rings, reduced-motion). |

## Sample data
`server/db/seed` holds the starter content, loaded by `npm run db:setup` (safe to re-run; existing questions are skipped):

* `questions.pdf.json` - the **368 questions** extracted from your three PDF answer sheets (JavaScript, React/frontend, backend & senior).
  Module, category, difficulty, importance and tags were derived automatically (headings + keyword rules), so skim and adjust anything you disagree with in the admin UI.
* `questions.custom.json` - 50 hand-written questions with code and output, covering topics the PDFs did not (Vue, Tailwind, Laravel/PHP, Node internals, SQL practice, TypeScript, Docker/CI, AWS/Azure…) plus notes from your `interivew.txt`.
* `modules.json` - the 13 technology modules.

To reset the admin password: `npm --prefix server run db:seed -- --reset-admin`.

## Database schema (`server/db/schema.sql`)

| Table | Purpose |
|---|---|
| `users` | admin accounts (`email`, bcrypt `password_hash`, `role`) |
| `modules` | technology tabs (`name`, `slug`, `icon`, `color`, `description`, `position`) |
| `questions` | `module_id → modules (ON DELETE CASCADE)`, `title`, `short_answer`, `detailed_answer`, `category`, `difficulty`, `importance`, `code_example`, `code_language`, `output`, `tags text[]`, `position` - with CHECK constraints on difficulty/importance and a GIN index on tags |
| `progress` | bookmarks + completion per anonymous browser id (`client_id`, `question_id`, `bookmarked`, `completed`) |

Bookmarks and completion are stored in PostgreSQL but keyed by a random id kept in your browser's localStorage (there are no visitor accounts).
Clearing site data starts you with fresh progress.

## REST API

All routes are under `/api`. Writes need the `X-Requested-With: devprep` header (CSRF guard) and, where marked, an admin session cookie.

| Method & path | Access | Description |
|---|---|---|
| `POST /auth/login` · `POST /auth/logout` · `GET /auth/me` | public | session via HttpOnly cookie |
| `GET /modules` | public | modules with question counts |
| `POST /modules` · `PUT /modules/:id` · `DELETE /modules/:id[?moveTo=id]` | **admin** | manage modules |
| `GET /questions?module=&q=&difficulty=&importance=&category=&tag=&ids=&limit=&offset=` | public | list / search / filter (comma-separate multiple values) |
| `GET /questions/random?count=&module=&difficulty=` | public | random questions |
| `GET /questions/:id` | public | one question |
| `POST /questions` · `PUT /questions/:id` · `DELETE /questions/:id` | **admin** | CRUD |
| `POST /questions/move` `{ids, moduleId}` | **admin** | move between modules |
| `GET /categories?module=` · `GET /stats` | public | filter options, dashboard numbers |
| `GET/PUT/DELETE /progress` | per browser (`X-Client-Id`) | bookmarks & completion |
| `GET /export/csv[?module=]` | public | CSV download |
| `POST /import/csv` `{csv, duplicates}` | **admin** | CSV import |

## Security notes
* Passwords hashed with bcrypt (cost 12); constant-time-ish login (dummy hash for unknown e-mails); login rate-limited to 10 attempts / 15 min / IP.
* JWT (8 h) stored in an **HttpOnly, SameSite=Strict** cookie (+`Secure` when `COOKIE_SECURE=true`) - not readable by JavaScript.
* Authorisation is enforced by the `requireAdmin` middleware on every write route; the UI hiding admin controls is only cosmetic.
* CSRF: custom-header requirement on all non-GET requests on top of SameSite=Strict.
* Input validated with zod; all SQL is parameterised; search wildcards are escaped; helmet security headers; JSON body limit 6 MB.
* Rendering never injects raw HTML from questions (a tiny markdown renderer builds React elements; highlight.js output is escaped).
* CSV export neutralises spreadsheet formulas.

## CSV format
```
module,question,short_answer,detailed_answer,category,difficulty,importance,code_example,code_language,output,tags
JavaScript,"What is a closure?","A function that remembers its outer scope.","Longer text…",Functions,Intermediate,High,"function f(){}",javascript,,closures|scope
```
`module` may be a name or slug (unknown names create a module). `tags` are separated by `|`. Download a template from the Import / Export page.

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | API (tsx watch) + Vite dev server with `/api` proxy |
| `npm run db:setup` | run migrations + seed data + create admin |
| `npm run db:embedded` | zero-install PostgreSQL for development |
| `npm run build` / `npm start` | production build / serve API + client |
| `npm run typecheck` | type-check server and client |
