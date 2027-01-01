import { Router } from 'express';
import { getDb, uuid } from '../db.ts';
import {
  recordAuditLog,
  recordSecurityEvent,
  requireAuth,
  requirePermission,
  sanitizeText,
  type AuthedRequest,
} from '../security.ts';
import { getIntegrationStatus } from '../integrations.ts';
import type { RoleCode } from '../../shared/types.ts';

export const financeCommunityAdminRouter = Router();

// ----------------------------------------------------------------------------
// FINANCIAL MANAGEMENT & TREASURY (Dual Authorization, No Self-Approval)
// ----------------------------------------------------------------------------

financeCommunityAdminRouter.get(
  '/finance/summary',
  requireAuth,
  requirePermission('finance:audit_view', 'finance:record', 'finance:approve_disbursement'),
  (_req, res) => {
    try {
      const db = getDb();
      const accounts = db.prepare(`SELECT * FROM financial_accounts ORDER BY account_code ASC`).all();
      const budgets = db
        .prepare(
          `SELECT b.*, c.name AS committee_name FROM budgets b
           LEFT JOIN committees c ON c.id = b.committee_id
           ORDER BY b.fiscal_year DESC, b.created_at DESC`
        )
        .all();
      const contributions = db.prepare(`SELECT * FROM contributions ORDER BY received_at DESC LIMIT 100`).all();
      const donations = db.prepare(`SELECT * FROM donations ORDER BY donated_at DESC LIMIT 100`).all();
      const expenses = db
        .prepare(
          `SELECT e.*, c.name AS committee_name,
                  p1.first_name || ' ' || p1.last_name AS created_by_name,
                  p2.first_name || ' ' || p2.last_name AS first_approver_name,
                  p3.first_name || ' ' || p3.last_name AS second_approver_name
           FROM expenses e
           LEFT JOIN committees c ON c.id = e.committee_id
           LEFT JOIN user_profiles p1 ON p1.user_id = e.created_by
           LEFT JOIN user_profiles p2 ON p2.user_id = e.first_approver_id
           LEFT JOIN user_profiles p3 ON p3.user_id = e.second_approver_id
           ORDER BY e.created_at DESC LIMIT 100`
        )
        .all();
      const disbursements = db.prepare(`SELECT * FROM disbursements ORDER BY disbursed_at DESC LIMIT 100`).all();
      const receipts = db.prepare(`SELECT * FROM receipts ORDER BY issued_at DESC LIMIT 100`).all();
      const reconciliations = db
        .prepare(
          `SELECT r.*, fa.account_code, fa.account_name
           FROM reconciliations r
           JOIN financial_accounts fa ON fa.id = r.account_id
           ORDER BY r.reconciled_at DESC LIMIT 50`
        )
        .all();
      const approvals = db
        .prepare(
          `SELECT fa.*, p.first_name || ' ' || p.last_name AS approver_name
           FROM financial_approvals fa
           LEFT JOIN user_profiles p ON p.user_id = fa.approver_id
           ORDER BY fa.decided_at DESC LIMIT 100`
        )
        .all();

      const totalContributions = (db.prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM contributions`).get() as { total: number }).total;
      const totalDonations = (db.prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM donations`).get() as { total: number }).total;
      const totalDisbursed = (db.prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM disbursements`).get() as { total: number }).total;
      const pendingApprovalsTotal = (
        db
          .prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE status IN ('PENDING_FIRST_APPROVAL', 'PENDING_SECOND_APPROVAL')`)
          .get() as { total: number }
      ).total;
      const totalIncome = totalContributions + totalDonations;

      res.json({
        statement: {
          totalContributions,
          totalDonations,
          totalIncome,
          totalDisbursed,
          netFundBalance: totalIncome - totalDisbursed,
          pendingApprovalsTotal,
        },
        livePaymentsEnabled: getIntegrationStatus().livePaymentsEnabled,
        accounts,
        budgets,
        contributions,
        donations,
        expenses,
        disbursements,
        receipts,
        reconciliations,
        approvals,
      });
    } catch (err) {
      console.error('Finance summary error:', err);
      res.status(500).json({ error: 'Unable to load treasury summary.' });
    }
  }
);

financeCommunityAdminRouter.post(
  '/finance/donations',
  requireAuth,
  requirePermission('finance:record'),
  (req: AuthedRequest, res) => {
    try {
      const donorName = sanitizeText(req.body?.donorName, 160);
      const isAnonymous = req.body?.isAnonymous ? 1 : 0;
      const amount = Number(req.body?.amount);
      const purpose = sanitizeText(req.body?.purpose, 400);
      const isRestricted = req.body?.isRestricted ? 1 : 0;
      const accountId = sanitizeText(req.body?.accountId, 80) || null;

      if (!donorName || !purpose || !Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({ error: 'Donor name, positive PHP amount, and purpose are required.' });
        return;
      }

      const db = getDb();
      const year = new Date().getFullYear();
      const count = (db.prepare(`SELECT COUNT(*) AS cnt FROM receipts`).get() as { cnt: number }).cnt + 1;
      const receiptNumber = `PPLA-OR-${year}-${String(count).padStart(4, '0')}`;
      const id = uuid();

      db.prepare(
        `INSERT INTO donations (id, account_id, donor_name, is_anonymous, amount, purpose, is_restricted, receipt_number, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, accountId, donorName, isAnonymous, amount, purpose, isRestricted, receiptNumber, req.authUser!.id);

      db.prepare(
        `INSERT INTO receipts (id, receipt_number, payer_name, receipt_type, amount, purpose, issued_by)
         VALUES (?, ?, ?, 'DONATION', ?, ?, ?)`
      ).run(uuid(), receiptNumber, isAnonymous ? 'Anonymous Benefactor' : donorName, amount, purpose, req.authUser!.id);

      recordAuditLog(req.authUser!.id, req.authUser!.email, 'DONATION_RECORDED', 'donations', id, `${receiptNumber}: PHP ${amount} (${purpose})`, req.ip || null);
      res.status(201).json({ id, receiptNumber });
    } catch {
      res.status(500).json({ error: 'Unable to record donation.' });
    }
  }
);

financeCommunityAdminRouter.post(
  '/finance/contributions',
  requireAuth,
  requirePermission('finance:record'),
  (req: AuthedRequest, res) => {
    try {
      const contributorName = sanitizeText(req.body?.contributorName, 160);
      const contributionType = sanitizeText(req.body?.contributionType, 30);
      const amount = Number(req.body?.amount);
      const restrictedPurpose = sanitizeText(req.body?.restrictedPurpose, 300) || null;
      const accountId = sanitizeText(req.body?.accountId, 80) || null;

      if (!contributorName || !['DUES', 'CONTRIBUTION', 'FUNDRAISING', 'GRANT'].includes(contributionType) || !Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({ error: 'Contributor name, valid contribution type, and positive amount are required.' });
        return;
      }

      const db = getDb();
      const year = new Date().getFullYear();
      const count = (db.prepare(`SELECT COUNT(*) AS cnt FROM receipts`).get() as { cnt: number }).cnt + 1;
      const receiptNumber = `PPLA-OR-${year}-${String(count).padStart(4, '0')}`;
      const id = uuid();

      db.prepare(
        `INSERT INTO contributions (id, account_id, contributor_name, contribution_type, amount, restricted_purpose, reference_number, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, accountId, contributorName, contributionType, amount, restrictedPurpose, receiptNumber, req.authUser!.id);

      db.prepare(
        `INSERT INTO receipts (id, receipt_number, payer_name, receipt_type, amount, purpose, issued_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(uuid(), receiptNumber, contributorName, contributionType, amount, restrictedPurpose || contributionType, req.authUser!.id);

      recordAuditLog(req.authUser!.id, req.authUser!.email, 'CONTRIBUTION_RECORDED', 'contributions', id, `${receiptNumber}: PHP ${amount}`, req.ip || null);
      res.status(201).json({ id, receiptNumber });
    } catch {
      res.status(500).json({ error: 'Unable to record contribution.' });
    }
  }
);

financeCommunityAdminRouter.post(
  '/finance/budgets',
  requireAuth,
  requirePermission('finance:record', 'finance:approve_disbursement'),
  (req: AuthedRequest, res) => {
    try {
      const fiscalYear = Number(req.body?.fiscalYear) || new Date().getFullYear();
      const committeeId = sanitizeText(req.body?.committeeId, 80) || null;
      const category = sanitizeText(req.body?.category, 140);
      const allocatedAmount = Number(req.body?.allocatedAmount);
      const approvedResolutionRef = sanitizeText(req.body?.approvedResolutionRef, 120) || null;

      if (!category || !Number.isFinite(allocatedAmount) || allocatedAmount < 0) {
        res.status(400).json({ error: 'Budget category and non-negative PHP allocation are required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO budgets (id, fiscal_year, committee_id, category, allocated_amount, approved_resolution_ref, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, fiscalYear, committeeId, category, allocatedAmount, approvedResolutionRef, req.authUser!.id);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'BUDGET_ALLOCATED', 'budgets', id, `FY ${fiscalYear} ${category}: PHP ${allocatedAmount}`, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to save budget allocation.' });
    }
  }
);

financeCommunityAdminRouter.post(
  '/finance/expenses',
  requireAuth,
  requirePermission('finance:record'),
  (req: AuthedRequest, res) => {
    try {
      const accountId = sanitizeText(req.body?.accountId, 80) || null;
      const committeeId = sanitizeText(req.body?.committeeId, 80) || null;
      const payeeName = sanitizeText(req.body?.payeeName, 160);
      const category = sanitizeText(req.body?.category, 120);
      const description = sanitizeText(req.body?.description, 1500);
      const amount = Number(req.body?.amount);
      const supportingDocRef = sanitizeText(req.body?.supportingDocRef, 240);

      if (!payeeName || !category || !description || !supportingDocRef || !Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({
          error: 'Payee, category, description, positive amount, and supporting document reference are all required.',
        });
        return;
      }

      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO expenses (id, account_id, committee_id, payee_name, category, description, amount, supporting_doc_ref, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_FIRST_APPROVAL', ?)`
      ).run(id, accountId, committeeId, payeeName, category, description, amount, supportingDocRef, req.authUser!.id);

      recordAuditLog(req.authUser!.id, req.authUser!.email, 'EXPENSE_SUBMITTED', 'expenses', id, `Payee: ${payeeName}, PHP ${amount}, Doc: ${supportingDocRef}`, req.ip || null);
      res.status(201).json({ id, status: 'PENDING_FIRST_APPROVAL' });
    } catch {
      res.status(500).json({ error: 'Unable to record expense request.' });
    }
  }
);

// Dual Authorization Control: NO self-approval, TWO distinct authorized officers required
financeCommunityAdminRouter.post(
  '/finance/expenses/:id/approve',
  requireAuth,
  requirePermission('finance:approve_disbursement'),
  (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const exp = db.prepare(`SELECT * FROM expenses WHERE id = ?`).get(req.params.id) as
        | {
            id: string;
            status: string;
            created_by: string;
            first_approver_id: string | null;
            second_approver_id: string | null;
          }
        | undefined;

      if (!exp) {
        res.status(404).json({ error: 'Expense record not found.' });
        return;
      }

      const decision = sanitizeText(req.body?.decision, 20) || 'APPROVED';
      const remarks = sanitizeText(req.body?.remarks, 1000) || '';
      if (!['APPROVED', 'REJECTED'].includes(decision)) {
        res.status(400).json({ error: 'Decision must be APPROVED or REJECTED.' });
        return;
      }

      // CRITICAL CONTROL: No self-approval of expenses
      if (exp.created_by === req.authUser!.id) {
        recordSecurityEvent(
          'FINANCIAL_SELF_APPROVAL_BLOCKED',
          'HIGH',
          req.authUser!.id,
          req.ip || null,
          `Blocked self-approval attempt on expense ${exp.id}`
        );
        res.status(403).json({
          error: 'Separation of duties violation: the officer who recorded an expense cannot approve it.',
        });
        return;
      }

      if (decision === 'REJECTED') {
        const step = exp.first_approver_id ? 2 : 1;
        db.prepare(`UPDATE expenses SET status = 'REJECTED', updated_at = datetime('now') WHERE id = ?`).run(exp.id);
        db.prepare(`INSERT INTO financial_approvals (id, expense_id, approver_id, approval_step, decision, remarks) VALUES (?, ?, ?, ?, 'REJECTED', ?)`).run(
          uuid(), exp.id, req.authUser!.id, step, remarks
        );
        recordAuditLog(req.authUser!.id, req.authUser!.email, 'EXPENSE_REJECTED', 'expenses', exp.id, remarks, req.ip || null);
        res.json({ status: 'REJECTED' });
        return;
      }

      if (exp.status === 'PENDING_FIRST_APPROVAL') {
        db.prepare(
          `UPDATE expenses SET first_approver_id = ?, status = 'PENDING_SECOND_APPROVAL', updated_at = datetime('now') WHERE id = ?`
        ).run(req.authUser!.id, exp.id);
        db.prepare(
          `INSERT INTO financial_approvals (id, expense_id, approver_id, approval_step, decision, remarks) VALUES (?, ?, ?, 1, 'APPROVED', ?)`
        ).run(uuid(), exp.id, req.authUser!.id, remarks || 'First authorization granted');
        recordAuditLog(req.authUser!.id, req.authUser!.email, 'EXPENSE_FIRST_APPROVED', 'expenses', exp.id, remarks, req.ip || null);
        res.json({ status: 'PENDING_SECOND_APPROVAL' });
        return;
      }

      if (exp.status === 'PENDING_SECOND_APPROVAL') {
        if (exp.first_approver_id === req.authUser!.id) {
          recordSecurityEvent(
            'FINANCIAL_DUAL_APPROVAL_DUPLICATE_BLOCKED',
            'HIGH',
            req.authUser!.id,
            req.ip || null,
            `Blocked duplicate approver on step 2 for expense ${exp.id}`
          );
          res.status(403).json({
            error: 'Dual authorization requires a second, distinct authorized officer.',
          });
          return;
        }
        db.prepare(
          `UPDATE expenses SET second_approver_id = ?, status = 'APPROVED', updated_at = datetime('now') WHERE id = ?`
        ).run(req.authUser!.id, exp.id);
        db.prepare(
          `INSERT INTO financial_approvals (id, expense_id, approver_id, approval_step, decision, remarks) VALUES (?, ?, ?, 2, 'APPROVED', ?)`
        ).run(uuid(), exp.id, req.authUser!.id, remarks || 'Second authorization granted');
        recordAuditLog(req.authUser!.id, req.authUser!.email, 'EXPENSE_SECOND_APPROVED', 'expenses', exp.id, remarks, req.ip || null);
        res.json({ status: 'APPROVED' });
        return;
      }

      res.status(400).json({ error: `Expense is currently ${exp.status} and cannot be approved again.` });
    } catch (err) {
      console.error('Approve expense error:', err);
      res.status(500).json({ error: 'Unable to process financial approval.' });
    }
  }
);

financeCommunityAdminRouter.post(
  '/finance/expenses/:id/disburse',
  requireAuth,
  requirePermission('finance:record'),
  (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const exp = db.prepare(`SELECT id, status, amount, first_approver_id, second_approver_id FROM expenses WHERE id = ?`).get(req.params.id) as
        | { id: string; status: string; amount: number; first_approver_id: string | null; second_approver_id: string | null }
        | undefined;
      if (!exp) {
        res.status(404).json({ error: 'Expense not found.' });
        return;
      }
      if (exp.status !== 'APPROVED' || !exp.first_approver_id || !exp.second_approver_id) {
        res.status(403).json({ error: 'Dual authorization by two distinct officers is mandatory before recording disbursement.' });
        return;
      }

      const paymentMethod = sanitizeText(req.body?.paymentMethod, 80) || 'MANUAL_CHECK_VOUCHER';
      if (paymentMethod === 'LIVE_AUTOMATED_TRANSFER' && !getIntegrationStatus().livePaymentsEnabled) {
        res.status(409).json({
          error: 'Live automated payment withdrawals are disabled until authorized banking arrangements and payment credentials are configured.',
        });
        return;
      }

      const count = (db.prepare(`SELECT COUNT(*) AS cnt FROM disbursements`).get() as { cnt: number }).cnt + 1;
      const voucherNumber = `PPLA-CV-${new Date().getFullYear()}-${String(count).padStart(4, '0')}`;
      const id = uuid();
      db.prepare(
        `INSERT INTO disbursements (id, expense_id, voucher_number, amount, payment_method, executed_by) VALUES (?, ?, ?, ?, ?, ?)`
      ).run(id, exp.id, voucherNumber, exp.amount, paymentMethod, req.authUser!.id);
      db.prepare(`UPDATE expenses SET status = 'DISBURSED', updated_at = datetime('now') WHERE id = ?`).run(exp.id);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'EXPENSE_DISBURSED', 'disbursements', id, `Voucher ${voucherNumber}: PHP ${exp.amount}`, req.ip || null);
      res.status(201).json({ id, voucherNumber });
    } catch {
      res.status(500).json({ error: 'Unable to record disbursement voucher.' });
    }
  }
);

financeCommunityAdminRouter.post(
  '/finance/reconciliations',
  requireAuth,
  requirePermission('finance:record', 'finance:audit_view'),
  (req: AuthedRequest, res) => {
    try {
      const accountId = sanitizeText(req.body?.accountId, 80);
      const periodLabel = sanitizeText(req.body?.periodLabel, 80);
      const statementBalance = Number(req.body?.statementBalance);
      const ledgerBalance = Number(req.body?.ledgerBalance);
      const notes = sanitizeText(req.body?.notes, 1000) || null;
      if (!accountId || !periodLabel || !Number.isFinite(statementBalance) || !Number.isFinite(ledgerBalance)) {
        res.status(400).json({ error: 'Account, period label, bank statement balance, and ledger balance are required.' });
        return;
      }
      const variance = Number((statementBalance - ledgerBalance).toFixed(2));
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO reconciliations (id, account_id, period_label, statement_balance, ledger_balance, variance, notes, reconciled_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, accountId, periodLabel, statementBalance, ledgerBalance, variance, notes, req.authUser!.id);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'BANK_RECONCILIATION_RECORDED', 'reconciliations', id, `${periodLabel} Variance: PHP ${variance}`, req.ip || null);
      res.status(201).json({ id, variance });
    } catch {
      res.status(500).json({ error: 'Unable to record bank reconciliation.' });
    }
  }
);

// ----------------------------------------------------------------------------
// COMMUNITY DEVELOPMENT, SCHOLARSHIPS, VOLUNTEERS & PARTNERSHIPS
// ----------------------------------------------------------------------------

financeCommunityAdminRouter.get('/community/overview', requireAuth, (_req, res) => {
  try {
    const db = getDb();
    const programs = db
      .prepare(
        `SELECT p.*, c.name AS committee_name
         FROM programs p LEFT JOIN committees c ON c.id = p.committee_id
         ORDER BY p.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;
    const repStmt = db.prepare(`SELECT * FROM program_reports WHERE program_id = ? ORDER BY created_at DESC`);
    const benStmt = db.prepare(`SELECT * FROM beneficiaries WHERE program_id = ? ORDER BY created_at DESC`);

    const enrichedPrograms = programs.map((p) => ({
      ...p,
      reports: repStmt.all(String(p.id)),
      beneficiaries: benStmt.all(String(p.id)),
    }));
    const scholarships = db.prepare(`SELECT * FROM scholarships ORDER BY created_at DESC`).all();
    const volunteers = db.prepare(`SELECT * FROM volunteers ORDER BY created_at DESC`).all();
    const partnerships = db.prepare(`SELECT * FROM partnerships ORDER BY created_at DESC`).all();

    res.json({ programs: enrichedPrograms, scholarships, volunteers, partnerships });
  } catch {
    res.status(500).json({ error: 'Unable to load community development records.' });
  }
});

financeCommunityAdminRouter.post(
  '/community/programs',
  requireAuth,
  requirePermission('community:manage'),
  (req: AuthedRequest, res) => {
    try {
      const title = sanitizeText(req.body?.title, 200);
      const programArea = sanitizeText(req.body?.programArea, 50);
      const description = sanitizeText(req.body?.description, 3000);
      const committeeId = sanitizeText(req.body?.committeeId, 80) || null;
      const projectManagerName = sanitizeText(req.body?.projectManagerName, 140) || null;
      const objectives = sanitizeText(req.body?.objectives, 2000);
      const budgetAmount = Math.max(0, Number(req.body?.budgetAmount) || 0);
      const fundingSources = sanitizeText(req.body?.fundingSources, 400) || null;
      const implementationSchedule = sanitizeText(req.body?.implementationSchedule, 300) || null;
      const outcomeIndicators = sanitizeText(req.body?.outcomeIndicators, 1000) || null;
      const status = sanitizeText(req.body?.status, 20) || 'PLANNED';
      const isPublic = req.body?.isPublic !== false ? 1 : 0;

      if (!title || !description || !objectives || !programArea) {
        res.status(400).json({ error: 'Program title, area, description, and objectives are required.' });
        return;
      }

      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO programs (
          id, title, program_area, description, committee_id, project_manager_name,
          objectives, budget_amount, funding_sources, implementation_schedule, outcome_indicators,
          status, is_public, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id, title, programArea, description, committeeId, projectManagerName,
        objectives, budgetAmount, fundingSources, implementationSchedule, outcomeIndicators,
        status, isPublic, req.authUser!.id
      );

      recordAuditLog(req.authUser!.id, req.authUser!.email, 'COMMUNITY_PROGRAM_CREATED', 'programs', id, `${programArea}: ${title}`, req.ip || null);
      res.status(201).json({ id });
    } catch (err) {
      console.error('Create program error:', err);
      res.status(400).json({ error: 'Unable to create community program. Verify program area and fields.' });
    }
  }
);

financeCommunityAdminRouter.post(
  '/community/programs/:id/reports',
  requireAuth,
  requirePermission('community:manage'),
  (req: AuthedRequest, res) => {
    try {
      const reportType = sanitizeText(req.body?.reportType, 20) || 'PROGRESS';
      const title = sanitizeText(req.body?.title, 200);
      const summary = sanitizeText(req.body?.summary, 3000);
      const metricsSummary = sanitizeText(req.body?.metricsSummary, 1000) || null;
      if (!title || !summary || !['PROGRESS', 'OUTCOME', 'COMPLETION'].includes(reportType)) {
        res.status(400).json({ error: 'Valid report type, title, and summary are required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO program_reports (id, program_id, report_type, title, summary, metrics_summary, submitted_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, req.params.id, reportType, title, summary, metricsSummary, req.authUser!.id);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'PROGRAM_REPORT_SUBMITTED', 'program_reports', id, `${reportType}: ${title}`, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to submit program report.' });
    }
  }
);

financeCommunityAdminRouter.post(
  '/community/scholarships',
  requireAuth,
  requirePermission('community:manage'),
  (req: AuthedRequest, res) => {
    try {
      const programId = sanitizeText(req.body?.programId, 80) || null;
      const academicYear = sanitizeText(req.body?.academicYear, 40);
      const scholarCode = sanitizeText(req.body?.scholarCode, 60);
      const schoolLevel = sanitizeText(req.body?.schoolLevel, 80);
      const grantAmount = Math.max(0, Number(req.body?.grantAmount) || 0);
      if (!academicYear || !scholarCode || !schoolLevel) {
        res.status(400).json({ error: 'Academic year, anonymized scholar code, and school level are required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO scholarships (id, program_id, academic_year, scholar_code, school_level, grant_amount)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(id, programId, academicYear, scholarCode, schoolLevel, grantAmount);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'SCHOLARSHIP_RECORDED', 'scholarships', id, `${scholarCode} (${academicYear})`, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to record scholarship.' });
    }
  }
);

financeCommunityAdminRouter.post(
  '/community/partnerships',
  requireAuth,
  requirePermission('community:manage'),
  (req: AuthedRequest, res) => {
    try {
      const organizationName = sanitizeText(req.body?.organizationName, 200);
      const partnerType = sanitizeText(req.body?.partnerType, 100);
      const scopeSummary = sanitizeText(req.body?.scopeSummary, 1500);
      const grantValue = Math.max(0, Number(req.body?.grantValue) || 0);
      const isPublic = req.body?.isPublic !== false ? 1 : 0;
      if (!organizationName || !partnerType || !scopeSummary) {
        res.status(400).json({ error: 'Organization name, partner type, and scope summary are required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO partnerships (id, organization_name, partner_type, scope_summary, grant_value, is_public, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, organizationName, partnerType, scopeSummary, grantValue, isPublic, req.authUser!.id);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'PARTNERSHIP_CREATED', 'partnerships', id, organizationName, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to create partnership.' });
    }
  }
);

// ----------------------------------------------------------------------------
// EXECUTIVE ADMINISTRATION, LIVE SQL DASHBOARD, RBAC, COMPLIANCE & BACKUPS
// ----------------------------------------------------------------------------

financeCommunityAdminRouter.get('/admin/dashboard', requireAuth, (req: AuthedRequest, res) => {
  try {
    const db = getDb();
    const canSeeFinance =
      req.authUser!.permissions.includes('finance:audit_view') ||
      req.authUser!.permissions.includes('finance:record');

    // Every metric below is computed directly from live database queries — zero fabricated figures
    const totalRegisteredUsers = (db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number }).cnt;
    const totalMembers = (db.prepare(`SELECT COUNT(*) AS cnt FROM members`).get() as { cnt: number }).cnt;
    const activeMembers = (db.prepare(`SELECT COUNT(*) AS cnt FROM members WHERE status = 'ACTIVE'`).get() as { cnt: number }).cnt;
    const pendingApplications = (
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM membership_applications WHERE status NOT IN ('ACTIVE', 'APPROVED', 'REJECTED')`)
        .get() as { cnt: number }
    ).cnt;
    const membershipApprovals = (
      db.prepare(`SELECT COUNT(*) AS cnt FROM membership_decisions WHERE decision = 'APPROVED'`).get() as { cnt: number }
    ).cnt;
    const activeTrustees = (db.prepare(`SELECT COUNT(*) AS cnt FROM trustees WHERE status = 'ACTIVE'`).get() as { cnt: number }).cnt;
    const activeCommittees = (db.prepare(`SELECT COUNT(*) AS cnt FROM committees WHERE is_active = 1`).get() as { cnt: number }).cnt;
    const upcomingMeetings = (
      db.prepare(`SELECT COUNT(*) AS cnt FROM assemblies WHERE status IN ('SCHEDULED', 'IN_SESSION')`).get() as { cnt: number }
    ).cnt;
    const upcomingElections = (
      db.prepare(`SELECT COUNT(*) AS cnt FROM elections WHERE status NOT IN ('CLOSED', 'PROCLAIMED')`).get() as { cnt: number }
    ).cnt;
    const communityPrograms = (db.prepare(`SELECT COUNT(*) AS cnt FROM programs`).get() as { cnt: number }).cnt;
    const heritageArchiveItems = (db.prepare(`SELECT COUNT(*) AS cnt FROM heritage_records`).get() as { cnt: number }).cnt;
    const ancestorProfiles = (db.prepare(`SELECT COUNT(*) AS cnt FROM ancestors`).get() as { cnt: number }).cnt;
    const pendingExpenseApprovals = (
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM expenses WHERE status IN ('PENDING_FIRST_APPROVAL', 'PENDING_SECOND_APPROVAL')`)
        .get() as { cnt: number }
    ).cnt;
    const pendingCompliance = (
      db.prepare(`SELECT COUNT(*) AS cnt FROM compliance_records WHERE status <> 'COMPLIANT'`).get() as { cnt: number }
    ).cnt;
    const recentSecurityEvents = (db.prepare(`SELECT COUNT(*) AS cnt FROM security_events`).get() as { cnt: number }).cnt;

    const totalDonations = canSeeFinance
      ? (db.prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM donations`).get() as { total: number }).total
      : null;
    const totalContributions = canSeeFinance
      ? (db.prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM contributions`).get() as { total: number }).total
      : null;
    const totalDisbursed = canSeeFinance
      ? (db.prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM disbursements`).get() as { total: number }).total
      : null;

    res.json({
      metrics: {
        totalRegisteredUsers,
        totalMembers,
        activeMembers,
        pendingApplications,
        membershipApprovals,
        boardFilledSeats: activeTrustees,
        boardTotalSeats: 9,
        activeCommittees,
        upcomingMeetings,
        upcomingElections,
        communityPrograms,
        heritageArchiveItems,
        ancestorProfiles,
        pendingApprovals: pendingApplications + pendingExpenseApprovals,
        pendingCompliance,
        recentSecurityEvents,
        totalDonations,
        totalIncome: canSeeFinance ? (totalDonations || 0) + (totalContributions || 0) : null,
        totalDisbursed,
      },
      integrations: getIntegrationStatus(),
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    res.status(500).json({ error: 'Unable to compute executive dashboard statistics.' });
  }
});

financeCommunityAdminRouter.get(
  '/admin/users',
  requireAuth,
  requirePermission('system:assign_roles', 'compliance:manage', 'audit:view'),
  (req: AuthedRequest, res) => {
    const db = getDb();
    const canSeePii = req.authUser!.permissions.includes('membership:view_private_pii');
    const users = db
      .prepare(
        `SELECT u.id, u.email, u.email_verified, u.mfa_enabled, u.is_active, u.last_login_at, u.created_at,
                p.first_name, p.last_name
         FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id
         ORDER BY u.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const rolesStmt = db.prepare(
      `SELECT r.code, ur.appointment_reference FROM user_roles ur JOIN roles r ON r.id = ur.role_id
       WHERE ur.user_id = ? AND ur.revoked_at IS NULL`
    );
    const allRoles = db.prepare(`SELECT code, name, description, is_governance_role FROM roles ORDER BY code ASC`).all();

    const sanitizedUsers = users.map((u) => ({
      id: u.id,
      email: canSeePii || u.id === req.authUser!.id ? u.email : `${String(u.email).slice(0, 2)}***@${String(u.email).split('@')[1] || ''}`,
      firstName: u.first_name,
      lastName: u.last_name,
      emailVerified: Boolean(u.email_verified),
      mfaEnabled: Boolean(u.mfa_enabled),
      isActive: Boolean(u.is_active),
      createdAt: u.created_at,
      roles: rolesStmt.all(String(u.id)),
    }));

    res.json({ users: sanitizedUsers, allRoles });
  }
);

financeCommunityAdminRouter.post(
  '/admin/users/:id/roles',
  requireAuth,
  requirePermission('system:assign_roles'),
  (req: AuthedRequest, res) => {
    try {
      const roleCode = sanitizeText(req.body?.roleCode, 50) as RoleCode;
      const action = sanitizeText(req.body?.action, 20) || 'GRANT';
      const appointmentReference = sanitizeText(req.body?.appointmentReference, 200);

      if (!roleCode || !['GRANT', 'REVOKE'].includes(action)) {
        res.status(400).json({ error: 'Valid roleCode and action (GRANT/REVOKE) are required.' });
        return;
      }
      if (action === 'GRANT' && !appointmentReference) {
        res.status(400).json({ error: 'Provide the documented Board or institutional appointment reference for role assignment.' });
        return;
      }

      const db = getDb();
      const role = db.prepare(`SELECT id, is_governance_role FROM roles WHERE code = ?`).get(roleCode) as
        | { id: string; is_governance_role: number }
        | undefined;
      if (!role) {
        res.status(404).json({ error: 'Role not found.' });
        return;
      }

      // Enforce Part 11 separation: pure System Administrator cannot self-grant governance or voting roles
      const isPureSysAdmin =
        req.authUser!.roles.includes('SYSTEM_ADMINISTRATOR') &&
        !req.authUser!.roles.includes('PRESIDENT') &&
        !req.authUser!.roles.includes('SECRETARY');
      if (isPureSysAdmin && req.params.id === req.authUser!.id && (role.is_governance_role === 1 || roleCode === 'REGULAR_MEMBER')) {
        recordSecurityEvent(
          'SYSADMIN_SELF_ESCALATION_BLOCKED',
          'HIGH',
          req.authUser!.id,
          req.ip || null,
          `System Administrator attempted to self-assign restricted role ${roleCode}`
        );
        res.status(403).json({
          error: 'Governance and voting authority must come from approved institutional appointments, not System Administrator self-elevation.',
        });
        return;
      }

      if (action === 'GRANT') {
        db.prepare(
          `INSERT INTO user_roles (id, user_id, role_id, granted_by, appointment_reference, revoked_at)
           VALUES (?, ?, ?, ?, ?, NULL)
           ON CONFLICT(user_id, role_id) DO UPDATE SET revoked_at = NULL, granted_by = excluded.granted_by, appointment_reference = excluded.appointment_reference, granted_at = datetime('now')`
        ).run(uuid(), req.params.id, role.id, req.authUser!.id, appointmentReference);
      } else {
        db.prepare(`UPDATE user_roles SET revoked_at = datetime('now') WHERE user_id = ? AND role_id = ?`).run(
          req.params.id, role.id
        );
      }

      recordAuditLog(
        req.authUser!.id,
        req.authUser!.email,
        `ROLE_${action}`,
        'user_roles',
        req.params.id,
        `Role ${roleCode} (${appointmentReference || 'revoked'})`,
        req.ip || null
      );
      res.json({ updated: true, roleCode, action });
    } catch (err) {
      console.error('Assign role error:', err);
      res.status(500).json({ error: 'Unable to update role assignment.' });
    }
  }
);

financeCommunityAdminRouter.get('/admin/settings', requireAuth, (_req, res) => {
  const db = getDb();
  const rows = db.prepare(`SELECT * FROM institutional_settings ORDER BY setting_key ASC`).all();
  res.json({ settings: rows, integrations: getIntegrationStatus() });
});

financeCommunityAdminRouter.patch(
  '/admin/settings',
  requireAuth,
  requirePermission('system:configure', 'compliance:manage'),
  (req: AuthedRequest, res) => {
    try {
      const updates = req.body?.updates;
      if (!updates || typeof updates !== 'object') {
        res.status(400).json({ error: 'Settings updates object is required.' });
        return;
      }
      const db = getDb();
      const stmt = db.prepare(
        `UPDATE institutional_settings SET setting_value = ?, updated_by = ?, updated_at = datetime('now') WHERE setting_key = ?`
      );
      const changed: string[] = [];
      for (const [key, val] of Object.entries(updates)) {
        const cleanVal = sanitizeText(String(val), 500);
        // Never allow enabling live payments without gateway secret configured
        if (key === 'live_payments_enabled' && cleanVal === 'true' && !getIntegrationStatus().paymentGatewayConfigured) {
          res.status(409).json({
            error: 'Live payments cannot be enabled until banking and payment gateway credentials are configured in server environment variables.',
          });
          return;
        }
        const info = stmt.run(cleanVal, req.authUser!.id, key);
        if (info.changes > 0) changed.push(key);
      }
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'SETTINGS_UPDATED', 'institutional_settings', null, `Updated keys: ${changed.join(', ')}`, req.ip || null);
      res.json({ updatedKeys: changed });
    } catch {
      res.status(500).json({ error: 'Unable to update institutional settings.' });
    }
  }
);

financeCommunityAdminRouter.post(
  '/admin/announcements',
  requireAuth,
  requirePermission('content:publish'),
  (req: AuthedRequest, res) => {
    try {
      const title = sanitizeText(req.body?.title, 200);
      const category = sanitizeText(req.body?.category, 30);
      const summary = sanitizeText(req.body?.summary, 500);
      const body = sanitizeText(req.body?.body, 5000);
      const eventDate = sanitizeText(req.body?.eventDate, 60) || null;
      const eventLocation = sanitizeText(req.body?.eventLocation, 200) || null;
      const isPublic = req.body?.isPublic !== false ? 1 : 0;

      if (!title || !summary || !body || !['ANNOUNCEMENT', 'NEWS', 'PUBLICATION', 'EVENT'].includes(category)) {
        res.status(400).json({ error: 'Title, category, summary, and content body are required.' });
        return;
      }

      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO announcements (id, title, category, summary, body, event_date, event_location, is_public, published_at, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?)`
      ).run(id, title, category, summary, body, eventDate, eventLocation, isPublic, req.authUser!.id);

      recordAuditLog(req.authUser!.id, req.authUser!.email, 'ANNOUNCEMENT_PUBLISHED', 'announcements', id, `${category}: ${title}`, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to publish announcement.' });
    }
  }
);

financeCommunityAdminRouter.get(
  '/admin/compliance',
  requireAuth,
  requirePermission('compliance:manage', 'audit:view'),
  (_req, res) => {
    const db = getDb();
    const records = db.prepare(`SELECT * FROM compliance_records ORDER BY due_date ASC, created_at ASC`).all();
    const inquiries = db.prepare(`SELECT * FROM contact_inquiries ORDER BY created_at DESC LIMIT 50`).all();
    const emailLogs = db.prepare(`SELECT * FROM email_logs ORDER BY created_at DESC LIMIT 50`).all();
    res.json({ records, inquiries, emailLogs });
  }
);

financeCommunityAdminRouter.post(
  '/admin/compliance',
  requireAuth,
  requirePermission('compliance:manage'),
  (req: AuthedRequest, res) => {
    try {
      const regulatoryBody = sanitizeText(req.body?.regulatoryBody, 120);
      const requirementTitle = sanitizeText(req.body?.requirementTitle, 200);
      const statutoryBasis = sanitizeText(req.body?.statutoryBasis, 200);
      const dueDate = sanitizeText(req.body?.dueDate, 30) || null;
      const status = sanitizeText(req.body?.status, 30) || 'PENDING';
      const notes = sanitizeText(req.body?.notes, 2000) || null;
      if (!regulatoryBody || !requirementTitle || !statutoryBasis) {
        res.status(400).json({ error: 'Regulatory body, requirement title, and statutory basis are required.' });
        return;
      }
      const db = getDb();
      const id = uuid();
      db.prepare(
        `INSERT INTO compliance_records (id, regulatory_body, requirement_title, statutory_basis, due_date, status, notes, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, regulatoryBody, requirementTitle, statutoryBasis, dueDate, status, notes, req.authUser!.id);
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'COMPLIANCE_RECORD_CREATED', 'compliance_records', id, requirementTitle, req.ip || null);
      res.status(201).json({ id });
    } catch {
      res.status(500).json({ error: 'Unable to add compliance record.' });
    }
  }
);

financeCommunityAdminRouter.patch(
  '/admin/compliance/:id',
  requireAuth,
  requirePermission('compliance:manage'),
  (req: AuthedRequest, res) => {
    const status = sanitizeText(req.body?.status, 30);
    const notes = sanitizeText(req.body?.notes, 2000);
    if (!['PENDING', 'IN_PROGRESS', 'COMPLIANT', 'OVERDUE'].includes(status)) {
      res.status(400).json({ error: 'Invalid compliance status.' });
      return;
    }
    const db = getDb();
    db.prepare(`UPDATE compliance_records SET status = ?, notes = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?`).run(
      status, notes, req.authUser!.id, req.params.id
    );
    recordAuditLog(req.authUser!.id, req.authUser!.email, 'COMPLIANCE_RECORD_UPDATED', 'compliance_records', req.params.id, `Status: ${status}`, req.ip || null);
    res.json({ updated: true, status });
  }
);

financeCommunityAdminRouter.get(
  '/admin/audit-logs',
  requireAuth,
  requirePermission('audit:view'),
  (_req, res) => {
    const db = getDb();
    const auditLogs = db.prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 150`).all();
    const securityEvents = db.prepare(`SELECT * FROM security_events ORDER BY created_at DESC LIMIT 100`).all();
    res.json({ auditLogs, securityEvents });
  }
);

// Verified Database Backup Snapshot Export (for authorized System Admin / Audit)
financeCommunityAdminRouter.get(
  '/admin/backup/export',
  requireAuth,
  requirePermission('system:configure', 'audit:view'),
  (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const integrity = db.prepare(`PRAGMA integrity_check`).get() as { integrity_check: string };
      const tables = [
        'institutional_settings',
        'committees',
        'board_terms',
        'trustees',
        'family_branches',
        'ancestors',
        'family_relationships',
        'heritage_records',
        'programs',
        'partnerships',
        'announcements',
        'compliance_records',
      ];
      const snapshot: Record<string, unknown[]> = {};
      for (const tbl of tables) {
        snapshot[tbl] = db.prepare(`SELECT * FROM ${tbl}`).all() as unknown[];
      }
      recordAuditLog(req.authUser!.id, req.authUser!.email, 'BACKUP_SNAPSHOT_EXPORTED', 'database', null, `Integrity: ${integrity.integrity_check}`, req.ip || null);
      res.json({
        exportedAt: new Date().toISOString(),
        integrityCheck: integrity.integrity_check,
        tableCounts: Object.fromEntries(Object.entries(snapshot).map(([k, v]) => [k, v.length])),
        snapshot,
      });
    } catch {
      res.status(500).json({ error: 'Unable to export backup snapshot.' });
    }
  }
);
