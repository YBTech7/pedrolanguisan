# PPLA REST API Documentation

All API endpoints are served under `/api` by `server.ts` with JSON request/response payloads. Authenticated routes require an `Authorization: Bearer <token>` header backed by server-side session hashes in the `sessions` table.

---

## 1. Public & Health Endpoints

| Method | Path | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Liveness check returning institution status. |
| `GET` | `/api/public/overview` | Public | Public settings, announcements, 9 committees, active trustees, public programs, partnerships, family branches, and live public counts. |
| `POST` | `/api/public/contact` | Public (rate-limited) | Submits public Secretariat inquiry (requires `privacyAcknowledged: true`). |

## 2. Authentication, Bootstrap & Profile

| Method | Path | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/bootstrap-status` | Public | Reports whether initial institutional commissioning is still required. |
| `POST` | `/api/auth/bootstrap` | Public (first run only, or `PPLA_ADMIN_PASSCODE`) | Creates initial commissioning officer account and locks bootstrap once completed. |
| `POST` | `/api/auth/register` | Public | Registers an `APPLICANT` account with mandatory RA 10173 consent and generates an email verification token. |
| `POST` | `/api/auth/verify-email` | Public | Consumes a verification token and marks the account email verified. |
| `POST` | `/api/auth/login` | Public | Authenticates email/password (plus optional 6-digit TOTP `totpCode` when MFA is enabled) and issues a 12-hour Bearer session token. |
| `POST` | `/api/auth/logout` | Authenticated | Revokes the active session token in `sessions`. |
| `POST` | `/api/auth/password-reset/request` | Public | Generates a 30-minute recovery token without enumerating existing accounts. |
| `POST` | `/api/auth/password-reset/confirm` | Public | Updates password hash and revokes all active sessions for the user. |
| `POST` | `/api/auth/mfa/setup` | Authenticated | Generates a TOTP secret and `otpauth://` provisioning URI. |
| `POST` | `/api/auth/mfa/enable` | Authenticated | Verifies a 6-digit TOTP code and enables MFA on the account. |
| `GET` / `PATCH` | `/api/auth/me`, `/api/auth/profile` | Authenticated | Reads/updates profile fields and explicit `directoryConsent`. |
| `GET` / `POST` | `/api/notifications`, `/api/notifications/:id/read` | Authenticated | Lists user notifications and marks them read. |

## 3. Membership Management Portal

| Method | Path | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/membership/applications` | Authenticated | Returns own applications for applicants; all applications for reviewers (identity reference masked without `membership:view_private_pii`). |
| `POST` | `/api/membership/applications` | Authenticated | Submits Regular, Honorary, or Youth Participant application with RA 10173 consent. |
| `POST` | `/api/membership/applications/:id/documents` | Owner or `membership:review` | Records validated supporting document metadata (PDF/JPEG/PNG/WEBP, max 10 MB) and SHA-256 checksum. |
| `POST` | `/api/membership/applications/:id/advance` | `membership:review` | Advances workflow stage (`IDENTITY_VERIFICATION`, `FAMILY_RELATIONSHIP_VERIFICATION`, `MEMBERSHIP_COMMITTEE_REVIEW`, `BOARD_DECISION`). |
| `POST` | `/api/membership/applications/:id/decide` | `membership:decide` | Records Board `APPROVED` (issues `PPLA-YYYY-NNNN` ID & digital card) or `REJECTED` (sets Bylaws appeal window). |
| `POST` | `/api/membership/applications/:id/appeal` | Applicant Owner | Submits formal appeal within the configured Bylaws appeal window. |
| `POST` | `/api/membership/appeals/:id/resolve` | `membership:decide` | Resolves appeal (`UPHELD` activates membership; `DENIED` confirms rejection). |
| `GET` | `/api/membership/members` | `membership:directory_view`, `membership:review`, or `membership:decide` | Returns consent-filtered member directory (or full registry only for `membership:view_private_pii`). |
| `POST` | `/api/membership/members/:id/status` | Self or Officer | Handles `VOLUNTARY_RESIGN`, `REQUEST_REINSTATEMENT`, `APPROVE_REINSTATEMENT`, `RENEW`, and `SET_GOOD_STANDING`. |
| `GET` / `POST` | `/api/membership/dues` | Auth / `finance:record` | Views own/all dues; records dues payment and auto-generates Official Receipt (`PPLA-OR-YYYY-NNNN`). |

## 4. Genealogy & Heritage Archive

| Method | Path | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/genealogy/tree` | Public / Auth | Returns branches, visible ancestors (shielding living individuals without consent), relationships, and sources. |
| `POST` | `/api/genealogy/branches` | `genealogy:verify` or `governance:manage_board` | Registers a family branch. |
| `POST` | `/api/genealogy/ancestors` | `genealogy:contribute` or `genealogy:verify` | Submits ancestor/descendant record (`UNVERIFIED`, `is_published = 0`). |
| `POST` | `/api/genealogy/sources` | `genealogy:contribute` or `genealogy:verify` | Records formal genealogical source citation. |
| `POST` | `/api/genealogy/relationships` | `genealogy:contribute` or `genealogy:verify` | Links two distinct individuals with mandatory source evidence. |
| `POST` | `/api/genealogy/verify` | `genealogy:verify` | Records curatorial verification status and explicit publication/visibility decision. |
| `POST` | `/api/genealogy/consents` | `genealogy:verify` or `compliance:manage` | Records RA 10173 living-person consent. |
| `GET` / `POST` | `/api/heritage/records` | Public / `heritage:submit` | Lists permitted archival records or submits new record (always unpublished initially). |
| `POST` | `/api/heritage/records/:id/verify` | `heritage:publish` | Curates verification status, classification (`PUBLIC | MEMBERS_ONLY | CONFIDENTIAL`), publication flag, and appends version history. |

## 5. Governance & Elections

| Method | Path | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/governance/overview` | Authenticated | Returns board terms, 9 trustee seats, 9 committees (members/work items/reports), assemblies with computed quorum, and resolutions. |
| `POST` | `/api/governance/terms`, `/api/governance/trustees` | `governance:manage_board` | Creates board term or records trustee seat (1–9). |
| `PATCH` / `POST` | `/api/governance/committees/:id`, `.../members`, `.../work-items`, `.../reports` | `committee:manage` | Manages Standing Committee leadership, rosters, tasks, and reports. |
| `POST` | `/api/governance/assemblies`, `.../:id/attendance`, `.../:id/motions`, `.../:id/minutes` | `governance:manage_board` | Schedules assemblies, logs attendance (auto-computes quorum), motions, and minutes. |
| `POST` | `/api/governance/resolutions` | `governance:vote_resolution` | Adopts numbered resolution (`PPLA-RES-YYYY-NNN`). |
| `GET` / `POST` | `/api/elections` | Auth / `election:administer` | Lists elections or creates an election (binding electronic ballot disabled by default). |
| `POST` | `/api/elections/:id/nominations`, `/api/elections/nominations/:id/verify` | Auth / `election:administer` | Files candidate nomination and verifies eligibility into `candidates`. |
| `POST` | `/api/elections/:id/freeze-eligibility` | `election:administer` | Freezes immutable SHA-256 voter eligibility snapshot of active voting Regular Members. |
| `POST` | `/api/elections/:id/cast-ballot` | `election:cast_vote` | Enforces Part 8 safeguard: returns `409 BINDING_SECRET_BALLOT_UNAVAILABLE` until an audited cryptographic voting system is commissioned. |
| `POST` | `/api/elections/:id/proclaim`, `/api/elections/:id/protests` | `election:administer` / Auth | Records verified election proclamation or files election protest. |

## 6. Finance, Community & Executive Administration

| Method | Path | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/finance/summary` | `finance:audit_view`, `finance:record`, or `finance:approve_disbursement` | Live SQL financial statement, accounts, budgets, donations, contributions, expenses, approvals, disbursements, receipts, reconciliations. |
| `POST` | `/api/finance/donations`, `/api/finance/contributions`, `/api/finance/budgets`, `/api/finance/expenses`, `/api/finance/reconciliations` | `finance:record` | Records treasury transactions and generates sequential Official Receipts. |
| `POST` | `/api/finance/expenses/:id/approve` | `finance:approve_disbursement` | Enforces strict Dual Authorization (`403` on self-approval or duplicate signatory). |
| `POST` | `/api/finance/expenses/:id/disburse` | `finance:record` | Issues Check Voucher (`PPLA-CV-YYYY-NNNN`) only after two distinct approvals; blocks `LIVE_AUTOMATED_TRANSFER` (`409`) unless gateway is configured. |
| `GET` / `POST` | `/api/community/overview`, `.../programs`, `.../programs/:id/reports`, `.../scholarships`, `.../partnerships` | Auth / `community:manage` | Manages community development programs, progress/outcome reports, anonymized scholarships, and partnerships. |
| `GET` | `/api/admin/dashboard` | Authenticated | Live SQL-computed institutional KPIs (financial figures hidden from roles without finance permissions). |
| `GET` / `POST` | `/api/admin/users`, `/api/admin/users/:id/roles` | `system:assign_roles` | Lists accounts (masked PII for non-PII roles) and assigns/revokes roles with mandatory appointment reference; blocks pure SysAdmin self-escalation (`403`). |
| `GET` / `PATCH` | `/api/admin/settings` | Auth / `system:configure` or `compliance:manage` | Reads/updates configurable Bylaws and institutional settings (blocks enabling `live_payments_enabled` without server payment secret). |
| `POST` | `/api/admin/announcements` | `content:publish` | Publishes official public or member announcements, news, and events. |
| `GET` / `POST` / `PATCH` | `/api/admin/compliance`, `/api/admin/compliance/:id` | `compliance:manage` | Manages SEC (RA 11232) and Data Privacy (RA 10173) compliance records, inquiries, and email logs. |
| `GET` | `/api/admin/audit-logs`, `/api/admin/backup/export` | `audit:view` / `system:configure` | Retrieves audit trail, security events, and verified `PRAGMA integrity_check` database snapshot export. |
