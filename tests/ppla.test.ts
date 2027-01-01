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

import { createApp } from '../server.ts';
import { resetDbConnectionForTests } from '../src/server/db.ts';

let server: http.Server;
let baseUrl = '';

interface ApiResponse<T = Record<string, unknown>> {
  status: number;
  data: T;
}

async function api<T = Record<string, unknown>>(
  method: string,
  route: string,
  body?: unknown,
  token?: string
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = {};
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
  return { status: res.status, data: data as T };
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

describe('PPLA Institutional Platform — Comprehensive Automated Verification Suite', () => {
  let officerToken = '';
  let officerUserId = '';
  let secondOfficerToken = '';
  let secondOfficerUserId = '';
  let thirdOfficerToken = '';
  let thirdOfficerUserId = '';
  let sysAdminToken = '';
  let sysAdminUserId = '';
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
    assert.ok(boot.data.user.roles.includes('TREASURER'));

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
      token: string;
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
    assert.equal(reg.data.user.emailVerified, false);
    assert.ok(reg.data.verificationCodePreview);
    applicantUserId = reg.data.user.id;

    // Verify email
    const verify = await api<{ verified: boolean; user: { emailVerified: boolean } }>('POST', '/api/auth/verify-email', {
      code: reg.data.verificationCodePreview,
    });
    assert.equal(verify.status, 200);
    assert.equal(verify.data.verified, true);
    assert.equal(verify.data.user.emailVerified, true);

    // Logout revokes token
    const logout = await api('POST', '/api/auth/logout', undefined, reg.data.token);
    assert.equal(logout.status, 200);
    const meAfterLogout = await api('GET', '/api/auth/me', undefined, reg.data.token);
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
    // Register a separate user and grant ONLY SYSTEM_ADMINISTRATOR
    const regSys = await api<{ token: string; user: { id: string } }>('POST', '/api/auth/register', {
      email: 'pure.sysadmin@example.test',
      password: 'SysAdminPass!2027',
      firstName: 'Technical',
      lastName: 'Custodian',
      privacyConsent: true,
    });
    assert.equal(regSys.status, 201);
    sysAdminUserId = regSys.data.user.id;
    sysAdminToken = regSys.data.token;

    // Revoke APPLICANT and grant SYSTEM_ADMINISTRATOR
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
    const regOff2 = await api<{ token: string; user: { id: string } }>('POST', '/api/auth/register', {
      email: 'second.officer@example.test',
      password: 'OfficerTwoPass!2027',
      firstName: 'Second',
      lastName: 'Signatory',
      privacyConsent: true,
    });
    secondOfficerToken = regOff2.data.token;
    secondOfficerUserId = regOff2.data.user.id;
    await api(
      'POST',
      `/api/admin/users/${secondOfficerUserId}/roles`,
      { roleCode: 'PRESIDENT', action: 'GRANT', appointmentReference: 'TEST-BOARD-RES-002' },
      officerToken
    );

    const regOff3 = await api<{ token: string; user: { id: string } }>('POST', '/api/auth/register', {
      email: 'third.officer@example.test',
      password: 'OfficerThreePass!2027',
      firstName: 'Third',
      lastName: 'Signatory',
      privacyConsent: true,
    });
    thirdOfficerToken = regOff3.data.token;
    thirdOfficerUserId = regOff3.data.user.id;
    await api(
      'POST',
      `/api/admin/users/${thirdOfficerUserId}/roles`,
      { roleCode: 'VICE_PRESIDENT', action: 'GRANT', appointmentReference: 'TEST-BOARD-RES-003' },
      officerToken
    );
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
    assert.equal(appRes.status, 201);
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
      officerToken
    );
    assert.equal(dues.status, 201);
    assert.match(dues.data.receiptNumber, /^PPLA-OR-2027-\d{4}$/);
  });

  it('6. Genealogy & Heritage Archive: RA 10173 living-person shield, non-auto-publish curation, and confidential archive isolation', async () => {
    // Create branch
    const br = await api<{ id: string }>(
      'POST',
      '/api/genealogy/branches',
      { name: 'Synthetic Test Branch A', progenitorName: 'Test Progenitor', regionOrigin: 'Test Region' },
      officerToken
    );
    assert.equal(br.status, 201);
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
      officerToken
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
      officerToken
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
      officerToken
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
      officerToken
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
      officerToken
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
      officerToken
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
      officerToken
    );
    assert.equal(elec.status, 201);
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
      officerToken
    );
    assert.equal(verNom.status, 200);
    assert.ok(verNom.data.candidateId);

    // Freeze immutable voter eligibility snapshot (1 active regular voting member)
    const snap = await api<{ eligibleCount: number; snapshotHash: string }>(
      'POST',
      `/api/elections/${electionId}/freeze-eligibility`,
      {},
      officerToken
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
      officerToken
    );
    assert.equal(don.status, 201);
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
      officerToken
    );
    assert.equal(exp.status, 201);
    assert.equal(exp.data.status, 'PENDING_FIRST_APPROVAL');
    expenseId = exp.data.id;

    // Disbursement before dual approval MUST be blocked (403)
    const earlyDisb = await api(
      'POST',
      `/api/finance/expenses/${expenseId}/disburse`,
      { paymentMethod: 'MANUAL_CHECK_VOUCHER' },
      officerToken
    );
    assert.equal(earlyDisb.status, 403);

    // Officer 1 CANNOT self-approve (403)
    const selfApp = await api(
      'POST',
      `/api/finance/expenses/${expenseId}/approve`,
      { decision: 'APPROVED', remarks: 'Attempting self approval' },
      officerToken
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
    assert.equal(secondApp.status, 200);
    assert.equal(secondApp.data.status, 'APPROVED');

    // Live automated transfer MUST be blocked when payment gateway is unconfigured (409)
    const liveBlocked = await api(
      'POST',
      `/api/finance/expenses/${expenseId}/disburse`,
      { paymentMethod: 'LIVE_AUTOMATED_TRANSFER' },
      officerToken
    );
    assert.equal(liveBlocked.status, 409);

    // Manual Check Voucher disbursement succeeds
    const voucher = await api<{ voucherNumber: string }>(
      'POST',
      `/api/finance/expenses/${expenseId}/disburse`,
      { paymentMethod: 'MANUAL_CHECK_VOUCHER' },
      officerToken
    );
    assert.equal(voucher.status, 201);
    assert.match(voucher.data.voucherNumber, /^PPLA-CV-\d{4}-\d{4}$/);

    // Verify computed live financial statement totals (15,000 donation + 500 dues - 3,500 disbursed = 12,000 net)
    const fin = await api<{
      statement: { totalDonations: number; totalContributions: number; totalDisbursed: number; netFundBalance: number };
    }>('GET', '/api/finance/summary', undefined, officerToken);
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
});
