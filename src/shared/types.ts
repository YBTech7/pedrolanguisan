export type RoleCode =
  | 'PUBLIC_VISITOR'
  | 'APPLICANT'
  | 'REGULAR_MEMBER'
  | 'HONORARY_MEMBER'
  | 'YOUTH_PARTICIPANT'
  | 'PRESIDENT'
  | 'VICE_PRESIDENT'
  | 'TRUSTEE'
  | 'SECRETARY'
  | 'TREASURER'
  | 'AUDIT_COMMITTEE'
  | 'ELECTION_COMMITTEE'
  | 'ETHICS_COMMITTEE'
  | 'MED_CON_COMMITTEE'
  | 'HERITAGE_OFFICER'
  | 'DATA_PROTECTION_OFFICER'
  | 'SYSTEM_ADMINISTRATOR';

export type MembershipCategory = 'REGULAR' | 'HONORARY' | 'YOUTH_PARTICIPANT';

export type ApplicationStatus =
  | 'SUBMITTED'
  | 'IDENTITY_VERIFICATION'
  | 'FAMILY_RELATIONSHIP_VERIFICATION'
  | 'MEMBERSHIP_COMMITTEE_REVIEW'
  | 'BOARD_DECISION'
  | 'APPROVED'
  | 'REJECTED'
  | 'APPEAL_SUBMITTED'
  | 'ACTIVE';

export type VerificationStatus =
  | 'DOCUMENTED'
  | 'FAMILY TESTIMONY'
  | 'UNVERIFIED'
  | 'DISPUTED';

export interface AuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  mfaEnabled: boolean;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  roles: RoleCode[];
  permissions: string[];
  membership?: {
    id: string;
    membershipNumber: string;
    category: MembershipCategory;
    status: string;
    goodStanding: boolean;
    votingEligible: boolean;
    joinedAt: string;
    renewalDueAt: string | null;
    branchName?: string | null;
    cardSerial?: string | null;
  } | null;
}

export interface InstitutionalSettings {
  incorporation_status: string;
  sec_registration_number: string;
  sec_certificate_date: string;
  official_address: string;
  official_email: string;
  official_phone: string;
  bylaws_review_deadline_days: string;
  bylaws_appeal_deadline_days: string;
  bylaws_quorum_percent: string;
  bylaws_regular_dues_php: string;
  remote_voting_policy: string;
  proxy_voting_policy: string;
  founding_charter_status: string;
  dpo_contact_email: string;
  live_payments_enabled: string;
  binding_electronic_elections_enabled: string;
}

export type ServiceState = 'CONFIGURED' | 'CONNECTED' | 'OPERATIONAL' | 'FAILED' | 'NOT CONFIGURED';

export interface IntegrationStatus {
  localSqliteActive: boolean;
  databaseEngine: 'sqlite-local' | 'postgresql-configured';
  databaseState: ServiceState;
  supabaseConfigured: boolean;
  supabaseState: ServiceState;
  resendConfigured: boolean;
  resendState: ServiceState;
  paymentGatewayConfigured: boolean;
  paymentGatewayState: ServiceState;
  backupEncryptionConfigured: boolean;
  backupEncryptionState: ServiceState;
  adminPasscodeConfigured: boolean;
  bootstrapRequired: boolean;
  livePaymentsEnabled: boolean;
  bindingElectronicElectionsEnabled: boolean;
}

export interface DatabaseHealthStatus {
  engine: 'sqlite-local' | 'postgresql-configured' | 'postgresql-authoritative';
  sqliteIntegrity: string;
  postgresConfigured: boolean;
  postgresConnected: boolean;
  postgresError?: string | null;
  appliedMigrations: Array<{ version: string; name: string; applied_at: string }>;
  tableCounts: Record<string, number>;
  checkedAt: string;
}

export interface BackupArtifactSummary {
  id: string;
  backup_type: 'SANITIZED_JSON' | 'ENCRYPTED_FULL_CUSTODIAN';
  sha256_checksum: string;
  is_encrypted: number;
  encryption_alg: string | null;
  integrity_status: string;
  row_counts_json: string;
  created_by: string | null;
  created_at: string;
  last_verified_at: string | null;
  last_verify_result: string | null;
}
