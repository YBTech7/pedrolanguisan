# PPLA Full Application Audit & Remote Remediation Report

**Audit date:** 2027-01-02  
**Repository:** YBTech7/pedrolanguisan  
**Audited baseline:** main `5b21f6c856e6e35dcf385338b9b97d052a380594`  
**Working branch:** `audit/ppla-full-application-remediation`  
**Scope:** 76 tracked repository files, public React site, six portals, Express API, database layer, PostgreSQL migrations, integrations, CI/CD, and automated tests.

## Executive conclusion

The project has a substantial implementation, but it is **not production-ready**. The frontend is a static GitHub Pages build; the repository also contains an Express backend, but the backend is not deployed by the Pages workflow. The backend's application data access still uses SQLite. The PostgreSQL pool in `src/server/database.ts` is a connectivity probe, not a PostgreSQL application adapter. PostgreSQL migrations exist but are not automatically applied by the runtime.

## Confirmed high-priority findings

| ID | Severity | Finding | Status |
|---|---|---|---|
| PPLA-01 | Critical | GitHub Pages deploys static frontend only; no backend service is deployed by Pages workflow. | Open — infrastructure/configuration required |
| PPLA-02 | Critical | Application CRUD, transactions, idempotency and health table counts still use SQLite; PostgreSQL pool only probes connectivity. | Open — major adapter work |
| PPLA-03 | High | PostgreSQL RLS covers a limited set of tables and defines SELECT policies only; complete write policies and service authentication bridge are absent. | Partially improved |
| PPLA-04 | High | RLS helper `ppla_has_role()` used SECURITY DEFINER without a fixed search_path. | Fixed on branch |
| PPLA-05 | High | Bootstrap could assign several privileged roles to the first user, combining governance, finance, privacy and technical authority. | Fixed on branch; test pending |
| PPLA-06 | High | Backup endpoint called its operation a restore verification although it only checked checksum/decryption and a row-count manifest in a scratch DB; it did not restore schema or data. | Fixed reporting and test contract on branch; real restore drill still open |
| PPLA-07 | High | Vision/Mission card decorative background pattern could place ornament behind/around footer content; footers were not responsive to narrow card widths. | Fixed on branch |
| PPLA-08 | Medium | Pages deployment workflow used npm install while CI uses Bun; dependency workflows were inconsistent. | Fixed on branch using Bun install; frozen lockfile still open |
| PPLA-09 | Medium | Portal and public-page code contains fallback handling. Current inspected matches are predominantly input placeholders and error fallback behavior; no evidence from the inspected portal source that all such matches are production mock records. | Needs per-workflow runtime validation |
| PPLA-10 | High | Full browser testing, production API integration, live Supabase RLS tests, and backup restore drills have not been demonstrated. | Open — acceptance testing |

## Remote changes made on this branch

1. `src/components/heritage/VisionMissionPage.tsx`
   - Changed the mission ornament from full-card background placement to a top-only decorative strip.
   - Reworked both card footers to stack on narrow widths and align horizontally when space permits.
   - Added minimum-width protection, flexible spacing, and non-shrinking action links.

2. `db/migrations/002_rls_policies.sql`
   - Added `SET search_path = public, pg_temp` to the SECURITY DEFINER helper function.

3. `src/server/routes/financeCommunityAdmin.ts`
   - Changed the backup verification response and audit wording to state that it validates checksum, decryption and payload manifest only.
   - Explicitly reports `restorePerformed: false` and `NOT_PERFORMED_MANIFEST_ONLY`.
   - No longer claims a full database restore was completed.

4. `src/portals/ExecutiveAdminPortal.tsx`
   - UI now distinguishes backup integrity verification from an actual database restore.

5. `tests/ppla.test.ts`
   - Updated backup verification assertions to prevent the endpoint from claiming that a restore was performed.
   - Added a regression test that rejects multi-role initial bootstrap.

6. `src/server/routes/authAndPublic.ts`
   - Initial bootstrap now accepts exactly one authorized role.
   - Default initial role is PRESIDENT.
   - Additional roles require separate, documented appointments.

7. `.github/workflows/ci-cd.yml`
   - Runs verification for audit remediation branches.

8. `.github/workflows/deploy.yml`
   - Uses Bun dependency installation consistent with CI.
   - Adds dependency security audit before Pages deployment.

9. `REMEDIATION_INVENTORY.md`
   - Corrected overstatements about PostgreSQL production integration and full backup restoration.
   - Added the bootstrap separation-of-duties finding.

## Verification evidence

**Latest audit-branch verification: PASSED**  
Run: https://github.com/YBTech7/pedrolanguisan/actions/runs/53170960723  
Commit: `ff4e32202ff63eb4db486c4f8e7d28475f5b2112`

- TypeScript typecheck: PASS
- PostgreSQL migration guard (including opening and closing dollar-quote checks): PASS
- Full automated suite: **19 tests passed, 0 failed**
- Dependency security audit: PASS
- Production frontend build: PASS
- Build artifact uploaded: PASS
- Production deployment job: SKIPPED by design on the audit branch; no production deployment was attempted.

A preceding audit-branch run also passed all verification and build steps:
https://github.com/YBTech7/pedrolanguisan/actions/runs/53170134121

**Reproducible dependency installation: RESTORED ON REMEDIATION BRANCH.** The package manifest was aligned to the committed `esbuild ^0.25.0` lock entry, and both CI and GitHub Pages workflows now use `bun install --frozen-lockfile`. The latest run confirms frozen installation, typecheck, migration validation, all 19 tests, dependency audit, build and artifact upload pass.

## Additional confirmed backup coverage gap

The SQLite schema defines 84 tables. The current encrypted custodian snapshot enumerates only a subset of business tables (approximately 21) and omits numerous operational records such as governance/election records, voting eligibility and audit history, financial approvals/reconciliations, scholarship and beneficiary records, program reports, and security/consent metadata. Therefore the existing `ENCRYPTED_FULL_CUSTODIAN` label overstates backup coverage. A complete, schema-aware backup/restore implementation must explicitly inventory every table, define safe handling for authentication secrets and personal information, and verify referential integrity. This remains a P0/P1 recovery blocker; it was identified but not silently changed to avoid creating an unsafe export of secrets or private records.

## Remaining implementation plan

### P0 — Production architecture
- Implement a true PostgreSQL repository/adapter used by all application routes.
- Port all SQLite-specific SQL, placeholders, conflict clauses, date functions, transaction semantics and row-return behavior.
- Remove dependence on SQLite for production writes.
- Implement versioned migrations applied through a controlled deployment process.
- Deploy the Express API to an authorized persistent Node.js host.
- Configure production API URL, CORS, secrets, health and readiness probes.
- Verify frontend-to-API connectivity from the live Pages domain.

### P0 — Database security
- Complete RLS for every sensitive table, including insert/update/delete policies where required.
- Decide and implement a trusted authentication bridge between the application's custom HMAC bearer sessions and PostgreSQL RLS. Do not assume `auth.uid()` identifies a PPLA user unless this is actually established.
- Revoke unnecessary privileges and validate SECURITY DEFINER functions.
- Test with anon, authenticated, member, officer, DPO, finance, and pure System Administrator contexts.

### P0 — Backups and recovery
- Implement a genuine isolated restore test that recreates schema and loads backup data into an ephemeral database.
- Validate foreign keys, row counts, checksums, constraints and application-level invariants.
- Keep the response explicit about whether a full restore was actually performed.
- Add a documented recovery drill and retention policy.

### P1 — Full application acceptance
- Exercise every one of the 21 public routes/pages in a real browser.
- Exercise all six portals with role-specific accounts.
- Test every API route, form, button, empty state, loading state and failure state.
- Validate keyboard use, focus, responsive layouts, contrast and reduced motion.
- Test member privacy, genealogical consent revocation, financial approvals, role assignment, audit logging and session revocation.
- Keep binding electronic ballots disabled until an independent cryptographic voting system is commissioned.

### P1 — Reproducible delivery
- Regenerate and commit `bun.lock` using the selected Bun version.
- Restore frozen lockfile installation after the lockfile is corrected.
- Run typecheck, tests, dependency audit, migration validation, build, browser smoke tests and deployment health checks on every release candidate.
- Add a backend deployment workflow separately from GitHub Pages.

## Production startup safety gate

`server.ts` now fails closed in `NODE_ENV=production` because the actual application persistence layer remains SQLite-backed. The PostgreSQL pool is only a connectivity probe and does not serve route CRUD. A regression test confirms production startup is rejected until a real PostgreSQL repository/adapter and authentication/RLS bridge are implemented and verified. This intentionally prevents a static Pages deployment or ephemeral-host SQLite database from being mistaken for a production-ready institutional backend.

## Release status

**Current status: REPRODUCIBLE CI PASSED (19/19); PRODUCTION STARTUP BLOCKED BY DESIGN UNTIL POSTGRESQL RUNTIME IS COMPLETE.**

The branch is isolated from `main`. No production backend was deployed, no production database was migrated, and no changes were merged into `main`.