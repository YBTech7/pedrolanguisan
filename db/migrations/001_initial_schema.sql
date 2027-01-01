-- ============================================================================
-- PEDRO PERLAS LANGUISAN ASSOCIATION (PPLA)
-- PostgreSQL Production Migration 001: Normalized Institutional Schema
-- Covers all 9 core domains: identity, membership, genealogy, heritage,
-- governance, elections, finance, community, administration
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. IDENTITY DOMAIN
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_secret TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  middle_name TEXT,
  last_name TEXT NOT NULL,
  suffix TEXT,
  phone TEXT,
  address TEXT,
  municipality TEXT,
  province TEXT,
  country TEXT DEFAULT 'Philippines',
  birth_date DATE,
  directory_consent BOOLEAN NOT NULL DEFAULT FALSE,
  bio TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  is_governance_role BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  domain TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  granted_by UUID REFERENCES users(id),
  appointment_reference TEXT,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  UNIQUE (user_id, role_id)
);

-- ----------------------------------------------------------------------------
-- 2. GENEALOGY & FAMILY BRANCHES (declared before membership FKs)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS family_branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  progenitor_name TEXT,
  region_origin TEXT,
  description TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ancestors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID REFERENCES family_branches(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  maiden_name TEXT,
  generation_level INTEGER NOT NULL DEFAULT 1,
  is_living BOOLEAN NOT NULL DEFAULT FALSE,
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
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genealogical_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  source_type TEXT NOT NULL,
  citation TEXT NOT NULL,
  repository TEXT,
  reference_code TEXT,
  document_date TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS family_relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ancestor_id UUID NOT NULL REFERENCES ancestors(id) ON DELETE CASCADE,
  related_ancestor_id UUID NOT NULL REFERENCES ancestors(id) ON DELETE CASCADE,
  relationship_type TEXT NOT NULL
    CHECK (relationship_type IN ('PARENT_CHILD', 'SPOUSE', 'SIBLING', 'ADOPTIVE', 'OTHER_APPROVED')),
  source_id UUID REFERENCES genealogical_sources(id) ON DELETE SET NULL,
  source_evidence TEXT,
  verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
    CHECK (verification_status IN ('DOCUMENTED', 'FAMILY TESTIMONY', 'UNVERIFIED', 'DISPUTED')),
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ancestor_id <> related_ancestor_id)
);

CREATE TABLE IF NOT EXISTS genealogical_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('ANCESTOR', 'RELATIONSHIP')),
  entity_id UUID NOT NULL,
  previous_status TEXT,
  new_status TEXT NOT NULL CHECK (new_status IN ('DOCUMENTED', 'FAMILY TESTIMONY', 'UNVERIFIED', 'DISPUTED')),
  reviewer_id UUID REFERENCES users(id),
  review_notes TEXT NOT NULL,
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS living_person_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ancestor_id UUID NOT NULL REFERENCES ancestors(id) ON DELETE CASCADE,
  consent_granted BOOLEAN NOT NULL DEFAULT FALSE,
  legal_basis TEXT NOT NULL,
  consent_scope TEXT NOT NULL,
  recorded_by UUID REFERENCES users(id),
  consented_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. MEMBERSHIP DOMAIN
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS membership_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  applicant_name TEXT NOT NULL,
  email TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('REGULAR', 'HONORARY', 'YOUTH_PARTICIPANT')),
  branch_id UUID REFERENCES family_branches(id) ON DELETE SET NULL,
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
  review_deadline_at TIMESTAMPTZ,
  appeal_deadline_at TIMESTAMPTZ,
  privacy_consent_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS membership_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES membership_applications(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  storage_path TEXT NOT NULL,
  sha256_checksum TEXT,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_by UUID REFERENCES users(id),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS membership_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES membership_applications(id) ON DELETE CASCADE,
  stage TEXT NOT NULL,
  reviewer_id UUID NOT NULL REFERENCES users(id),
  recommendation TEXT NOT NULL CHECK (recommendation IN ('APPROVE', 'REJECT', 'REQUEST_INFO', 'VERIFIED')),
  notes TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS membership_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES membership_applications(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (decision IN ('APPROVED', 'REJECTED')),
  decided_by UUID NOT NULL REFERENCES users(id),
  board_resolution_ref TEXT,
  written_notice TEXT NOT NULL,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS membership_appeals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES membership_applications(id) ON DELETE CASCADE,
  appellant_id UUID NOT NULL REFERENCES users(id),
  grounds TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'UPHELD', 'DENIED')),
  resolution_notes TEXT,
  resolved_by UUID REFERENCES users(id),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  application_id UUID REFERENCES membership_applications(id),
  membership_number TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (category IN ('REGULAR', 'HONORARY', 'YOUTH_PARTICIPANT')),
  branch_id UUID REFERENCES family_branches(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'RESIGNED', 'REINSTATEMENT_PENDING', 'INACTIVE')),
  good_standing BOOLEAN NOT NULL DEFAULT TRUE,
  voting_eligible BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  renewal_due_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS membership_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  reason TEXT NOT NULL,
  changed_by UUID REFERENCES users(id),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS membership_dues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  fiscal_year INTEGER NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'PHP',
  status TEXT NOT NULL DEFAULT 'UNPAID' CHECK (status IN ('UNPAID', 'PAID', 'WAIVED', 'OVERDUE')),
  receipt_number TEXT,
  paid_at TIMESTAMPTZ,
  recorded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS membership_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  card_serial TEXT NOT NULL UNIQUE,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  revoked BOOLEAN NOT NULL DEFAULT FALSE
);

-- ----------------------------------------------------------------------------
-- 4. HERITAGE ARCHIVE DOMAIN
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS archive_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS heritage_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  accession_number TEXT NOT NULL UNIQUE,
  category_id UUID REFERENCES archive_categories(id),
  title TEXT NOT NULL,
  record_type TEXT NOT NULL CHECK (record_type IN ('DOCUMENT', 'PHOTOGRAPH', 'ORAL_HISTORY', 'MAP', 'ARTIFACT')),
  summary TEXT NOT NULL,
  historical_period TEXT,
  source_citation TEXT,
  classification TEXT NOT NULL DEFAULT 'PRIVATE' CHECK (classification IN ('PUBLIC', 'MEMBERS_ONLY', 'CONFIDENTIAL')),
  verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
    CHECK (verification_status IN ('DOCUMENTED', 'FAMILY TESTIMONY', 'UNVERIFIED', 'DISPUTED')),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES users(id),
  verified_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS historical_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id UUID NOT NULL REFERENCES heritage_records(id) ON DELETE CASCADE,
  document_date TEXT,
  language TEXT,
  transcription TEXT,
  file_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS photographs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id UUID NOT NULL REFERENCES heritage_records(id) ON DELETE CASCADE,
  captured_year TEXT,
  location TEXT,
  photographer TEXT,
  caption TEXT,
  file_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS oral_histories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id UUID NOT NULL REFERENCES heritage_records(id) ON DELETE CASCADE,
  narrator_name TEXT NOT NULL,
  interviewer_name TEXT,
  recorded_date TEXT,
  duration_minutes INTEGER,
  transcript_excerpt TEXT,
  file_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS archive_access_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id UUID NOT NULL REFERENCES heritage_records(id) ON DELETE CASCADE,
  role_code TEXT NOT NULL,
  can_view BOOLEAN NOT NULL DEFAULT FALSE,
  can_download BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS document_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id UUID NOT NULL REFERENCES heritage_records(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  change_summary TEXT NOT NULL,
  content_snapshot TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 5. GOVERNANCE DOMAIN
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS board_terms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  term_label TEXT NOT NULL UNIQUE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trustees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  seat_number INTEGER NOT NULL CHECK (seat_number BETWEEN 1 AND 9),
  full_name TEXT NOT NULL,
  officer_title TEXT,
  term_id UUID REFERENCES board_terms(id) ON DELETE SET NULL,
  stagger_class TEXT,
  appointment_record TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'VACANT', 'COMPLETED', 'RESIGNED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS committees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  mandate TEXT NOT NULL,
  chairperson_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  chairperson_name TEXT,
  meeting_schedule TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS committee_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  committee_id UUID NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  member_name TEXT NOT NULL,
  committee_role TEXT NOT NULL DEFAULT 'MEMBER',
  appointed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS assemblies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  assembly_type TEXT NOT NULL CHECK (assembly_type IN ('REGULAR_GENERAL_ASSEMBLY', 'SPECIAL_GENERAL_ASSEMBLY', 'BOARD_MEETING')),
  scheduled_at TIMESTAMPTZ NOT NULL,
  location TEXT NOT NULL,
  quorum_required_percent NUMERIC(5, 2) NOT NULL DEFAULT 50.01,
  eligible_voters_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'IN_SESSION', 'ADJOURNED', 'CANCELLED')),
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  committee_id UUID REFERENCES committees(id) ON DELETE SET NULL,
  assembly_id UUID REFERENCES assemblies(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  location TEXT,
  status TEXT NOT NULL DEFAULT 'SCHEDULED',
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assembly_id UUID NOT NULL REFERENCES assemblies(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  attendee_name TEXT NOT NULL,
  attendance_mode TEXT NOT NULL DEFAULT 'IN_PERSON' CHECK (attendance_mode IN ('IN_PERSON', 'REMOTE', 'PROXY')),
  is_voting_member BOOLEAN NOT NULL DEFAULT TRUE,
  checked_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS agendas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assembly_id UUID NOT NULL REFERENCES assemblies(id) ON DELETE CASCADE,
  item_order INTEGER NOT NULL,
  title TEXT NOT NULL,
  presenter TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS motions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assembly_id UUID NOT NULL REFERENCES assemblies(id) ON DELETE CASCADE,
  motion_text TEXT NOT NULL,
  moved_by TEXT NOT NULL,
  seconded_by TEXT,
  votes_for INTEGER NOT NULL DEFAULT 0,
  votes_against INTEGER NOT NULL DEFAULT 0,
  votes_abstain INTEGER NOT NULL DEFAULT 0,
  outcome TEXT NOT NULL DEFAULT 'PENDING' CHECK (outcome IN ('PENDING', 'CARRIED', 'DEFEATED', 'TABLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS resolutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resolution_number TEXT NOT NULL UNIQUE,
  assembly_id UUID REFERENCES assemblies(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'ADOPTED', 'SUPERSEDED', 'REVOKED')),
  adopted_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS minutes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assembly_id UUID NOT NULL REFERENCES assemblies(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  prepared_by UUID REFERENCES users(id),
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  approved_at TIMESTAMPTZ,
  published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 6. ELECTIONS DOMAIN
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS elections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  nomination_start TIMESTAMPTZ NOT NULL,
  nomination_end TIMESTAMPTZ NOT NULL,
  voting_start TIMESTAMPTZ NOT NULL,
  voting_end TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'NOMINATIONS_OPEN', 'ELIGIBILITY_FROZEN', 'OPEN', 'CLOSED', 'PROCLAIMED')),
  binding_electronic_ballot_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  cryptographic_audit_certificate_ref TEXT,
  remote_voting_rule TEXT NOT NULL DEFAULT 'PENDING_BYLAWS_APPROVAL',
  proxy_voting_rule TEXT NOT NULL DEFAULT 'PENDING_BYLAWS_APPROVAL',
  recount_procedure TEXT NOT NULL,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nominations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id UUID NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  nominee_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  nominee_name TEXT NOT NULL,
  position_title TEXT NOT NULL,
  nominated_by UUID REFERENCES users(id),
  eligibility_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (eligibility_status IN ('PENDING', 'VERIFIED', 'DISQUALIFIED')),
  verification_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id UUID NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  nomination_id UUID REFERENCES nominations(id) ON DELETE SET NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  position_title TEXT NOT NULL,
  platform_statement TEXT,
  verified_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS voter_eligibility_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id UUID NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  membership_number TEXT NOT NULL,
  snapshot_hash TEXT NOT NULL,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (election_id, member_id)
);

CREATE TABLE IF NOT EXISTS voting_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id UUID NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  credential_hash TEXT NOT NULL UNIQUE,
  has_voted BOOLEAN NOT NULL DEFAULT FALSE,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  used_at TIMESTAMPTZ,
  UNIQUE (election_id, member_id)
);

-- Ballots table stores NO voter_id / user_id / member_id to enforce identity separation.
CREATE TABLE IF NOT EXISTS ballots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id UUID NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  ballot_commitment_hash TEXT NOT NULL UNIQUE,
  encrypted_payload TEXT NOT NULL,
  cast_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS election_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id UUID NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  candidate_id UUID REFERENCES candidates(id) ON DELETE SET NULL,
  position_title TEXT NOT NULL,
  candidate_name TEXT NOT NULL,
  verified_vote_count INTEGER NOT NULL DEFAULT 0,
  proclamation_text TEXT,
  proclaimed_by UUID REFERENCES users(id),
  proclaimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS election_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id UUID NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  actor_id UUID REFERENCES users(id),
  details TEXT NOT NULL,
  event_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS election_protests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id UUID NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  filed_by UUID REFERENCES users(id),
  grounds TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'FILED' CHECK (status IN ('FILED', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED')),
  resolution TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

-- ----------------------------------------------------------------------------
-- 7. FINANCE & TREASURY DOMAIN
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS financial_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_code TEXT NOT NULL UNIQUE,
  account_name TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK (account_type IN ('GENERAL_FUND', 'RESTRICTED_FUND', 'SCHOLARSHIP_FUND', 'HERITAGE_FUND', 'OPERATING')),
  currency TEXT NOT NULL DEFAULT 'PHP',
  is_restricted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fiscal_year INTEGER NOT NULL,
  committee_id UUID REFERENCES committees(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  allocated_amount NUMERIC(14, 2) NOT NULL CHECK (allocated_amount >= 0),
  approved_resolution_ref TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES financial_accounts(id) ON DELETE SET NULL,
  contributor_name TEXT NOT NULL,
  member_id UUID REFERENCES members(id) ON DELETE SET NULL,
  contribution_type TEXT NOT NULL CHECK (contribution_type IN ('DUES', 'CONTRIBUTION', 'FUNDRAISING', 'GRANT')),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'PHP',
  restricted_purpose TEXT,
  reference_number TEXT,
  recorded_by UUID NOT NULL REFERENCES users(id),
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES financial_accounts(id) ON DELETE SET NULL,
  donor_name TEXT NOT NULL,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'PHP',
  purpose TEXT NOT NULL,
  is_restricted BOOLEAN NOT NULL DEFAULT FALSE,
  receipt_number TEXT,
  recorded_by UUID NOT NULL REFERENCES users(id),
  donated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES financial_accounts(id) ON DELETE SET NULL,
  committee_id UUID REFERENCES committees(id) ON DELETE SET NULL,
  payee_name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'PHP',
  supporting_doc_ref TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING_FIRST_APPROVAL'
    CHECK (status IN ('PENDING_FIRST_APPROVAL', 'PENDING_SECOND_APPROVAL', 'APPROVED', 'DISBURSED', 'REJECTED')),
  created_by UUID NOT NULL REFERENCES users(id),
  first_approver_id UUID REFERENCES users(id),
  second_approver_id UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (first_approver_id IS NULL OR first_approver_id <> created_by),
  CHECK (second_approver_id IS NULL OR (second_approver_id <> created_by AND second_approver_id <> first_approver_id))
);

CREATE TABLE IF NOT EXISTS disbursements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id UUID NOT NULL REFERENCES expenses(id) ON DELETE RESTRICT,
  voucher_number TEXT NOT NULL UNIQUE,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL,
  executed_by UUID NOT NULL REFERENCES users(id),
  disbursed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number TEXT NOT NULL UNIQUE,
  payer_name TEXT NOT NULL,
  receipt_type TEXT NOT NULL,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'PHP',
  purpose TEXT NOT NULL,
  issued_by UUID NOT NULL REFERENCES users(id),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reimbursements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claimant_id UUID NOT NULL REFERENCES users(id),
  expense_id UUID REFERENCES expenses(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  supporting_doc_ref TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED', 'APPROVED', 'PAID', 'REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reconciliations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES financial_accounts(id) ON DELETE RESTRICT,
  period_label TEXT NOT NULL,
  statement_balance NUMERIC(14, 2) NOT NULL,
  ledger_balance NUMERIC(14, 2) NOT NULL,
  variance NUMERIC(14, 2) NOT NULL,
  notes TEXT,
  reconciled_by UUID NOT NULL REFERENCES users(id),
  reconciled_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS financial_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id UUID NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  approver_id UUID NOT NULL REFERENCES users(id),
  approval_step INTEGER NOT NULL CHECK (approval_step IN (1, 2)),
  decision TEXT NOT NULL CHECK (decision IN ('APPROVED', 'REJECTED')),
  remarks TEXT,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 8. COMMUNITY DEVELOPMENT DOMAIN
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  program_area TEXT NOT NULL CHECK (
    program_area IN (
      'SCHOLARSHIPS', 'EDUCATION_ASSISTANCE', 'YOUTH_LEADERSHIP', 'CULTURAL_PRESERVATION',
      'COMMUNITY_ASSISTANCE', 'HUMANITARIAN', 'NUEVA_ERA_DEVELOPMENT', 'HERITAGE_RESTORATION',
      'VOLUNTEER_INITIATIVE', 'INSTITUTIONAL_PARTNERSHIP'
    )
  ),
  description TEXT NOT NULL,
  committee_id UUID REFERENCES committees(id) ON DELETE SET NULL,
  project_manager_name TEXT,
  objectives TEXT NOT NULL,
  budget_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  funding_sources TEXT,
  implementation_schedule TEXT,
  outcome_indicators TEXT,
  status TEXT NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED', 'ACTIVE', 'COMPLETED', 'ON_HOLD')),
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  location TEXT,
  start_date DATE,
  end_date DATE,
  status TEXT NOT NULL DEFAULT 'PLANNED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS beneficiaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  beneficiary_code TEXT NOT NULL,
  category TEXT NOT NULL,
  municipality TEXT,
  assistance_summary TEXT NOT NULL,
  recorded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scholarships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID REFERENCES programs(id) ON DELETE SET NULL,
  academic_year TEXT NOT NULL,
  scholar_code TEXT NOT NULL,
  school_level TEXT NOT NULL,
  grant_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS volunteers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID REFERENCES programs(id) ON DELETE SET NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  volunteer_name TEXT NOT NULL,
  role_assignment TEXT NOT NULL,
  hours_logged NUMERIC(8, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS partnerships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_name TEXT NOT NULL,
  partner_type TEXT NOT NULL,
  scope_summary TEXT NOT NULL,
  grant_value NUMERIC(14, 2) DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('PROPOSED', 'ACTIVE', 'COMPLETED', 'INACTIVE')),
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS program_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  report_type TEXT NOT NULL CHECK (report_type IN ('PROGRESS', 'OUTCOME', 'COMPLETION')),
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  metrics_summary TEXT,
  submitted_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 9. ADMINISTRATION, COMPLIANCE & AUDIT DOMAIN
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('ANNOUNCEMENT', 'NEWS', 'PUBLICATION', 'EVENT')),
  summary TEXT NOT NULL,
  body TEXT NOT NULL,
  event_date TIMESTAMPTZ,
  event_location TEXT,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  published_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS email_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_email TEXT NOT NULL,
  template_name TEXT NOT NULL,
  subject TEXT NOT NULL,
  delivery_status TEXT NOT NULL,
  provider_response TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS compliance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  regulatory_body TEXT NOT NULL,
  requirement_title TEXT NOT NULL,
  statutory_basis TEXT NOT NULL,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLIANT', 'OVERDUE')),
  notes TEXT,
  updated_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS privacy_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL,
  policy_version TEXT NOT NULL,
  granted BOOLEAN NOT NULL DEFAULT TRUE,
  ip_address TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_email TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details TEXT,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ip_address TEXT,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for core query performance
CREATE INDEX IF NOT EXISTS idx_membership_apps_status ON membership_applications(status);
CREATE INDEX IF NOT EXISTS idx_members_status ON members(status);
CREATE INDEX IF NOT EXISTS idx_ancestors_branch ON ancestors(branch_id);
CREATE INDEX IF NOT EXISTS idx_heritage_classification ON heritage_records(classification, is_published);
CREATE INDEX IF NOT EXISTS idx_expenses_status ON expenses(status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_created ON security_events(created_at DESC);
