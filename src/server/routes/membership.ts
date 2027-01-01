import { Router } from 'express';
import crypto from 'node:crypto';
import { getDb, uuid } from '../db.ts';
import {
  checkIdempotencyKey,
  fromCentavos,
  nextInstitutionalSequence,
  saveIdempotencyResult,
  toCentavos,
  withTransaction,
} from '../database.ts';
import {
  recordAuditLog,
  requireAuth,
  requirePermission,
  sanitizeText,
  type AuthedRequest,
} from '../security.ts';
import { buildInstitutionalEmailHtml, dispatchInstitutionalEmail } from '../integrations.ts';
import type { MembershipCategory } from '../../shared/types.ts';

export const membershipRouter = Router();

function getSettingNumber(key: string, fallback: number): number {
  const db = getDb();
  const row = db
    .prepare(`SELECT setting_value FROM institutional_settings WHERE setting_key = ?`)
    .get(key) as { setting_value: string } | undefined;
  const parsed = Number(row?.setting_value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

// List membership applications (own applications for applicants; all for authorized Membership/Board reviewers — NOT SysAdmin)
membershipRouter.get('/membership/applications', requireAuth, (req: AuthedRequest, res) => {
  try {
    const db = getDb();
    const canReview =
      req.authUser!.permissions.includes('membership:review') ||
      req.authUser!.permissions.includes('membership:decide');
    const canSeePrivatePii = req.authUser!.permissions.includes('membership:view_private_pii');

    let rows: Record<string, unknown>[];
    if (canReview) {
      rows = db
        .prepare(
          `SELECT a.id, a.user_id, a.applicant_name, a.email, a.category, a.branch_id, a.branch_declared,
                  a.family_relationship_declaration, a.identity_document_type, a.identity_reference_code,
                  a.status, a.review_deadline_at, a.appeal_deadline_at, a.privacy_consent_accepted,
                  a.submitted_at, a.updated_at, fb.name AS branch_name
           FROM membership_applications a
           LEFT JOIN family_branches fb ON fb.id = a.branch_id
           ORDER BY a.submitted_at DESC`
        )
        .all() as Record<string, unknown>[];
      if (!canSeePrivatePii) {
        rows = rows.map((r) => ({ ...r, identity_reference_code: 'RESTRICTED_TO_AUTHORIZED_OFFICER' }));
      }
    } else {
      rows = db
        .prepare(
          `SELECT a.id, a.user_id, a.applicant_name, a.email, a.category, a.branch_id, a.branch_declared,
                  a.family_relationship_declaration, a.identity_document_type, a.identity_reference_code,
                  a.status, a.review_deadline_at, a.appeal_deadline_at, a.privacy_consent_accepted,
                  a.submitted_at, a.updated_at, fb.name AS branch_name
           FROM membership_applications a
           LEFT JOIN family_branches fb ON fb.id = a.branch_id
           WHERE a.user_id = ?
           ORDER BY a.submitted_at DESC`
        )
        .all(req.authUser!.id) as Record<string, unknown>[];
    }

    const docsStmt = db.prepare(`SELECT * FROM membership_documents WHERE application_id = ? ORDER BY uploaded_at DESC`);
    const revStmt = db.prepare(
      `SELECT r.*, p.first_name || ' ' || p.last_name AS reviewer_name
       FROM membership_reviews r
       LEFT JOIN user_profiles p ON p.user_id = r.reviewer_id
       WHERE r.application_id = ? ORDER BY r.created_at DESC`
    );
    const decStmt = db.prepare(
      `SELECT d.*, p.first_name || ' ' || p.last_name AS decider_name
       FROM membership_decisions d
       LEFT JOIN user_profiles p ON p.user_id = d.decided_by
       WHERE d.application_id = ? ORDER BY d.decided_at DESC`
    );
    const appStmt = db.prepare(`SELECT * FROM membership_appeals WHERE application_id = ? ORDER BY submitted_at DESC`);

    const enriched = rows.map((a) => ({
      ...a,
      documents: docsStmt.all(String(a.id)),
      reviews: revStmt.all(String(a.id)),
      decisions: decStmt.all(String(a.id)),
      appeals: appStmt.all(String(a.id)),
    }));

    res.json({ applications: enriched });
  } catch (err) {
    console.error('List membership applications error:', err);
    res.status(500).json({ error: 'Unable to load membership applications.' });
  }
});

// Submit a new membership application
membershipRouter.post('/membership/applications', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const category = sanitizeText(req.body?.category, 30) as MembershipCategory;
    const branchId = sanitizeText(req.body?.branchId, 80) || null;
    const branchDeclared = sanitizeText(req.body?.branchDeclared, 160) || null;
    const familyDeclaration = sanitizeText(req.body?.familyRelationshipDeclaration, 2000);
    const identityDocType = sanitizeText(req.body?.identityDocumentType, 100);
    const identityRef = sanitizeText(req.body?.identityReferenceCode, 100);
    const privacyConsentAccepted = Boolean(req.body?.privacyConsentAccepted);

    if (!['REGULAR', 'HONORARY', 'YOUTH_PARTICIPANT'].includes(category)) {
      res.status(400).json({ error: 'Select a valid membership category (Regular, Honorary, or Youth Participant).' });
      return;
    }
    if (!familyDeclaration || !identityDocType) {
      res.status(400).json({ error: 'Family relationship declaration and identity document type are required.' });
      return;
    }
    if (!privacyConsentAccepted) {
      res.status(400).json({ error: 'Republic Act 10173 data privacy consent is required.' });
      return;
    }

    const db = getDb();
    const reviewDays = getSettingNumber('bylaws_review_deadline_days', 30);
    const reviewDeadline = new Date(Date.now() + reviewDays * 86_400_000).toISOString();
    const appId = uuid();
    const applicantName = `${req.authUser!.firstName} ${req.authUser!.lastName}`.trim();

    withTransaction(() => {
      db.prepare(
        `INSERT INTO membership_applications (
          id, user_id, applicant_name, email, category, branch_id, branch_declared,
          family_relationship_declaration, identity_document_type, identity_reference_code,
          status, review_deadline_at, privacy_consent_accepted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED', ?, 1)`
      ).run(
        appId,
        req.authUser!.id,
        applicantName,
        req.authUser!.email,
        category,
        branchId,
        branchDeclared,
        familyDeclaration,
        identityDocType,
        identityRef || null,
        reviewDeadline
      );

      db.prepare(
        `INSERT INTO privacy_consents (id, user_id, consent_type, policy_version, granted, ip_address)
         VALUES (?, ?, 'RA_10173_MEMBERSHIP_APPLICATION', '2027.1', 1, ?)`
      ).run(uuid(), req.authUser!.id, req.ip || null);

      db.prepare(
        `INSERT INTO notifications (id, user_id, title, message) VALUES (?, ?, ?, ?)`
      ).run(
        uuid(),
        req.authUser!.id,
        'Membership Application Submitted',
        `Your ${category} membership application has been received. Review deadline per Bylaws: ${reviewDeadline.slice(0, 10)}.`
      );

      recordAuditLog(
        req.authUser!.id,
        req.authUser!.email,
        'MEMBERSHIP_APPLICATION_SUBMITTED',
        'membership_applications',
        appId,
        `Category: ${category}`,
        req.ip || null
      );
    });

    await dispatchInstitutionalEmail({
      recipientEmail: req.authUser!.email,
      templateName: 'MEMBERSHIP_APPLICATION_SUBMITTED',
      subject: 'PPLA — Membership Application Received',
      dedupeKey: `mem-app-sub:${appId}`,
      htmlBody: buildInstitutionalEmailHtml({
        heading: 'Membership Application Received',
        recipientName: applicantName,
        bodyLines: [
          `Your ${category.replaceAll('_', ' ')} membership application (${appId}) has been formally recorded in the PPLA Secretariat verification queue.`,
          `Target Bylaws review deadline: ${reviewDeadline.slice(0, 10)}.`,
        ],
      }),
    });

    const created = db.prepare(`SELECT * FROM membership_applications WHERE id = ?`).get(appId);
    res.status(201).json({ application: created });
  } catch (err) {
    console.error('Create application error:', err);
    res.status(500).json({ error: 'Unable to submit membership application.' });
  }
});

// Upload supporting document metadata (with MIME & size validation)
membershipRouter.post('/membership/applications/:id/documents', requireAuth, (req: AuthedRequest, res) => {
  try {
    const db = getDb();
    const app = db
      .prepare(`SELECT id, user_id FROM membership_applications WHERE id = ?`)
      .get(req.params.id) as { id: string; user_id: string } | undefined;

    if (!app) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (app.user_id !== req.authUser!.id && !req.authUser!.permissions.includes('membership:review')) {
      res.status(403).json({ error: 'You are not authorized to attach documents to this application.' });
      return;
    }

    const documentType = sanitizeText(req.body?.documentType, 100);
    const fileName = sanitizeText(req.body?.fileName, 180);
    const mimeType = sanitizeText(req.body?.mimeType, 100) || 'application/pdf';
    const fileSizeBytes = Number(req.body?.fileSizeBytes) || 0;

    const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!documentType || !fileName || !allowedMimes.includes(mimeType)) {
      res.status(400).json({ error: 'Only PDF, JPEG, PNG, or WEBP supporting documents are permitted.' });
      return;
    }
    if (fileSizeBytes <= 0 || fileSizeBytes > 10 * 1024 * 1024) {
      res.status(400).json({ error: 'Document size must be between 1 byte and 10 MB.' });
      return;
    }

    const docId = uuid();
    const checksum = crypto.createHash('sha256').update(`${app.id}:${fileName}:${fileSizeBytes}:${Date.now()}`).digest('hex');
    const safeStoragePath = `private/membership/${app.id}/${docId}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

    db.prepare(
      `INSERT INTO membership_documents (id, application_id, document_type, file_name, mime_type, file_size_bytes, storage_path, sha256_checksum)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(docId, app.id, documentType, fileName, mimeType, fileSizeBytes, safeStoragePath, checksum);

    recordAuditLog(req.authUser!.id, req.authUser!.email, 'MEMBERSHIP_DOCUMENT_RECORDED', 'membership_documents', docId, `${documentType}: ${fileName}`, req.ip || null);
    res.status(201).json({ id: docId, storagePath: safeStoragePath, checksum });
  } catch (err) {
    console.error('Upload document error:', err);
    res.status(500).json({ error: 'Unable to record supporting document.' });
  }
});

// Advance verification stage / Membership Committee Review
membershipRouter.post(
  '/membership/applications/:id/advance',
  requireAuth,
  requirePermission('membership:review'),
  (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const app = db
        .prepare(`SELECT id, user_id, status FROM membership_applications WHERE id = ?`)
        .get(req.params.id) as { id: string; user_id: string; status: string } | undefined;
      if (!app) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }

      const nextStage = sanitizeText(req.body?.nextStage, 60);
      const recommendation = sanitizeText(req.body?.recommendation, 30);
      const notes = sanitizeText(req.body?.notes, 2000);

      const allowedStages = [
        'IDENTITY_VERIFICATION',
        'FAMILY_RELATIONSHIP_VERIFICATION',
        'MEMBERSHIP_COMMITTEE_REVIEW',
        'BOARD_DECISION',
      ];
      if (!allowedStages.includes(nextStage) || !['APPROVE', 'REJECT', 'REQUEST_INFO', 'VERIFIED'].includes(recommendation) || !notes) {
        res.status(400).json({ error: 'Provide a valid workflow stage, committee recommendation, and review notes.' });
        return;
      }

      db.prepare(
        `INSERT INTO membership_reviews (id, application_id, stage, reviewer_id, recommendation, notes)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(uuid(), app.id, nextStage, req.authUser!.id, recommendation, notes);

      db.prepare(
        `UPDATE membership_applications SET status = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(nextStage, app.id);

      db.prepare(
        `INSERT INTO notifications (id, user_id, title, message) VALUES (?, ?, ?, ?)`
      ).run(
        uuid(),
        app.user_id,
        `Application Stage Updated: ${nextStage.replaceAll('_', ' ')}`,
        `Your membership application has moved to ${nextStage.replaceAll('_', ' ')}. Committee note: ${notes}`
      );

      recordAuditLog(req.authUser!.id, req.authUser!.email, 'MEMBERSHIP_STAGE_ADVANCED', 'membership_applications', app.id, `Stage: ${nextStage}, Recommendation: ${recommendation}`, req.ip || null);
      res.json({ updated: true, status: nextStage });
    } catch (err) {
      console.error('Advance application error:', err);
      res.status(500).json({ error: 'Unable to advance application stage.' });
    }
  }
);

// Board Decision: Approve or Reject
membershipRouter.post(
  '/membership/applications/:id/decide',
  requireAuth,
  requirePermission('membership:decide'),
  async (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const app = db
        .prepare(`SELECT * FROM membership_applications WHERE id = ?`)
        .get(req.params.id) as
        | {
            id: string;
            user_id: string;
            applicant_name: string;
            email: string;
            category: MembershipCategory;
            branch_id: string | null;
          }
        | undefined;
      if (!app) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }

      const decision = sanitizeText(req.body?.decision, 20);
      const boardResolutionRef = sanitizeText(req.body?.boardResolutionRef, 120) || 'PENDING_RESOLUTION_REF';
      const writtenNotice = sanitizeText(req.body?.writtenNotice, 3000);

      if (!['APPROVED', 'REJECTED'].includes(decision) || !writtenNotice) {
        res.status(400).json({ error: 'Specify APPROVED or REJECTED along with the official written decision notice.' });
        return;
      }

      const idem = checkIdempotencyKey(req.header('Idempotency-Key'), `membership:decide:${app.id}`, req.authUser!.id);
      if (idem.hit) {
        res.status(idem.statusCode).json(idem.body);
        return;
      }

      const payload = withTransaction(() => {
        db.prepare(
          `INSERT INTO membership_decisions (id, application_id, decision, decided_by, board_resolution_ref, written_notice)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(uuid(), app.id, decision, req.authUser!.id, boardResolutionRef, writtenNotice);

        let membershipNumber: string | null = null;
        let cardSerial: string | null = null;

        if (decision === 'APPROVED') {
          const result = activateMemberFromApplication(app, req.authUser!.id, boardResolutionRef);
          membershipNumber = result.membershipNumber;
          cardSerial = result.cardSerial;
          db.prepare(
            `UPDATE membership_applications SET status = 'ACTIVE', updated_at = datetime('now') WHERE id = ?`
          ).run(app.id);
        } else {
          const appealDays = getSettingNumber('bylaws_appeal_deadline_days', 15);
          const appealDeadline = new Date(Date.now() + appealDays * 86_400_000).toISOString();
          db.prepare(
            `UPDATE membership_applications SET status = 'REJECTED', appeal_deadline_at = ?, updated_at = datetime('now') WHERE id = ?`
          ).run(appealDeadline, app.id);
        }

        db.prepare(
          `INSERT INTO notifications (id, user_id, title, message) VALUES (?, ?, ?, ?)`
        ).run(
          uuid(),
          app.user_id,
          `Board Membership Decision: ${decision}`,
          writtenNotice + (membershipNumber ? ` Assigned Membership ID: ${membershipNumber}.` : '')
        );

        recordAuditLog(
          req.authUser!.id,
          req.authUser!.email,
          `MEMBERSHIP_DECISION_${decision}`,
          'membership_applications',
          app.id,
          `Resolution: ${boardResolutionRef}${membershipNumber ? `, Member ID: ${membershipNumber}` : ''}`,
          req.ip || null
        );

        const body = { decision, membershipNumber, cardSerial };
        saveIdempotencyResult(idem.normalizedKey, `membership:decide:${app.id}`, req.authUser!.id, 200, body);
        return body;
      });

      await dispatchInstitutionalEmail({
        recipientEmail: app.email,
        templateName: 'MEMBERSHIP_DECISION',
        subject: `PPLA Official Written Notice — Membership ${decision}`,
        dedupeKey: `mem-dec:${app.id}:${decision}:${boardResolutionRef}`,
        htmlBody: buildInstitutionalEmailHtml({
          heading: `Board Membership Decision: ${decision}`,
          recipientName: app.applicant_name,
          bodyLines: [
            writtenNotice,
            payload.membershipNumber ? `Official Membership Number: ${payload.membershipNumber}` : '',
          ].filter(Boolean),
        }),
      });

      res.json(payload);
    } catch (err) {
      console.error('Decide application error:', err);
      res.status(500).json({ error: 'Unable to record Board decision.' });
    }
  }
);

function activateMemberFromApplication(
  app: { id: string; user_id: string; category: MembershipCategory; branch_id: string | null },
  actorId: string,
  reasonRef: string
) {
  return withTransaction(() => {
    const db = getDb();
    const existing = db.prepare(`SELECT id, membership_number FROM members WHERE user_id = ?`).get(app.user_id) as
      | { id: string; membership_number: string }
      | undefined;

    if (existing) {
      const card = db.prepare(`SELECT card_serial FROM membership_cards WHERE member_id = ? AND revoked = 0`).get(existing.id) as
        | { card_serial: string }
        | undefined;
      return { memberId: existing.id, membershipNumber: existing.membership_number, cardSerial: card?.card_serial || null };
    }

    const year = new Date().getFullYear();
    const membershipNumber = nextInstitutionalSequence(`member:${year}`, `PPLA-${year}`, 4);
    const memberId = uuid();
    const votingEligible = app.category === 'REGULAR' ? 1 : 0;
    const renewalDue = new Date(Date.now() + 365 * 86_400_000).toISOString();

    db.prepare(
      `INSERT INTO members (id, user_id, application_id, membership_number, category, branch_id, status, good_standing, voting_eligible, renewal_due_at)
       VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', 1, ?, ?)`
    ).run(memberId, app.user_id, app.id, membershipNumber, app.category, app.branch_id, votingEligible, renewalDue);

    db.prepare(
      `INSERT INTO membership_status_history (id, member_id, previous_status, new_status, reason, changed_by)
       VALUES (?, ?, NULL, 'ACTIVE', ?, ?)`
    ).run(uuid(), memberId, `Approved per ${reasonRef}`, actorId);

    const cardSerial = `CARD-${membershipNumber}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    db.prepare(
      `INSERT INTO membership_cards (id, member_id, card_serial, expires_at) VALUES (?, ?, ?, ?)`
    ).run(uuid(), memberId, cardSerial, renewalDue);

    const roleCode =
      app.category === 'REGULAR'
        ? 'REGULAR_MEMBER'
        : app.category === 'HONORARY'
          ? 'HONORARY_MEMBER'
          : 'YOUTH_PARTICIPANT';
    const roleRow = db.prepare(`SELECT id FROM roles WHERE code = ?`).get(roleCode) as { id: string } | undefined;
    if (roleRow) {
      db.prepare(
        `INSERT OR IGNORE INTO user_roles (id, user_id, role_id, granted_by, appointment_reference) VALUES (?, ?, ?, ?, ?)`
      ).run(uuid(), app.user_id, roleRow.id, actorId, `BOARD_APPROVAL_${reasonRef}`);
    }

    return { memberId, membershipNumber, cardSerial };
  });
}

// Submit Appeal on Rejected Application
membershipRouter.post('/membership/applications/:id/appeal', requireAuth, (req: AuthedRequest, res) => {
  try {
    const db = getDb();
    const app = db
      .prepare(`SELECT id, user_id, status, appeal_deadline_at FROM membership_applications WHERE id = ?`)
      .get(req.params.id) as { id: string; user_id: string; status: string; appeal_deadline_at: string | null } | undefined;

    if (!app) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (app.user_id !== req.authUser!.id) {
      res.status(403).json({ error: 'Only the applicant may submit an appeal for this application.' });
      return;
    }
    if (app.status !== 'REJECTED') {
      res.status(400).json({ error: 'Appeals may only be filed for rejected applications.' });
      return;
    }
    if (app.appeal_deadline_at && new Date(app.appeal_deadline_at).getTime() < Date.now()) {
      res.status(400).json({ error: 'The Bylaws appeal window for this decision has expired.' });
      return;
    }

    const grounds = sanitizeText(req.body?.grounds, 3000);
    if (!grounds) {
      res.status(400).json({ error: 'Please state the factual and genealogical grounds for your appeal.' });
      return;
    }

    const appealId = uuid();
    db.prepare(
      `INSERT INTO membership_appeals (id, application_id, appellant_id, grounds, status) VALUES (?, ?, ?, ?, 'PENDING')`
    ).run(appealId, app.id, req.authUser!.id, grounds);
    db.prepare(`UPDATE membership_applications SET status = 'APPEAL_SUBMITTED', updated_at = datetime('now') WHERE id = ?`).run(app.id);

    recordAuditLog(req.authUser!.id, req.authUser!.email, 'MEMBERSHIP_APPEAL_SUBMITTED', 'membership_appeals', appealId, `Application ${app.id}`, req.ip || null);
    res.status(201).json({ id: appealId, status: 'PENDING' });
  } catch (err) {
    console.error('Appeal error:', err);
    res.status(500).json({ error: 'Unable to submit appeal.' });
  }
});

// Resolve Appeal
membershipRouter.post(
  '/membership/appeals/:id/resolve',
  requireAuth,
  requirePermission('membership:decide'),
  (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const appeal = db
        .prepare(`SELECT * FROM membership_appeals WHERE id = ?`)
        .get(req.params.id) as { id: string; application_id: string; appellant_id: string } | undefined;
      if (!appeal) {
        res.status(404).json({ error: 'Appeal not found.' });
        return;
      }
      const outcome = sanitizeText(req.body?.outcome, 20);
      const resolutionNotes = sanitizeText(req.body?.resolutionNotes, 2000);
      if (!['UPHELD', 'DENIED'].includes(outcome) || !resolutionNotes) {
        res.status(400).json({ error: 'Specify UPHELD or DENIED and provide resolution notes.' });
        return;
      }

      const membershipNumber = withTransaction(() => {
        db.prepare(
          `UPDATE membership_appeals SET status = ?, resolution_notes = ?, resolved_by = ?, resolved_at = datetime('now') WHERE id = ?`
        ).run(outcome, resolutionNotes, req.authUser!.id, appeal.id);

        let assignedNum: string | null = null;
        if (outcome === 'UPHELD') {
          const app = db.prepare(`SELECT * FROM membership_applications WHERE id = ?`).get(appeal.application_id) as {
            id: string;
            user_id: string;
            category: MembershipCategory;
            branch_id: string | null;
          };
          const activated = activateMemberFromApplication(app, req.authUser!.id, `APPEAL_UPHELD_${appeal.id}`);
          assignedNum = activated.membershipNumber;
          db.prepare(`UPDATE membership_applications SET status = 'ACTIVE', updated_at = datetime('now') WHERE id = ?`).run(app.id);
        } else {
          db.prepare(`UPDATE membership_applications SET status = 'REJECTED', updated_at = datetime('now') WHERE id = ?`).run(appeal.application_id);
        }

        db.prepare(`INSERT INTO notifications (id, user_id, title, message) VALUES (?, ?, ?, ?)`).run(
          uuid(),
          appeal.appellant_id,
          `Membership Appeal ${outcome}`,
          resolutionNotes + (assignedNum ? ` Membership ID: ${assignedNum}.` : '')
        );

        recordAuditLog(req.authUser!.id, req.authUser!.email, `MEMBERSHIP_APPEAL_${outcome}`, 'membership_appeals', appeal.id, resolutionNotes, req.ip || null);
        return assignedNum;
      });
      res.json({ outcome, membershipNumber });
    } catch (err) {
      console.error('Resolve appeal error:', err);
      res.status(500).json({ error: 'Unable to resolve membership appeal.' });
    }
  }
);

// Member Directory & Registry (respects directory_consent and RA 10173 PII isolation)
membershipRouter.get(
  '/membership/members',
  requireAuth,
  requirePermission('membership:directory_view', 'membership:review', 'membership:decide'),
  (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const hasPiiAccess = req.authUser!.permissions.includes('membership:view_private_pii');
      const rows = db
        .prepare(
          `SELECT m.id, m.user_id, m.membership_number, m.category, m.status, m.good_standing, m.voting_eligible,
                  m.joined_at, m.renewal_due_at,
                  p.first_name, p.last_name, p.municipality, p.province, p.directory_consent,
                  u.email, fb.name AS branch_name, mc.card_serial
           FROM members m
           JOIN users u ON u.id = m.user_id
           LEFT JOIN user_profiles p ON p.user_id = m.user_id
           LEFT JOIN family_branches fb ON fb.id = m.branch_id
           LEFT JOIN membership_cards mc ON mc.member_id = m.id AND mc.revoked = 0
           ORDER BY m.joined_at DESC`
        )
        .all() as Array<Record<string, unknown>>;

      const filtered = hasPiiAccess
        ? rows
        : rows
            .filter((r) => Boolean(r.directory_consent) || r.user_id === req.authUser!.id)
            .map((r) => ({
              id: r.id,
              membership_number: r.membership_number,
              category: r.category,
              status: r.status,
              good_standing: r.good_standing,
              first_name: r.first_name,
              last_name: r.last_name,
              municipality: r.municipality,
              province: r.province,
              branch_name: r.branch_name,
              joined_at: r.joined_at,
            }));

      res.json({ members: filtered, fullRegistryAccess: hasPiiAccess });
    } catch (err) {
      console.error('List members error:', err);
      res.status(500).json({ error: 'Unable to load member directory.' });
    }
  }
);

// Voluntary Resignation, Reinstatement, Renewal, or Good-Standing Update
membershipRouter.post('/membership/members/:id/status', requireAuth, (req: AuthedRequest, res) => {
  try {
    const db = getDb();
    const member = db
      .prepare(`SELECT id, user_id, status, category FROM members WHERE id = ?`)
      .get(req.params.id) as { id: string; user_id: string; status: string; category: string } | undefined;

    if (!member) {
      res.status(404).json({ error: 'Member record not found.' });
      return;
    }

    const action = sanitizeText(req.body?.action, 40);
    const reason = sanitizeText(req.body?.reason, 1000) || 'Status update recorded';
    const isSelf = member.user_id === req.authUser!.id;
    const isOfficer =
      req.authUser!.permissions.includes('membership:decide') ||
      req.authUser!.permissions.includes('membership:review');

    if (action === 'VOLUNTARY_RESIGN' && (isSelf || isOfficer)) {
      db.prepare(`UPDATE members SET status = 'RESIGNED', voting_eligible = 0, updated_at = datetime('now') WHERE id = ?`).run(member.id);
      db.prepare(`INSERT INTO membership_status_history (id, member_id, previous_status, new_status, reason, changed_by) VALUES (?, ?, ?, 'RESIGNED', ?, ?)`).run(
        uuid(), member.id, member.status, reason, req.authUser!.id
      );
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'MEMBER_VOLUNTARY_RESIGNATION', 'members', member.id, reason, req.ip || null);
      res.json({ status: 'RESIGNED' });
      return;
    }

    if (action === 'REQUEST_REINSTATEMENT' && (isSelf || isOfficer)) {
      db.prepare(`UPDATE members SET status = 'REINSTATEMENT_PENDING', updated_at = datetime('now') WHERE id = ?`).run(member.id);
      db.prepare(`INSERT INTO membership_status_history (id, member_id, previous_status, new_status, reason, changed_by) VALUES (?, ?, ?, 'REINSTATEMENT_PENDING', ?, ?)`).run(
        uuid(), member.id, member.status, reason, req.authUser!.id
      );
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'MEMBER_REINSTATEMENT_REQUESTED', 'members', member.id, reason, req.ip || null);
      res.json({ status: 'REINSTATEMENT_PENDING' });
      return;
    }

    if ((action === 'APPROVE_REINSTATEMENT' || action === 'RENEW') && isOfficer) {
      const renewalDue = new Date(Date.now() + 365 * 86_400_000).toISOString();
      const votingEligible = member.category === 'REGULAR' ? 1 : 0;
      db.prepare(
        `UPDATE members SET status = 'ACTIVE', good_standing = 1, voting_eligible = ?, renewal_due_at = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(votingEligible, renewalDue, member.id);
      db.prepare(`INSERT INTO membership_status_history (id, member_id, previous_status, new_status, reason, changed_by) VALUES (?, ?, ?, 'ACTIVE', ?, ?)`).run(
        uuid(), member.id, member.status, `${action}: ${reason}`, req.authUser!.id
      );
      recordAuditLog(req.authUser!.id, req.authUser!.email, `MEMBER_${action}`, 'members', member.id, reason, req.ip || null);
      res.json({ status: 'ACTIVE', renewalDueAt: renewalDue });
      return;
    }

    if (action === 'SET_GOOD_STANDING' && isOfficer) {
      const goodStanding = req.body?.goodStanding ? 1 : 0;
      const votingEligible = goodStanding && member.category === 'REGULAR' ? 1 : 0;
      db.prepare(`UPDATE members SET good_standing = ?, voting_eligible = ?, updated_at = datetime('now') WHERE id = ?`).run(
        goodStanding, votingEligible, member.id
      );
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'MEMBER_GOOD_STANDING_UPDATED', 'members', member.id, `Good standing: ${Boolean(goodStanding)}`, req.ip || null);
      res.json({ goodStanding: Boolean(goodStanding) });
      return;
    }

    res.status(403).json({ error: 'Not authorized for this membership status transition.' });
  } catch (err) {
    console.error('Member status update error:', err);
    res.status(500).json({ error: 'Unable to update member status.' });
  }
});

// Membership Dues Ledger
membershipRouter.get('/membership/dues', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const canViewAll =
    req.authUser!.permissions.includes('finance:record') ||
    req.authUser!.permissions.includes('finance:audit_view') ||
    req.authUser!.permissions.includes('membership:review');

  const rows = canViewAll
    ? db
        .prepare(
          `SELECT d.*, m.membership_number, p.first_name || ' ' || p.last_name AS member_name
           FROM membership_dues d
           JOIN members m ON m.id = d.member_id
           LEFT JOIN user_profiles p ON p.user_id = m.user_id
           ORDER BY d.fiscal_year DESC, d.created_at DESC`
        )
        .all()
    : db
        .prepare(
          `SELECT d.*, m.membership_number
           FROM membership_dues d
           JOIN members m ON m.id = d.member_id
           WHERE m.user_id = ?
           ORDER BY d.fiscal_year DESC`
        )
        .all(req.authUser!.id);

  res.json({ dues: rows });
});

membershipRouter.post(
  '/membership/dues',
  requireAuth,
  requirePermission('finance:record'),
  (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const memberId = sanitizeText(req.body?.memberId, 80);
      const fiscalYear = Number(req.body?.fiscalYear) || new Date().getFullYear();
      const amount = Number(req.body?.amount);
      const status = sanitizeText(req.body?.status, 20) || 'PAID';

      if (!memberId || !Number.isFinite(amount) || amount < 0 || !['UNPAID', 'PAID', 'WAIVED', 'OVERDUE'].includes(status)) {
        res.status(400).json({ error: 'Provide a valid member, fiscal year, non-negative amount, and dues status.' });
        return;
      }

      const member = db
        .prepare(
          `SELECT m.id, p.first_name || ' ' || p.last_name AS member_name
           FROM members m LEFT JOIN user_profiles p ON p.user_id = m.user_id WHERE m.id = ?`
        )
        .get(memberId) as { id: string; member_name: string } | undefined;
      if (!member) {
        res.status(404).json({ error: 'Member not found.' });
        return;
      }

      const idem = checkIdempotencyKey(req.header('Idempotency-Key'), 'membership:dues', req.authUser!.id);
      if (idem.hit) {
        res.status(idem.statusCode).json(idem.body);
        return;
      }

      const exactAmount = fromCentavos(toCentavos(amount));
      const payload = withTransaction(() => {
        let receiptNumber: string | null = null;
        if (status === 'PAID' && exactAmount > 0) {
          receiptNumber = nextInstitutionalSequence(`receipt:${fiscalYear}`, `PPLA-OR-${fiscalYear}`, 4);
          db.prepare(
            `INSERT INTO receipts (id, receipt_number, payer_name, receipt_type, amount, purpose, issued_by)
             VALUES (?, ?, ?, 'MEMBERSHIP_DUES', ?, ?, ?)`
          ).run(uuid(), receiptNumber, member.member_name || 'PPLA Member', exactAmount, `Membership Dues FY ${fiscalYear}`, req.authUser!.id);

          const genAcct = db.prepare(`SELECT id FROM financial_accounts WHERE account_code = '1000-GEN'`).get() as { id: string } | undefined;
          db.prepare(
            `INSERT INTO contributions (id, account_id, contributor_name, member_id, contribution_type, amount, reference_number, recorded_by)
             VALUES (?, ?, ?, ?, 'DUES', ?, ?, ?)`
          ).run(uuid(), genAcct?.id || null, member.member_name || 'PPLA Member', memberId, exactAmount, receiptNumber, req.authUser!.id);
        }

        const id = uuid();
        db.prepare(
          `INSERT INTO membership_dues (id, member_id, fiscal_year, amount, status, receipt_number, paid_at, recorded_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(id, memberId, fiscalYear, exactAmount, status, receiptNumber, status === 'PAID' ? new Date().toISOString() : null, req.authUser!.id);

        recordAuditLog(req.authUser!.id, req.authUser!.email, 'MEMBERSHIP_DUES_RECORDED', 'membership_dues', id, `FY ${fiscalYear} PHP ${exactAmount.toFixed(2)} (${status})`, req.ip || null);
        const body = { id, receiptNumber };
        saveIdempotencyResult(idem.normalizedKey, 'membership:dues', req.authUser!.id, 201, body);
        return body;
      });
      res.status(201).json(payload);
    } catch (err) {
      console.error('Record dues error:', err);
      res.status(500).json({ error: 'Unable to record membership dues.' });
    }
  }
);
