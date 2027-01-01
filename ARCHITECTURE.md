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
| `/server.ts` | Express application factory (`createApp()`), security headers, API mounting, Vite dev middleware / static production serving on port `3000`. |
| `/src/server/db.ts` | Relational SQLite engine (`node:sqlite` `DatabaseSync`), schema initialization for all 60+ tables, and authoritative reference catalog seeding (17 roles, 24 permissions, 9 committees, 5 archive categories, 4 base accounts, Bylaws settings, 3 compliance checklist items). |
| `/src/server/security.ts` | `scrypt` password hashing, RFC 6238 TOTP MFA, cryptographically random Bearer sessions (`sessions` table), sliding-window rate limiting, RBAC `requirePermission()` guard, `audit_logs`, and `security_events`. |
| `/src/server/integrations.ts` | Environment-aware integration checks (PostgreSQL/Supabase, Resend email, Payment Gateway) and honest email dispatch logging. |
| `/src/server/routes/*.ts` | Modular REST routers: `authAndPublic.ts`, `membership.ts`, `genealogyAndHeritage.ts`, `governanceAndElections.ts`, `financeCommunityAdmin.ts`. |
| `/db/migrations/` | Production PostgreSQL schema (`001_initial_schema.sql`) and Row-Level Security policies (`002_rls_policies.sql`). |
| `/src/lib/api.ts` | Typed client API wrapper keeping the Bearer session token strictly in memory (never written to `localStorage` or `sessionStorage`). |
| `/src/pages/PublicSite.tsx` | All 21 official public institutional pages, 3-zone header, and institutional footer. |
| `/src/portals/*.tsx` | Six operational enterprise portals (`MembershipPortal`, `GenealogyHeritagePortal`, `GovernanceElectionsPortal`, `FinancePortal`, `CommunityPortal`, `ExecutiveAdminPortal`). |
| `/tests/ppla.test.ts` | End-to-end automated verification suite executed via `npm test`. |

---

## 3. Core Architectural Invariants

1. **Authoritative Data Policy**: Zero fabricated trustees, officers, members, ancestors, or financial balances are seeded. All dashboard counts and financial statements are calculated live from SQL aggregates.
2. **Non-Incorporated Representation**: `incorporation_status` defaults to `PRE_INCORPORATION_PENDING_VERIFICATION` until the Board records a verified SEC Certificate of Incorporation.
3. **Strict Technical vs. Governance Separation**: The `SYSTEM_ADMINISTRATOR` role is excluded from private member PII, financial approvals, membership decisions, and voting, and cannot self-escalate into governance roles.
4. **Honest Integration Boundary**: External services (Resend email, payment gateway, hosted PostgreSQL) are never mocked as "sent" or "settled". Delivery/integration states are persisted transparently in `email_logs` and exposed via `/api/admin/settings`.
