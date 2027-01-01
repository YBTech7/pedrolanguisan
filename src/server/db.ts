import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { RoleCode } from '../shared/types.ts';

export const uuid = () => crypto.randomUUID();

let _db: DatabaseSync | null = null;
let _dbPath: string = '';

export function getDbPath(): string {
  return process.env.PPLA_SQLITE_PATH || path.resolve(process.cwd(), 'data', 'ppla.sqlite');
}

export function resetDbConnectionForTests() {
  if (_db) {
    try {
      _db.close();
    } catch {
      // ignore close errors
    }
    _db = null;
  }
}

export function getDb(): DatabaseSync {
  const targetPath = getDbPath();
  if (_db && _dbPath === targetPath) {
    return _db;
  }
  if (_db) {
    try {
      _db.close();
    } catch {
      // ignore
    }
  }
  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }
  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  initializeSchema(db);
  seedReferenceCatalogs(db);
  _db = db;
  _dbPath = targetPath;
  return db;
}

function initializeSchema(db: DatabaseSync) {
  db.exec(`
    -- 1. IDENTITY
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      email_verified INTEGER NOT NULL DEFAULT 0,
      mfa_enabled INTEGER NOT NULL DEFAULT 0,
      mfa_secret TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      first_name TEXT NOT NULL,
      middle_name TEXT,
      last_name TEXT NOT NULL,
      suffix TEXT,
      phone TEXT,
      address TEXT,
      municipality TEXT,
      province TEXT,
      country TEXT DEFAULT 'Philippines',
      birth_date TEXT,
      directory_consent INTEGER NOT NULL DEFAULT 0,
      bio TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      is_governance_role INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS permissions (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      domain TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS role_permissions (
      role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
      permission_id TEXT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
      PRIMARY KEY (role_id, permission_id)
    );

    CREATE TABLE IF NOT EXISTS user_roles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
      granted_by TEXT REFERENCES users(id),
      appointment_reference TEXT,
      granted_at TEXT NOT NULL DEFAULT (datetime('now')),
      revoked_at TEXT,
      UNIQUE (user_id, role_id)
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      ip_address TEXT,
      user_agent TEXT,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS verification_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_type TEXT NOT NULL CHECK (token_type IN ('EMAIL_VERIFY', 'PASSWORD_RESET')),
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 2. GENEALOGY
    CREATE TABLE IF NOT EXISTS family_branches (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      progenitor_name TEXT,
      region_origin TEXT,
      description TEXT,
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ancestors (
      id TEXT PRIMARY KEY,
      branch_id TEXT REFERENCES family_branches(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      maiden_name TEXT,
      generation_level INTEGER NOT NULL DEFAULT 1,
      is_living INTEGER NOT NULL DEFAULT 0,
      birth_date TEXT,
      birth_place TEXT,
      marriage_date TEXT,
      marriage_place TEXT,
      death_date TEXT,
      death_place TEXT,
      biography TEXT,
      verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (verification_status IN ('DOCUMENTED', 'FAMILY TESTIMONY', 'UNVERIFIED', 'DISPUTED')),
      visibility TEXT NOT NULL DEFAULT 'PRIVATE'
        CHECK (visibility IN ('PUBLIC', 'MEMBERS_ONLY', 'PRIVATE')),
      is_published INTEGER NOT NULL DEFAULT 0,
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS genealogical_sources (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      source_type TEXT NOT NULL,
      citation TEXT NOT NULL,
      repository TEXT,
      reference_code TEXT,
      document_date TEXT,
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS family_relationships (
      id TEXT PRIMARY KEY,
      ancestor_id TEXT NOT NULL REFERENCES ancestors(id) ON DELETE CASCADE,
      related_ancestor_id TEXT NOT NULL REFERENCES ancestors(id) ON DELETE CASCADE,
      relationship_type TEXT NOT NULL
        CHECK (relationship_type IN ('PARENT_CHILD', 'SPOUSE', 'SIBLING', 'ADOPTIVE', 'OTHER_APPROVED')),
      source_id TEXT REFERENCES genealogical_sources(id) ON DELETE SET NULL,
      source_evidence TEXT,
      verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (verification_status IN ('DOCUMENTED', 'FAMILY TESTIMONY', 'UNVERIFIED', 'DISPUTED')),
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (ancestor_id <> related_ancestor_id)
    );

    CREATE TABLE IF NOT EXISTS genealogical_verifications (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL CHECK (entity_type IN ('ANCESTOR', 'RELATIONSHIP')),
      entity_id TEXT NOT NULL,
      previous_status TEXT,
      new_status TEXT NOT NULL CHECK (new_status IN ('DOCUMENTED', 'FAMILY TESTIMONY', 'UNVERIFIED', 'DISPUTED')),
      reviewer_id TEXT REFERENCES users(id),
      review_notes TEXT NOT NULL,
      reviewed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS living_person_consents (
      id TEXT PRIMARY KEY,
      ancestor_id TEXT NOT NULL REFERENCES ancestors(id) ON DELETE CASCADE,
      consent_granted INTEGER NOT NULL DEFAULT 0,
      legal_basis TEXT NOT NULL,
      consent_scope TEXT NOT NULL,
      recorded_by TEXT REFERENCES users(id),
      consented_at TEXT,
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 3. MEMBERSHIP
    CREATE TABLE IF NOT EXISTS membership_applications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      applicant_name TEXT NOT NULL,
      email TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('REGULAR', 'HONORARY', 'YOUTH_PARTICIPANT')),
      branch_id TEXT REFERENCES family_branches(id) ON DELETE SET NULL,
      branch_declared TEXT,
      family_relationship_declaration TEXT NOT NULL,
      identity_document_type TEXT,
      identity_reference_code TEXT,
      status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (
        status IN (
          'SUBMITTED',
          'IDENTITY_VERIFICATION',
          'FAMILY_RELATIONSHIP_VERIFICATION',
          'MEMBERSHIP_COMMITTEE_REVIEW',
          'BOARD_DECISION',
          'APPROVED',
          'REJECTED',
          'APPEAL_SUBMITTED',
          'ACTIVE'
        )
      ),
      review_deadline_at TEXT,
      appeal_deadline_at TEXT,
      privacy_consent_accepted INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS membership_documents (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES membership_applications(id) ON DELETE CASCADE,
      document_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL,
      storage_path TEXT NOT NULL,
      sha256_checksum TEXT,
      verified INTEGER NOT NULL DEFAULT 0,
      verified_by TEXT REFERENCES users(id),
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS membership_reviews (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES membership_applications(id) ON DELETE CASCADE,
      stage TEXT NOT NULL,
      reviewer_id TEXT NOT NULL REFERENCES users(id),
      recommendation TEXT NOT NULL CHECK (recommendation IN ('APPROVE', 'REJECT', 'REQUEST_INFO', 'VERIFIED')),
      notes TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS membership_decisions (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES membership_applications(id) ON DELETE CASCADE,
      decision TEXT NOT NULL CHECK (decision IN ('APPROVED', 'REJECTED')),
      decided_by TEXT NOT NULL REFERENCES users(id),
      board_resolution_ref TEXT,
      written_notice TEXT NOT NULL,
      decided_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS membership_appeals (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES membership_applications(id) ON DELETE CASCADE,
      appellant_id TEXT NOT NULL REFERENCES users(id),
      grounds TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'UPHELD', 'DENIED')),
      resolution_notes TEXT,
      resolved_by TEXT REFERENCES users(id),
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      application_id TEXT REFERENCES membership_applications(id),
      membership_number TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL CHECK (category IN ('REGULAR', 'HONORARY', 'YOUTH_PARTICIPANT')),
      branch_id TEXT REFERENCES family_branches(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'RESIGNED', 'REINSTATEMENT_PENDING', 'INACTIVE')),
      good_standing INTEGER NOT NULL DEFAULT 1,
      voting_eligible INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL DEFAULT (datetime('now')),
      renewal_due_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS membership_status_history (
      id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      previous_status TEXT,
      new_status TEXT NOT NULL,
      reason TEXT NOT NULL,
      changed_by TEXT REFERENCES users(id),
      changed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS membership_dues (
      id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      fiscal_year INTEGER NOT NULL,
      amount REAL NOT NULL CHECK (amount >= 0),
      currency TEXT NOT NULL DEFAULT 'PHP',
      status TEXT NOT NULL DEFAULT 'UNPAID' CHECK (status IN ('UNPAID', 'PAID', 'WAIVED', 'OVERDUE')),
      receipt_number TEXT,
      paid_at TEXT,
      recorded_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS membership_cards (
      id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      card_serial TEXT NOT NULL UNIQUE,
      issued_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT,
      revoked INTEGER NOT NULL DEFAULT 0
    );

    -- 4. HERITAGE ARCHIVE
    CREATE TABLE IF NOT EXISTS archive_categories (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS heritage_records (
      id TEXT PRIMARY KEY,
      accession_number TEXT NOT NULL UNIQUE,
      category_id TEXT REFERENCES archive_categories(id),
      title TEXT NOT NULL,
      record_type TEXT NOT NULL CHECK (record_type IN ('DOCUMENT', 'PHOTOGRAPH', 'ORAL_HISTORY', 'MAP', 'ARTIFACT')),
      summary TEXT NOT NULL,
      historical_period TEXT,
      source_citation TEXT,
      classification TEXT NOT NULL DEFAULT 'PRIVATE' CHECK (classification IN ('PUBLIC', 'MEMBERS_ONLY', 'CONFIDENTIAL')),
      verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (verification_status IN ('DOCUMENTED', 'FAMILY TESTIMONY', 'UNVERIFIED', 'DISPUTED')),
      is_published INTEGER NOT NULL DEFAULT 0,
      created_by TEXT REFERENCES users(id),
      verified_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS historical_documents (
      id TEXT PRIMARY KEY,
      record_id TEXT NOT NULL REFERENCES heritage_records(id) ON DELETE CASCADE,
      document_date TEXT,
      language TEXT,
      transcription TEXT,
      file_reference TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS photographs (
      id TEXT PRIMARY KEY,
      record_id TEXT NOT NULL REFERENCES heritage_records(id) ON DELETE CASCADE,
      captured_year TEXT,
      location TEXT,
      photographer TEXT,
      caption TEXT,
      file_reference TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS oral_histories (
      id TEXT PRIMARY KEY,
      record_id TEXT NOT NULL REFERENCES heritage_records(id) ON DELETE CASCADE,
      narrator_name TEXT NOT NULL,
      interviewer_name TEXT,
      recorded_date TEXT,
      duration_minutes INTEGER,
      transcript_excerpt TEXT,
      file_reference TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS archive_access_rules (
      id TEXT PRIMARY KEY,
      record_id TEXT NOT NULL REFERENCES heritage_records(id) ON DELETE CASCADE,
      role_code TEXT NOT NULL,
      can_view INTEGER NOT NULL DEFAULT 0,
      can_download INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS document_versions (
      id TEXT PRIMARY KEY,
      record_id TEXT NOT NULL REFERENCES heritage_records(id) ON DELETE CASCADE,
      version_number INTEGER NOT NULL,
      change_summary TEXT NOT NULL,
      content_snapshot TEXT,
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 5. GOVERNANCE
    CREATE TABLE IF NOT EXISTS board_terms (
      id TEXT PRIMARY KEY,
      term_label TEXT NOT NULL UNIQUE,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      is_current INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS trustees (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      seat_number INTEGER NOT NULL CHECK (seat_number BETWEEN 1 AND 9),
      full_name TEXT NOT NULL,
      officer_title TEXT,
      term_id TEXT REFERENCES board_terms(id) ON DELETE SET NULL,
      stagger_class TEXT,
      appointment_record TEXT,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'VACANT', 'COMPLETED', 'RESIGNED')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS committees (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      mandate TEXT NOT NULL,
      chairperson_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      chairperson_name TEXT,
      meeting_schedule TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS committee_members (
      id TEXT PRIMARY KEY,
      committee_id TEXT NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      member_name TEXT NOT NULL,
      committee_role TEXT NOT NULL DEFAULT 'MEMBER',
      appointed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS committee_work_items (
      id TEXT PRIMARY KEY,
      committee_id TEXT NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      assigned_to TEXT,
      due_date TEXT,
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'DEFERRED')),
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS committee_reports (
      id TEXT PRIMARY KEY,
      committee_id TEXT NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      reporting_period TEXT NOT NULL,
      summary TEXT NOT NULL,
      submitted_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assemblies (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      assembly_type TEXT NOT NULL CHECK (assembly_type IN ('REGULAR_GENERAL_ASSEMBLY', 'SPECIAL_GENERAL_ASSEMBLY', 'BOARD_MEETING')),
      scheduled_at TEXT NOT NULL,
      location TEXT NOT NULL,
      quorum_required_percent REAL NOT NULL DEFAULT 50.01,
      eligible_voters_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'IN_SESSION', 'ADJOURNED', 'CANCELLED')),
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS meetings (
      id TEXT PRIMARY KEY,
      committee_id TEXT REFERENCES committees(id) ON DELETE SET NULL,
      assembly_id TEXT REFERENCES assemblies(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      scheduled_at TEXT NOT NULL,
      location TEXT,
      status TEXT NOT NULL DEFAULT 'SCHEDULED',
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      assembly_id TEXT NOT NULL REFERENCES assemblies(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      attendee_name TEXT NOT NULL,
      attendance_mode TEXT NOT NULL DEFAULT 'IN_PERSON' CHECK (attendance_mode IN ('IN_PERSON', 'REMOTE', 'PROXY')),
      is_voting_member INTEGER NOT NULL DEFAULT 1,
      checked_in_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS agendas (
      id TEXT PRIMARY KEY,
      assembly_id TEXT NOT NULL REFERENCES assemblies(id) ON DELETE CASCADE,
      item_order INTEGER NOT NULL,
      title TEXT NOT NULL,
      presenter TEXT,
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS motions (
      id TEXT PRIMARY KEY,
      assembly_id TEXT NOT NULL REFERENCES assemblies(id) ON DELETE CASCADE,
      motion_text TEXT NOT NULL,
      moved_by TEXT NOT NULL,
      seconded_by TEXT,
      votes_for INTEGER NOT NULL DEFAULT 0,
      votes_against INTEGER NOT NULL DEFAULT 0,
      votes_abstain INTEGER NOT NULL DEFAULT 0,
      outcome TEXT NOT NULL DEFAULT 'PENDING' CHECK (outcome IN ('PENDING', 'CARRIED', 'DEFEATED', 'TABLED')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS resolutions (
      id TEXT PRIMARY KEY,
      resolution_number TEXT NOT NULL UNIQUE,
      assembly_id TEXT REFERENCES assemblies(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'ADOPTED', 'SUPERSEDED', 'REVOKED')),
      adopted_at TEXT,
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS minutes (
      id TEXT PRIMARY KEY,
      assembly_id TEXT NOT NULL REFERENCES assemblies(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      prepared_by TEXT REFERENCES users(id),
      approved INTEGER NOT NULL DEFAULT 0,
      approved_at TEXT,
      published INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 6. ELECTIONS
    CREATE TABLE IF NOT EXISTS elections (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      nomination_start TEXT NOT NULL,
      nomination_end TEXT NOT NULL,
      voting_start TEXT NOT NULL,
      voting_end TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'NOMINATIONS_OPEN', 'ELIGIBILITY_FROZEN', 'OPEN', 'CLOSED', 'PROCLAIMED')),
      binding_electronic_ballot_enabled INTEGER NOT NULL DEFAULT 0,
      cryptographic_audit_certificate_ref TEXT,
      remote_voting_rule TEXT NOT NULL DEFAULT 'PENDING_BYLAWS_APPROVAL',
      proxy_voting_rule TEXT NOT NULL DEFAULT 'PENDING_BYLAWS_APPROVAL',
      recount_procedure TEXT NOT NULL,
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS nominations (
      id TEXT PRIMARY KEY,
      election_id TEXT NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
      nominee_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      nominee_name TEXT NOT NULL,
      position_title TEXT NOT NULL,
      nominated_by TEXT REFERENCES users(id),
      eligibility_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (eligibility_status IN ('PENDING', 'VERIFIED', 'DISQUALIFIED')),
      verification_notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS candidates (
      id TEXT PRIMARY KEY,
      election_id TEXT NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
      nomination_id TEXT REFERENCES nominations(id) ON DELETE SET NULL,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      position_title TEXT NOT NULL,
      platform_statement TEXT,
      verified_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS voter_eligibility_snapshots (
      id TEXT PRIMARY KEY,
      election_id TEXT NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      membership_number TEXT NOT NULL,
      snapshot_hash TEXT NOT NULL,
      captured_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (election_id, member_id)
    );

    CREATE TABLE IF NOT EXISTS voting_credentials (
      id TEXT PRIMARY KEY,
      election_id TEXT NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      credential_hash TEXT NOT NULL UNIQUE,
      has_voted INTEGER NOT NULL DEFAULT 0,
      issued_at TEXT NOT NULL DEFAULT (datetime('now')),
      used_at TEXT,
      UNIQUE (election_id, member_id)
    );

    -- Zero voter identity columns in ballots table
    CREATE TABLE IF NOT EXISTS ballots (
      id TEXT PRIMARY KEY,
      election_id TEXT NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
      ballot_commitment_hash TEXT NOT NULL UNIQUE,
      encrypted_payload TEXT NOT NULL,
      cast_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS election_results (
      id TEXT PRIMARY KEY,
      election_id TEXT NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
      candidate_id TEXT REFERENCES candidates(id) ON DELETE SET NULL,
      position_title TEXT NOT NULL,
      candidate_name TEXT NOT NULL,
      verified_vote_count INTEGER NOT NULL DEFAULT 0,
      proclamation_text TEXT,
      proclaimed_by TEXT REFERENCES users(id),
      proclaimed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS election_audit_events (
      id TEXT PRIMARY KEY,
      election_id TEXT NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      actor_id TEXT REFERENCES users(id),
      details TEXT NOT NULL,
      event_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS election_protests (
      id TEXT PRIMARY KEY,
      election_id TEXT NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
      filed_by TEXT REFERENCES users(id),
      grounds TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'FILED' CHECK (status IN ('FILED', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED')),
      resolution TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT
    );

    -- 7. FINANCE
    CREATE TABLE IF NOT EXISTS financial_accounts (
      id TEXT PRIMARY KEY,
      account_code TEXT NOT NULL UNIQUE,
      account_name TEXT NOT NULL,
      account_type TEXT NOT NULL CHECK (account_type IN ('GENERAL_FUND', 'RESTRICTED_FUND', 'SCHOLARSHIP_FUND', 'HERITAGE_FUND', 'OPERATING')),
      currency TEXT NOT NULL DEFAULT 'PHP',
      is_restricted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id TEXT PRIMARY KEY,
      fiscal_year INTEGER NOT NULL,
      committee_id TEXT REFERENCES committees(id) ON DELETE SET NULL,
      category TEXT NOT NULL,
      allocated_amount REAL NOT NULL CHECK (allocated_amount >= 0),
      approved_resolution_ref TEXT,
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contributions (
      id TEXT PRIMARY KEY,
      account_id TEXT REFERENCES financial_accounts(id) ON DELETE SET NULL,
      contributor_name TEXT NOT NULL,
      member_id TEXT REFERENCES members(id) ON DELETE SET NULL,
      contribution_type TEXT NOT NULL CHECK (contribution_type IN ('DUES', 'CONTRIBUTION', 'FUNDRAISING', 'GRANT')),
      amount REAL NOT NULL CHECK (amount > 0),
      currency TEXT NOT NULL DEFAULT 'PHP',
      restricted_purpose TEXT,
      reference_number TEXT,
      recorded_by TEXT NOT NULL REFERENCES users(id),
      received_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS donations (
      id TEXT PRIMARY KEY,
      account_id TEXT REFERENCES financial_accounts(id) ON DELETE SET NULL,
      donor_name TEXT NOT NULL,
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      amount REAL NOT NULL CHECK (amount > 0),
      currency TEXT NOT NULL DEFAULT 'PHP',
      purpose TEXT NOT NULL,
      is_restricted INTEGER NOT NULL DEFAULT 0,
      receipt_number TEXT,
      recorded_by TEXT NOT NULL REFERENCES users(id),
      donated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      account_id TEXT REFERENCES financial_accounts(id) ON DELETE SET NULL,
      committee_id TEXT REFERENCES committees(id) ON DELETE SET NULL,
      payee_name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      currency TEXT NOT NULL DEFAULT 'PHP',
      supporting_doc_ref TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING_FIRST_APPROVAL'
        CHECK (status IN ('PENDING_FIRST_APPROVAL', 'PENDING_SECOND_APPROVAL', 'APPROVED', 'DISBURSED', 'REJECTED')),
      created_by TEXT NOT NULL REFERENCES users(id),
      first_approver_id TEXT REFERENCES users(id),
      second_approver_id TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (first_approver_id IS NULL OR first_approver_id <> created_by),
      CHECK (second_approver_id IS NULL OR (second_approver_id <> created_by AND second_approver_id <> first_approver_id))
    );

    CREATE TABLE IF NOT EXISTS disbursements (
      id TEXT PRIMARY KEY,
      expense_id TEXT NOT NULL REFERENCES expenses(id) ON DELETE RESTRICT,
      voucher_number TEXT NOT NULL UNIQUE,
      amount REAL NOT NULL CHECK (amount > 0),
      payment_method TEXT NOT NULL,
      executed_by TEXT NOT NULL REFERENCES users(id),
      disbursed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS receipts (
      id TEXT PRIMARY KEY,
      receipt_number TEXT NOT NULL UNIQUE,
      payer_name TEXT NOT NULL,
      receipt_type TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      currency TEXT NOT NULL DEFAULT 'PHP',
      purpose TEXT NOT NULL,
      issued_by TEXT NOT NULL REFERENCES users(id),
      issued_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reimbursements (
      id TEXT PRIMARY KEY,
      claimant_id TEXT NOT NULL REFERENCES users(id),
      expense_id TEXT REFERENCES expenses(id) ON DELETE SET NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      supporting_doc_ref TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED', 'APPROVED', 'PAID', 'REJECTED')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reconciliations (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL REFERENCES financial_accounts(id) ON DELETE RESTRICT,
      period_label TEXT NOT NULL,
      statement_balance REAL NOT NULL,
      ledger_balance REAL NOT NULL,
      variance REAL NOT NULL,
      notes TEXT,
      reconciled_by TEXT NOT NULL REFERENCES users(id),
      reconciled_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS financial_approvals (
      id TEXT PRIMARY KEY,
      expense_id TEXT NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
      approver_id TEXT NOT NULL REFERENCES users(id),
      approval_step INTEGER NOT NULL CHECK (approval_step IN (1, 2)),
      decision TEXT NOT NULL CHECK (decision IN ('APPROVED', 'REJECTED')),
      remarks TEXT,
      decided_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 8. COMMUNITY DEVELOPMENT
    CREATE TABLE IF NOT EXISTS programs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      program_area TEXT NOT NULL CHECK (
        program_area IN (
          'SCHOLARSHIPS', 'EDUCATION_ASSISTANCE', 'YOUTH_LEADERSHIP', 'CULTURAL_PRESERVATION',
          'COMMUNITY_ASSISTANCE', 'HUMANITARIAN', 'NUEVA_ERA_DEVELOPMENT', 'HERITAGE_RESTORATION',
          'VOLUNTEER_INITIATIVE', 'INSTITUTIONAL_PARTNERSHIP'
        )
      ),
      description TEXT NOT NULL,
      committee_id TEXT REFERENCES committees(id) ON DELETE SET NULL,
      project_manager_name TEXT,
      objectives TEXT NOT NULL,
      budget_amount REAL NOT NULL DEFAULT 0,
      funding_sources TEXT,
      implementation_schedule TEXT,
      outcome_indicators TEXT,
      status TEXT NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED', 'ACTIVE', 'COMPLETED', 'ON_HOLD')),
      is_public INTEGER NOT NULL DEFAULT 1,
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      location TEXT,
      start_date TEXT,
      end_date TEXT,
      status TEXT NOT NULL DEFAULT 'PLANNED',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS beneficiaries (
      id TEXT PRIMARY KEY,
      program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
      beneficiary_code TEXT NOT NULL,
      category TEXT NOT NULL,
      municipality TEXT,
      assistance_summary TEXT NOT NULL,
      recorded_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS scholarships (
      id TEXT PRIMARY KEY,
      program_id TEXT REFERENCES programs(id) ON DELETE SET NULL,
      academic_year TEXT NOT NULL,
      scholar_code TEXT NOT NULL,
      school_level TEXT NOT NULL,
      grant_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS volunteers (
      id TEXT PRIMARY KEY,
      program_id TEXT REFERENCES programs(id) ON DELETE SET NULL,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      volunteer_name TEXT NOT NULL,
      role_assignment TEXT NOT NULL,
      hours_logged REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS partnerships (
      id TEXT PRIMARY KEY,
      organization_name TEXT NOT NULL,
      partner_type TEXT NOT NULL,
      scope_summary TEXT NOT NULL,
      grant_value REAL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('PROPOSED', 'ACTIVE', 'COMPLETED', 'INACTIVE')),
      is_public INTEGER NOT NULL DEFAULT 1,
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS program_reports (
      id TEXT PRIMARY KEY,
      program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
      report_type TEXT NOT NULL CHECK (report_type IN ('PROGRESS', 'OUTCOME', 'COMPLETION')),
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      metrics_summary TEXT,
      submitted_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 9. ADMINISTRATION
    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('ANNOUNCEMENT', 'NEWS', 'PUBLICATION', 'EVENT')),
      summary TEXT NOT NULL,
      body TEXT NOT NULL,
      event_date TEXT,
      event_location TEXT,
      is_public INTEGER NOT NULL DEFAULT 1,
      published_at TEXT,
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_logs (
      id TEXT PRIMARY KEY,
      recipient_email TEXT NOT NULL,
      template_name TEXT NOT NULL,
      subject TEXT NOT NULL,
      delivery_status TEXT NOT NULL,
      provider_response TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS compliance_records (
      id TEXT PRIMARY KEY,
      regulatory_body TEXT NOT NULL,
      requirement_title TEXT NOT NULL,
      statutory_basis TEXT NOT NULL,
      due_date TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLIANT', 'OVERDUE')),
      notes TEXT,
      updated_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS privacy_consents (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      consent_type TEXT NOT NULL,
      policy_version TEXT NOT NULL,
      granted INTEGER NOT NULL DEFAULT 1,
      ip_address TEXT,
      recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      actor_email TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS security_events (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      severity TEXT NOT NULL CHECK (severity IN ('INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
      actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      ip_address TEXT,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS institutional_settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL,
      description TEXT NOT NULL,
      updated_by TEXT REFERENCES users(id),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_inquiries (
      id TEXT PRIMARY KEY,
      sender_name TEXT NOT NULL,
      sender_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      privacy_acknowledged INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'ACKNOWLEDGED', 'CLOSED')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS institutional_sequences (
      sequence_key TEXT PRIMARY KEY,
      last_value INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS rate_limits (
      bucket_key TEXT PRIMARY KEY,
      attempt_count INTEGER NOT NULL DEFAULT 0,
      reset_at INTEGER NOT NULL,
      locked_until INTEGER
    );

    CREATE TABLE IF NOT EXISTS idempotency_keys (
      id TEXT PRIMARY KEY,
      idempotency_key TEXT NOT NULL,
      scope TEXT NOT NULL,
      actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status_code INTEGER NOT NULL,
      response_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(idempotency_key, scope, actor_id)
    );

    CREATE TABLE IF NOT EXISTS mfa_recovery_codes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      code_hash TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS backup_artifacts (
      id TEXT PRIMARY KEY,
      backup_type TEXT NOT NULL CHECK (backup_type IN ('SANITIZED_JSON', 'ENCRYPTED_FULL_CUSTODIAN')),
      sha256_checksum TEXT NOT NULL,
      is_encrypted INTEGER NOT NULL DEFAULT 0,
      encryption_alg TEXT,
      integrity_status TEXT NOT NULL,
      row_counts_json TEXT NOT NULL,
      payload_text TEXT NOT NULL,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_verified_at TEXT,
      last_verify_result TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_membership_apps_status ON membership_applications(status);
    CREATE INDEX IF NOT EXISTS idx_members_status ON members(status);
    CREATE INDEX IF NOT EXISTS idx_ancestors_branch ON ancestors(branch_id);
    CREATE INDEX IF NOT EXISTS idx_heritage_classification ON heritage_records(classification, is_published);
    CREATE INDEX IF NOT EXISTS idx_expenses_status ON expenses(status);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits(reset_at);
    CREATE INDEX IF NOT EXISTS idx_mfa_recovery_user ON mfa_recovery_codes(user_id);
  `);

  // Safe idempotent column upgrades for pre-existing local SQLite databases
  const safeAlter = (sql: string) => {
    try {
      db.exec(sql);
    } catch {
      // Column already exists
    }
  };
  safeAlter(`ALTER TABLE users ADD COLUMN failed_login_attempts INTEGER NOT NULL DEFAULT 0`);
  safeAlter(`ALTER TABLE users ADD COLUMN locked_until TEXT`);
  safeAlter(`ALTER TABLE sessions ADD COLUMN user_agent TEXT`);
  safeAlter(`ALTER TABLE email_logs ADD COLUMN dedupe_key TEXT`);
  safeAlter(`ALTER TABLE email_logs ADD COLUMN attempts INTEGER NOT NULL DEFAULT 1`);
  safeAlter(`CREATE INDEX IF NOT EXISTS idx_email_logs_dedupe ON email_logs(dedupe_key)`);

  // Track reconciled schema migrations
  const insertMig = db.prepare(
    `INSERT OR IGNORE INTO schema_migrations (version, name) VALUES (?, ?)`
  );
  insertMig.run('001', '001_initial_schema.sql');
  insertMig.run('002', '002_rls_policies.sql');
  insertMig.run('003', '003_security_atomicity_and_sequences.sql');
}

function seedReferenceCatalogs(db: DatabaseSync) {
  // 1. Seed the 17 authoritative institutional roles from Part 11
  const rolesCatalog: Array<{ code: RoleCode; name: string; description: string; isGov: number }> = [
    { code: 'PUBLIC_VISITOR', name: 'Public Visitor', description: 'Unauthenticated public access to approved institutional information.', isGov: 0 },
    { code: 'APPLICANT', name: 'Membership Applicant', description: 'Registered individual with an active membership application lifecycle.', isGov: 0 },
    { code: 'REGULAR_MEMBER', name: 'Regular Member', description: 'Approved regular member eligible for voting and participation per approved Bylaws.', isGov: 0 },
    { code: 'HONORARY_MEMBER', name: 'Honorary Member', description: 'Recognized honorary member without voting or elective-office privileges where prohibited by Bylaws.', isGov: 0 },
    { code: 'YOUTH_PARTICIPANT', name: 'Youth Participant', description: 'Dedicated educational and cultural youth participant without voting privileges.', isGov: 0 },
    { code: 'PRESIDENT', name: 'President', description: 'Chief executive officer of the Association presiding over institutional leadership.', isGov: 1 },
    { code: 'VICE_PRESIDENT', name: 'Vice President', description: 'Executive officer supporting institutional governance and financial dual-authorization.', isGov: 1 },
    { code: 'TRUSTEE', name: 'Board Trustee', description: 'Member of the nine-member Board of Trustees with deliberative and resolution authority.', isGov: 1 },
    { code: 'SECRETARY', name: 'Corporate Secretary', description: 'Custodian of official minutes, resolutions, membership registry, and notices.', isGov: 1 },
    { code: 'TREASURER', name: 'Treasurer', description: 'Custodian of treasury accounts, receipts, disbursements, and financial statements.', isGov: 1 },
    { code: 'AUDIT_COMMITTEE', name: 'Audit Committee', description: 'Independent oversight of financial controls, reconciliations, and institutional audit logs.', isGov: 1 },
    { code: 'ELECTION_COMMITTEE', name: 'Election Committee', description: 'Independent administrator of elections, candidate verification, and eligibility snapshots.', isGov: 1 },
    { code: 'ETHICS_COMMITTEE', name: 'Ethics Committee', description: 'Custodian of institutional ethics standards and confidential ethics proceedings.', isGov: 1 },
    { code: 'MED_CON_COMMITTEE', name: 'Mediation & Conciliation Committee', description: 'Facilitator of family and institutional dispute resolution.', isGov: 1 },
    { code: 'HERITAGE_OFFICER', name: 'Heritage & Archives Officer', description: 'Curator of genealogical verification, archival classification, and publication approval.', isGov: 1 },
    { code: 'DATA_PROTECTION_OFFICER', name: 'Data Protection Officer', description: 'Compliance officer for Republic Act 10173 data privacy, consents, and access reviews.', isGov: 1 },
    { code: 'SYSTEM_ADMINISTRATOR', name: 'System Administrator', description: 'Technical platform custodian; strictly excluded from voting, financial approvals, trustee authority, ethics cases, and private member PII.', isGov: 0 },
  ];

  const insertRole = db.prepare(
    `INSERT OR IGNORE INTO roles (id, code, name, description, is_governance_role) VALUES (?, ?, ?, ?, ?)`
  );
  for (const r of rolesCatalog) {
    insertRole.run(uuid(), r.code, r.name, r.description, r.isGov);
  }

  // 2. Seed granular permissions (enforcing strict Separation of Duties in Part 11)
  const permissionsCatalog: Array<{ code: string; domain: string; description: string }> = [
    { code: 'membership:apply', domain: 'membership', description: 'Submit and track own membership application' },
    { code: 'membership:review', domain: 'membership', description: 'Verify identity, family relationship, and committee recommendations' },
    { code: 'membership:decide', domain: 'membership', description: 'Record Board approval, rejection, and appeal resolutions' },
    { code: 'membership:view_private_pii', domain: 'membership', description: 'Access restricted applicant and member identity details' },
    { code: 'membership:directory_view', domain: 'membership', description: 'View consent-approved member directory' },
    { code: 'genealogy:contribute', domain: 'genealogy', description: 'Submit ancestor profiles and relationship claims for review' },
    { code: 'genealogy:verify', domain: 'genealogy', description: 'Verify and publish genealogical records and sources' },
    { code: 'heritage:submit', domain: 'heritage', description: 'Submit archival documents and heritage entries for curation' },
    { code: 'heritage:publish', domain: 'heritage', description: 'Classify, verify, and publish archival records' },
    { code: 'governance:manage_board', domain: 'governance', description: 'Manage Board seats, terms, assemblies, and minutes' },
    { code: 'governance:vote_resolution', domain: 'governance', description: 'Adopt Board resolutions and institutional decisions' },
    { code: 'committee:manage', domain: 'governance', description: 'Manage committee rosters, work items, and reports' },
    { code: 'election:administer', domain: 'elections', description: 'Create elections, verify candidates, freeze eligibility snapshots, record proclamations' },
    { code: 'election:cast_vote', domain: 'elections', description: 'Exercise eligible member voting right where authorized' },
    { code: 'finance:record', domain: 'finance', description: 'Record dues, donations, contributions, receipts, expenses, and reconciliations' },
    { code: 'finance:approve_disbursement', domain: 'finance', description: 'Provide dual-authorization approval for expenses and disbursements' },
    { code: 'finance:audit_view', domain: 'finance', description: 'Inspect financial ledgers, budgets, reconciliations, and approvals' },
    { code: 'community:manage', domain: 'community', description: 'Create and administer community programs, scholarships, and partnerships' },
    { code: 'content:publish', domain: 'administration', description: 'Publish official announcements, news, publications, and events' },
    { code: 'compliance:manage', domain: 'administration', description: 'Manage SEC/RA 11232 and RA 10173 compliance records and living-person consents' },
    { code: 'ethics:view_confidential', domain: 'administration', description: 'Access confidential ethics and mediation records' },
    { code: 'system:configure', domain: 'administration', description: 'Configure system settings, integrations, and technical maintenance' },
    { code: 'system:assign_roles', domain: 'administration', description: 'Assign institutional roles per documented Board/officer appointments' },
    { code: 'audit:view', domain: 'administration', description: 'Read institutional audit logs and security events' },
    { code: 'backup:export_sanitized', domain: 'administration', description: 'Export RA 10173 privacy-sanitized institutional snapshot' },
    { code: 'backup:export_encrypted_full', domain: 'administration', description: 'Create and verify AES-256-GCM encrypted full custodian recovery backup' },
  ];

  const insertPerm = db.prepare(
    `INSERT OR IGNORE INTO permissions (id, code, domain, description) VALUES (?, ?, ?, ?)`
  );
  for (const p of permissionsCatalog) {
    insertPerm.run(uuid(), p.code, p.domain, p.description);
  }

  // 3. Role-to-Permission Matrix (Explicitly excluding restricted powers from SYSTEM_ADMINISTRATOR)
  const matrix: Record<RoleCode, string[]> = {
    PUBLIC_VISITOR: [],
    APPLICANT: ['membership:apply'],
    REGULAR_MEMBER: ['membership:apply', 'membership:directory_view', 'genealogy:contribute', 'heritage:submit', 'election:cast_vote'],
    HONORARY_MEMBER: ['membership:directory_view', 'genealogy:contribute', 'heritage:submit'],
    YOUTH_PARTICIPANT: ['genealogy:contribute', 'heritage:submit'],
    PRESIDENT: [
      'membership:review', 'membership:decide', 'membership:view_private_pii', 'membership:directory_view',
      'governance:manage_board', 'governance:vote_resolution', 'committee:manage',
      'finance:approve_disbursement', 'finance:audit_view', 'community:manage',
      'content:publish', 'compliance:manage', 'system:assign_roles', 'audit:view',
      'backup:export_sanitized', 'backup:export_encrypted_full'
    ],
    VICE_PRESIDENT: [
      'membership:review', 'membership:decide', 'membership:directory_view',
      'governance:manage_board', 'governance:vote_resolution', 'committee:manage',
      'finance:approve_disbursement', 'finance:audit_view', 'community:manage', 'content:publish'
    ],
    TRUSTEE: [
      'membership:review', 'membership:decide', 'membership:directory_view',
      'governance:vote_resolution', 'committee:manage', 'finance:approve_disbursement', 'finance:audit_view', 'community:manage'
    ],
    SECRETARY: [
      'membership:review', 'membership:view_private_pii', 'membership:directory_view',
      'governance:manage_board', 'committee:manage', 'content:publish', 'compliance:manage', 'audit:view'
    ],
    TREASURER: [
      'finance:record', 'finance:approve_disbursement', 'finance:audit_view', 'membership:directory_view', 'compliance:manage'
    ],
    AUDIT_COMMITTEE: ['finance:audit_view', 'audit:view', 'committee:manage', 'compliance:manage', 'backup:export_sanitized'],
    ELECTION_COMMITTEE: ['election:administer', 'committee:manage', 'audit:view'],
    ETHICS_COMMITTEE: ['ethics:view_confidential', 'committee:manage'],
    MED_CON_COMMITTEE: ['ethics:view_confidential', 'committee:manage'],
    HERITAGE_OFFICER: ['genealogy:contribute', 'genealogy:verify', 'heritage:submit', 'heritage:publish', 'committee:manage'],
    DATA_PROTECTION_OFFICER: [
      'membership:view_private_pii', 'compliance:manage', 'audit:view', 'genealogy:verify',
      'backup:export_sanitized', 'backup:export_encrypted_full'
    ],
    // CRITICAL SEPARATION (Part 11):
    // System Administrator NEVER automatically receives:
    // - election:cast_vote
    // - finance:approve_disbursement / finance:record
    // - governance:vote_resolution / membership:decide
    // - ethics:view_confidential
    // - membership:view_private_pii
    // - backup:export_sanitized / backup:export_encrypted_full
    SYSTEM_ADMINISTRATOR: ['system:configure', 'system:assign_roles', 'audit:view', 'content:publish'],
  };

  const getRole = db.prepare(`SELECT id FROM roles WHERE code = ?`);
  const getPerm = db.prepare(`SELECT id FROM permissions WHERE code = ?`);
  const linkRP = db.prepare(`INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)`);

  for (const [roleCode, permCodes] of Object.entries(matrix)) {
    const roleRow = getRole.get(roleCode) as { id: string } | undefined;
    if (!roleRow) continue;
    for (const permCode of permCodes) {
      const permRow = getPerm.get(permCode) as { id: string } | undefined;
      if (permRow) {
        linkRP.run(roleRow.id, permRow.id);
      }
    }
  }

  // 4. Seed the 9 Standing Committees mandated in Part 7 (no invented chairpersons)
  const committeesCatalog = [
    {
      code: 'MEMBERSHIP',
      name: 'Membership Committee',
      mandate: 'Evaluates membership applications, verifies identity and family lineage declarations, recommends decisions to the Board, and oversees member good standing.',
    },
    {
      code: 'AUDIT',
      name: 'Audit Committee',
      mandate: 'Provides independent oversight of treasury controls, dual-authorization compliance, bank reconciliations, and institutional audit trails.',
    },
    {
      code: 'ELECTION',
      name: 'Election Committee',
      mandate: 'Administers institutional elections, candidate eligibility verification, voter eligibility snapshots, recount procedures, and protest adjudication.',
    },
    {
      code: 'ETHICS',
      name: 'Ethics Committee',
      mandate: 'Upholds institutional ethical standards, safeguards confidential ethics inquiries, and recommends disciplinary or corrective measures per approved Bylaws.',
    },
    {
      code: 'MED_CON',
      name: 'Mediation and Conciliation Committee',
      mandate: 'Facilitates respectful family reconciliation, mediation, and amicable resolution of internal disputes.',
    },
    {
      code: 'HERITAGE_ARCHIVES',
      name: 'Heritage and Archives Committee',
      mandate: 'Curates the multi-generational genealogy registry, verifies archival citations, preserves oral histories, and protects living-person privacy.',
    },
    {
      code: 'FINANCE',
      name: 'Finance Committee',
      mandate: 'Prepares institutional budgets, reviews committee allocations, supports transparent stewardship, and advises the Treasurer and Board.',
    },
    {
      code: 'EDUCATION_YOUTH',
      name: 'Education and Youth Committee',
      mandate: 'Administers scholarships, educational assistance, youth heritage participation, and next-generation leadership formation.',
    },
    {
      code: 'COMMUNITY_PARTNERSHIPS',
      name: 'Community and Partnerships Committee',
      mandate: 'Leads Nueva Era development initiatives, humanitarian assistance, heritage restoration, volunteer mobilization, and institutional partnerships.',
    },
  ];

  const insertCommittee = db.prepare(
    `INSERT OR IGNORE INTO committees (id, code, name, mandate, chairperson_name, meeting_schedule) VALUES (?, ?, ?, ?, ?, ?)`
  );
  for (const c of committeesCatalog) {
    insertCommittee.run(uuid(), c.code, c.name, c.mandate, null, 'Schedule pending committee configuration');
  }

  // 5. Seed Archive Categories
  const archiveCats = [
    { code: 'VITAL_RECORDS', name: 'Vital & Civil Records', description: 'Birth, marriage, baptismal, and death documentation.' },
    { code: 'HISTORICAL_DOCS', name: 'Historical Documents & Charters', description: 'Founding records, official correspondence, deeds, and civic manuscripts.' },
    { code: 'PHOTOGRAPHS', name: 'Historical Photographs', description: 'Archival family portraits, ancestral homes, and community gatherings.' },
    { code: 'ORAL_HISTORIES', name: 'Oral Histories & Testimonies', description: 'Recorded elder narratives, transcripts, and cultural chants.' },
    { code: 'MAPS_LANDMARKS', name: 'Historical Maps & Landmarks', description: 'Ancestral territories, Nueva Era landmarks, and heritage cartography.' },
  ];
  const insertCat = db.prepare(
    `INSERT OR IGNORE INTO archive_categories (id, code, name, description) VALUES (?, ?, ?, ?)`
  );
  for (const cat of archiveCats) {
    insertCat.run(uuid(), cat.code, cat.name, cat.description);
  }

  // 6. Seed Default Financial Account Structure (zero balance — real ledger derived solely from recorded transactions)
  const defaultAccounts = [
    { code: '1000-GEN', name: 'General Institutional Fund', type: 'GENERAL_FUND', restricted: 0 },
    { code: '1100-SCH', name: 'Education & Scholarship Restricted Fund', type: 'SCHOLARSHIP_FUND', restricted: 1 },
    { code: '1200-HER', name: 'Heritage & Archives Preservation Fund', type: 'HERITAGE_FUND', restricted: 1 },
    { code: '1300-COM', name: 'Community & Nueva Era Development Fund', type: 'RESTRICTED_FUND', restricted: 1 },
  ];
  const insertAcct = db.prepare(
    `INSERT OR IGNORE INTO financial_accounts (id, account_code, account_name, account_type, is_restricted) VALUES (?, ?, ?, ?, ?)`
  );
  for (const a of defaultAccounts) {
    insertAcct.run(uuid(), a.code, a.name, a.type, a.restricted);
  }

  // 7. Seed Configurable Institutional Settings (never inventing legal facts or incorporation status)
  const defaultSettings: Array<[string, string, string]> = [
    ['incorporation_status', 'PRE_INCORPORATION_PENDING_VERIFICATION', 'Legal incorporation status — must not represent PPLA as incorporated until Certificate of Incorporation is verified.'],
    ['sec_registration_number', 'PENDING_CONFIGURATION', 'Philippine SEC Certificate of Incorporation number once officially issued and verified.'],
    ['sec_certificate_date', 'PENDING_CONFIGURATION', 'Date of verified SEC Certificate of Incorporation.'],
    ['official_address', 'Nueva Era, Ilocos Norte, Philippines (Official Secretariat Address Pending Configuration)', 'Official institutional office address for public contact and legal notices.'],
    ['official_email', 'secretariat@ppla.org.ph (Pending Official Domain Verification)', 'Official Secretariat email address.'],
    ['official_phone', 'Pending Official Configuration', 'Official Secretariat telephone contact.'],
    ['bylaws_review_deadline_days', '30', 'Configurable Membership Committee review deadline in calendar days per approved Bylaws.'],
    ['bylaws_appeal_deadline_days', '15', 'Configurable membership rejection appeal window in calendar days per approved Bylaws.'],
    ['bylaws_quorum_percent', '50.01', 'Configurable General Assembly quorum percentage of active voting members per approved Bylaws.'],
    ['bylaws_regular_dues_php', '0', 'Configurable annual Regular Member dues in PHP (set by approved Board/Assembly resolution).'],
    ['remote_voting_policy', 'PENDING_CONSTITUTIONAL_APPROVAL', 'Remote voting authorization rule pending legal and Bylaws approval.'],
    ['proxy_voting_policy', 'PENDING_CONSTITUTIONAL_APPROVAL', 'Proxy voting authorization rule pending legal and Bylaws approval.'],
    ['founding_charter_status', 'DRAFT_PENDING_AUTHORIZED_UPLOAD', 'Status of uploaded Founding Charter, Articles of Incorporation, Constitution, and Bylaws.'],
    ['dpo_contact_email', 'dpo@ppla.org.ph (Pending Official DPO Designation)', 'Republic Act 10173 Data Protection Officer contact address.'],
    ['live_payments_enabled', 'false', 'Live online payment processing and bank withdrawals remain disabled until authorized banking credentials are verified.'],
    ['binding_electronic_elections_enabled', 'false', 'Binding electronic secret ballots remain disabled pending an independently audited cryptographic voting system.'],
  ];

  const insertSetting = db.prepare(
    `INSERT OR IGNORE INTO institutional_settings (setting_key, setting_value, description) VALUES (?, ?, ?)`
  );
  for (const [k, v, desc] of defaultSettings) {
    insertSetting.run(k, v, desc);
  }

  // 8. Seed Statutory Compliance Checklist (Philippine RA 10173 & RA 11232)
  const existingCompliance = db.prepare(`SELECT COUNT(*) as cnt FROM compliance_records`).get() as { cnt: number };
  if (existingCompliance.cnt === 0) {
    const insertComp = db.prepare(
      `INSERT INTO compliance_records (id, regulatory_body, requirement_title, statutory_basis, status, notes) VALUES (?, ?, ?, ?, ?, ?)`
    );
    insertComp.run(
      uuid(),
      'Securities and Exchange Commission (SEC)',
      'Verification of Certificate of Incorporation & Approved Bylaws',
      'Republic Act No. 11232 (Revised Corporation Code of the Philippines)',
      'PENDING',
      'Upload and verify official SEC Certificate of Incorporation before representing PPLA as incorporated.'
    );
    insertComp.run(
      uuid(),
      'Securities and Exchange Commission (SEC)',
      'Annual General Information Sheet (GIS) & Audited Financial Statements Filing',
      'Republic Act No. 11232 — Non-Stock Corporation Reporting',
      'PENDING',
      'Annual filing schedule to be activated upon verified incorporation.'
    );
    insertComp.run(
      uuid(),
      'National Privacy Commission (NPC)',
      'Designation of Data Protection Officer (DPO) & Privacy Manual Adoption',
      'Republic Act No. 10173 (Data Privacy Act of 2012)',
      'IN_PROGRESS',
      'Privacy consent logging, living-person genealogical protections, and role-based PII segregation are active in software; formal DPO registration pending institutional resolution.'
    );
  }
}
