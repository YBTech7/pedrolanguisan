# PPLA Production Deployment Guide

## 1. Prerequisites

- **Node.js**: `v22.x` LTS or newer (required for built-in `node:sqlite` in local/self-contained deployments and modern Web Crypto).
- **Database**:
  - Self-contained single-node deployment: persistent volume mounted at `./data/ppla.sqlite` (configured via `PPLA_SQLITE_PATH`).
  - Managed PostgreSQL / Supabase deployment: PostgreSQL 15+ instance initialized with `/db/migrations/001_initial_schema.sql` and `/db/migrations/002_rls_policies.sql`.
- **HTTPS Reverse Proxy**: Terminate TLS 1.2/1.3 in front of port `3000` (Express trusts first proxy via `app.set('trust proxy', 1)`).

---

## 2. Environment Variables

Copy `.env.example` to your platform's secret manager (never commit `.env` to Git):

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `APP_URL` | Recommended | Public HTTPS origin of the PPLA platform. |
| `PORT` | Optional (`3000`) | HTTP listen port for `server.ts`. |
| `NODE_ENV` | Production (`production`) | Serves pre-built static assets from `/dist` instead of Vite dev middleware. |
| `PPLA_SQLITE_PATH` | Optional | Absolute path to persistent SQLite file (default `./data/ppla.sqlite`). |
| `PPLA_SESSION_SECRET` | Recommended | High-entropy server secret for token/crypto hardening. |
| `PPLA_ADMIN_PASSCODE` | Optional | If set, allows authorized re-commissioning via `/api/auth/bootstrap` even after the first user exists; leave unset to permanently lock bootstrap after first run. |
| `DATABASE_URL` / `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Managed Postgres only | Connection settings for external PostgreSQL/Supabase migration. |
| `RESEND_API_KEY` & `PPLA_EMAIL_FROM` | Production email | Enables live transactional email delivery via Resend API. |
| `PPLA_PAYMENT_GATEWAY_PROVIDER` & `PPLA_PAYMENT_GATEWAY_SECRET` | Only after bank approval | Unlocks live payment gateway capability after Board authorization. |

---

## 3. Build, Test & Run Procedure

```bash
# Install production + build dependencies
npm ci

# Run automated verification suite before release
npm test

# Type-check and build optimized client bundle into /dist
npm run lint
npm run build

# Start production Express server on port 3000
NODE_ENV=production npm start
```

---

## 4. PostgreSQL / Supabase Migration Steps

When migrating to managed PostgreSQL / Supabase:

```bash
psql "$DATABASE_URL" -f db/migrations/001_initial_schema.sql
psql "$DATABASE_URL" -f db/migrations/002_rls_policies.sql
```

Verify that Row-Level Security (`RLS`) is active on all sensitive tables (`users`, `user_profiles`, `membership_applications`, `members`, `ancestors`, `living_person_consents`, `heritage_records`, `expenses`, `disbursements`, `ballots`, `audit_logs`) before exposing any direct database client.

---

## 5. Backup & Recovery Operations

1. **Application Snapshot Export**: Authorized officers (`system:configure` or `audit:view`) can export an integrity-checked JSON institutional snapshot via `GET /api/admin/backup/export` (runs `PRAGMA integrity_check` automatically).
2. **Database File Backup**: Schedule encrypted daily backups of `./data/ppla.sqlite` (using SQLite online backup or WAL-safe snapshots) or automated PITR snapshots on managed PostgreSQL.
3. **Recovery Drill**: Periodically restore a backup into a staging environment and run `npm test` + `GET /api/health` to verify data integrity.
