#!/usr/bin/env bash
# Render build step for the API.
#
# The committed Prisma schema targets SQLite for local development/tests, so the
# build switches it to PostgreSQL, generates the client, compiles the API, and
# syncs the Neon database schema. For a long-lived production database, replace
# the `db push` below with checked-in PostgreSQL migrations.
set -euo pipefail

npm ci --include=dev

node scripts/use-db.mjs postgres
npm run prisma:generate --workspace @zorqen/api
npm run build --workspace @zorqen/api

npx prisma db push --schema apps/api/prisma/schema.prisma --skip-generate
