# PPLA Institutional Administrator Guide

## 1. First-Run Institutional Commissioning

1. Launch the PPLA platform and select **Portal Access -> Institutional Commissioning** (visible only when zero user accounts exist, or when `PPLA_ADMIN_PASSCODE` is provisioned).
2. Enter the founding commissioning officer's official email, full name, and a strong password (minimum 10 characters).
3. Immediately enable **Multi-Factor Authentication (TOTP MFA)** under your profile settings using an authenticator app.
4. Once claimed, the bootstrap endpoint automatically locks (`403`) to prevent unauthorized re-commissioning.

---

## 2. Officer Onboarding & Role Separation

Navigate to **Executive Administration -> Users & RBAC**:

1. Have each newly elected/appointed officer register an account and verify their email address.
2. Assign their specific institutional role (`PRESIDENT`, `VICE_PRESIDENT`, `TRUSTEE`, `SECRETARY`, `TREASURER`, `AUDIT_COMMITTEE`, `ELECTION_COMMITTEE`, `HERITAGE_OFFICER`, `DATA_PROTECTION_OFFICER`, `COMMITTEE_OFFICER`, or `SYSTEM_ADMINISTRATOR`) and enter the exact **Board Resolution / Appointment Reference**.
3. **Mandatory Separation Rule**:
   - Assign `SYSTEM_ADMINISTRATOR` only for technical configuration, backups, and user provisioning. Pure System Administrators cannot view private member PII, approve expenses, decide membership applications, or vote, and are blocked from self-granting governance roles.
   - Ensure at least **three distinct officer accounts** hold financial roles (`TREASURER` for recording + `PRESIDENT` and `VICE_PRESIDENT` / `TRUSTEE` for First and Second Dual Authorization) so every disbursement satisfies separation of duties.

---

## 3. Institutional Settings & Bylaws Parameters

Navigate to **Executive Administration -> Institutional Settings** to configure:

- `incorporation_status`: Keep as `PRE_INCORPORATION_PENDING_VERIFICATION` until the SEC Certificate of Incorporation is physically issued and verified.
- `sec_registration_number`: Record only after SEC issuance.
- `bylaws_quorum_percent`: Default `50.01` (majority of active voting Regular Members).
- `bylaws_review_deadline_days` & `bylaws_appeal_deadline_days`: Statutory windows governing membership application review and appeal deadlines.
- `bylaws_regular_dues_php`: Official annual membership dues rate set by Board/Assembly resolution.
- `live_payments_enabled`: Remains locked `false` until banking credentials are configured in server environment variables.

---

## 4. Compliance, Audit Logs & Backups

- **Regulatory Compliance Tracker**: Update SEC (RA 11232) and Data Privacy (RA 10173) milestones, review public Secretariat inquiries, and audit transactional email logs (`email_logs`).
- **Audit & Security Logs**: Review `audit_logs` for every state mutation and `security_events` for failed logins, blocked self-approvals, blocked self-escalation attempts, and blocked unaudited e-ballots.
- **Verified Backup Export**: Use **Export Verified Backup Snapshot** in Executive Administration to run a live `PRAGMA integrity_check` and download a timestamped JSON archive of core institutional registries.
