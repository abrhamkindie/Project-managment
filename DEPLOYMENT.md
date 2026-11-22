# Deploying ZORQEN for free: Vercel + Render + Neon

This deployment splits the monorepo:

| Piece                                       | Host   | Plan             |
| ------------------------------------------- | ------ | ---------------- |
| Next.js frontend (`apps/web`)               | Vercel | Hobby (free)     |
| Express API + Socket.IO + cron (`apps/api`) | Render | Free web service |
| PostgreSQL database                         | Neon   | Free             |

The browser talks to Vercel at `/api/v1/*`; Next.js rewrites those requests to the
Render API. Cookies therefore stay first-party on the Vercel domain.

> The API is a long-running process, so it cannot be deployed to Vercel itself.

---

## 1. Create the Neon database

1. Sign in at <https://console.neon.tech> and create a project.
2. Open **Connection Details** and copy the **direct** connection string (not the
   `-pooler` one). It looks like:
   ```
   postgresql://USER:PASSWORD@ep-xxxx.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
3. Keep this string for `DATABASE_URL` in Render.

The Render build runs `prisma db push` against this database, so no separate
migration step is needed for the first deploy.

---

## 2. Deploy the API on Render

The repository contains `render.yaml` and `scripts/render-build.sh`.

### Blueprint route (recommended)

1. In Render, choose **New > Blueprint**.
2. Connect this repository. Render reads `render.yaml`.
3. After the service is created, open its **Environment** tab and fill:
   - `DATABASE_URL` — the Neon direct connection string.
   - `WEB_URL` — your Vercel production URL, e.g. `https://zorqen.vercel.app`.
   - `CORS_ORIGINS` — the same URL, e.g. `https://zorqen.vercel.app`.
   - Optional: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `REDIS_URL`.
4. Deploy. The build switches Prisma to PostgreSQL, compiles the API, and syncs the
   schema to Neon.
5. Confirm `https://<service>.onrender.com/api/health` returns
   `{"status":"ok","database":"up"}`.

### Manual route

If you create the service by hand, use:

- Runtime: Node 22
- Root directory: repository root
- Build command: `bash scripts/render-build.sh`
- Start command: `npm start`
- Health check path: `/api/health`
- Plan: Free

Set the same environment variables listed above.

### Optional demo data

After the first deploy, run the seed locally against Neon:

```bash
DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require" \
  npm run db:seed --workspace @zorqen/api
```

Demo login: `ada@zorqen.local` / `Passw0rd!`

---

## 3. Deploy the frontend on Vercel

1. Import the repository at <https://vercel.com/import>.
2. Set **Root Directory** to `apps/web`.
3. Framework preset: **Next.js**.
4. Under **Build & Development Settings**, set **Install Command** to:
   ```bash
   npm install --include=dev
   ```
   Next.js needs TypeScript, Tailwind, and PostCSS, which live in
   `devDependencies`. Do not set `NODE_ENV=production` as a Vercel environment
   variable; Vercel sets it for the build itself, and setting it manually makes
   npm omit the dev dependencies the build needs.
5. Add these environment variables in the Vercel project:

| Variable                       | Value                                                                                        |
| ------------------------------ | -------------------------------------------------------------------------------------------- |
| `API_SERVER_URL`               | `https://<service>.onrender.com`                                                             |
| `NEXT_PUBLIC_API_PREFIX`       | `/api/v1`                                                                                    |
| `NEXT_PUBLIC_REALTIME_URL`     | leave empty, or `https://<service>.onrender.com` if using a shared custom domain (see below) |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | optional                                                                                     |

6. Deploy, then copy the production URL back into Render’s `WEB_URL` and
   `CORS_ORIGINS` and redeploy the API.

---

## 4. Authentication redirects (optional providers)

If you use Google or OIDC, add the Vercel URLs to the provider’s allowed redirect
list:

- Google: `https://<vercel-app>/api/v1/auth/google/callback`
- OIDC: depends on the issuer; the API redirects back to `WEB_URL`.

---

## Free-plan limitations

These are real constraints, not bugs:

- **Render free services sleep** after ~15 minutes of inactivity. The first request
  after sleeping is slow. Socket.IO is disconnected and `node-cron` jobs do not run
  while the service is asleep.
- **Uploads are ephemeral** on Render. The API only supports `STORAGE_DRIVER=local`,
  so attachments disappear on redeploy or restart. For durable files you would need
  to add S3/R2 support.
- **Realtime needs a shared cookie domain.** On plain `*.vercel.app` +
  `*.onrender.com`, the session cookie belongs to the Vercel domain and cannot be
  sent to the Render socket, so the realtime status stays offline. HTTP features
  work fine. To enable realtime:
  - use custom domains such as `app.example.com` (Vercel) and
    `api.example.com` (Render),
  - set `COOKIE_DOMAIN=.example.com` on Render,
  - set `NEXT_PUBLIC_REALTIME_URL=https://api.example.com` on Vercel.
- **Neon free tier** has storage/compute limits and may suspend idle databases.
  The first request after suspension can be slow.
- **`prisma db push`** is used for the first deploy. For long-lived production data,
  replace it with checked-in PostgreSQL migrations before changing the schema.

---

## Quick local check

Before deploying, verify the production build locally:

```bash
cd apps/web && npm run build
cd ../..
npm test
```
