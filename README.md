# ZORQEN

A production-ready project management platform: projects, tasks, assignment,
collaboration, automations, and analytics.

ZORQEN is an npm-workspaces monorepo with a Next.js 15 frontend, an Express +
Socket.IO API, and a Prisma data layer that runs on SQLite in development and
PostgreSQL in production.

---

## Features

- **Organizations & members** — workspaces, roles (admin / manager / member),
  invitations, and per-organization settings.
- **Projects** — statuses, ownership, members, and project-level views.
- **Tasks** — board and list views, drag-and-drop ordering, assignees,
  priorities, labels, custom fields, recurring tasks, and attachments.
- **Collaboration** — comments, mentions, a notification inbox, and shareable
  read-only project links.
- **Realtime** — live updates over Socket.IO with presence.
- **Analytics** — workload, throughput, and deadline dashboards.
- **Automations & integrations** — rule-based automations, outbound webhooks,
  and personal API tokens.
- **Auth** — JWT access/refresh tokens in httpOnly cookies, optional 2FA (TOTP),
  optional Google/OIDC login, and password reset.
- **Background jobs** — due-date reminders, housekeeping, and recurrence via
  `node-cron`.

---

## Tech stack

| Layer    | Technology                                                                |
| -------- | ------------------------------------------------------------------------- |
| Frontend | Next.js 15 (App Router), React 19, TanStack Query, Tailwind CSS, Recharts |
| API      | Express 4, Socket.IO, Zod, Pino, node-cron                                |
| Data     | Prisma 6 — SQLite (dev/tests) or PostgreSQL (prod)                        |
| Auth     | JWT + bcryptjs, TOTP 2FA, Google/OIDC                                     |
| Tooling  | TypeScript, ESLint, Prettier, Husky, lint-staged, Vitest, Supertest       |

---

## Repository layout

```
apps/
  api/                 Express + Socket.IO API
    prisma/            Schema, migrations, seed
    src/
      routes/          HTTP surface (auth, projects, tasks, analytics, …)
      services/        Domain logic
      realtime/        Socket.IO gateway
      jobs/            Cron jobs
      config/          Environment validation
  web/                 Next.js frontend
    app/               Routes (auth, dashboard, workspaces, projects, settings)
    lib/               API client, session helpers
scripts/               Build, smoke-test, and database helpers
DEPLOYMENT.md          Free deployment guide (Vercel + Render + Neon)
```

The browser only calls the web origin (`/api/v1`, `/realtime`). Next.js proxies
those paths to the API, which keeps session cookies first-party.

---

## Prerequisites

- Node.js **20.11+** (Node 22 recommended)
- npm 10+

No database server is required for local development — SQLite is the default.

---

## Getting started

```bash
# 1. Install dependencies (workspaces)
npm install

# 2. Create local env files
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

# 3. Create the SQLite database and Prisma client
npm run db:sqlite

# 4. Optional: load demo data
npm run db:seed

# 5. Run the API and web app together
npm run dev
```

- Web: <http://localhost:3000>
- API: <http://localhost:4000>
- Health: <http://localhost:4000/api/health>
- API docs: <http://localhost:4000/api/docs>

### Demo accounts

After `npm run db:seed`, all demo users share the password `Passw0rd!`:

| Email                 | Role    |
| --------------------- | ------- |
| `ada@zorqen.local`    | admin   |
| `simon@zorqen.local`  | manager |
| `priya@zorqen.local`  | manager |
| `marcus@zorqen.local` | member  |

> Development secrets in `.env.example` are intentionally insecure. Replace
> `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `APP_ENCRYPTION_KEY` for any
> shared or deployed environment; the API refuses to start in production with
> the dev JWT secrets.

---

## Environment variables

### API (`apps/api/.env`)

| Variable                                    | Purpose                                                       |
| ------------------------------------------- | ------------------------------------------------------------- |
| `PORT`, `HOST`                              | Listen address (default `4000`, `0.0.0.0`)                    |
| `DATABASE_URL`                              | `file:./dev.db` for SQLite, or a PostgreSQL connection string |
| `JWT_ACCESS_SECRET`                         | Access-token signing key (`openssl rand -hex 32`)             |
| `JWT_REFRESH_SECRET`                        | Refresh-token signing key                                     |
| `WEB_URL`                                   | Frontend URL used for redirects and links                     |
| `CORS_ORIGINS`                              | Comma-separated origins allowed to call the API directly      |
| `COOKIE_SECURE`, `COOKIE_DOMAIN`            | Cookie hardening for production                               |
| `STORAGE_DRIVER`, `UPLOAD_DIR`              | Upload backend (`local` only today) and directory             |
| `MAIL_DRIVER`                               | `console` (logs emails) or `smtp`                             |
| `CRON_ENABLED`                              | Set `false` on replicas that must not run background jobs     |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional Google login                                         |
| `REDIS_URL`                                 | Optional Redis adapter for multi-instance Socket.IO           |

### Web (`apps/web/.env`)

| Variable                   | Purpose                                                      |
| -------------------------- | ------------------------------------------------------------ |
| `NEXT_PUBLIC_API_PREFIX`   | Browser API path, default `/api/v1`                          |
| `API_SERVER_URL`           | API origin used by the Next.js proxy and server components   |
| `NEXT_PUBLIC_REALTIME_URL` | Optional absolute socket URL; leave empty to use `/realtime` |

---

## Scripts

| Command               | Description                                 |
| --------------------- | ------------------------------------------- |
| `npm run dev`         | Run API and web together                    |
| `npm run build`       | Build the API, then the web app             |
| `npm start`           | Start the built API                         |
| `npm test`            | Run the API test suite (Vitest)             |
| `npm run typecheck`   | Type-check every workspace                  |
| `npm run lint`        | Lint the repository                         |
| `npm run smoke`       | API smoke test against a running server     |
| `npm run smoke:web`   | Web smoke test                              |
| `npm run db:sqlite`   | Switch Prisma to SQLite and push the schema |
| `npm run db:postgres` | Switch Prisma to PostgreSQL                 |
| `npm run db:migrate`  | Run `prisma migrate dev`                    |
| `npm run db:deploy`   | Run `prisma migrate deploy`                 |
| `npm run db:seed`     | Seed demo data                              |
| `npm run db:generate` | Regenerate the Prisma client                |

`npm run db:sqlite` / `db:postgres` rewrite the Prisma datasource provider via
`scripts/use-db.mjs`. Run `db:generate` after switching providers.

---

## Testing

```bash
npm test               # full API suite
npm run test:watch     # watch mode
npm run typecheck      # all workspaces
npm run lint
```

The suite uses Vitest + Supertest against an isolated test database.

---

## Deployment

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for a free-tier setup:

- **Vercel** (Hobby) — Next.js frontend
- **Render** (free web service) — Express API, Socket.IO, and cron
- **Neon** (free) — PostgreSQL

`render.yaml` and `scripts/render-build.sh` automate the Render build: switch
Prisma to PostgreSQL, generate the client, compile the API, then `prisma db push`.

Free-tier caveats: Render services sleep when idle, uploads are ephemeral, and
realtime requires a shared custom domain for cookies.

---

## License

MIT
