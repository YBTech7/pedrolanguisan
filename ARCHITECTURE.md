# PPLA System Architecture

## 1. High-Level Topology

The PPLA Institutional Platform is built as a modular full-stack TypeScript application serving a unified React Single-Page Application (Public Website + 6 Authenticated Enterprise Portals) backed by an Express REST API and a normalized relational SQL database.

```
+------------------------------------------------------------------------------+
|                       Client Browser (React 19 + Tailwind v4)                |
|  +---------------------------+    +---------------------------------------+  |
|  | Public Website (21 Pages) |    | Authenticated Workspace (6 Portals)   |  |
|  | - Editorial Heritage UI   |    | - Membership   - Genealogy & Archive  |  |
|  | - Live Public Overview    |    | - Governance   - Elections            |  |
|  | - Contact & Privacy       |    | - Finance      - Community & Exec Adm |  |
|  +-------------+-------------+    +-------------------+-------------------+  |
|                |  In-memory Bearer Session Token      |                      |
+----------------+--------------------------------------+----------------------+
                 |            HTTPS / JSON (/api/*)     |
+----------------v--------------------------------------v----------------------+
|                    Express Institutional API Server (server.ts)              |
|  - Security Headers & Rate Limiting     - Optional & Required Auth Middleware|
|  - 17-Role / 24-Permission RBAC Guard   - Parameterized SQL Queries          |
|  - Dual-Auth Financial Enforcement      - Part 8 Secret-Ballot Gate          |
|  - RA 10173 Living-Person Privacy Mask  - Immutable Audit & Security Logging |
+----+----------------------------------+---------------------------------+----+
     |                                  |                                 |
     v                                  v                                 v
+-------------------------+  +----------------------+  +-----------------------+
| Relational SQL Engine   |  | Email Adapter        |  | Payment Gateway Gate  |
| - Local: node:sqlite    |  | - Resend API (when   |  | - Disabled by default |
|   (WAL + Foreign Keys)  |  |   RESEND_API_KEY set)|  | - Requires server env |
| - Production DDL:       |  | - Logged honestly in |  |   banking credentials |
|   db/migrations/*.sql   |  |   email_logs table   |  |                       |
+-------------------------+  +----------------------+  +-----------------------+
```

---

## 2. Repository Structure

| Path | Responsibility |
| :--- | :--- |
| `/server.ts` | Express application factory (`createApp()`), CSP/HSTS/security headers, strict `PPLA_ALLOWED_ORIGINS` CORS allowlist, `/api/health` & `/api/ready` readiness probes, centralized JSON error handler, graceful shutdown, and Vite dev middleware / static production serving on port `3000`. |
| `/src/server/database.ts` | Unified database abstraction layer providing `withTransaction()` (`BEGIN IMMEDIATE` + savepoints), race-free `nextInstitutionalSequence()`, integer centavo arithmetic (`toCentavos`/`fromCentavos`/`sumMoney`/`subtractMoney`), `idempotency_keys` store, `getDatabaseHealth()` (SQLite integrity + live `pg.Pool` probe when `DATABASE_URL` is configured), and graceful pool shutdown. |
| `/src/server/db.ts` | Relational SQLite engine (`node:sqlite` `DatabaseSync`), schema initialization for all 65+ tables (including `schema_migrations`, `institutional_sequences`, `rate_limits`, `idempotency_keys`, `mfa_recovery_codes`, `backup_artifacts`), and authoritative reference catalog seeding (17 roles, separated backup permissions, 9 committees, 5 archive categories, Bylaws settings). |
| `/src/server/security.ts` | `scrypt` password hashing, AES-256-GCM encryption for MFA secrets & custodian backups, RFC 6238 TOTP + single-use recovery codes, HMAC-SHA256 Bearer sessions with rotation/revocation, DB-backed sliding-window rate limiting + brute-force lockout, verified-email enforcement, RBAC `requirePermission()` guard, `audit_logs`, and `security_events`. |
| `/src/server/integrations.ts` | 5-state environment-aware integration diagnostics (`CONFIGURED`, `CONNECTED`, `OPERATIONAL`, `FAILED`, `NOT CONFIGURED`), institutional HTML email templates, exponential retry, and `dedupe_key` duplicate-send suppression. |
| `/src/server/routes/*.ts` | Modular REST routers: `authAndPublic.ts`, `membership.ts`, `genealogyAndHeritage.ts`, `governanceAndElections.ts`, `financeCommunityAdmin.ts`. |
| `/db/migrations/` | Reconciled production PostgreSQL DDL (`001_initial_schema.sql`), Row-Level Security policies (`002_rls_policies.sql`), and security/atomicity/sequence migration (`003_security_atomicity_and_sequences.sql`). |
| `/src/lib/api.ts` | Resilient typed client API wrapper (`VITE_API_BASE_URL`, 15s timeout + `AbortSignal`, safe `GET` retries, `Idempotency-Key`, global `401` session expiry hook, authenticated file downloads) keeping the Bearer token strictly in memory. |
| `/src/App.tsx` | Application shell with `React.lazy` + `Suspense` route-based code splitting across all 6 institutional portals. |
| `/src/pages/PublicSite.tsx` | All 21 official public institutional pages, 3-zone header, and institutional footer. |
| `/src/portals/*.tsx` | Six operational enterprise portals (`MembershipPortal`, `GenealogyHeritagePortal`, `GovernanceElectionsPortal`, `FinancePortal`, `CommunityPortal`, `ExecutiveAdminPortal`). |
| `/tests/ppla.test.ts` | 18-scenario automated functional, concurrency, privacy, and security verification suite executed via `npm test`. |
| `/.github/workflows/ci-cd.yml` | Automated CI/CD pipeline running lockfile-consistent install, typecheck, SQL migration checks, `npm test`, `bun audit`, production build artifact upload, and environment-gated deploy/readiness verification. |

---

## 3. Core Architectural Invariants

1. **Authoritative Data Policy**: Zero fabricated trustees, officers, members, ancestors, or financial balances are seeded. All dashboard counts and financial statements are calculated live from SQL aggregates.
2. **Non-Incorporated Representation**: `incorporation_status` defaults to `PRE_INCORPORATION_PENDING_VERIFICATION` until the Board records a verified SEC Certificate of Incorporation.
3. **Strict Technical vs. Governance Separation**: The `SYSTEM_ADMINISTRATOR` role is excluded from private member PII, financial approvals, membership decisions, and voting, and cannot self-escalate into governance roles.
4. **Honest Integration Boundary**: External services (Resend email, payment gateway, hosted PostgreSQL) are never mocked as "sent" or "settled". Delivery/integration states are persisted transparently in `email_logs` and exposed via `/api/admin/settings`.
