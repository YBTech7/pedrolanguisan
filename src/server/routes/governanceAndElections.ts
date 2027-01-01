import { Router } from 'express';
import crypto from 'node:crypto';
import { getDb, uuid } from '../db.ts';
import { nextInstitutionalSequence, withTransaction } from '../database.ts';
import {
  recordAuditLog,
  recordSecurityEvent,
  requireAuth,
  requirePermission,
  sanitizeText,
  type AuthedRequest,
} from '../security.ts';

export const governanceAndElectionsRouter = Router();

// ----------------------------------------------------------------------------
// GOVERNANCE: 9-MEMBER BOARD, GENERAL ASSEMBLIES, QUORUM, RESOLUTIONS, 9 COMMITTEES
// ----------------------------------------------------------------------------

governanceAndElectionsRouter.get('/governance/overview', requireAuth, (_req, res) => {
  try {
    const db = getDb();
    const terms = db.prepare(`SELECT * FROM board_terms ORDER BY start_date DESC`).all();
    const trustees = db
      .prepare(
        `SELECT t.*, bt.term_label FROM trustees t
         LEFT JOIN board_terms bt ON bt.id = t.term_id
         ORDER BY t.seat_number ASC`
      )
      .all();

    const committees = db.prepare(`SELECT * FROM committees ORDER BY name ASC`).all() as Array<Record<string, unknown>>;
    const cmStmt = db.prepare(`SELECT * FROM committee_members WHERE committee_id = ? ORDER BY appointed_at ASC`);
    const cwStmt = db.prepare(`SELECT * FROM committee_work_items WHERE committee_id = ? ORDER BY created_at DESC`);
    const crStmt = db.prepare(`SELECT * FROM committee_reports WHERE committee_id = ? ORDER BY created_at DESC`);

    const enrichedCommittees = committees.map((c) => ({
      ...c,
      members: cmStmt.all(String(c.id)),
      workItems: cwStmt.all(String(c.id)),
      reports: crStmt.all(String(c.id)),
    }));

    const assemblies = db.prepare(`SELECT * FROM assemblies ORDER BY scheduled_at DESC`).all() as Array<Record<string, unknown>>;
    const attStmt = db.prepare(`SELECT * FROM attendance WHERE assembly_id = ? ORDER BY checked_in_at ASC`);
    const agStmt = db.prepare(`SELECT * FROM agendas WHERE assembly_id = ? ORDER BY item_order ASC`);
    const motStmt = db.prepare(`SELECT * FROM motions WHERE assembly_id = ? ORDER BY created_at ASC`);
    const minStmt = db.prepare(`SELECT * FROM minutes WHERE assembly_id = ? ORDER BY created_at DESC`);

    const enrichedAssemblies = assemblies.map((a) => {
      const attendance = attStmt.all(String(a.id)) as Array<{ is_voting_member: number }>;
      const votingPresent = attendance.filter((x) => x.is_voting_member === 1).length;
      const eligibleCount = Number(a.eligible_voters_count) || 0;
      const quorumPct = Number(a.quorum_required_percent) || 50.01;
      const requiredCount = eligibleCount > 0 ? Math.ceil((eligibleCount * quorumPct) / 100) : 0;
      const quorumMet = eligibleCount > 0 && votingPresent >= requiredCount;
      return {
        ...a,
        attendance,
        agendas: agStmt.all(String(a.id)),
        motions: motStmt.all(String(a.id)),
        minutes: minStmt.all(String(a.id)),
        quorum: {
          eligibleVoters: eligibleCount,
          votingPresent,
          requiredCount,
          requiredPercent: quorumPct,
          met: quorumMet,
        },
      };
    });

    const resolutions = db.prepare(`SELECT * FROM resolutions ORDER BY created_at DESC`).all();
    res.json({ terms, trustees, committees: enrichedCommittees, assemblies: enrichedAssemblies, resolutions });
  } catch (err) {
    console.error('Governance overview error:', err);
    res.status(500).json({ error: 'Unable to load governance records.' });
  }
});

governanceAndElectionsRouter.post(
  '/governance/terms',
  requireAuth,
  requirePermission('governance:manage_board'),
  (req: AuthedRequest, res) => {
    try {
      const termLabel = sanitizeText(req.body?.termLabel, 80);
      const startDate = sanitizeText(req.body?.startDate, 30);
      const endDate = sanitizeText(req.body?.endDate, 30);
      const isCurrent = req.body?.isCurrent ? 1 : 0;
      if (!termLabel || !startDate || !endDate) {
        res.status(400).json({ error: 'Term label, start date, and end date are required.' });
        return;
      }
      const db = getDb();
      if (isCurrent) {
        db.prepare(`UPDATE board_terms SET is_current = 0`).run();
      }
      const id = uuid();
      db.prepare(`INSERT INTO board_terms (id, term_label, start_date, end_date, is_current) VALUES (?, ?, ?, ?, ?)`).run(
        id, termLabel, startDate, endDate, isCurrent
      );
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'BOARD_TERM_CREATED', 'board_terms', id, termLabel, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(400).json({ error: 'Unable to create board term (label may already exist).' });
    }
  }
);

governanceAndElectionsRouter.post(
  '/governance/trustees',
  requireAuth,
  requirePermission('governance:manage_board'),
  (req: AuthedRequest, res) => {
    try {
      const seatNumber = Number(req.body?.seatNumber);
      const fullName = sanitizeText(req.body?.fullName, 160);
      const officerTitle = sanitizeText(req.body?.officerTitle, 100) || null;
      const termId = sanitizeText(req.body?.termId, 80) || null;
      const staggerClass = sanitizeText(req.body?.staggerClass, 60) || null;
      const appointmentRecord = sanitizeText(req.body?.appointmentRecord, 500) || null;
      const status = sanitizeText(req.body?.status, 30) || 'ACTIVE';

      if (!Number.isInteger(seatNumber) || seatNumber < 1 || seatNumber > 9 || !fullName || !['ACTIVE', 'VACANT', 'COMPLETED', 'RESIGNED'].includes(status)) {
        res.status(400).json({ error: 'Seat number (1–9), trustee name, and valid status are required.' });
        return;
      }

      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO trustees (id, seat_number, full_name, officer_title, term_id, stagger_class, appointment_record, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, seatNumber, fullName, officerTitle, termId, staggerClass, appointmentRecord, status);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'TRUSTEE_RECORDED', 'trustees', id, `Seat ${seatNumber}: ${fullName} (${status})`, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to record trustee seat.' });
    }
  }
);

governanceAndElectionsRouter.patch(
  '/governance/committees/:id',
  requireAuth,
  requirePermission('committee:manage'),
  (req: AuthedRequest, res) => {
    try {
      const chairpersonName = sanitizeText(req.body?.chairpersonName, 160) || null;
      const meetingSchedule = sanitizeText(req.body?.meetingSchedule, 200) || null;
      const mandate = sanitizeText(req.body?.mandate, 1500);
      const db = getDb();
      if (mandate) {
        db.prepare(`UPDATE committees SET chairperson_name = ?, meeting_schedule = ?, mandate = ?, updated_at = datetime('now') WHERE id = ?`).run(
          chairpersonName, meetingSchedule, mandate, req.params.id
        );
      } else {
        db.prepare(`UPDATE committees SET chairperson_name = ?, meeting_schedule = ?, updated_at = datetime('now') WHERE id = ?`).run(
          chairpersonName, meetingSchedule, req.params.id
        );
      }
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'COMMITTEE_UPDATED', 'committees', req.params.id, `Chair: ${chairpersonName || 'Unassigned'}`, req.ip || null);
      res.json({ updated: true });
    } catch {
      res.status(500).json({ error: 'Unable to update committee details.' });
    }
  }
);

governanceAndElectionsRouter.post(
  '/governance/committees/:id/members',
  requireAuth,
  requirePermission('committee:manage'),
  (req: AuthedRequest, res) => {
    try {
      const memberName = sanitizeText(req.body?.memberName, 160);
      const committeeRole = sanitizeText(req.body?.committeeRole, 80) || 'MEMBER';
      if (!memberName) {
        res.status(400).json({ error: 'Committee member name is required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(`INSERT INTO committee_members (id, committee_id, member_name, committee_role) VALUES (?, ?, ?, ?)`).run(
        id, req.params.id, memberName, committeeRole
      );
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'COMMITTEE_MEMBER_ADDED', 'committee_members', id, `${memberName} (${committeeRole})`, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to add committee member.' });
    }
  }
);

governanceAndElectionsRouter.post(
  '/governance/committees/:id/work-items',
  requireAuth,
  requirePermission('committee:manage'),
  (req: AuthedRequest, res) => {
    try {
      const title = sanitizeText(req.body?.title, 200);
      const description = sanitizeText(req.body?.description, 2000);
      const assignedTo = sanitizeText(req.body?.assignedTo, 140) || null;
      const dueDate = sanitizeText(req.body?.dueDate, 30) || null;
      if (!title || !description) {
        res.status(400).json({ error: 'Work item title and description are required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO committee_work_items (id, committee_id, title, description, assigned_to, due_date, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, req.params.id, title, description, assignedTo, dueDate, req.authUser!.id);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'COMMITTEE_WORK_ITEM_CREATED', 'committee_work_items', id, title, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to create committee work item.' });
    }
  }
);

governanceAndElectionsRouter.patch(
  '/governance/work-items/:id',
  requireAuth,
  requirePermission('committee:manage'),
  (req: AuthedRequest, res) => {
    const status = sanitizeText(req.body?.status, 30);
    if (!['OPEN', 'IN_PROGRESS', 'COMPLETED', 'DEFERRED'].includes(status)) {
      res.status(400).json({ error: 'Invalid work item status.' });
      return;
    }
    const db = getDb();
    db.prepare(`UPDATE committee_work_items SET status = ? WHERE id = ?`).run(status, req.params.id);
    recordAuditLog(req.authUser!.id, req.authUser!.email, 'COMMITTEE_WORK_ITEM_UPDATED', 'committee_work_items', req.params.id, `Status: ${status}`, req.ip || null);
    res.json({ updated: true, status });
  }
);

governanceAndElectionsRouter.post(
  '/governance/committees/:id/reports',
  requireAuth,
  requirePermission('committee:manage'),
  (req: AuthedRequest, res) => {
    try {
      const title = sanitizeText(req.body?.title, 200);
      const reportingPeriod = sanitizeText(req.body?.reportingPeriod, 80);
      const summary = sanitizeText(req.body?.summary, 4000);
      if (!title || !reportingPeriod || !summary) {
        res.status(400).json({ error: 'Report title, reporting period, and summary are required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO committee_reports (id, committee_id, title, reporting_period, summary, submitted_by)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(id, req.params.id, title, reportingPeriod, summary, req.authUser!.id);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'COMMITTEE_REPORT_SUBMITTED', 'committee_reports', id, `${title} (${reportingPeriod})`, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to record committee report.' });
    }
  }
);

// General Assembly & Board Meetings
governanceAndElectionsRouter.post(
  '/governance/assemblies',
  requireAuth,
  requirePermission('governance:manage_board'),
  (req: AuthedRequest, res) => {
    try {
      const title = sanitizeText(req.body?.title, 200);
      const assemblyType = sanitizeText(req.body?.assemblyType, 40);
      const scheduledAt = sanitizeText(req.body?.scheduledAt, 60);
      const location = sanitizeText(req.body?.location, 200);
      const agendaItems: string[] = Array.isArray(req.body?.agendaItems) ? req.body.agendaItems : [];

      if (!title || !scheduledAt || !location || !['REGULAR_GENERAL_ASSEMBLY', 'SPECIAL_GENERAL_ASSEMBLY', 'BOARD_MEETING'].includes(assemblyType)) {
        res.status(400).json({ error: 'Title, assembly type, date/time, and location are required.' });
        return;
      }

      const db = getDb();
      const quorumRow = db.prepare(`SELECT setting_value FROM institutional_settings WHERE setting_key = 'bylaws_quorum_percent'`).get() as
        | { setting_value: string }
        | undefined;
      const quorumPct = Number(req.body?.quorumRequiredPercent) || Number(quorumRow?.setting_value) || 50.01;
      const activeVotingMembers =
        assemblyType === 'BOARD_MEETING'
          ? (db.prepare(`SELECT COUNT(*) AS cnt FROM trustees WHERE status = 'ACTIVE'`).get() as { cnt: number }).cnt || 9
          : Number(req.body?.eligibleVotersCount) ||
            (db.prepare(`SELECT COUNT(*) AS cnt FROM members WHERE status = 'ACTIVE' AND voting_eligible = 1 AND good_standing = 1`).get() as { cnt: number }).cnt;

      const id = uuid();
      db.prepare(
        `INSERT INTO assemblies (id, title, assembly_type, scheduled_at, location, quorum_required_percent, eligible_voters_count, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'SCHEDULED', ?)`
      ).run(id, title, assemblyType, scheduledAt, location, quorumPct, activeVotingMembers, req.authUser!.id);

      const insAgenda = db.prepare(`INSERT INTO agendas (id, assembly_id, item_order, title) VALUES (?, ?, ?, ?)`);
      agendaItems.forEach((item, idx) => {
        const clean = sanitizeText(item, 240);
        if (clean) insAgenda.run(uuid(), id, idx + 1, clean);
      });

      recordAuditLog(req.authUser!.id, req.authUser!.email, 'ASSEMBLY_SCHEDULED', 'assemblies', id, `${assemblyType}: ${title}`, req.ip || null);
      res.status(201).json({ id, eligibleVotersCount: activeVotingMembers, quorumRequiredPercent: quorumPct });
    } catch (err) {
      console.error('Schedule assembly error:', err);
      res.status(500).json({ error: 'Unable to schedule assembly.' });
    }
  }
);

governanceAndElectionsRouter.post(
  '/governance/assemblies/:id/attendance',
  requireAuth,
  requirePermission('governance:manage_board'),
  (req: AuthedRequest, res) => {
    try {
      const attendeeName = sanitizeText(req.body?.attendeeName, 160);
      const attendanceMode = sanitizeText(req.body?.attendanceMode, 30) || 'IN_PERSON';
      const isVotingMember = req.body?.isVotingMember !== false ? 1 : 0;
      if (!attendeeName || !['IN_PERSON', 'REMOTE', 'PROXY'].includes(attendanceMode)) {
        res.status(400).json({ error: 'Attendee name and valid attendance mode are required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO attendance (id, assembly_id, attendee_name, attendance_mode, is_voting_member) VALUES (?, ?, ?, ?, ?)`
      ).run(id, req.params.id, attendeeName, attendanceMode, isVotingMember);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to record attendance.' });
    }
  }
);

governanceAndElectionsRouter.post(
  '/governance/assemblies/:id/motions',
  requireAuth,
  requirePermission('governance:manage_board', 'governance:vote_resolution'),
  (req: AuthedRequest, res) => {
    try {
      const motionText = sanitizeText(req.body?.motionText, 1000);
      const movedBy = sanitizeText(req.body?.movedBy, 140);
      const secondedBy = sanitizeText(req.body?.secondedBy, 140) || null;
      const votesFor = Math.max(0, Number(req.body?.votesFor) || 0);
      const votesAgainst = Math.max(0, Number(req.body?.votesAgainst) || 0);
      const votesAbstain = Math.max(0, Number(req.body?.votesAbstain) || 0);
      const outcome = sanitizeText(req.body?.outcome, 20) || 'PENDING';

      if (!motionText || !movedBy || !['PENDING', 'CARRIED', 'DEFEATED', 'TABLED'].includes(outcome)) {
        res.status(400).json({ error: 'Motion text, mover name, and valid outcome are required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO motions (id, assembly_id, motion_text, moved_by, seconded_by, votes_for, votes_against, votes_abstain, outcome)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, req.params.id, motionText, movedBy, secondedBy, votesFor, votesAgainst, votesAbstain, outcome);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'MOTION_RECORDED', 'motions', id, `${outcome}: ${motionText.slice(0, 120)}`, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to record motion.' });
    }
  }
);

governanceAndElectionsRouter.post(
  '/governance/resolutions',
  requireAuth,
  requirePermission('governance:vote_resolution'),
  (req: AuthedRequest, res) => {
    try {
      const title = sanitizeText(req.body?.title, 220);
      const body = sanitizeText(req.body?.body, 5000);
      const assemblyId = sanitizeText(req.body?.assemblyId, 80) || null;
      const status = sanitizeText(req.body?.status, 20) || 'ADOPTED';
      if (!title || !body || !['DRAFT', 'ADOPTED', 'SUPERSEDED', 'REVOKED'].includes(status)) {
        res.status(400).json({ error: 'Resolution title, body, and valid status are required.' });
        return;
      }
      const db = getDb();
      const { id, resolutionNumber } = withTransaction(() => {
        const year = new Date().getFullYear();
        const resNum = nextInstitutionalSequence(`resolution:${year}`, `PPLA-RES-${year}`, 3);
        const resId = uuid();
        db.prepare(
          `INSERT INTO resolutions (id, resolution_number, assembly_id, title, body, status, adopted_at, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(resId, resNum, assemblyId, title, body, status, status === 'ADOPTED' ? new Date().toISOString() : null, req.authUser!.id);
        recordAuditLog(req.authUser!.id, req.authUser!.email, 'RESOLUTION_RECORDED', 'resolutions', resId, `${resNum}: ${title}`, req.ip || null);
        return { id: resId, resolutionNumber: resNum };
      });
      res.status(201).json({ id, resolutionNumber });
    } catch {
      res.status(500).json({ error: 'Unable to record resolution.' });
    }
  }
);

governanceAndElectionsRouter.post(
  '/governance/assemblies/:id/minutes',
  requireAuth,
  requirePermission('governance:manage_board'),
  (req: AuthedRequest, res) => {
    try {
      const content = sanitizeText(req.body?.content, 10000);
      const approved = req.body?.approved ? 1 : 0;
      const published = req.body?.published ? 1 : 0;
      if (!content) {
        res.status(400).json({ error: 'Meeting minutes content is required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO minutes (id, assembly_id, content, prepared_by, approved, approved_at, published)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, req.params.id, content, req.authUser!.id, approved, approved ? new Date().toISOString() : null, published);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'MINUTES_RECORDED', 'minutes', id, `Assembly ${req.params.id}`, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to save meeting minutes.' });
    }
  }
);

// ----------------------------------------------------------------------------
// ELECTION MANAGEMENT (Strict Part 8 Cryptographic Secret Ballot Safeguard)
// ----------------------------------------------------------------------------

function recordElectionAudit(electionId: string, eventType: string, actorId: string | null, details: string) {
  const db = getDb();
  const prev = db
    .prepare(`SELECT event_hash FROM election_audit_events WHERE election_id = ? ORDER BY created_at DESC LIMIT 1`)
    .get(electionId) as { event_hash: string } | undefined;
  const eventHash = crypto
    .createHash('sha256')
    .update(`${prev?.event_hash || 'GENESIS'}|${electionId}|${eventType}|${details}|${Date.now()}`)
    .digest('hex');
  db.prepare(
    `INSERT INTO election_audit_events (id, election_id, event_type, actor_id, details, event_hash)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(uuid(), electionId, eventType, actorId, details, eventHash);
}

governanceAndElectionsRouter.get('/elections', requireAuth, (_req, res) => {
  try {
    const db = getDb();
    const elections = db.prepare(`SELECT * FROM elections ORDER BY created_at DESC`).all() as Array<Record<string, unknown>>;
    const nomStmt = db.prepare(`SELECT * FROM nominations WHERE election_id = ? ORDER BY created_at DESC`);
    const candStmt = db.prepare(`SELECT * FROM candidates WHERE election_id = ? ORDER BY position_title ASC, full_name ASC`);
    const snapStmt = db.prepare(`SELECT COUNT(*) AS cnt, MAX(snapshot_hash) AS snapshot_hash FROM voter_eligibility_snapshots WHERE election_id = ?`);
    const resStmt = db.prepare(`SELECT * FROM election_results WHERE election_id = ? ORDER BY position_title ASC, verified_vote_count DESC`);
    const audStmt = db.prepare(`SELECT * FROM election_audit_events WHERE election_id = ? ORDER BY created_at DESC LIMIT 30`);
    const protStmt = db.prepare(`SELECT * FROM election_protests WHERE election_id = ? ORDER BY created_at DESC`);

    const enriched = elections.map((e) => {
      const snap = snapStmt.get(String(e.id)) as { cnt: number; snapshot_hash: string | null };
      return {
        ...e,
        nominations: nomStmt.all(String(e.id)),
        candidates: candStmt.all(String(e.id)),
        eligibleSnapshotCount: snap.cnt,
        snapshotHash: snap.snapshot_hash,
        results: resStmt.all(String(e.id)),
        auditEvents: audStmt.all(String(e.id)),
        protests: protStmt.all(String(e.id)),
      };
    });

    res.json({ elections: enriched });
  } catch (err) {
    console.error('List elections error:', err);
    res.status(500).json({ error: 'Unable to load election records.' });
  }
});

governanceAndElectionsRouter.post(
  '/elections',
  requireAuth,
  requirePermission('election:administer'),
  (req: AuthedRequest, res) => {
    try {
      const title = sanitizeText(req.body?.title, 200);
      const description = sanitizeText(req.body?.description, 2000);
      const nominationStart = sanitizeText(req.body?.nominationStart, 60);
      const nominationEnd = sanitizeText(req.body?.nominationEnd, 60);
      const votingStart = sanitizeText(req.body?.votingStart, 60);
      const votingEnd = sanitizeText(req.body?.votingEnd, 60);
      const recountProcedure =
        sanitizeText(req.body?.recountProcedure, 2000) ||
        'Manual and cryptographic tally verification witnessed by Election Committee, Audit Committee, and candidate observers per Bylaws.';

      if (!title || !description || !nominationStart || !nominationEnd || !votingStart || !votingEnd) {
        res.status(400).json({ error: 'Election title, description, nomination window, and voting window are required.' });
        return;
      }

      const db = getDb();
      const id = uuid();
      // Binding electronic ballots remain disabled by default per Part 8 security requirement
      db.prepare(
        `INSERT INTO elections (
          id, title, description, nomination_start, nomination_end, voting_start, voting_end,
          status, binding_electronic_ballot_enabled, recount_procedure, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'NOMINATIONS_OPEN', 0, ?, ?)`
      ).run(id, title, description, nominationStart, nominationEnd, votingStart, votingEnd, recountProcedure, req.authUser!.id);

      recordElectionAudit(id, 'ELECTION_CREATED', req.authUser!.id, `Election "${title}" initialized with binding electronic secret ballot disabled pending independent cryptographic commissioning.`);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'ELECTION_CREATED', 'elections', id, title, req.ip || null);
      res.status(201).json({ id, bindingElectronicBallotEnabled: false });
    } catch (err) {
      console.error('Create election error:', err);
      res.status(500).json({ error: 'Unable to create election.' });
    }
  }
);

governanceAndElectionsRouter.post('/elections/:id/nominations', requireAuth, (req: AuthedRequest, res) => {
  try {
    const nomineeName = sanitizeText(req.body?.nomineeName, 160);
    const positionTitle = sanitizeText(req.body?.positionTitle, 140);
    if (!nomineeName || !positionTitle) {
      res.status(400).json({ error: 'Nominee name and elective position title are required.' });
      return;
    }
    const db = getDb();
    const id = uuid();
    db.prepare(
      `INSERT INTO nominations (id, election_id, nominee_name, position_title, nominated_by, eligibility_status)
       VALUES (?, ?, ?, ?, ?, 'PENDING')`
    ).run(id, req.params.id, nomineeName, positionTitle, req.authUser!.id);
    recordElectionAudit(req.params.id, 'NOMINATION_SUBMITTED', req.authUser!.id, `Nominated ${nomineeName} for ${positionTitle}`);
    res.status(201).json({ id });
  } catch {
    res.status(500).json({ error: 'Unable to submit nomination.' });
  }
});

governanceAndElectionsRouter.post(
  '/elections/nominations/:id/verify',
  requireAuth,
  requirePermission('election:administer'),
  (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const nom = db.prepare(`SELECT * FROM nominations WHERE id = ?`).get(req.params.id) as
        | { id: string; election_id: string; nominee_name: string; position_title: string; nominee_user_id: string | null }
        | undefined;
      if (!nom) {
        res.status(404).json({ error: 'Nomination not found.' });
        return;
      }
      const status = sanitizeText(req.body?.eligibilityStatus, 30);
      const verificationNotes = sanitizeText(req.body?.verificationNotes, 1000);
      const platformStatement = sanitizeText(req.body?.platformStatement, 2000) || null;

      if (!['VERIFIED', 'DISQUALIFIED'].includes(status) || !verificationNotes) {
        res.status(400).json({ error: 'Provide VERIFIED or DISQUALIFIED and verification notes.' });
        return;
      }

      const candidateId = withTransaction(() => {
        db.prepare(`UPDATE nominations SET eligibility_status = ?, verification_notes = ? WHERE id = ?`).run(
          status, verificationNotes, nom.id
        );

        let cId: string | null = null;
        if (status === 'VERIFIED') {
          cId = uuid();
          db.prepare(
            `INSERT INTO candidates (id, election_id, nomination_id, user_id, full_name, position_title, platform_statement, verified_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(cId, nom.election_id, nom.id, nom.nominee_user_id, nom.nominee_name, nom.position_title, platformStatement, req.authUser!.id);
        }

        recordElectionAudit(nom.election_id, `NOMINATION_${status}`, req.authUser!.id, `${nom.nominee_name} (${nom.position_title}): ${verificationNotes}`);
        return cId;
      });
      res.json({ status, candidateId });
    } catch {
      res.status(500).json({ error: 'Unable to verify nomination.' });
    }
  }
);

// Freeze immutable voter eligibility snapshot & issue one-voter-one-vote credentials
governanceAndElectionsRouter.post(
  '/elections/:id/freeze-eligibility',
  requireAuth,
  requirePermission('election:administer'),
  (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const election = db.prepare(`SELECT id, status FROM elections WHERE id = ?`).get(req.params.id) as
        | { id: string; status: string }
        | undefined;
      if (!election) {
        res.status(404).json({ error: 'Election not found.' });
        return;
      }

      const result = withTransaction(() => {
        const eligibleMembers = db
          .prepare(
            `SELECT id, membership_number FROM members
             WHERE status = 'ACTIVE' AND category = 'REGULAR' AND good_standing = 1 AND voting_eligible = 1
             ORDER BY membership_number ASC`
          )
          .all() as Array<{ id: string; membership_number: string }>;

        const snapshotHash = crypto
          .createHash('sha256')
          .update(`${election.id}:${eligibleMembers.map((m) => m.membership_number).join(',')}`)
          .digest('hex');

        const insSnap = db.prepare(
          `INSERT OR IGNORE INTO voter_eligibility_snapshots (id, election_id, member_id, membership_number, snapshot_hash)
           VALUES (?, ?, ?, ?, ?)`
        );
        const insCred = db.prepare(
          `INSERT OR IGNORE INTO voting_credentials (id, election_id, member_id, credential_hash)
           VALUES (?, ?, ?, ?)`
        );

        for (const m of eligibleMembers) {
          insSnap.run(uuid(), election.id, m.id, m.membership_number, snapshotHash);
          const credHash = crypto.createHash('sha256').update(`${election.id}:${m.id}:${crypto.randomBytes(16).toString('hex')}`).digest('hex');
          insCred.run(uuid(), election.id, m.id, credHash);
        }

        db.prepare(`UPDATE elections SET status = 'ELIGIBILITY_FROZEN' WHERE id = ?`).run(election.id);
        recordElectionAudit(
          election.id,
          'VOTER_ELIGIBILITY_SNAPSHOT_FROZEN',
          req.authUser!.id,
          `Frozen ${eligibleMembers.length} active voting Regular Members. SHA-256: ${snapshotHash}`
        );
        return { eligibleCount: eligibleMembers.length, snapshotHash };
      });
      res.json(result);
    } catch (err) {
      console.error('Freeze eligibility error:', err);
      res.status(500).json({ error: 'Unable to freeze voter eligibility snapshot.' });
    }
  }
);

governanceAndElectionsRouter.post(
  '/elections/:id/status',
  requireAuth,
  requirePermission('election:administer'),
  (req: AuthedRequest, res) => {
    try {
      const nextStatus = sanitizeText(req.body?.status, 30);
      if (!['NOMINATIONS_OPEN', 'ELIGIBILITY_FROZEN', 'OPEN', 'CLOSED', 'PROCLAIMED'].includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid election lifecycle status.' });
        return;
      }
      const db = getDb();
      db.prepare(`UPDATE elections SET status = ? WHERE id = ?`).run(nextStatus, req.params.id);
      recordElectionAudit(req.params.id, `ELECTION_STATUS_${nextStatus}`, req.authUser!.id, `Election transitioned to ${nextStatus}`);
      res.json({ status: nextStatus });
    } catch {
      res.status(500).json({ error: 'Unable to update election status.' });
    }
  }
);

// Binding Secret Ballot Gate — strictly obeys Part 8 ("Never implement a fake secret ballot")
governanceAndElectionsRouter.post(
  '/elections/:id/cast-ballot',
  requireAuth,
  requirePermission('election:cast_vote'),
  (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const election = db
        .prepare(`SELECT id, status, binding_electronic_ballot_enabled, cryptographic_audit_certificate_ref FROM elections WHERE id = ?`)
        .get(req.params.id) as
        | {
            id: string;
            status: string;
            binding_electronic_ballot_enabled: number;
            cryptographic_audit_certificate_ref: string | null;
          }
        | undefined;

      if (!election) {
        res.status(404).json({ error: 'Election not found.' });
        return;
      }

      if (!election.binding_electronic_ballot_enabled || !election.cryptographic_audit_certificate_ref) {
        recordSecurityEvent(
          'BINDING_EBALLOT_BLOCKED_UNAUDITED',
          'INFO',
          req.authUser!.id,
          req.ip || null,
          `Blocked electronic ballot cast on election ${election.id}: independent cryptographic secret-ballot system not yet commissioned.`
        );
        res.status(409).json({
          error:
            'Binding electronic secret ballots are unavailable pending an independently audited cryptographic voting system (blind signatures / verifiable mixnet) and constitutional Bylaws approval.',
          code: 'BINDING_SECRET_BALLOT_UNAVAILABLE',
        });
        return;
      }

      // Even if explicitly enabled in a future commissioned environment, enforce 1-voter-1-vote & zero voter-id in ballots
      const member = db.prepare(`SELECT id FROM members WHERE user_id = ?`).get(req.authUser!.id) as { id: string } | undefined;
      if (!member) {
        res.status(403).json({ error: 'Only verified Regular Members in good standing may cast a ballot.' });
        return;
      }
      const cred = db
        .prepare(`SELECT id, has_voted FROM voting_credentials WHERE election_id = ? AND member_id = ?`)
        .get(election.id, member.id) as { id: string; has_voted: number } | undefined;
      if (!cred) {
        res.status(403).json({ error: 'You are not in the frozen voter eligibility snapshot for this election.' });
        return;
      }
      if (cred.has_voted) {
        recordSecurityEvent('DUPLICATE_VOTE_PREVENTED', 'HIGH', req.authUser!.id, req.ip || null, `Duplicate vote attempt on election ${election.id}`);
        res.status(409).json({ error: 'Duplicate voting prevented: your voting credential has already been exercised.' });
        return;
      }

      const encryptedPayload = sanitizeText(req.body?.encryptedPayload, 4000);
      if (!encryptedPayload) {
        res.status(400).json({ error: 'Encrypted ballot payload is required.' });
        return;
      }
      const commitment = crypto.createHash('sha256').update(`${election.id}:${encryptedPayload}:${crypto.randomBytes(16).toString('hex')}`).digest('hex');

      const outcome = withTransaction(() => {
        // Atomic 1-voter-1-vote check & mark inside BEGIN IMMEDIATE transaction
        const updated = db
          .prepare(
            `UPDATE voting_credentials
             SET has_voted = 1, used_at = datetime('now')
             WHERE id = ? AND has_voted = 0`
          )
          .run(cred.id);
        if (updated.changes === 0) {
          return { duplicate: true as const };
        }
        // Store NO voter_id / member_id / credential_id on the ballot row
        db.prepare(`INSERT INTO ballots (id, election_id, ballot_commitment_hash, encrypted_payload) VALUES (?, ?, ?, ?)`).run(
          uuid(), election.id, commitment, encryptedPayload
        );
        recordElectionAudit(election.id, 'BALLOT_COMMITTED', null, `Anonymous ballot commitment recorded: ${commitment.slice(0, 16)}...`);
        return { duplicate: false as const };
      });
      if (outcome.duplicate) {
        recordSecurityEvent('DUPLICATE_VOTE_PREVENTED', 'HIGH', req.authUser!.id, req.ip || null, `Concurrent duplicate vote prevented on election ${election.id}`);
        res.status(409).json({ error: 'Duplicate voting prevented: your voting credential has already been exercised.' });
        return;
      }
      res.status(201).json({ receiptCommitment: commitment });
    } catch (err) {
      console.error('Cast ballot error:', err);
      res.status(500).json({ error: 'Unable to process ballot.' });
    }
  }
);

governanceAndElectionsRouter.post(
  '/elections/:id/proclaim',
  requireAuth,
  requirePermission('election:administer'),
  (req: AuthedRequest, res) => {
    try {
      const candidateName = sanitizeText(req.body?.candidateName, 160);
      const positionTitle = sanitizeText(req.body?.positionTitle, 140);
      const verifiedVoteCount = Math.max(0, Number(req.body?.verifiedVoteCount) || 0);
      const proclamationText = sanitizeText(req.body?.proclamationText, 2000);

      if (!candidateName || !positionTitle || !proclamationText) {
        res.status(400).json({ error: 'Candidate name, position, and official proclamation statement are required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO election_results (id, election_id, position_title, candidate_name, verified_vote_count, proclamation_text, proclaimed_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, req.params.id, positionTitle, candidateName, verifiedVoteCount, proclamationText, req.authUser!.id);
      db.prepare(`UPDATE elections SET status = 'PROCLAIMED' WHERE id = ?`).run(req.params.id);
      recordElectionAudit(req.params.id, 'OFFICIAL_PROCLAMATION_RECORDED', req.authUser!.id, `${positionTitle}: ${candidateName} (${verifiedVoteCount} verified votes)`);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to record official proclamation.' });
    }
  }
);

governanceAndElectionsRouter.post('/elections/:id/protests', requireAuth, (req: AuthedRequest, res) => {
  try {
    const grounds = sanitizeText(req.body?.grounds, 3000);
    if (!grounds) {
      res.status(400).json({ error: 'Provide documented factual grounds for the election protest.' });
      return;
    }
    const db = getDb();
    const id = uuid();
    db.prepare(`INSERT INTO election_protests (id, election_id, filed_by, grounds) VALUES (?, ?, ?, ?)`).run(
      id, req.params.id, req.authUser!.id, grounds
    );
    recordElectionAudit(req.params.id, 'ELECTION_PROTEST_FILED', req.authUser!.id, `Protest ID ${id} recorded for Election Committee review.`);
    res.status(201).json({ id, status: 'FILED' });
  } catch {
    res.status(500).json({ error: 'Unable to file election protest.' });
  }
});
