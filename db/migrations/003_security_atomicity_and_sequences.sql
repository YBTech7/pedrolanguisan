-- ============================================================================
-- PEDRO PERLAS LANGUISAN ASSOCIATION (PPLA)
-- PostgreSQL Production Migration 003:
-- Security Hardening, Atomic Sequences, Idempotency Keys, Rate Limits,
-- MFA Recovery Codes, Encrypted Custodian Backup Artifacts & Migration Tracking
-- ============================================================================

-- 1. Schema Migration Version Tracking & Session Audit Metadata
CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS user_agent TEXT;

-- 2. Atomic Institutional Document Sequences (Eliminates COUNT(*)+1 races)
CREATE TABLE IF NOT EXISTS institutional_sequences (
  sequence_key TEXT PRIMARY KEY,
  last_value BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Shared Database-Backed Rate Limits & Lockouts
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  reset_at BIGINT NOT NULL,
  locked_until BIGINT
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits(reset_at);

-- 4. Financial & Critical Mutation Idempotency Store
CREATE TABLE IF NOT EXISTS idempotency_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key TEXT NOT NULL,
  scope TEXT NOT NULL,
  actor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status_code INTEGER NOT NULL,
  response_json TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (idempotency_key, scope, actor_id)
);

-- 5. Single-Use Hashed MFA Recovery Codes
CREATE TABLE IF NOT EXISTS mfa_recovery_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mfa_recovery_user ON mfa_recovery_codes(user_id);

-- 6. Verified & Encrypted Custodian Backup Artifacts
CREATE TABLE IF NOT EXISTS backup_artifacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  backup_type TEXT NOT NULL CHECK (backup_type IN ('SANITIZED_JSON', 'ENCRYPTED_FULL_CUSTODIAN')),
  sha256_checksum TEXT NOT NULL,
  is_encrypted BOOLEAN NOT NULL DEFAULT FALSE,
  encryption_alg TEXT,
  integrity_status TEXT NOT NULL,
  row_counts_json TEXT NOT NULL,
  payload_text TEXT NOT NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_verified_at TIMESTAMPTZ,
  last_verify_result TEXT
);

-- 7. Account Brute-Force Lockout & Email Deduplication Columns
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;

ALTER TABLE email_logs ADD COLUMN IF NOT EXISTS dedupe_key TEXT;
ALTER TABLE email_logs ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS idx_email_logs_dedupe ON email_logs(dedupe_key);

-- 8. Row Level Security for New Security-Critical Tables
ALTER TABLE mfa_recovery_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE backup_artifacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;

-- MFA recovery codes: accessible only by owning user (never System Administrator)
DROP POLICY IF EXISTS mfa_recovery_self_only ON mfa_recovery_codes;
CREATE POLICY mfa_recovery_self_only ON mfa_recovery_codes
  FOR SELECT
  USING (user_id = auth.uid());

-- Backup artifacts: strictly custodian-restricted to DPO or President (NEVER pure System Administrator)
DROP POLICY IF EXISTS backup_artifacts_custodian_only ON backup_artifacts;
CREATE POLICY backup_artifacts_custodian_only ON backup_artifacts
  FOR SELECT
  USING (
    ppla_has_role('DATA_PROTECTION_OFFICER')
    OR ppla_has_role('PRESIDENT')
  );

-- Idempotency keys: actor self-view only
DROP POLICY IF EXISTS idempotency_keys_self_only ON idempotency_keys;
CREATE POLICY idempotency_keys_self_only ON idempotency_keys
  FOR SELECT
  USING (actor_id = auth.uid());

-- 9. Record applied migrations
INSERT INTO schema_migrations (version, name)
VALUES
  ('001', '001_initial_schema.sql'),
  ('002', '002_rls_policies.sql'),
  ('003', '003_security_atomicity_and_sequences.sql')
ON CONFLICT (version) DO NOTHING;
