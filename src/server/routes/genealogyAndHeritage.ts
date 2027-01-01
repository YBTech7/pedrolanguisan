import { Router } from 'express';
import { getDb, uuid } from '../db.ts';
import { nextInstitutionalSequence, withTransaction } from '../database.ts';
import {
  recordAuditLog,
  requireAuth,
  requirePermission,
  sanitizeText,
  type AuthedRequest,
} from '../security.ts';

export const genealogyAndHeritageRouter = Router();

// ----------------------------------------------------------------------------
// FAMILY GENEALOGY PLATFORM (with strict RA 10173 Living-Person Privacy Guard)
// ----------------------------------------------------------------------------

genealogyAndHeritageRouter.get('/genealogy/tree', (req: AuthedRequest, res) => {
  try {
    const db = getDb();
    const user = req.authUser;
    const isCurator = Boolean(
      user?.permissions.includes('genealogy:verify') ||
        user?.permissions.includes('compliance:manage')
    );
    const isMember = Boolean(
      user &&
        (user.roles.includes('REGULAR_MEMBER') ||
          user.roles.includes('HONORARY_MEMBER') ||
          user.roles.includes('YOUTH_PARTICIPANT') ||
          isCurator)
    );

    const branches = db.prepare(`SELECT * FROM family_branches ORDER BY name ASC`).all();
    const rawAncestors = db
      .prepare(
        `SELECT a.*, fb.name AS branch_name,
                (SELECT consent_granted FROM living_person_consents c
                 WHERE c.ancestor_id = a.id AND c.revoked_at IS NULL
                 ORDER BY c.created_at DESC LIMIT 1) AS living_consent_granted
         FROM ancestors a
         LEFT JOIN family_branches fb ON fb.id = a.branch_id
         ORDER BY a.generation_level ASC, a.full_name ASC`
      )
      .all() as Array<Record<string, unknown>>;

    const visibleAncestors = rawAncestors
      .filter((a) => {
        if (isCurator) return true;
        if (!a.is_published) return false;
        if (a.visibility === 'PUBLIC') return true;
        if (a.visibility === 'MEMBERS_ONLY' && isMember) return true;
        return false;
      })
      .map((a) => {
        // Privacy Rule 1 & 2: Living individuals have privacy protections unless explicit consent is recorded or viewer is Curator/DPO
        const isLiving = Boolean(a.is_living);
        const hasConsent = Boolean(a.living_consent_granted);
        if (isLiving && !hasConsent && !isCurator) {
          return {
            id: a.id,
            branch_id: a.branch_id,
            branch_name: a.branch_name,
            full_name: 'Living Descendant (Privacy Protected — RA 10173)',
            maiden_name: null,
            generation_level: a.generation_level,
            is_living: 1,
            birth_date: 'Protected',
            birth_place: 'Protected',
            marriage_date: null,
            marriage_place: null,
            death_date: null,
            death_place: null,
            biography: 'Personal details are shielded under Philippine Republic Act No. 10173 pending documented living-person consent.',
            verification_status: a.verification_status,
            visibility: a.visibility,
            is_published: a.is_published,
            privacy_shielded: true,
          };
        }
        return { ...a, privacy_shielded: false };
      });

    const visibleIds = new Set(visibleAncestors.map((a) => String(a.id)));
    const allRelationships = db
      .prepare(
        `SELECT r.*, s.title AS source_title, s.citation AS source_citation
         FROM family_relationships r
         LEFT JOIN genealogical_sources s ON s.id = r.source_id
         ORDER BY r.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const relationships = allRelationships.filter(
      (r) => visibleIds.has(String(r.ancestor_id)) && visibleIds.has(String(r.related_ancestor_id))
    );

    const sources = isMember
      ? db.prepare(`SELECT * FROM genealogical_sources ORDER BY created_at DESC`).all()
      : [];
    const verifications = isCurator
      ? db
          .prepare(
            `SELECT v.*, p.first_name || ' ' || p.last_name AS reviewer_name
             FROM genealogical_verifications v
             LEFT JOIN user_profiles p ON p.user_id = v.reviewer_id
             ORDER BY v.reviewed_at DESC LIMIT 50`
          )
          .all()
      : [];

    res.json({ branches, ancestors: visibleAncestors, relationships, sources, verifications });
  } catch (err) {
    console.error('Genealogy tree error:', err);
    res.status(500).json({ error: 'Unable to load genealogy archive.' });
  }
});

genealogyAndHeritageRouter.post(
  '/genealogy/branches',
  requireAuth,
  requirePermission('genealogy:verify', 'governance:manage_board'),
  (req: AuthedRequest, res) => {
    try {
      const name = sanitizeText(req.body?.name, 140);
      const progenitorName = sanitizeText(req.body?.progenitorName, 140) || null;
      const regionOrigin = sanitizeText(req.body?.regionOrigin, 160) || null;
      const description = sanitizeText(req.body?.description, 1500) || null;
      if (!name) {
        res.status(400).json({ error: 'Family branch name is required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO family_branches (id, name, progenitor_name, region_origin, description, created_by)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(id, name, progenitorName, regionOrigin, description, req.authUser!.id);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'FAMILY_BRANCH_CREATED', 'family_branches', id, name, req.ip || null);
      res.status(201).json({ id, name });
    } catch (err) {
      console.error('Create branch error:', err);
      res.status(400).json({ error: 'Unable to create family branch (name may already exist).' });
    }
  }
);

genealogyAndHeritageRouter.post(
  '/genealogy/ancestors',
  requireAuth,
  requirePermission('genealogy:contribute', 'genealogy:verify'),
  (req: AuthedRequest, res) => {
    try {
      const fullName = sanitizeText(req.body?.fullName, 160);
      const maidenName = sanitizeText(req.body?.maidenName, 120) || null;
      const branchId = sanitizeText(req.body?.branchId, 80) || null;
      const generationLevel = Math.max(1, Math.min(20, Number(req.body?.generationLevel) || 1));
      const isLiving = req.body?.isLiving ? 1 : 0;
      const birthDate = sanitizeText(req.body?.birthDate, 60) || null;
      const birthPlace = sanitizeText(req.body?.birthPlace, 160) || null;
      const marriageDate = sanitizeText(req.body?.marriageDate, 60) || null;
      const marriagePlace = sanitizeText(req.body?.marriagePlace, 160) || null;
      const deathDate = isLiving ? null : sanitizeText(req.body?.deathDate, 60) || null;
      const deathPlace = isLiving ? null : sanitizeText(req.body?.deathPlace, 160) || null;
      const biography = sanitizeText(req.body?.biography, 4000) || null;
      const visibility = ['PUBLIC', 'MEMBERS_ONLY', 'PRIVATE'].includes(String(req.body?.visibility))
        ? String(req.body?.visibility)
        : 'PRIVATE';

      if (!fullName) {
        res.status(400).json({ error: 'Ancestor or descendant full name is required.' });
        return;
      }

      const db = getDb();
      const id = uuid();
      // Rule 6: Never automatically publish uploaded records — requires explicit Heritage Officer curation
      db.prepare(
        `INSERT INTO ancestors (
          id, branch_id, full_name, maiden_name, generation_level, is_living,
          birth_date, birth_place, marriage_date, marriage_place, death_date, death_place,
          biography, verification_status, visibility, is_published, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'UNVERIFIED', ?, 0, ?)`
      ).run(
        id, branchId, fullName, maidenName, generationLevel, isLiving,
        birthDate, birthPlace, marriageDate, marriagePlace, deathDate, deathPlace,
        biography, visibility, req.authUser!.id
      );

      recordAuditLog(req.authUser!.id, req.authUser!.email, 'ANCESTOR_SUBMITTED', 'ancestors', id, `${fullName} (Gen ${generationLevel}, Living: ${Boolean(isLiving)})`, req.ip || null);
      res.status(201).json({ id, isPublished: false, verificationStatus: 'UNVERIFIED' });
    } catch (err) {
      console.error('Create ancestor error:', err);
      res.status(500).json({ error: 'Unable to record ancestor profile.' });
    }
  }
);

genealogyAndHeritageRouter.post(
  '/genealogy/sources',
  requireAuth,
  requirePermission('genealogy:contribute', 'genealogy:verify'),
  (req: AuthedRequest, res) => {
    try {
      const title = sanitizeText(req.body?.title, 200);
      const sourceType = sanitizeText(req.body?.sourceType, 80);
      const citation = sanitizeText(req.body?.citation, 1000);
      const repository = sanitizeText(req.body?.repository, 200) || null;
      const referenceCode = sanitizeText(req.body?.referenceCode, 100) || null;
      const documentDate = sanitizeText(req.body?.documentDate, 60) || null;

      if (!title || !sourceType || !citation) {
        res.status(400).json({ error: 'Source title, type, and formal citation are required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO genealogical_sources (id, title, source_type, citation, repository, reference_code, document_date, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, title, sourceType, citation, repository, referenceCode, documentDate, req.authUser!.id);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'GENEALOGY_SOURCE_CREATED', 'genealogical_sources', id, title, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to save genealogical source.' });
    }
  }
);

genealogyAndHeritageRouter.post(
  '/genealogy/relationships',
  requireAuth,
  requirePermission('genealogy:contribute', 'genealogy:verify'),
  (req: AuthedRequest, res) => {
    try {
      const ancestorId = sanitizeText(req.body?.ancestorId, 80);
      const relatedAncestorId = sanitizeText(req.body?.relatedAncestorId, 80);
      const relationshipType = sanitizeText(req.body?.relationshipType, 40);
      const sourceId = sanitizeText(req.body?.sourceId, 80) || null;
      const sourceEvidence = sanitizeText(req.body?.sourceEvidence, 1000);

      if (
        !ancestorId ||
        !relatedAncestorId ||
        ancestorId === relatedAncestorId ||
        !['PARENT_CHILD', 'SPOUSE', 'SIBLING', 'ADOPTIVE', 'OTHER_APPROVED'].includes(relationshipType) ||
        !sourceEvidence
      ) {
        res.status(400).json({
          error: 'Select two distinct individuals, a valid relationship type, and supporting source evidence.',
        });
        return;
      }

      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO family_relationships (id, ancestor_id, related_ancestor_id, relationship_type, source_id, source_evidence, verification_status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, 'UNVERIFIED', ?)`
      ).run(id, ancestorId, relatedAncestorId, relationshipType, sourceId, sourceEvidence, req.authUser!.id);

      recordAuditLog(req.authUser!.id, req.authUser!.email, 'FAMILY_RELATIONSHIP_CREATED', 'family_relationships', id, `${relationshipType}: ${ancestorId} -> ${relatedAncestorId}`, req.ip || null);
      res.status(201).json({ id, verificationStatus: 'UNVERIFIED' });
    } catch (err) {
      console.error('Create relationship error:', err);
      res.status(500).json({ error: 'Unable to record family relationship.' });
    }
  }
);

genealogyAndHeritageRouter.post(
  '/genealogy/verify',
  requireAuth,
  requirePermission('genealogy:verify'),
  (req: AuthedRequest, res) => {
    try {
      const entityType = sanitizeText(req.body?.entityType, 30);
      const entityId = sanitizeText(req.body?.entityId, 80);
      const newStatus = sanitizeText(req.body?.verificationStatus, 30);
      const reviewNotes = sanitizeText(req.body?.reviewNotes, 1500);
      const publish = req.body?.publish;
      const visibility = sanitizeText(req.body?.visibility, 30);

      if (
        !['ANCESTOR', 'RELATIONSHIP'].includes(entityType) ||
        !entityId ||
        !['DOCUMENTED', 'FAMILY TESTIMONY', 'UNVERIFIED', 'DISPUTED'].includes(newStatus) ||
        !reviewNotes
      ) {
        res.status(400).json({ error: 'Provide entity type, ID, valid verification status, and review notes.' });
        return;
      }

      const db = getDb();
      if (entityType === 'ANCESTOR') {
        const existing = db.prepare(`SELECT verification_status, visibility, is_published FROM ancestors WHERE id = ?`).get(entityId) as
          | { verification_status: string; visibility: string; is_published: number }
          | undefined;
        if (!existing) {
          res.status(404).json({ error: 'Ancestor record not found.' });
          return;
        }
        const nextPub = typeof publish === 'boolean' ? (publish ? 1 : 0) : existing.is_published;
        const nextVis = ['PUBLIC', 'MEMBERS_ONLY', 'PRIVATE'].includes(visibility) ? visibility : existing.visibility;
        db.prepare(
          `UPDATE ancestors SET verification_status = ?, visibility = ?, is_published = ?, updated_at = datetime('now') WHERE id = ?`
        ).run(newStatus, nextVis, nextPub, entityId);
        db.prepare(
          `INSERT INTO genealogical_verifications (id, entity_type, entity_id, previous_status, new_status, reviewer_id, review_notes)
           VALUES (?, 'ANCESTOR', ?, ?, ?, ?, ?)`
        ).run(uuid(), entityId, existing.verification_status, newStatus, req.authUser!.id, reviewNotes);
      } else {
        const existing = db.prepare(`SELECT verification_status FROM family_relationships WHERE id = ?`).get(entityId) as
          | { verification_status: string }
          | undefined;
        if (!existing) {
          res.status(404).json({ error: 'Relationship record not found.' });
          return;
        }
        db.prepare(
          `UPDATE family_relationships SET verification_status = ?, updated_at = datetime('now') WHERE id = ?`
        ).run(newStatus, entityId);
        db.prepare(
          `INSERT INTO genealogical_verifications (id, entity_type, entity_id, previous_status, new_status, reviewer_id, review_notes)
           VALUES (?, 'RELATIONSHIP', ?, ?, ?, ?, ?)`
        ).run(uuid(), entityId, existing.verification_status, newStatus, req.authUser!.id, reviewNotes);
      }

      recordAuditLog(req.authUser!.id, req.authUser!.email, 'GENEALOGY_VERIFIED', entityType, entityId, `Status: ${newStatus} — ${reviewNotes}`, req.ip || null);
      res.json({ verified: true, verificationStatus: newStatus });
    } catch (err) {
      console.error('Verify genealogy error:', err);
      res.status(500).json({ error: 'Unable to record genealogical verification.' });
    }
  }
);

genealogyAndHeritageRouter.post(
  '/genealogy/consents',
  requireAuth,
  requirePermission('genealogy:verify', 'compliance:manage'),
  (req: AuthedRequest, res) => {
    try {
      const ancestorId = sanitizeText(req.body?.ancestorId, 80);
      const consentGranted = req.body?.consentGranted ? 1 : 0;
      const legalBasis = sanitizeText(req.body?.legalBasis, 200);
      const consentScope = sanitizeText(req.body?.consentScope, 300);

      if (!ancestorId || !legalBasis || !consentScope) {
        res.status(400).json({ error: 'Ancestor ID, legal basis under RA 10173, and consent scope are required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO living_person_consents (id, ancestor_id, consent_granted, legal_basis, consent_scope, recorded_by, consented_at)
         VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`
      ).run(id, ancestorId, consentGranted, legalBasis, consentScope, req.authUser!.id);

      recordAuditLog(req.authUser!.id, req.authUser!.email, 'LIVING_PERSON_CONSENT_RECORDED', 'living_person_consents', id, `Ancestor ${ancestorId}, granted=${Boolean(consentGranted)}`, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to record living-person consent.' });
    }
  }
);

// RA 10173 Right to Withdraw Consent — immediately restores living-person privacy shielding
genealogyAndHeritageRouter.post(
  '/genealogy/consents/:ancestorId/revoke',
  requireAuth,
  requirePermission('genealogy:verify', 'compliance:manage'),
  (req: AuthedRequest, res) => {
    try {
      const ancestorId = sanitizeText(req.params.ancestorId, 80);
      const reason = sanitizeText(req.body?.reason, 500) || 'Living-person consent withdrawn under RA 10173';
      const db = getDb();
      const exists = db.prepare(`SELECT id FROM ancestors WHERE id = ?`).get(ancestorId);
      if (!exists) {
        res.status(404).json({ error: 'Ancestor record not found.' });
        return;
      }
      const info = withTransaction(() => {
        const resUpdate = db
          .prepare(
            `UPDATE living_person_consents
             SET revoked_at = datetime('now'), consent_granted = 0
             WHERE ancestor_id = ? AND revoked_at IS NULL`
          )
          .run(ancestorId);
        recordAuditLog(
          req.authUser!.id,
          req.authUser!.email,
          'LIVING_PERSON_CONSENT_REVOKED',
          'living_person_consents',
          ancestorId,
          reason,
          req.ip || null
        );
        return resUpdate;
      });
      res.json({ revoked: true, revokedCount: info.changes });
    } catch {
      res.status(500).json({ error: 'Unable to revoke living-person consent.' });
    }
  }
);

// ----------------------------------------------------------------------------
// HERITAGE ARCHIVE (Strict classification + non-auto-publish curation)
// ----------------------------------------------------------------------------

genealogyAndHeritageRouter.get('/heritage/records', (req: AuthedRequest, res) => {
  try {
    const db = getDb();
    const user = req.authUser;
    const isCurator = Boolean(
      user?.permissions.includes('heritage:publish') ||
        user?.permissions.includes('compliance:manage')
    );
    const isMember = Boolean(
      user &&
        (user.roles.includes('REGULAR_MEMBER') ||
          user.roles.includes('HONORARY_MEMBER') ||
          user.roles.includes('YOUTH_PARTICIPANT') ||
          isCurator)
    );

    const categories = db.prepare(`SELECT * FROM archive_categories ORDER BY name ASC`).all();
    const allRecords = db
      .prepare(
        `SELECT hr.*, ac.name AS category_name, ac.code AS category_code
         FROM heritage_records hr
         LEFT JOIN archive_categories ac ON ac.id = hr.category_id
         ORDER BY hr.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const verStmt = db.prepare(`SELECT * FROM document_versions WHERE record_id = ? ORDER BY version_number DESC`);

    const visible = allRecords
      .filter((r) => {
        if (isCurator) return true;
        if (!r.is_published) return false;
        if (r.classification === 'PUBLIC') return true;
        if (r.classification === 'MEMBERS_ONLY' && isMember) return true;
        return false;
      })
      .map((r) => ({
        ...r,
        versions: verStmt.all(String(r.id)),
      }));

    res.json({ categories, records: visible });
  } catch (err) {
    console.error('Heritage archive error:', err);
    res.status(500).json({ error: 'Unable to load heritage archive.' });
  }
});

genealogyAndHeritageRouter.post(
  '/heritage/records',
  requireAuth,
  requirePermission('heritage:submit', 'heritage:publish'),
  (req: AuthedRequest, res) => {
    try {
      const title = sanitizeText(req.body?.title, 200);
      const recordType = sanitizeText(req.body?.recordType, 30);
      const categoryId = sanitizeText(req.body?.categoryId, 80) || null;
      const summary = sanitizeText(req.body?.summary, 3000);
      const historicalPeriod = sanitizeText(req.body?.historicalPeriod, 100) || null;
      const sourceCitation = sanitizeText(req.body?.sourceCitation, 500) || null;
      const classification = ['PUBLIC', 'MEMBERS_ONLY', 'CONFIDENTIAL'].includes(String(req.body?.classification))
        ? String(req.body?.classification)
        : 'CONFIDENTIAL';
      const detailText = sanitizeText(req.body?.detailText, 4000) || '';
      const narratorName = sanitizeText(req.body?.narratorName, 140) || '';

      if (!title || !summary || !['DOCUMENT', 'PHOTOGRAPH', 'ORAL_HISTORY', 'MAP', 'ARTIFACT'].includes(recordType)) {
        res.status(400).json({ error: 'Title, record type, and archival summary are required.' });
        return;
      }

      const db = getDb();
      const { id, accessionNumber } = withTransaction(() => {
        const recId = uuid();
        const year = new Date().getFullYear();
        const accNum = nextInstitutionalSequence(`archive:${year}`, `PPLA-ARC-${year}`, 4);

        // Rule 6: Never auto-publish uploaded archival items
        db.prepare(
          `INSERT INTO heritage_records (
            id, accession_number, category_id, title, record_type, summary,
            historical_period, source_citation, classification, verification_status, is_published, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'UNVERIFIED', 0, ?)`
        ).run(recId, accNum, categoryId, title, recordType, summary, historicalPeriod, sourceCitation, classification, req.authUser!.id);

        if (recordType === 'DOCUMENT' || recordType === 'MAP') {
          db.prepare(`INSERT INTO historical_documents (id, record_id, document_date, transcription) VALUES (?, ?, ?, ?)`).run(
            uuid(), recId, historicalPeriod, detailText || summary
          );
        } else if (recordType === 'PHOTOGRAPH') {
          db.prepare(`INSERT INTO photographs (id, record_id, captured_year, caption) VALUES (?, ?, ?, ?)`).run(
            uuid(), recId, historicalPeriod, detailText || summary
          );
        } else if (recordType === 'ORAL_HISTORY') {
          db.prepare(`INSERT INTO oral_histories (id, record_id, narrator_name, transcript_excerpt) VALUES (?, ?, ?, ?)`).run(
            uuid(), recId, narratorName || 'Pending Narrator Verification', detailText || summary
          );
        }

        db.prepare(
          `INSERT INTO document_versions (id, record_id, version_number, change_summary, content_snapshot, created_by)
           VALUES (?, ?, 1, 'Initial archival submission pending Heritage Officer curation', ?, ?)`
        ).run(uuid(), recId, summary, req.authUser!.id);

        recordAuditLog(req.authUser!.id, req.authUser!.email, 'HERITAGE_RECORD_SUBMITTED', 'heritage_records', recId, `${accNum}: ${title}`, req.ip || null);
        return { id: recId, accessionNumber: accNum };
      });
      res.status(201).json({ id, accessionNumber, isPublished: false });
    } catch (err) {
      console.error('Submit heritage record error:', err);
      res.status(500).json({ error: 'Unable to submit archival record.' });
    }
  }
);

genealogyAndHeritageRouter.post(
  '/heritage/records/:id/verify',
  requireAuth,
  requirePermission('heritage:publish'),
  (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const existing = db.prepare(`SELECT * FROM heritage_records WHERE id = ?`).get(req.params.id) as
        | { id: string; summary: string; title: string }
        | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Archival record not found.' });
        return;
      }

      const verificationStatus = sanitizeText(req.body?.verificationStatus, 30);
      const classification = sanitizeText(req.body?.classification, 30);
      const publish = Boolean(req.body?.publish);
      const changeSummary = sanitizeText(req.body?.changeSummary, 500) || 'Curatorial verification and classification update';

      if (
        !['DOCUMENTED', 'FAMILY TESTIMONY', 'UNVERIFIED', 'DISPUTED'].includes(verificationStatus) ||
        !['PUBLIC', 'MEMBERS_ONLY', 'CONFIDENTIAL'].includes(classification)
      ) {
        res.status(400).json({ error: 'Specify valid verification status and archive classification.' });
        return;
      }

      db.prepare(
        `UPDATE heritage_records
         SET verification_status = ?, classification = ?, is_published = ?, verified_by = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(verificationStatus, classification, publish ? 1 : 0, req.authUser!.id, existing.id);

      const latestVer = db
        .prepare(`SELECT COALESCE(MAX(version_number), 0) AS v FROM document_versions WHERE record_id = ?`)
        .get(existing.id) as { v: number };
      db.prepare(
        `INSERT INTO document_versions (id, record_id, version_number, change_summary, content_snapshot, created_by)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(uuid(), existing.id, latestVer.v + 1, changeSummary, existing.summary, req.authUser!.id);

      recordAuditLog(
        req.authUser!.id,
        req.authUser!.email,
        'HERITAGE_RECORD_CURATED',
        'heritage_records',
        existing.id,
        `Status: ${verificationStatus}, Class: ${classification}, Published: ${publish}`,
        req.ip || null
      );
      res.json({ verified: true, verificationStatus, classification, isPublished: publish });
    } catch (err) {
      console.error('Curate heritage record error:', err);
      res.status(500).json({ error: 'Unable to curate archival record.' });
    }
  }
);
