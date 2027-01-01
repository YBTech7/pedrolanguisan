# PPLA Normalized Database Schema

The PPLA platform uses a fully normalized 9-domain relational schema with foreign keys, `CHECK` constraints, and audit timestamps.

- **Local / Self-Contained Runtime**: Node.js built-in `node:sqlite` (`DatabaseSync`) with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL` initialized in `/src/server/db.ts`.
- **Production PostgreSQL / Supabase Migration**: Full PostgreSQL DDL in `/db/migrations/001_initial_schema.sql` and Row-Level Security policies in `/db/migrations/002_rls_policies.sql`.

---

## Entity Relationship Overview

```
[users] 1---1 [user_profiles]
   | 1---* [sessions]
   | 1---* [verification_tokens]
   | 1---* [privacy_consents]
   | *---* [roles] (via [user_roles]) *---* [permissions] (via [role_permissions])
   |
   +---1---* [membership_applications]
   |            | 1---* [membership_documents]
   |            | 1---* [membership_reviews]
   |            | 1---* [membership_decisions]
   |            | 1---* [membership_appeals]
   |            +---0..1 [members]
   |                        | 1---* [membership_cards]
   |                        | 1---* [membership_status_history]
   |                        +---1---* [membership_dues]
   |
[family_branches] 1---* [ancestors] 1---* [living_person_consents]
                           | *---* [ancestors] (via [family_relationships] -> [genealogical_sources])
                           +---1---* [genealogical_verifications]

[archive_categories] 1---* [heritage_records]
                              | 1---* [document_versions]
                              +---0..1 [historical_documents | photographs | oral_histories]

[board_terms] 1---* [trustees (seats 1..9)]
[committees (9)] 1---* [committee_members | committee_work_items | committee_reports]
[assemblies] 1---* [agendas | attendance | motions | minutes | resolutions]

[elections] 1---* [nominations] -> [candidates]
   | 1---* [voter_eligibility_snapshots]
   | 1---* [voting_credentials]  (strictly decoupled from [ballots] — NO voter FK in ballots)
   | 1---* [ballots]
   | 1---* [election_results | election_protests | election_audit_events]

[financial_accounts] 1---* [donations | contributions | expenses | reconciliations]
[expenses] 1---* [financial_approvals] (CHECK created_by != first_approver != second_approver)
[expenses] 1---0..1 [disbursements]
[receipts] (sequential PPLA-OR-YYYY-NNNN)
[budgets] (linked to fiscal_year & optional committee_id)

[programs] 1---* [program_reports | beneficiaries | scholarships]
[volunteers]  [partnerships]  [announcements]  [contact_inquiries]
[institutional_settings]  [compliance_records]  [audit_logs]  [security_events]  [email_logs]
```

---

## Nine Relational Domains

### 1. Identity & Access Control (RBAC)
`users`, `user_profiles`, `sessions`, `verification_tokens`, `roles` (17 seeded roles), `permissions` (24 seeded granular permissions), `role_permissions`, `user_roles`, `privacy_consents`, `notifications`.

### 2. Membership Lifecycle
`membership_applications` (8-stage status enum), `membership_documents`, `membership_reviews`, `membership_decisions`, `membership_appeals`, `members`, `membership_cards`, `membership_status_history`, `membership_dues`.

### 3. Genealogy & Living-Person Privacy
`family_branches`, `ancestors` (with `is_living`, `verification_status`, `visibility`, `is_published`), `genealogical_sources`, `family_relationships` (`CHECK ancestor_id <> related_ancestor_id`), `genealogical_verifications`, `living_person_consents`.

### 4. Heritage Archive
`archive_categories` (5 seeded categories), `heritage_records` (`PUBLIC | MEMBERS_ONLY | CONFIDENTIAL`, non-auto-publishing), `historical_documents`, `photographs`, `oral_histories`, `document_versions`.

### 5. Governance & Committees
`board_terms`, `trustees` (`seat_number BETWEEN 1 AND 9`), `committees` (9 constitutionally mandated committees seeded), `committee_members`, `committee_work_items`, `committee_reports`, `assemblies`, `agendas`, `attendance`, `motions`, `resolutions`, `minutes`.

### 6. Democratic Elections
`elections` (`binding_electronic_ballot_enabled` defaults to `0`), `nominations`, `candidates`, `voter_eligibility_snapshots`, `voting_credentials` (`UNIQUE(election_id, member_id)`), `ballots` (zero voter foreign key by design), `election_results`, `election_protests`, `election_audit_events` (SHA-256 hash-chained).

### 7. Financial Management & Dual Authorization
`financial_accounts` (4 base funds seeded: General, Heritage Preservation, Scholarship, Restricted Grants), `budgets`, `contributions`, `donations`, `expenses` (database-level `CHECK` enforcing `first_approver_id <> created_by`, `second_approver_id <> created_by`, and `second_approver_id <> first_approver_id`), `financial_approvals`, `disbursements`, `receipts`, `reconciliations`.

### 8. Community Development & Public Communications
`programs`, `program_reports`, `beneficiaries`, `scholarships`, `volunteers`, `partnerships`, `announcements`, `contact_inquiries`.

### 9. Administration, Compliance & Audit Telemetry
`institutional_settings`, `compliance_records` (RA 11232 SEC & RA 10173 NPC baseline items seeded), `audit_logs`, `security_events`, `email_logs`.
