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
| `VITE_API_BASE_URL` | Optional (`/api`) | Optional external API base URL when serving frontend and API on separate origins. |
| `PPLA_ALLOWED_ORIGINS` | Cross-origin prod | Comma-separated allowlist of permitted browser origins for `/api/*` CORS. |
| `PORT` | Optional (`3000`) | HTTP listen port for `server.ts`. |
| `NODE_ENV` | Production (`production`) | Serves pre-built static assets from `/dist` and enforces strict production checks. |
| `PPLA_SQLITE_PATH` | Optional | Absolute path to persistent SQLite file (default `./data/ppla.sqlite`). |
| `PPLA_SESSION_SECRET` | Required in prod | High-entropy server secret (min. 24 chars) for session HMAC & MFA secret encryption. |
| `PPLA_BACKUP_ENCRYPTION_KEY` | Required for full backups | High-entropy key (min. 24 chars) for AES-256-GCM encrypted full custodian backups. |
| `PPLA_ADMIN_PASSCODE` | Required in prod | Passcode (min. 12 chars) authorizing one-time initial commissioning before database locks permanently once first user exists. |
| `PPLA_ENFORCE_OFFICER_MFA` | Optional (`false`) | Set to `true` after officer MFA enrollment to require MFA on privileged officer sign-ins. |
| `DATABASE_URL` / `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Managed Postgres only | Connection settings for external PostgreSQL/Supabase migration and live `/api/ready` checks. |
| `RESEND_API_KEY` & `PPLA_EMAIL_FROM` | Production email | Enables live transactional email delivery via Resend API with retry & deduplication. |
| `PPLA_PAYMENT_GATEWAY_PROVIDER` & `PPLA_PAYMENT_GATEWAY_SECRET` | Only after bank approval | Unlocks live payment gateway capability after Board authorization. |

---

## 3. Build, Test & Run Procedure

```bash
# Install dependencies matching repository bun.lock
bun install --frozen-lockfile

# Run automated 18-scenario verification & security suite
npm test

# Type-check and build optimized code-split client bundle into /dist
npm run lint
npm run build

# Start production Express server on port 3000
NODE_ENV=production npm start
```

---

## 4. PostgreSQL / Supabase Migration Steps

When migrating to managed PostgreSQL / Supabase, apply all three reconciled migrations in order:

```bash
psql "$DATABASE_URL" -f db/migrations/001_initial_schema.sql
psql "$DATABASE_URL" -f db/migrations/002_rls_policies.sql
psql "$DATABASE_URL" -f db/migrations/003_security_atomicity_and_sequences.sql
```

Verify that Row-Level Security (`RLS`) is active on all sensitive tables (`users`, `user_profiles`, `membership_applications`, `members`, `ancestors`, `living_person_consents`, `heritage_records`, `expenses`, `disbursements`, `ballots`, `audit_logs`, `mfa_recovery_codes`, `backup_artifacts`, `idempotency_keys`) and verify `/api/ready` returns `200 OK` with `postgresConnected: true`.

---

## 5. Backup & Recovery Operations

1. **Privacy-Sanitized Export**: Authorized Data Custodians holding `backup:export_sanitized` (President, Data Protection Officer, or Audit Committee — strictly denied to pure `SYSTEM_ADMINISTRATOR`) can download RA 10173-sanitized JSON snapshots via `GET /api/admin/backup/export`.
2. **AES-256-GCM Encrypted Custodian Backups**: President or Data Protection Officer (`backup:export_encrypted_full`) can create encrypted full snapshots stored with SHA-256 checksums via `POST /api/admin/backup/create` (`mode: "ENCRYPTED_FULL_CUSTODIAN"`) once `PPLA_BACKUP_ENCRYPTION_KEY` is set.
3. **Isolated Restore Verification**: Verify any backup artifact's SHA-256 checksum, AES-256-GCM decryption, row counts, and isolated `:memory:` SQLite integrity via `POST /api/admin/backup/:id/verify-restore` without touching live data.
4. **Database File Backup**: Schedule encrypted daily backups of `./data/ppla.sqlite` or automated PITR snapshots on managed PostgreSQL, and verify `/api/ready` after recovery drills.
