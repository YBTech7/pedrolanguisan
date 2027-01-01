-- ============================================================================
-- PEDRO PERLAS LANGUISAN ASSOCIATION (PPLA)
-- PostgreSQL Production Migration 002: Row Level Security (RLS) Policies
-- Enforces RA 10173 data privacy, living-person protections, and strict
-- separation between System Administrator and Governance/Financial/PII authority.
-- ============================================================================

-- Helper function to inspect active institutional roles for auth.uid()
CREATE OR REPLACE FUNCTION ppla_has_role(required_role TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $
  SELECT EXISTS (
    SELECT 1
    FROM user_roles ur
    JOIN roles r ON r.id = ur.role_id
    WHERE ur.user_id = auth.uid()
      AND ur.revoked_at IS NULL
      AND r.code = required_role
  );
$$;

-- Enable RLS on sensitive tables
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE membership_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE ancestors ENABLE ROW LEVEL SECURITY;
ALTER TABLE heritage_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE ballots ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE privacy_consents ENABLE ROW LEVEL SECURITY;

-- 1. User Profiles: Self-access or DPO/Membership Officer only (NOT System Administrator)
CREATE POLICY user_profiles_self_or_authorized ON user_profiles
  FOR SELECT
  USING (
    user_id = auth.uid()
    OR ppla_has_role('DATA_PROTECTION_OFFICER')
    OR ppla_has_role('SECRETARY')
    OR (directory_consent = TRUE AND (ppla_has_role('REGULAR_MEMBER') OR ppla_has_role('HONORARY_MEMBER')))
  );

-- 2. Membership Applications: Applicant self-view or Membership Committee / Board / Secretary (NOT SysAdmin)
CREATE POLICY membership_apps_access ON membership_applications
  FOR SELECT
  USING (
    user_id = auth.uid()
    OR ppla_has_role('SECRETARY')
    OR ppla_has_role('PRESIDENT')
    OR ppla_has_role('TRUSTEE')
  );

-- 3. Ancestors: Public published non-living only; living persons require documented consent or Heritage Officer/DPO
CREATE POLICY ancestors_privacy_guard ON ancestors
  FOR SELECT
  USING (
    (is_published = TRUE AND visibility = 'PUBLIC' AND is_living = FALSE)
    OR (is_published = TRUE AND visibility = 'MEMBERS_ONLY' AND is_living = FALSE
        AND (ppla_has_role('REGULAR_MEMBER') OR ppla_has_role('HONORARY_MEMBER') OR ppla_has_role('YOUTH_PARTICIPANT')))
    OR ppla_has_role('HERITAGE_OFFICER')
    OR ppla_has_role('DATA_PROTECTION_OFFICER')
  );

-- 4. Heritage Records: Never expose unpublished or confidential records publicly
CREATE POLICY heritage_records_access ON heritage_records
  FOR SELECT
  USING (
    (is_published = TRUE AND classification = 'PUBLIC')
    OR (is_published = TRUE AND classification = 'MEMBERS_ONLY'
        AND (ppla_has_role('REGULAR_MEMBER') OR ppla_has_role('HONORARY_MEMBER') OR ppla_has_role('YOUTH_PARTICIPANT')))
    OR ppla_has_role('HERITAGE_OFFICER')
    OR ppla_has_role('DATA_PROTECTION_OFFICER')
  );

-- 5. Financial Expenses: Treasurer, Audit Committee, President, Vice President, Trustee only (NOT SysAdmin)
CREATE POLICY expenses_finance_roles_only ON expenses
  FOR SELECT
  USING (
    ppla_has_role('TREASURER')
    OR ppla_has_role('AUDIT_COMMITTEE')
    OR ppla_has_role('PRESIDENT')
    OR ppla_has_role('VICE_PRESIDENT')
    OR ppla_has_role('TRUSTEE')
  );

-- 6. Ballots: Deny all direct SELECT by any user role (including administrators) to protect ballot secrecy
CREATE POLICY ballots_no_individual_inspection ON ballots
  FOR SELECT
  USING (FALSE);

-- 7. Audit Logs: Append-only; readable by Audit Committee, DPO, President, System Administrator
CREATE POLICY audit_logs_read_authorized ON audit_logs
  FOR SELECT
  USING (
    ppla_has_role('AUDIT_COMMITTEE')
    OR ppla_has_role('DATA_PROTECTION_OFFICER')
    OR ppla_has_role('PRESIDENT')
    OR ppla_has_role('SYSTEM_ADMINISTRATOR')
  );

-- 8. Privacy Consents: Self or Data Protection Officer only
CREATE POLICY privacy_consents_self_or_dpo ON privacy_consents
  FOR SELECT
  USING (user_id = auth.uid() OR ppla_has_role('DATA_PROTECTION_OFFICER'));
