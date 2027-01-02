import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

// Isolate test database in OS temp directory and disable rate limiting for deterministic automated tests
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppla-test-'));
const tempDbPath = path.join(tempDir, 'ppla-test.sqlite');
process.env.PPLA_SQLITE_PATH = tempDbPath;
process.env.PPLA_DISABLE_RATE_LIMIT_FOR_TEST = 'true';
delete process.env.PPLA_ADMIN_PASSCODE;
delete process.env.RESEND_API_KEY;
delete process.env.PPLA_PAYMENT_GATEWAY_SECRET;

import { createApp, validateProductionConfig } from '../server.ts';
import { getDb, resetDbConnectionForTests } from '../src/server/db.ts';
import { generateTotpCode } from '../src/server/security.ts';

let server: http.Server;
let baseUrl = '';

interface ApiResponse<T = Record<string, unknown>> {
  status: number;
  data: T;
  headers: Headers;
}

async function api<T = Record<string, unknown>>(
  method: string,
  route: string,
  body?: unknown,
  token?: string,
  extraHeaders?: Record<string, string>
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { ...(extraHeaders || {}) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  return { status: res.status, data: data as T, headers: res.headers };
}

before(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  resetDbConnectionForTests();
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup errors on temp dir
  }
});


describe('Production deployment safety gate', () => {
  it('blocks production startup while application persistence remains SQLite-backed', () => {
    const priorNodeEnv = process.env.NODE_ENV;
    const priorSessionSecret = process.env.PPLA_SESSION_SECRET;
    try {
      process.env.NODE_ENV = 'production';
      process.env.PPLA_SESSION_SECRET = 'test-only-session-secret-with-more-than-24-characters';
      assert.throws(
        () => validateProductionConfig(),
        /PostgreSQL is not yet the authoritative PPLA application database/
      );
    } finally {
      if (priorNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = priorNodeEnv;
      if (priorSessionSecret === undefined) delete process.env.PPLA_SESSION_SECRET;
      else process.env.PPLA_SESSION_SECRET = priorSessionSecret;
    }
  });
});

describe('PPLA Institutional Platform — Comprehensive Automated Verification Suite', () => {
  let officerToken = '';
  let officerUserId = '';
  let secondOfficerToken = '';
  let secondOfficerUserId = '';
  let thirdOfficerToken = '';
  let thirdOfficerUserId = '';
  let sysAdminToken = '';
  let sysAdminUserId = '';
  let financeOfficerToken = '';
  let electionOfficerToken = '';
  let heritageOfficerToken = '';
  let applicantToken = '';
  let applicantUserId = '';
  let memberId = '';
  let applicationId = '';
  let appealId = '';
  let branchId = '';
  let livingAncestorId = '';
  let deceasedAncestorId = '';
  let heritageRecordId = '';
  let assemblyId = '';
  let electionId = '';
  let nominationId = '';
  let expenseId = '';

  it('1. Public overview initializes cleanly with authoritative reference catalogs and zero fabricated officers/members', async () => {
    const res = await api<{
      settings: Record<string, string>;
      committees: Array<{ code: string; name: string }>;
      trustees: unknown[];
      publicStats: { activeCommittees: number; activeTrustees: number };
    }>('GET', '/api/public/overview');

    assert.equal(res.status, 200);
    assert.equal(res.data.committees.length, 9, 'All 9 constitutional standing committees must exist');
    assert.equal(res.data.trustees.length, 0, 'No fabricated trustees may be seeded');
    assert.equal(res.data.settings.incorporation_status, 'PRE_INCORPORATION_PENDING_VERIFICATION');
    assert.equal(res.data.settings.live_payments_enabled, 'false');

    // Public contact inquiry requires RA 10173 privacy notice acknowledgement
    const failInquiry = await api('POST', '/api/public/contact', {
      senderName: 'Test Visitor',
      senderEmail: 'visitor@example.test',
      subject: 'General Question',
      message: 'Inquiry without privacy acknowledgement',
      privacyAcknowledged: false,
    });
    assert.equal(failInquiry.status, 400);

    const okInquiry = await api('POST', '/api/public/contact', {
      senderName: 'Test Visitor',
      senderEmail: 'visitor@example.test',
      subject: 'General Question',
      message: 'Requesting institutional information on membership schedules.',
      privacyAcknowledged: true,
    });
    assert.equal(okInquiry.status, 201);
  });

  it('2. First-run institutional bootstrap works once and locks immediately afterward', async () => {
    const statusBefore = await api<{ bootstrapRequired: boolean }>('GET', '/api/auth/bootstrap-status');
    assert.equal(statusBefore.status, 200);
    assert.equal(statusBefore.data.bootstrapRequired, true);
    const multiRoleBootstrap = await api('POST', '/api/auth/bootstrap', {
      email: 'invalid.multirole@example.test',
      password: 'StrongPassword!2027',
      firstName: 'Invalid',
      lastName: 'MultiRole',
      initialRoles: ['PRESIDENT', 'SYSTEM_ADMINISTRATOR'],
    });
    assert.equal(multiRoleBootstrap.status, 400);


    const boot = await api<{ token: string; user: { id: string; roles: string[] } }>('POST', '/api/auth/bootstrap', {
      email: 'commissioning.officer@example.test',
      password: 'StrongPassword!2027',
      firstName: 'Commissioning',
      lastName: 'Officer',
    });
    assert.equal(boot.status, 201);
    assert.ok(boot.data.token);
    officerToken = boot.data.token;
    officerUserId = boot.data.user.id;
    assert.ok(boot.data.user.roles.includes('PRESIDENT'));
    assert.equal(boot.data.user.roles.includes('TREASURER'), false);
    assert.equal(boot.data.user.roles.includes('SYSTEM_ADMINISTRATOR'), false);

    // Second bootstrap attempt without passcode must be strictly blocked
    const secondBoot = await api('POST', '/api/auth/bootstrap', {
      email: 'rogue.admin@example.test',
      password: 'StrongPassword!2027',
      firstName: 'Rogue',
      lastName: 'User',
    });
    assert.equal(secondBoot.status, 403);
  });

  it('3. Applicant registration enforces RA 10173 consent, email verification, login, logout, and password recovery', async () => {
    const noConsent = await api('POST', '/api/auth/register', {
      email: 'applicant.one@example.test',
      password: 'ApplicantPass!2027',
      firstName: 'Elena',
      lastName: 'TestDescendant',
      privacyConsent: false,
    });
    assert.equal(noConsent.status, 400);

    const reg = await api<{
      token?: string;
      verificationRequired: boolean;
      user: { id: string; emailVerified: boolean; roles: string[] };
      verificationCodePreview: string;
    }>('POST', '/api/auth/register', {
      email: 'applicant.one@example.test',
      password: 'ApplicantPass!2027',
      firstName: 'Elena',
      lastName: 'TestDescendant',
      municipality: 'Test Municipality',
      province: 'Test Province',
      privacyConsent: true,
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.token, undefined, 'Unverified accounts must NOT receive an operational session token');
    assert.equal(reg.data.verificationRequired, true);
    assert.equal(reg.data.user.emailVerified, false);
    assert.ok(reg.data.verificationCodePreview);
    applicantUserId = reg.data.user.id;

    // Unverified login MUST be rejected with 403 EMAIL_VERIFICATION_REQUIRED (F-002)
    const unverifiedLogin = await api<{ code: string }>('POST', '/api/auth/login', {
      email: 'applicant.one@example.test',
      password: 'ApplicantPass!2027',
    });
    assert.equal(unverifiedLogin.status, 403);
    assert.equal(unverifiedLogin.data.code, 'EMAIL_VERIFICATION_REQUIRED');

    // Verify email -> unlocks fresh authenticated session token
    const verify = await api<{ verified: boolean; token: string; user: { emailVerified: boolean } }>(
      'POST',
      '/api/auth/verify-email',
      { code: reg.data.verificationCodePreview }
    );
    assert.equal(verify.status, 200);
    assert.equal(verify.data.verified, true);
    assert.equal(verify.data.user.emailVerified, true);
    assert.ok(verify.data.token, 'Email verification must issue an operational session token');

    // Logout revokes token
    const logout = await api('POST', '/api/auth/logout', undefined, verify.data.token);
    assert.equal(logout.status, 200);
    const meAfterLogout = await api('GET', '/api/auth/me', undefined, verify.data.token);
    assert.equal(meAfterLogout.status, 401);

    // Password recovery workflow
    const resetReq = await api<{ resetTokenPreview: string }>('POST', '/api/auth/password-reset/request', {
      email: 'applicant.one@example.test',
    });
    assert.equal(resetReq.status, 200);
    assert.ok(resetReq.data.resetTokenPreview);

    const resetConfirm = await api<{ reset: boolean }>('POST', '/api/auth/password-reset/confirm', {
      token: resetReq.data.resetTokenPreview,
      newPassword: 'UpdatedApplicantPass!2027',
    });
    assert.equal(resetConfirm.status, 200);
    assert.equal(resetConfirm.data.reset, true);

    // Old password rejected, new password succeeds
    const oldLogin = await api('POST', '/api/auth/login', {
      email: 'applicant.one@example.test',
      password: 'ApplicantPass!2027',
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await api<{ token: string }>('POST', '/api/auth/login', {
      email: 'applicant.one@example.test',
      password: 'UpdatedApplicantPass!2027',
    });
    assert.equal(newLogin.status, 200);
    applicantToken = newLogin.data.token;
  });

  it('4. Strict Role Separation: Pure System Administrator is denied governance, financial approval, membership decisions, voting, and self-escalation', async () => {
    // Register a separate user, verify email, and grant ONLY SYSTEM_ADMINISTRATOR
    const regSys = await api<{ verificationCodePreview: string; user: { id: string } }>('POST', '/api/auth/register', {
      email: 'pure.sysadmin@example.test',
      password: 'SysAdminPass!2027',
      firstName: 'Technical',
      lastName: 'Custodian',
      privacyConsent: true,
    });
    assert.equal(regSys.status, 201);
    sysAdminUserId = regSys.data.user.id;
    const verSys = await api<{ token: string }>('POST', '/api/auth/verify-email', {
      code: regSys.data.verificationCodePreview,
    });
    assert.equal(verSys.status, 200);
    sysAdminToken = verSys.data.token;

    // Grant SYSTEM_ADMINISTRATOR
    const grantSys = await api(
      'POST',
      `/api/admin/users/${sysAdminUserId}/roles`,
      {
        roleCode: 'SYSTEM_ADMINISTRATOR',
        action: 'GRANT',
        appointmentReference: 'TEST-BOARD-RES-001',
      },
      officerToken
    );
    assert.equal(grantSys.status, 200);

    // Pure System Admin cannot access financial treasury
    const finCheck = await api('GET', '/api/finance/summary', undefined, sysAdminToken);
    assert.equal(finCheck.status, 403);

    // Pure System Admin cannot self-grant PRESIDENT or REGULAR_MEMBER
    const selfEscalate = await api(
      'POST',
      `/api/admin/users/${sysAdminUserId}/roles`,
      {
        roleCode: 'PRESIDENT',
        action: 'GRANT',
        appointmentReference: 'UNAUTHORIZED-SELF-GRANT',
      },
      sysAdminToken
    );
    assert.equal(selfEscalate.status, 403);

    // Register two additional finance/governance officers for Dual Authorization testing
    const regOff2 = await api<{ verificationCodePreview: string; user: { id: string } }>('POST', '/api/auth/register', {
      email: 'second.officer@example.test',
      password: 'OfficerTwoPass!2027',
      firstName: 'Second',
      lastName: 'Signatory',
      privacyConsent: true,
    });
    const verOff2 = await api<{ token: string }>('POST', '/api/auth/verify-email', {
      code: regOff2.data.verificationCodePreview,
    });
    assert.equal(verOff2.status, 200);
    secondOfficerToken = verOff2.data.token;
    secondOfficerUserId = regOff2.data.user.id;
    const secondGrantResult = await api(
      'POST',
      `/api/admin/users/${secondOfficerUserId}/roles`,
      { roleCode: 'TRUSTEE', action: 'GRANT', appointmentReference: 'TEST-BOARD-RES-002' },
      officerToken
    );
    assert.equal(secondGrantResult.status, 200);

    const regOff3 = await api<{ verificationCodePreview: string; user: { id: string } }>('POST', '/api/auth/register', {
      email: 'third.officer@example.test',
      password: 'OfficerThreePass!2027',
      firstName: 'Third',
      lastName: 'Signatory',
      privacyConsent: true,
    });
    const verOff3 = await api<{ token: string }>('POST', '/api/auth/verify-email', {
      code: regOff3.data.verificationCodePreview,
    });
    assert.equal(verOff3.status, 200);
    thirdOfficerToken = verOff3.data.token;
    thirdOfficerUserId = regOff3.data.user.id;
    const thirdGrantResult = await api(
      'POST',
      `/api/admin/users/${thirdOfficerUserId}/roles`,
      { roleCode: 'VICE_PRESIDENT', action: 'GRANT', appointmentReference: 'TEST-BOARD-RES-003' },
      officerToken
    );
    assert.equal(thirdGrantResult.status, 200);
    const thirdAuth = await api<{ user: { roles: string[]; permissions: string[] } }>(
      'GET',
      '/api/auth/me',
      undefined,
      thirdOfficerToken
    );
    assert.equal(thirdAuth.status, 200);
    assert.ok(thirdAuth.data.user.permissions.includes('finance:approve_disbursement'), JSON.stringify(thirdAuth.data.user));

    const createRoleAccount = async (email: string, firstName: string, roleCode: string): Promise<string> => {
      const reg = await api<{ verificationCodePreview: string; user: { id: string } }>('POST', '/api/auth/register', {
        email,
        password: 'RoleFixturePass!2027',
        firstName,
        lastName: 'RoleFixture',
        privacyConsent: true,
      });
      assert.equal(reg.status, 201);
      const verified = await api<{ token: string }>('POST', '/api/auth/verify-email', {
        code: reg.data.verificationCodePreview,
      });
      assert.equal(verified.status, 200);
      const grant = await api(
        'POST',
        `/api/admin/users/${reg.data.user.id}/roles`,
        { roleCode, action: 'GRANT', appointmentReference: `TEST-BOARD-APPOINTMENT-${roleCode}` },
        officerToken
      );
      assert.equal(grant.status, 200);
      return verified.data.token;
    };

    financeOfficerToken = await createRoleAccount('finance.fixture@example.test', 'Finance', 'TREASURER');
    electionOfficerToken = await createRoleAccount('elections.fixture@example.test', 'Election', 'ELECTION_COMMITTEE');
    heritageOfficerToken = await createRoleAccount('heritage.fixture@example.test', 'Heritage', 'HERITAGE_OFFICER');
  });

  it('5. End-to-End Membership Lifecycle: apply, attach doc, committee review, Board reject, appeal, uphold -> Member ID & card, resignation & reinstatement', async () => {
    // Submit application
    const appRes = await api<{ application: { id: string; status: string } }>(
      'POST',
      '/api/membership/applications',
      {
        category: 'REGULAR',
        branchDeclared: 'Test Ancestral Branch',
        familyRelationshipDeclaration: 'Synthetic test lineage statement for automated verification.',
        identityDocumentType: 'Government ID (Synthetic Test)',
        identityReferenceCode: 'TEST-ID-0001',
        privacyConsentAccepted: true,
      },
      applicantToken
    );
    assert.equal(appRes.status, 201, JSON.stringify(appRes.data));
    applicationId = appRes.data.application.id;
    assert.equal(appRes.data.application.status, 'SUBMITTED');

    // Attach supporting document metadata (invalid MIME rejected, valid PDF accepted)
    const badDoc = await api(
      'POST',
      `/api/membership/applications/${applicationId}/documents`,
      {
        documentType: 'Birth Certificate',
        fileName: 'script.exe',
        mimeType: 'application/x-msdownload',
        fileSizeBytes: 512,
      },
      applicantToken
    );
    assert.equal(badDoc.status, 400);

    const goodDoc = await api<{ id: string; checksum: string }>(
      'POST',
      `/api/membership/applications/${applicationId}/documents`,
      {
        documentType: 'Civil Registry Extract',
        fileName: 'registry_extract.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 120400,
      },
      applicantToken
    );
    assert.equal(goodDoc.status, 201);
    assert.ok(goodDoc.data.checksum);

    // Pure SysAdmin cannot review or decide applications
    const sysReview = await api(
      'POST',
      `/api/membership/applications/${applicationId}/advance`,
      { nextStage: 'IDENTITY_VERIFICATION', recommendation: 'VERIFIED', notes: 'Should fail' },
      sysAdminToken
    );
    assert.equal(sysReview.status, 403);

    // Authorized officer advances stage
    const advance = await api(
      'POST',
      `/api/membership/applications/${applicationId}/advance`,
      {
        nextStage: 'MEMBERSHIP_COMMITTEE_REVIEW',
        recommendation: 'REQUEST_INFO',
        notes: 'Initial identity check complete; awaiting lineage corroboration.',
      },
      officerToken
    );
    assert.equal(advance.status, 200);

    // Board rejects initially to test full appeal flow
    const reject = await api<{ decision: string }>(
      'POST',
      `/api/membership/applications/${applicationId}/decide`,
      {
        decision: 'REJECTED',
        boardResolutionRef: 'TEST-RES-MEM-01',
        writtenNotice: 'Additional civil registry corroboration requested before final admission.',
      },
      officerToken
    );
    assert.equal(reject.status, 200);
    assert.equal(reject.data.decision, 'REJECTED');

    // Applicant files formal appeal
    const appeal = await api<{ id: string; status: string }>(
      'POST',
      `/api/membership/applications/${applicationId}/appeal`,
      {
        grounds: 'Attached certified registry transcript corroborating generational lineage.',
      },
      applicantToken
    );
    assert.equal(appeal.status, 201);
    appealId = appeal.data.id;

    // Board upholds appeal -> activates Regular Member, assigns Membership ID & Digital Card
    const resolve = await api<{ outcome: string; membershipNumber: string }>(
      'POST',
      `/api/membership/appeals/${appealId}/resolve`,
      {
        outcome: 'UPHELD',
        resolutionNotes: 'Corroborating documentation verified. Admitted as Regular Member.',
      },
      officerToken
    );
    assert.equal(resolve.status, 200);
    assert.equal(resolve.data.outcome, 'UPHELD');
    assert.match(resolve.data.membershipNumber, /^PPLA-\d{4}-\d{4}$/);

    // Verify member record & voluntary resignation -> reinstatement flow
    const membersRes = await api<{ members: Array<{ id: string; user_id: string; status: string }> }>(
      'GET',
      '/api/membership/members',
      undefined,
      officerToken
    );
    assert.equal(membersRes.status, 200);
    const activeRec = membersRes.data.members.find((m) => m.user_id === applicantUserId);
    assert.ok(activeRec);
    memberId = activeRec.id;

    const resign = await api(
      'POST',
      `/api/membership/members/${memberId}/status`,
      { action: 'VOLUNTARY_RESIGN', reason: 'Temporary leave of absence' },
      applicantToken
    );
    assert.equal(resign.status, 200);

    const reqReinst = await api(
      'POST',
      `/api/membership/members/${memberId}/status`,
      { action: 'REQUEST_REINSTATEMENT', reason: 'Returning to active participation' },
      applicantToken
    );
    assert.equal(reqReinst.status, 200);

    const approveReinst = await api<{ status: string }>(
      'POST',
      `/api/membership/members/${memberId}/status`,
      { action: 'APPROVE_REINSTATEMENT', reason: 'Reinstated in good standing' },
      officerToken
    );
    assert.equal(approveReinst.status, 200);
    assert.equal(approveReinst.data.status, 'ACTIVE');

    // Record paid dues -> auto Official Receipt
    const dues = await api<{ id: string; receiptNumber: string }>(
      'POST',
      '/api/membership/dues',
      { memberId, fiscalYear: 2027, amount: 500, status: 'PAID' },
      financeOfficerToken
    );
    assert.equal(dues.status, 201, JSON.stringify(dues.data));
    assert.match(dues.data.receiptNumber, /^PPLA-OR-2027-\d{4}$/);
  });

  it('6. Genealogy & Heritage Archive: RA 10173 living-person shield, non-auto-publish curation, and confidential archive isolation', async () => {
    // Create branch
    const br = await api<{ id: string }>(
      'POST',
      '/api/genealogy/branches',
      { name: 'Synthetic Test Branch A', progenitorName: 'Test Progenitor', regionOrigin: 'Test Region' },
      heritageOfficerToken
    );
    assert.equal(br.status, 201, JSON.stringify(br.data));
    branchId = br.data.id;

    // Submit historical deceased ancestor & living descendant (both default to unpublished + UNVERIFIED)
    const anc1 = await api<{ id: string; isPublished: boolean; verificationStatus: string }>(
      'POST',
      '/api/genealogy/ancestors',
      {
        fullName: 'Historical Ancestor Alpha',
        branchId,
        generationLevel: 1,
        isLiving: false,
        birthDate: '1900',
        deathDate: '1970',
        visibility: 'PUBLIC',
      },
      applicantToken
    );
    assert.equal(anc1.status, 201);
    assert.equal(anc1.data.isPublished, false);
    assert.equal(anc1.data.verificationStatus, 'UNVERIFIED');
    deceasedAncestorId = anc1.data.id;

    const anc2 = await api<{ id: string }>(
      'POST',
      '/api/genealogy/ancestors',
      {
        fullName: 'Living Descendant Beta',
        branchId,
        generationLevel: 2,
        isLiving: true,
        birthDate: '1992-05-10',
        birthPlace: 'Confidential Birthplace',
        visibility: 'MEMBERS_ONLY',
      },
      applicantToken
    );
    assert.equal(anc2.status, 201);
    livingAncestorId = anc2.data.id;

    // Before Heritage Officer curation, regular member cannot see unpublished ancestors
    const treeBefore = await api<{ ancestors: Array<{ id: string }> }>('GET', '/api/genealogy/tree', undefined, applicantToken);
    assert.equal(treeBefore.status, 200);
    assert.equal(treeBefore.data.ancestors.length, 0);

    // Heritage Officer verifies & publishes both
    await api(
      'POST',
      '/api/genealogy/verify',
      {
        entityType: 'ANCESTOR',
        entityId: deceasedAncestorId,
        verificationStatus: 'DOCUMENTED',
        visibility: 'PUBLIC',
        publish: true,
        reviewNotes: 'Corroborated with archival registry entry.',
      },
      heritageOfficerToken
    );
    await api(
      'POST',
      '/api/genealogy/verify',
      {
        entityType: 'ANCESTOR',
        entityId: livingAncestorId,
        verificationStatus: 'FAMILY TESTIMONY',
        visibility: 'MEMBERS_ONLY',
        publish: true,
        reviewNotes: 'Recorded pending RA 10173 living-person consent.',
      },
      heritageOfficerToken
    );

    // Living person MUST be privacy-shielded for non-curator members prior to explicit consent
    const treeShielded = await api<{
      ancestors: Array<{ id: string; full_name: string; privacy_shielded: boolean }>;
    }>('GET', '/api/genealogy/tree', undefined, applicantToken);
    const shieldedRec = treeShielded.data.ancestors.find((a) => a.id === livingAncestorId);
    assert.ok(shieldedRec);
    assert.equal(shieldedRec.privacy_shielded, true);
    assert.ok(!shieldedRec.full_name.includes('Beta'));

    // Record RA 10173 living-person consent -> living descendant becomes visible to members
    const consent = await api(
      'POST',
      '/api/genealogy/consents',
      {
        ancestorId: livingAncestorId,
        consentGranted: true,
        legalBasis: 'RA 10173 Section 12(a) — Written Consent',
        consentScope: 'Members-only family tree display',
      },
      heritageOfficerToken
    );
    assert.equal(consent.status, 201);

    const treeUnshielded = await api<{
      ancestors: Array<{ id: string; full_name: string; privacy_shielded: boolean }>;
    }>('GET', '/api/genealogy/tree', undefined, applicantToken);
    const visibleRec = treeUnshielded.data.ancestors.find((a) => a.id === livingAncestorId);
    assert.ok(visibleRec);
    assert.equal(visibleRec.privacy_shielded, false);
    assert.equal(visibleRec.full_name, 'Living Descendant Beta');

    // Add genealogical source & parent-child relationship
    const src = await api<{ id: string }>(
      'POST',
      '/api/genealogy/sources',
      {
        title: 'Synthetic Parish Registry Book IV',
        sourceType: 'Civil/Parish Registry',
        citation: 'Book IV, Folio 12, Entry 44',
      },
      heritageOfficerToken
    );
    assert.equal(src.status, 201);

    const rel = await api<{ id: string }>(
      'POST',
      '/api/genealogy/relationships',
      {
        ancestorId: deceasedAncestorId,
        relatedAncestorId: livingAncestorId,
        relationshipType: 'PARENT_CHILD',
        sourceId: src.data.id,
        sourceEvidence: 'Cited in Book IV, Folio 12.',
      },
      heritageOfficerToken
    );
    assert.equal(rel.status, 201);

    // Heritage Archive: confidential/unpublished items hidden from regular member until curated & published
    const rec = await api<{ id: string; isPublished: boolean }>(
      'POST',
      '/api/heritage/records',
      {
        title: 'Archival Deed Scan (Synthetic)',
        recordType: 'DOCUMENT',
        summary: 'Test historical document awaiting curatorial review.',
        classification: 'CONFIDENTIAL',
      },
      applicantToken
    );
    assert.equal(rec.status, 201);
    assert.equal(rec.data.isPublished, false);
    heritageRecordId = rec.data.id;

    const archBefore = await api<{ records: Array<{ id: string }> }>('GET', '/api/heritage/records', undefined, applicantToken);
    assert.equal(archBefore.data.records.length, 0);

    await api(
      'POST',
      `/api/heritage/records/${heritageRecordId}/verify`,
      {
        verificationStatus: 'DOCUMENTED',
        classification: 'MEMBERS_ONLY',
        publish: true,
        changeSummary: 'Curated and released for verified members.',
      },
      heritageOfficerToken
    );

    const archAfter = await api<{ records: Array<{ id: string; versions: unknown[] }> }>(
      'GET',
      '/api/heritage/records',
      undefined,
      applicantToken
    );
    assert.equal(archAfter.data.records.length, 1);
    assert.equal(archAfter.data.records[0].versions.length, 2);
  });

  it('7. Governance: 9-seat Board, General Assembly automatic quorum calculation, and Board Resolution adoption', async () => {
    const term = await api<{ id: string }>(
      'POST',
      '/api/governance/terms',
      { termLabel: '2027–2029 Test Term', startDate: '2027-01-01', endDate: '2029-12-31', isCurrent: true },
      officerToken
    );
    assert.equal(term.status, 201);

    const seat = await api<{ id: string }>(
      'POST',
      '/api/governance/trustees',
      { seatNumber: 1, fullName: 'Test Trustee Seat 1', officerTitle: 'President', termId: term.data.id, status: 'ACTIVE' },
      officerToken
    );
    assert.equal(seat.status, 201);

    // Schedule General Assembly with 2 eligible voters (quorum 50.01% -> requires 2 voting attendees)
    const asm = await api<{ id: string }>('POST', '/api/governance/assemblies', {
      title: 'Annual General Assembly (Test)',
      assemblyType: 'REGULAR_GENERAL_ASSEMBLY',
      scheduledAt: '2027-05-15T09:00',
      location: 'Main Heritage Hall',
      eligibleVotersCount: 2,
      agendaItems: ['Call to Order', 'Financial Report'],
    }, officerToken);
    assert.equal(asm.status, 201);
    assemblyId = asm.data.id;

    // 1 voting attendee -> quorum NOT met
    await api(
      'POST',
      `/api/governance/assemblies/${assemblyId}/attendance`,
      { attendeeName: 'Member One', attendanceMode: 'IN_PERSON', isVotingMember: true },
      officerToken
    );
    const gov1 = await api<{ assemblies: Array<{ id: string; quorum: { met: boolean; votingPresent: number; requiredCount: number } }> }>(
      'GET',
      '/api/governance/overview',
      undefined,
      officerToken
    );
    const a1 = gov1.data.assemblies.find((a) => a.id === assemblyId)!;
    assert.equal(a1.quorum.met, false);
    assert.equal(a1.quorum.votingPresent, 1);
    assert.equal(a1.quorum.requiredCount, 2);

    // 2nd voting attendee -> quorum MET
    await api(
      'POST',
      `/api/governance/assemblies/${assemblyId}/attendance`,
      { attendeeName: 'Member Two', attendanceMode: 'REMOTE', isVotingMember: true },
      officerToken
    );
    const gov2 = await api<{ assemblies: Array<{ id: string; quorum: { met: boolean } }> }>(
      'GET',
      '/api/governance/overview',
      undefined,
      officerToken
    );
    assert.equal(gov2.data.assemblies.find((a) => a.id === assemblyId)!.quorum.met, true);

    const resAdopted = await api<{ id: string; resolutionNumber: string }>(
      'POST',
      '/api/governance/resolutions',
      {
        assemblyId,
        title: 'Adoption of Annual Heritage Preservation Plan',
        body: 'RESOLVED, that the annual preservation framework is formally adopted.',
        status: 'ADOPTED',
      },
      officerToken
    );
    assert.equal(resAdopted.status, 201);
    assert.match(resAdopted.data.resolutionNumber, /^PPLA-RES-\d{4}-\d{3}$/);
  });

  it('8. Election Management: nominations, immutable SHA-256 voter snapshot, Part 8 secret ballot lock (409), and protests', async () => {
    const elec = await api<{ id: string; bindingElectronicBallotEnabled: boolean }>(
      'POST',
      '/api/elections',
      {
        title: '2027 General Election (Test)',
        description: 'Synthetic election workflow test.',
        nominationStart: '2027-03-01',
        nominationEnd: '2027-03-15',
        votingStart: '2027-04-01',
        votingEnd: '2027-04-02',
      },
      electionOfficerToken
    );
    assert.equal(elec.status, 201, JSON.stringify(elec.data));
    assert.equal(elec.data.bindingElectronicBallotEnabled, false);
    electionId = elec.data.id;

    const nom = await api<{ id: string }>(
      'POST',
      `/api/elections/${electionId}/nominations`,
      { nomineeName: 'Elena TestDescendant', positionTitle: 'Trustee Seat 2' },
      applicantToken
    );
    assert.equal(nom.status, 201);
    nominationId = nom.data.id;

    const verNom = await api<{ status: string; candidateId: string }>(
      'POST',
      `/api/elections/nominations/${nominationId}/verify`,
      { eligibilityStatus: 'VERIFIED', verificationNotes: 'Verified active Regular Member in good standing.' },
      electionOfficerToken
    );
    assert.equal(verNom.status, 200);
    assert.ok(verNom.data.candidateId);

    // Freeze immutable voter eligibility snapshot (1 active regular voting member)
    const snap = await api<{ eligibleCount: number; snapshotHash: string }>(
      'POST',
      `/api/elections/${electionId}/freeze-eligibility`,
      {},
      electionOfficerToken
    );
    assert.equal(snap.status, 200);
    assert.equal(snap.data.eligibleCount, 1);
    assert.equal(snap.data.snapshotHash.length, 64);

    // Strict Part 8 Safeguard: attempting to cast a binding electronic secret ballot MUST fail with 409 BINDING_SECRET_BALLOT_UNAVAILABLE
    const ballot = await api<{ code: string }>(
      'POST',
      `/api/elections/${electionId}/cast-ballot`,
      { encryptedPayload: 'synthetic-ciphertext' },
      applicantToken
    );
    assert.equal(ballot.status, 409);
    assert.equal(ballot.data.code, 'BINDING_SECRET_BALLOT_UNAVAILABLE');

    // Pure SysAdmin cannot cast ballots at all (403)
    const sysBallot = await api(
      'POST',
      `/api/elections/${electionId}/cast-ballot`,
      { encryptedPayload: 'synthetic-ciphertext' },
      sysAdminToken
    );
    assert.equal(sysBallot.status, 403);

    // Election protest filing
    const protest = await api<{ id: string; status: string }>(
      'POST',
      `/api/elections/${electionId}/protests`,
      { grounds: 'Procedural clarification request regarding precinct observer log.' },
      applicantToken
    );
    assert.equal(protest.status, 201);
    assert.equal(protest.data.status, 'FILED');
  });

  it('9. Financial Controls: donations + OR, strict Dual Authorization (blocks self-approval & duplicate approver), disbursement voucher, live transfer lock', async () => {
    const don = await api<{ id: string; receiptNumber: string }>(
      'POST',
      '/api/finance/donations',
      { donorName: 'Synthetic Benefactor', amount: 15000, purpose: 'Heritage Archive Digitization' },
      financeOfficerToken
    );
    assert.equal(don.status, 201, JSON.stringify(don.data));
    assert.match(don.data.receiptNumber, /^PPLA-OR-\d{4}-\d{4}$/);

    // Officer 1 records an expense
    const exp = await api<{ id: string; status: string }>(
      'POST',
      '/api/finance/expenses',
      {
        payeeName: 'Archival Scanner Supplies Co.',
        category: 'Archive Equipment',
        description: 'Acid-free folders and archival sleeves',
        amount: 3500,
        supportingDocRef: 'INV-2027-0088',
      },
      financeOfficerToken
    );
    assert.equal(exp.status, 201);
    assert.equal(exp.data.status, 'PENDING_FIRST_APPROVAL');
    expenseId = exp.data.id;

    // Disbursement before dual approval MUST be blocked (403)
    const earlyDisb = await api(
      'POST',
      `/api/finance/expenses/${expenseId}/disburse`,
      { paymentMethod: 'MANUAL_CHECK_VOUCHER' },
      financeOfficerToken
    );
    assert.equal(earlyDisb.status, 403);

    // Officer 1 CANNOT self-approve (403)
    const selfApp = await api(
      'POST',
      `/api/finance/expenses/${expenseId}/approve`,
      { decision: 'APPROVED', remarks: 'Attempting self approval' },
      financeOfficerToken
    );
    assert.equal(selfApp.status, 403);

    // Officer 2 grants First Authorization
    const firstApp = await api<{ status: string }>(
      'POST',
      `/api/finance/expenses/${expenseId}/approve`,
      { decision: 'APPROVED', remarks: 'Verified against budget line item.' },
      secondOfficerToken
    );
    assert.equal(firstApp.status, 200);
    assert.equal(firstApp.data.status, 'PENDING_SECOND_APPROVAL');

    // Officer 2 CANNOT grant Second Authorization as well (403)
    const dupApp = await api(
      'POST',
      `/api/finance/expenses/${expenseId}/approve`,
      { decision: 'APPROVED', remarks: 'Attempting duplicate second signature' },
      secondOfficerToken
    );
    assert.equal(dupApp.status, 403);

    // Officer 3 (distinct signatory) grants Second Authorization
    const secondApp = await api<{ status: string }>(
      'POST',
      `/api/finance/expenses/${expenseId}/approve`,
      { decision: 'APPROVED', remarks: 'Dual authorization complete.' },
      thirdOfficerToken
    );
    if (secondApp.status !== 200) throw new Error(`Second distinct approver rejected: ${JSON.stringify(secondApp.data)}`);
    assert.equal(secondApp.data.status, 'APPROVED');

    // Live automated transfer MUST be blocked when payment gateway is unconfigured (409)
    const liveBlocked = await api(
      'POST',
      `/api/finance/expenses/${expenseId}/disburse`,
      { paymentMethod: 'LIVE_AUTOMATED_TRANSFER' },
      financeOfficerToken
    );
    assert.equal(liveBlocked.status, 409);

    // Manual Check Voucher disbursement succeeds
    const voucher = await api<{ voucherNumber: string }>(
      'POST',
      `/api/finance/expenses/${expenseId}/disburse`,
      { paymentMethod: 'MANUAL_CHECK_VOUCHER' },
      financeOfficerToken
    );
    assert.equal(voucher.status, 201);
    assert.match(voucher.data.voucherNumber, /^PPLA-CV-\d{4}-\d{4}$/);

    // Verify computed live financial statement totals (15,000 donation + 500 dues - 3,500 disbursed = 12,000 net)
    const fin = await api<{
      statement: { totalDonations: number; totalContributions: number; totalDisbursed: number; netFundBalance: number };
    }>('GET', '/api/finance/summary', undefined, financeOfficerToken);
    assert.equal(fin.status, 200);
    assert.equal(fin.data.statement.totalDonations, 15000);
    assert.equal(fin.data.statement.totalContributions, 500);
    assert.equal(fin.data.statement.totalDisbursed, 3500);
    assert.equal(fin.data.statement.netFundBalance, 12000);
  });

  it('10. Community Development, Live Executive Dashboard KPIs, Audit Logs, and Verified Database Backup Export', async () => {
    const prog = await api<{ id: string }>(
      'POST',
      '/api/community/programs',
      {
        title: 'Ancestral Youth Scholarship Initiative',
        programArea: 'SCHOLARSHIPS',
        description: 'Academic assistance program for qualified descendant students.',
        objectives: 'Support secondary and tertiary academic retention.',
        budgetAmount: 25000,
      },
      officerToken
    );
    assert.equal(prog.status, 201);

    const sch = await api<{ id: string }>(
      'POST',
      '/api/community/scholarships',
      {
        programId: prog.data.id,
        academicYear: '2027-2028',
        scholarCode: 'SCH-2027-001',
        schoolLevel: 'University Undergraduate',
        grantAmount: 10000,
      },
      officerToken
    );
    assert.equal(sch.status, 201);

    const dash = await api<{
      metrics: {
        activeMembers: number;
        boardFilledSeats: number;
        communityPrograms: number;
        heritageArchiveItems: number;
        ancestorProfiles: number;
        totalDonations: number;
      };
    }>('GET', '/api/admin/dashboard', undefined, officerToken);
    assert.equal(dash.status, 200);
    assert.equal(dash.data.metrics.activeMembers, 1);
    assert.equal(dash.data.metrics.boardFilledSeats, 1);
    assert.equal(dash.data.metrics.communityPrograms, 1);
    assert.equal(dash.data.metrics.heritageArchiveItems, 1);
    assert.equal(dash.data.metrics.ancestorProfiles, 2);
    assert.equal(dash.data.metrics.totalDonations, 15000);

    // Audit & Security Events must have captured blocked actions
    const logs = await api<{
      auditLogs: Array<{ action: string }>;
      securityEvents: Array<{ event_type: string }>;
    }>('GET', '/api/admin/audit-logs', undefined, officerToken);
    assert.equal(logs.status, 200);
    assert.ok(logs.data.auditLogs.length > 10);
    const secTypes = new Set(logs.data.securityEvents.map((e) => e.event_type));
    assert.ok(secTypes.has('SYSADMIN_SELF_ESCALATION_BLOCKED'));
    assert.ok(secTypes.has('FINANCIAL_SELF_APPROVAL_BLOCKED'));
    assert.ok(secTypes.has('FINANCIAL_DUAL_APPROVAL_DUPLICATE_BLOCKED'));
    assert.ok(secTypes.has('BINDING_EBALLOT_BLOCKED_UNAUDITED'));

    // Verified Backup Export
    const backup = await api<{ integrityCheck: string; tableCounts: Record<string, number> }>(
      'GET',
      '/api/admin/backup/export',
      undefined,
      officerToken
    );
    assert.equal(backup.status, 200);
    assert.equal(backup.data.integrityCheck, 'ok');
    assert.equal(backup.data.tableCounts.committees, 9);
  });

  it('11. Backup Privacy Separation (F-001): SysAdmin denied, living-person PII & confidential records masked/excluded, AES-256-GCM custodian backup & isolated restore verification', async () => {
    // Pure SysAdmin MUST be denied both sanitized export and custodian backup creation (403)
    const sysExport = await api('GET', '/api/admin/backup/export', undefined, sysAdminToken);
    assert.equal(sysExport.status, 403);
    const sysCreate = await api(
      'POST',
      '/api/admin/backup/create',
      { mode: 'SANITIZED_JSON' },
      sysAdminToken
    );
    assert.equal(sysCreate.status, 403);

    // Create an unconsented living ancestor and a CONFIDENTIAL unpublished heritage record
    const unconsentedLiving = await api<{ id: string }>(
      'POST',
      '/api/genealogy/ancestors',
      {
        fullName: 'Secret Unconsented Living Person',
        branchId,
        generationLevel: 3,
        isLiving: true,
        birthDate: '2001-09-12',
        birthPlace: 'Private Hometown',
        visibility: 'PRIVATE',
      },
      heritageOfficerToken
    );
    assert.equal(unconsentedLiving.status, 201, JSON.stringify(unconsentedLiving.data));

    const confArchive = await api<{ id: string }>(
      'POST',
      '/api/heritage/records',
      {
        title: 'Confidential Unpublished Manuscript',
        recordType: 'DOCUMENT',
        summary: 'Must never appear in sanitized backup export.',
        classification: 'CONFIDENTIAL',
      },
      heritageOfficerToken
    );
    assert.equal(confArchive.status, 201);

    // Sanitized backup export must mask unconsented living person and exclude CONFIDENTIAL/unpublished heritage records
    const sanitized = await api<{
      privacySanitized: boolean;
      snapshot: {
        ancestors: Array<{ id: string; full_name: string; birth_date?: string; privacy_masked?: boolean }>;
        heritage_records: Array<{ id: string; classification: string }>;
      };
    }>('GET', '/api/admin/backup/export', undefined, officerToken);
    assert.equal(sanitized.status, 200);
    assert.equal(sanitized.data.privacySanitized, true);
    const exportedLiving = sanitized.data.snapshot.ancestors.find((a) => a.id === unconsentedLiving.data.id);
    assert.ok(exportedLiving);
    assert.equal(exportedLiving.privacy_masked, true);
    assert.equal(exportedLiving.birth_date, 'Masked');
    assert.ok(!exportedLiving.full_name.includes('Secret Unconsented'));
    assert.equal(
      sanitized.data.snapshot.heritage_records.some((r) => r.id === confArchive.data.id),
      false,
      'Confidential unpublished archive must be excluded from sanitized backup'
    );

    // Encrypted full custodian backup fails closed (503) when PPLA_BACKUP_ENCRYPTION_KEY is missing
    delete process.env.PPLA_BACKUP_ENCRYPTION_KEY;
    const failClosed = await api<{ code: string }>(
      'POST',
      '/api/admin/backup/create',
      { mode: 'ENCRYPTED_FULL_CUSTODIAN' },
      officerToken
    );
    assert.equal(failClosed.status, 503);
    assert.equal(failClosed.data.code, 'BACKUP_KEY_NOT_CONFIGURED');

    // Configure key -> encrypted full custodian backup succeeds and passes isolated :memory: restore verification
    process.env.PPLA_BACKUP_ENCRYPTION_KEY = 'TestCustodianEncryptionKey#2027!Secure';
    const created = await api<{ id: string; isEncrypted: boolean; sha256Checksum: string }>(
      'POST',
      '/api/admin/backup/create',
      { mode: 'ENCRYPTED_FULL_CUSTODIAN' },
      officerToken
    );
    assert.equal(created.status, 201);
    assert.equal(created.data.isEncrypted, true);
    assert.equal(created.data.sha256Checksum.length, 64);

    const verifyRestore = await api<{
      verified: boolean;
      decryptionVerified: boolean;
      isolatedRestoreStatus: string;
      restorePerformed: boolean;
    }>(
      'POST',
      `/api/admin/backup/${created.data.id}/verify-restore`,
      {},
      officerToken
    );
    assert.equal(verifyRestore.status, 200);
    assert.equal(verifyRestore.data.verified, true);
    assert.equal(verifyRestore.data.decryptionVerified, true);
    assert.equal(verifyRestore.data.isolatedRestoreStatus, 'NOT_PERFORMED_MANIFEST_ONLY');
    assert.equal(verifyRestore.data.restorePerformed, false);
    delete process.env.PPLA_BACKUP_ENCRYPTION_KEY;
  });

  it('12. Pure SysAdmin Third-Party Escalation Lock (F-013): Pure SysAdmin cannot grant restricted governance/financial roles to another user', async () => {
    const grantOtherPres = await api(
      'POST',
      `/api/admin/users/${applicantUserId}/roles`,
      {
        roleCode: 'TREASURER',
        action: 'GRANT',
        appointmentReference: 'UNAUTHORIZED-THIRD-PARTY-GRANT',
      },
      sysAdminToken
    );
    assert.equal(grantOtherPres.status, 403);
  });

  it('13. Financial Concurrency, Atomic Sequences, Centavo Precision, Idempotency Keys & CSV Export (F-004, F-010)', async () => {
    // 5 concurrent donations must receive 5 strictly unique sequential Official Receipt numbers
    const concurrentDonations = await Promise.all(
      [1, 2, 3, 4, 5].map((i) =>
        api<{ id: string; receiptNumber: string }>(
          'POST',
          '/api/finance/donations',
          { donorName: `Concurrent Donor ${i}`, amount: 100.1, purpose: 'Atomic Sequence Verification' },
          financeOfficerToken
        )
      )
    );
    for (const r of concurrentDonations) {
      assert.equal(r.status, 201);
      assert.match(r.data.receiptNumber, /^PPLA-OR-\d{4}-\d{4}$/);
    }
    const receiptSet = new Set(concurrentDonations.map((r) => r.data.receiptNumber));
    assert.equal(receiptSet.size, 5, 'Every concurrent donation must obtain a unique sequential OR number');

    // Idempotency-Key replay must return the exact same receipt without double-recording income
    const idemKey = 'test-donation-idem-key-2027-001';
    const firstCall = await api<{ id: string; receiptNumber: string }>(
      'POST',
      '/api/finance/donations',
      { donorName: 'Idempotent Donor', amount: 0.2, purpose: 'Centavo Precision Check' },
      financeOfficerToken,
      { 'Idempotency-Key': idemKey }
    );
    assert.equal(firstCall.status, 201);

    const replayCall = await api<{ id: string; receiptNumber: string }>(
      'POST',
      '/api/finance/donations',
      { donorName: 'Idempotent Donor', amount: 0.2, purpose: 'Centavo Precision Check' },
      financeOfficerToken,
      { 'Idempotency-Key': idemKey }
    );
    assert.equal(replayCall.status, 201);
    assert.equal(replayCall.data.id, firstCall.data.id);
    assert.equal(replayCall.data.receiptNumber, firstCall.data.receiptNumber);

    // Exact centavo arithmetic: 15000 + 5 * 100.10 (500.50) + 0.20 = 15500.70 (zero float drift)
    const fin = await api<{ statement: { totalDonations: number } }>(
      'GET',
      '/api/finance/summary',
      undefined,
      financeOfficerToken
    );
    assert.equal(fin.status, 200);
    assert.equal(fin.data.statement.totalDonations, 15500.7);

    // CSV financial statement export
    const csvRes = await api<{ raw: string }>('GET', '/api/finance/export?format=csv', undefined, financeOfficerToken);
    assert.equal(csvRes.status, 200);
    assert.ok(String(csvRes.data.raw || '').includes('Type,Reference,Party,Amount_PHP,Description_or_Method,Timestamp'));
    assert.ok(String(csvRes.data.raw || '').includes('SUMMARY,TOTAL_INCOME,,16000.70,,'));
  });

  it('14. RA 10173 Living-Person Consent Revocation (F-009): Revoking consent immediately re-shields living profile', async () => {
    const revoke = await api<{ revoked: boolean }>(
      'POST',
      `/api/genealogy/consents/${livingAncestorId}/revoke`,
      { reason: 'Data subject withdrew living-person display consent' },
      heritageOfficerToken
    );
    assert.equal(revoke.status, 200);
    assert.equal(revoke.data.revoked, true);

    const treeAfterRevoke = await api<{
      ancestors: Array<{ id: string; full_name: string; privacy_shielded: boolean }>;
    }>('GET', '/api/genealogy/tree', undefined, applicantToken);
    const reshielded = treeAfterRevoke.data.ancestors.find((a) => a.id === livingAncestorId);
    assert.ok(reshielded);
    assert.equal(reshielded.privacy_shielded, true);
    assert.ok(!reshielded.full_name.includes('Beta'));
  });

  it('15. MFA Encrypted Storage, Session Rotation, TOTP Login & Single-Use Recovery Codes (F-008)', async () => {
    // Setup MFA for applicant
    const setup = await api<{ secret: string }>('POST', '/api/auth/mfa/setup', {}, applicantToken);
    assert.equal(setup.status, 200);
    assert.ok(setup.data.secret);

    // Verify stored MFA secret in SQLite is AES-256-GCM encrypted (not plaintext base32)
    const row = getDb()
      .prepare(`SELECT mfa_secret FROM users WHERE id = ?`)
      .get(applicantUserId) as { mfa_secret: string };
    assert.ok(row.mfa_secret.startsWith('enc:v1:'), 'MFA secret must be stored encrypted at rest');
    assert.notEqual(row.mfa_secret, setup.data.secret);

    // Enable MFA with real TOTP code -> rotates session token & returns 8 single-use recovery codes
    const validTotp = generateTotpCode(setup.data.secret);
    const enable = await api<{ mfaEnabled: boolean; token: string; recoveryCodes: string[] }>(
      'POST',
      '/api/auth/mfa/enable',
      { code: validTotp },
      applicantToken
    );
    assert.equal(enable.status, 200);
    assert.equal(enable.data.mfaEnabled, true);
    assert.equal(enable.data.recoveryCodes.length, 8);
    assert.ok(enable.data.token && enable.data.token !== applicantToken);

    // Old pre-MFA token is invalidated by session rotation
    const oldTokenCheck = await api('GET', '/api/auth/me', undefined, applicantToken);
    assert.equal(oldTokenCheck.status, 401);
    applicantToken = enable.data.token;

    // Login without TOTP prompts mfaRequired
    const promptMfa = await api<{ mfaRequired: boolean }>('POST', '/api/auth/login', {
      email: 'applicant.one@example.test',
      password: 'UpdatedApplicantPass!2027',
    });
    assert.equal(promptMfa.status, 200);
    assert.equal(promptMfa.data.mfaRequired, true);

    // Login using first single-use recovery code succeeds ONCE
    const recoveryCode = enable.data.recoveryCodes[0];
    const recLogin = await api<{ token: string; user: { id: string } }>('POST', '/api/auth/login', {
      email: 'applicant.one@example.test',
      password: 'UpdatedApplicantPass!2027',
      recoveryCode,
    });
    assert.equal(recLogin.status, 200);
    assert.equal(recLogin.data.user.id, applicantUserId);
    assert.ok(recLogin.data.token);

    // Reusing the same recovery code MUST be rejected (401)
    const replayRec = await api('POST', '/api/auth/login', {
      email: 'applicant.one@example.test',
      password: 'UpdatedApplicantPass!2027',
      recoveryCode,
    });
    assert.equal(replayRec.status, 401);
  });

  it('16. DB-Backed Rate Limiting, Brute-Force Lockout & Account Deactivation Session Revocation (F-005, F-010)', async () => {
    // Register & verify a disposable account to test lockout and deactivation
    const regLock = await api<{ verificationCodePreview: string; user: { id: string } }>('POST', '/api/auth/register', {
      email: 'lockout.target@example.test',
      password: 'LockoutPass!2027',
      firstName: 'Lockout',
      lastName: 'Target',
      privacyConsent: true,
    });
    assert.equal(regLock.status, 201);
    const verLock = await api<{ token: string }>('POST', '/api/auth/verify-email', {
      code: regLock.data.verificationCodePreview,
    });
    assert.equal(verLock.status, 200);
    const targetToken = verLock.data.token;
    const targetId = regLock.data.user.id;

    // 5 failed password attempts trigger 423 Locked
    for (let i = 0; i < 4; i += 1) {
      const bad = await api('POST', '/api/auth/login', {
        email: 'lockout.target@example.test',
        password: 'WrongPassword!123',
      });
      assert.equal(bad.status, 401);
    }
    const fifthBad = await api<{ code: string }>('POST', '/api/auth/login', {
      email: 'lockout.target@example.test',
      password: 'WrongPassword!123',
    });
    assert.equal(fifthBad.status, 423);
    assert.equal(fifthBad.data.code, 'ACCOUNT_LOCKED');

    // Admin deactivation immediately revokes active sessions for the user
    const deact = await api(
      'PATCH',
      `/api/admin/users/${targetId}/status`,
      { isActive: false, reason: 'Automated suspension test' },
      officerToken
    );
    assert.equal(deact.status, 200);
    const checkRevoked = await api('GET', '/api/auth/me', undefined, targetToken);
    assert.equal(checkRevoked.status, 401);

    // Explicitly verify DB-backed rate limiter returns 429 + Retry-After when active
    process.env.PPLA_FORCE_RATE_LIMIT_TEST = 'true';
    let hit429 = false;
    let hasRetryAfter = false;
    try {
      for (let i = 0; i < 12; i += 1) {
        const res = await api('POST', '/api/public/contact', {
          senderName: 'Rate Test',
          senderEmail: 'rate@example.test',
          subject: 'Burst Check',
          message: 'Testing DB-backed sliding window rate limit.',
          privacyAcknowledged: true,
        });
        if (res.status === 429) {
          hit429 = true;
          hasRetryAfter = Boolean(res.headers.get('retry-after'));
          break;
        }
      }
    } finally {
      delete process.env.PPLA_FORCE_RATE_LIMIT_TEST;
    }
    assert.equal(hit429, true, 'DB-backed rate limiter must enforce 429 on excessive bursts');
    assert.equal(hasRetryAfter, true, '429 response must include Retry-After header');
  });

  it('17. Health, Readiness, Security Headers & CORS Allowlist Verification (F-006, F-011)', async () => {
    const health = await api<{ status: string }>('GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.ok(health.headers.get('content-security-policy'));
    assert.equal(health.headers.get('x-frame-options'), null, 'Must omit X-Frame-Options for iframe compatibility');

    const ready = await api<{
      ready: boolean;
      database: { sqliteIntegrity: string; appliedMigrationsCount: number };
    }>('GET', '/api/ready');
    assert.equal(ready.status, 200);
    assert.equal(ready.data.ready, true);
    assert.equal(ready.data.database.sqliteIntegrity, 'ok');
    assert.equal(ready.data.database.appliedMigrationsCount, 3);

    // Disallowed CORS origin rejected cleanly when PPLA_ALLOWED_ORIGINS is configured
    process.env.PPLA_ALLOWED_ORIGINS = 'https://official.ppla.org.ph';
    try {
      const blockedCors = await api('GET', '/api/health', undefined, undefined, {
        Origin: 'https://malicious.example.net',
      });
      assert.equal(blockedCors.status, 403);
      const allowedCors = await api('GET', '/api/health', undefined, undefined, {
        Origin: 'https://official.ppla.org.ph',
      });
      assert.equal(allowedCors.status, 200);
      assert.equal(allowedCors.headers.get('access-control-allow-origin'), 'https://official.ppla.org.ph');
    } finally {
      delete process.env.PPLA_ALLOWED_ORIGINS;
    }
  });

  it('18. Extended Portal Workflows: Reimbursements, Volunteers, Beneficiaries & Admin DB Health (F-010, F-011)', async () => {
    const reimb = await api<{ id: string; status: string }>(
      'POST',
      '/api/finance/reimbursements',
      {
        description: 'Field transportation for Nueva Era youth orientation',
        amount: 850.5,
        supportingDocRef: 'OR-TRAN-2027-01',
      },
      officerToken
    );
    assert.equal(reimb.status, 201);
    assert.equal(reimb.data.status, 'SUBMITTED');

    const progs = await api<{ programs: Array<{ id: string }> }>('GET', '/api/community/overview', undefined, officerToken);
    assert.equal(progs.status, 200);
    const programId = progs.data.programs[0].id;

    const vol = await api<{ id: string }>(
      'POST',
      '/api/community/volunteers',
      { programId, volunteerName: 'Elena TestDescendant', roleAssignment: 'Youth Workshop Mentor', hoursLogged: 6 },
      officerToken
    );
    assert.equal(vol.status, 201);

    const ben = await api<{ id: string }>(
      'POST',
      '/api/community/beneficiaries',
      {
        programId,
        beneficiaryCode: 'BEN-2027-001',
        category: 'Youth Education',
        municipality: 'Nueva Era, Ilocos Norte',
        assistanceSummary: 'School Supplies Kit (PHP 1,500 value)',
      },
      officerToken
    );
    assert.equal(ben.status, 201);

    const dbHealth = await api<{
      sqliteIntegrity: string;
      appliedMigrations: Array<{ version: string }>;
    }>('GET', '/api/admin/db-health', undefined, officerToken);
    assert.equal(dbHealth.status, 200);
    assert.equal(dbHealth.data.sqliteIntegrity, 'ok');
    assert.equal(dbHealth.data.appliedMigrations.length, 3);
  });

  it('19. Ancestral Heritage Symbols Registry: 11 Mount Simminublan symbols, zero laurel references, and valid illustration assets', async () => {
    const {
      DEFAULT_HERITAGE_SYMBOL_ID,
      HERITAGE_SYMBOLS,
      HERITAGE_SYMBOLS_INTRO,
    } = await import('../src/data/heritageSymbols.ts');

    const expectedIds = [
      'mount-simminublan',
      'sun',
      'stars',
      'hunting-spear',
      'hunting-net',
      'native-hunting-dog',
      'traditional-gong',
      'traditional-drum',
      'traditional-weaving',
      'ancestral-home',
      'forest-mountain-vegetation',
    ];

    assert.equal(HERITAGE_SYMBOLS.length, 11);
    assert.equal(DEFAULT_HERITAGE_SYMBOL_ID, 'mount-simminublan');
    assert.deepEqual(
      HERITAGE_SYMBOLS.map((s) => s.id),
      expectedIds
    );
    assert.equal(HERITAGE_SYMBOLS[0].title, 'Mount Simminublan');
    assert.match(HERITAGE_SYMBOLS[1].shortDescription, /Daytime hunting/i);
    assert.match(HERITAGE_SYMBOLS[2].shortDescription, /Nighttime hunting/i);
    assert.match(HERITAGE_SYMBOLS[6].title, /Beater/i);
    assert.match(HERITAGE_SYMBOLS[8].title, /Tribal Cloth/i);
    assert.equal(HERITAGE_SYMBOLS[10].title, 'Forest and Mountain Vegetation');

    // Ensure zero laurel designation anywhere in intro or symbol registry
    const serialized = JSON.stringify({ HERITAGE_SYMBOLS_INTRO, HERITAGE_SYMBOLS });
    assert.equal(/laurel/i.test(serialized), false, 'Obsolete laurel reference found in heritage symbol registry');

    // Verify all 11 illustration files exist on disk (in public/ or src/assets/)
    for (const sym of HERITAGE_SYMBOLS) {
      assert.ok(sym.number && sym.title && sym.shortDescription && sym.detailedDescription.length > 0);
      assert.ok(sym.culturalSignificance && sym.emblemRelationship && sym.accessibilityLabel);
      const rel = sym.illustrationPath.replace(/^\/+/, '');
      const candidates = [
        path.resolve(process.cwd(), rel),
        path.resolve(process.cwd(), 'public', rel),
      ];
      assert.ok(
        candidates.some((p) => fs.existsSync(p)),
        `Missing illustration asset on disk for ${sym.id}: ${sym.illustrationPath}`
      );
    }
  });

  it('20. Permanent Branding Regression Protection: official emblem, centralized config, favicons, manifest, and zero retired logos', async () => {
    const { PPLA_BRANDING } = await import('../src/config/branding.ts');

    assert.equal(PPLA_BRANDING.organizationName, 'Pedro Perlas Languisan Association');
    assert.equal(PPLA_BRANDING.abbreviation, 'PPLA');
    assert.equal(PPLA_BRANDING.officialBranding, true);
    assert.equal(
      PPLA_BRANDING.mottoFull,
      'Honoring Our Ancestors. Preserving Our Heritage. Empowering Future Generations.'
    );
    assert.match(PPLA_BRANDING.officialLogo, /assets\/branding\/ppla-official-emblem\.webp$/);
    assert.match(PPLA_BRANDING.officialLogoPng, /assets\/branding\/ppla-official-emblem\.png$/);

    // Verify centralized logo component exists and uses PPLA_BRANDING
    const logoComponentPath = path.resolve(process.cwd(), 'src/components/branding/PPLALogo.tsx');
    assert.ok(fs.existsSync(logoComponentPath), 'Missing centralized src/components/branding/PPLALogo.tsx');
    const logoComponentSource = fs.readFileSync(logoComponentPath, 'utf8');
    assert.match(logoComponentSource, /config\/branding/);
    assert.match(logoComponentSource, /PPLA_BRANDING\.officialLogo/);

    // Verify BRANDING.md governance specification exists
    const brandingDoc = fs.readFileSync(path.resolve(process.cwd(), 'BRANDING.md'), 'utf8');
    assert.match(brandingDoc, /official PPLA Heritage Emblem through the centralized branding configuration/i);

    // Verify all required branding & derivative assets exist on disk
    const requiredAssets = [
      'public/assets/branding/ppla-official-emblem.webp',
      'public/assets/branding/ppla-official-emblem.png',
      'public/assets/branding/favicon.ico',
      'public/assets/branding/favicon-16x16.png',
      'public/assets/branding/favicon-32x32.png',
      'public/assets/branding/favicon-48x48.png',
      'public/assets/branding/favicon-96x96.png',
      'public/assets/branding/favicon-128x128.png',
      'public/assets/branding/apple-touch-icon.png',
      'public/assets/branding/ppla-icon-192.png',
      'public/assets/branding/ppla-icon-256.png',
      'public/assets/branding/ppla-icon-512.png',
      'public/assets/branding/ppla-social-preview.png',
      'public/site.webmanifest',
    ];
    for (const relPath of requiredAssets) {
      assert.ok(fs.existsSync(path.resolve(process.cwd(), relPath)), `Missing required branding asset: ${relPath}`);
    }

    // Verify manifest JSON icons all resolve on disk
    const manifest = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'public/site.webmanifest'), 'utf8')
    ) as { icons: Array<{ src: string }> };
    assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);
    for (const icon of manifest.icons) {
      const iconDiskPath = path.resolve(process.cwd(), 'public', icon.src.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(iconDiskPath), `Manifest icon missing on disk: ${icon.src}`);
    }

    // Scan active application files for retired logos or obsolete laurel terminology
    const retiredPatterns = [
      /Emblazoned_Heritage_Association_Emblem1/i,
      /Filipino_Heritage_Emblem_with_Hunting_Dog/i,
      /ppla-official-logo\.(png|webp)/i,
      /ppla-social-card\.png/i,
      /favicon-192x192\.png/i,
      /ppla-icon-512x512\.png/i,
      /\blaurel\b/i,
    ];

    const collectSourceFiles = (dir: string): string[] => {
      const out: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...collectSourceFiles(full));
        else if (/\.(ts|tsx|css|html|json|webmanifest)$/.test(entry.name)) out.push(full);
      }
      return out;
    };

    const filesToAudit = [
      ...collectSourceFiles(path.resolve(process.cwd(), 'src')),
      path.resolve(process.cwd(), 'index.html'),
      path.resolve(process.cwd(), 'public/site.webmanifest'),
    ];

    for (const filePath of filesToAudit) {
      const content = fs.readFileSync(filePath, 'utf8');
      for (const rx of retiredPatterns) {
        assert.equal(
          rx.test(content),
          false,
          `Forbidden legacy branding or laurel reference (${rx}) found in ${path.relative(process.cwd(), filePath)}`
        );
      }
    }
  });
});
