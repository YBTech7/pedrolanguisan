# PPLA Security Architecture & Regulatory Compliance

## 1. Authentication & Session Protection

- **Password Storage**: Passwords are salted with 16-byte random cryptographic salts and hashed using Node.js `crypto.scryptSync` (64-byte derived key), verified using constant-time `crypto.timingSafeEqual`.
- **Multi-Factor Authentication (MFA)**: Built-in RFC 6238 TOTP (6-digit, 30-second window) available to all officers and members via `/api/auth/mfa/setup` and `/api/auth/mfa/enable`.
- **Session Management**: 32-byte random Bearer tokens stored as SHA-256 hashes in the `sessions` table with 12-hour expiration. Client holds the token strictly in memory (`/src/lib/api.ts`) — never persisted to `localStorage` or `sessionStorage`. Logout and password reset immediately revoke active sessions.
- **Rate Limiting & Headers**: Authentication, password recovery, bootstrap, and public contact routes enforce sliding-window rate limits. Responses include `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.

---

## 2. 17-Role RBAC & Strict System Administrator Separation

Every protected API route enforces server-side permission checks via `requirePermission(...)`.

- **17 Institutional Roles**: `PUBLIC_VISITOR`, `APPLICANT`, `REGULAR_MEMBER`, `HONORARY_MEMBER`, `YOUTH_PARTICIPANT`, `PRESIDENT`, `VICE_PRESIDENT`, `TRUSTEE`, `SECRETARY`, `TREASURER`, `AUDIT_COMMITTEE`, `ELECTION_COMMITTEE`, `ETHICS_COMMITTEE`, `MED_CON_COMMITTEE`, `COMMITTEE_OFFICER`, `HERITAGE_OFFICER`, `DATA_PROTECTION_OFFICER`, `SYSTEM_ADMINISTRATOR` (with `PUBLIC_VISITOR` as unauthenticated baseline plus 17 persisted DB roles).
- **Technical vs. Governance Boundary**:
  - `SYSTEM_ADMINISTRATOR` has **zero** access to `membership:view_private_pii`, `membership:decide`, `finance:record`, `finance:approve_disbursement`, `finance:audit_view`, `governance:vote_resolution`, or `election:cast_vote`.
  - Pure `SYSTEM_ADMINISTRATOR` accounts are strictly blocked (`403`) from self-assigning governance or voting roles; every attempt is logged to `security_events` (`SYSADMIN_SELF_ESCALATION_BLOCKED`).
  - All role grants require a documented Board/institutional `appointmentReference`.

---

## 3. Financial Separation of Duties (Dual Authorization)

- Expense disbursements require **two distinct authorized officers** in addition to the officer who recorded the expense:
  1. `created_by !== first_approver_id` (no self-approval — blocked with `403` and logged as `FINANCIAL_SELF_APPROVAL_BLOCKED`).
  2. `first_approver_id !== second_approver_id` (no duplicate signatory — blocked with `403` and logged as `FINANCIAL_DUAL_APPROVAL_DUPLICATE_BLOCKED`).
- Enforced simultaneously in application middleware (`/src/server/routes/financeCommunityAdmin.ts`) and database `CHECK` constraints (`src/server/db.ts` and `db/migrations/001_initial_schema.sql`).
- Live automated payment transfers are locked (`409`) until authorized banking credentials are configured in server environment variables.

---

## 4. Cryptographic Secret-Ballot Safeguard (Part 8)

- PPLA will **never** run a fake secret ballot where voter IDs are stored alongside ballot choices.
- The `ballots` table intentionally contains **no voter or member foreign key**, and `elections.binding_electronic_ballot_enabled` defaults to `0`.
- Until an independently audited cryptographic voting system (blind signatures / verifiable mixnet) is commissioned and approved per PPLA Bylaws, `POST /api/elections/:id/cast-ballot` returns `409 BINDING_SECRET_BALLOT_UNAVAILABLE` and records a `BINDING_EBALLOT_BLOCKED_UNAUDITED` security event.
- Candidate nominations, eligibility verification, immutable SHA-256 voter eligibility snapshots, official proclamations, election protests, and hash-chained election audit trails are fully operational.

---

## 5. Philippine Statutory Compliance

### Republic Act No. 10173 (Data Privacy Act of 2012)
- Explicit consent capture recorded in `privacy_consents` on registration, membership application, and public inquiry.
- Living individuals in the genealogy tree are automatically masked (`Living Descendant (Privacy Protected — RA 10173)`) for non-curators unless explicit living-person consent is documented in `living_person_consents`.
- Member directory displays only members who explicitly opt into `directory_consent` (full registry restricted to `membership:view_private_pii`).
- Heritage archive items never auto-publish and enforce `PUBLIC | MEMBERS_ONLY | CONFIDENTIAL` classifications.

### Republic Act No. 11232 (Revised Corporation Code of the Philippines)
- Platform explicitly discloses `PRE_INCORPORATION_PENDING_VERIFICATION` until an official SEC Certificate of Incorporation is verified and recorded.
- Tracks 9-member Board of Trustees, staggered term classes, General Assembly quorum computation, numbered Board resolutions, minutes, and SEC/GIS compliance obligations.

---

## 6. SQL Injection, XSS & Secret Hygiene

- 100% parameterized SQL prepared statements across all database queries.
- Strict server-side text sanitization, MIME allow-listing (`PDF/JPEG/PNG/WEBP`), and 10 MB size ceiling on supporting document metadata.
- Safe React JSX rendering everywhere (zero `dangerouslySetInnerHTML`, zero `eval`, zero inline script injection).
- Zero secrets hardcoded in source control or exposed to client bundles; `.env.example` documents server-only variables.
