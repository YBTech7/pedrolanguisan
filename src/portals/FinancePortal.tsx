import React, { useEffect, useState } from 'react';
import { ShieldCheck, Receipt, AlertCircle, CheckCircle2, Lock, Download } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile, formatDate, formatPhp } from '../lib/api.ts';
import type { AuthUser } from '../shared/types.ts';
import { InlineMeta, PplaEmblem, StatusLabel } from '../components/BrandElements.tsx';

interface FinancePortalProps {
  user: AuthUser;
}

export const FinancePortal: React.FC<FinancePortalProps> = ({ user }) => {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState<any>(null);

  // Donation Form
  const [donorName, setDonorName] = useState('');
  const [donAmount, setDonAmount] = useState('');
  const [donPurpose, setDonPurpose] = useState('');
  const [donAccount, setDonAccount] = useState('');
  const [donRestricted, setDonRestricted] = useState(false);

  // Expense Form
  const [expPayee, setExpPayee] = useState('');
  const [expCategory, setExpCategory] = useState('Community Program');
  const [expAmount, setExpAmount] = useState('');
  const [expDocRef, setExpDocRef] = useState('');
  const [expDesc, setExpDesc] = useState('');

  // Budget Form
  const [budCat, setBudCat] = useState('');
  const [budAmount, setBudAmount] = useState('');
  const [budResRef, setBudResRef] = useState('');

  // Reconciliation Form
  const [recAccount, setRecAccount] = useState('');
  const [recPeriod, setRecPeriod] = useState('2027-Q1');
  const [recStmt, setRecStmt] = useState('');
  const [recLedger, setRecLedger] = useState('');

  const canRecord = user.permissions.includes('finance:record');
  const canApprove = user.permissions.includes('finance:approve_disbursement');

  const loadFinance = async () => {
    setError('');
    try {
      const res = await apiRequest<any>('/finance/summary');
      setData(res);
      if (!donAccount && res.accounts?.length > 0) {
        setDonAccount(res.accounts[0].id);
        setRecAccount(res.accounts[0].id);
      }
    } catch (err: any) {
      setError(err.message || 'Financial ledger access is restricted to authorized Treasury, Audit, and Board officers.');
    }
  };

  useEffect(() => {
    loadFinance();
  }, [user.id]);

  const handleRecordDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ receiptNumber: string }>('/finance/donations', {
        method: 'POST',
        body: {
          donorName,
          amount: Number(donAmount),
          purpose: donPurpose,
          accountId: donAccount || undefined,
          isRestricted: donRestricted,
        },
      });
      setNotice(`Donation recorded. Official Receipt issued: ${res.receiptNumber}`);
      setDonorName('');
      setDonAmount('');
      setDonPurpose('');
      await loadFinance();
    } catch (err: any) { setError(err.message); }
  };

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/finance/expenses', {
        method: 'POST',
        body: {
          payeeName: expPayee,
          category: expCategory,
          amount: Number(expAmount),
          supportingDocRef: expDocRef,
          description: expDesc,
          accountId: donAccount || undefined,
        },
      });
      setNotice('Expense recorded and queued for Dual Authorization (two distinct officers other than creator).');
      setExpPayee('');
      setExpAmount('');
      setExpDocRef('');
      setExpDesc('');
      await loadFinance();
    } catch (err: any) { setError(err.message); }
  };

  const handleApproveExpense = async (expenseId: string, decision: 'APPROVED' | 'REJECTED') => {
    setError('');
    try {
      const res = await apiRequest<{ status: string }>(`/finance/expenses/${expenseId}/approve`, {
        method: 'POST',
        body: { decision, remarks: `Officer authorization: ${decision}` },
      });
      setNotice(`Expense status updated to ${res.status.replaceAll('_', ' ')}.`);
      await loadFinance();
    } catch (err: any) { setError(err.message); }
  };

  const handleDisburse = async (expenseId: string) => {
    setError('');
    try {
      const res = await apiRequest<{ voucherNumber: string }>(`/finance/expenses/${expenseId}/disburse`, {
        method: 'POST',
        body: { paymentMethod: 'MANUAL_CHECK_VOUCHER' },
      });
      setNotice(`Disbursement voucher ${res.voucherNumber} recorded after verified dual authorization.`);
      await loadFinance();
    } catch (err: any) { setError(err.message); }
  };

  const handleAddBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/finance/budgets', {
        method: 'POST',
        body: {
          fiscalYear: new Date().getFullYear(),
          category: budCat,
          allocatedAmount: Number(budAmount),
          approvedResolutionRef: budResRef,
        },
      });
      setNotice('Budget allocation recorded.');
      setBudCat('');
      setBudAmount('');
      setBudResRef('');
      await loadFinance();
    } catch (err: any) { setError(err.message); }
  };

  const handleReconciliation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ variance: number }>('/finance/reconciliations', {
        method: 'POST',
        body: {
          accountId: recAccount,
          periodLabel: recPeriod,
          statementBalance: Number(recStmt),
          ledgerBalance: Number(recLedger),
        },
      });
      setNotice(`Bank reconciliation recorded (Variance: ${formatPhp(res.variance)}).`);
      setRecStmt('');
      setRecLedger('');
      await loadFinance();
    } catch (err: any) { setError(err.message); }
  };

  if (!data && error) {
    return (
      <div className="p-6 bg-[#F2E8D5] border border-[#C6A15B]/50 space-y-2">
        <h1 className="font-heading text-xl text-[#390B19]">Treasury Access Restricted</h1>
        <p className="text-xs text-[#242020]/85">{error}</p>
        <p className="text-xs text-[#79533C]">
          Per Part 11 Separation of Duties, System Administrators and non-financial roles do not automatically hold financial authorization.
        </p>
      </div>
    );
  }

  const handleExportCsv = async () => {
    setError('');
    try {
      await downloadAuthenticatedFile(
        '/finance/export?format=csv',
        `ppla-financial-statement-${new Date().toISOString().slice(0, 10)}.csv`
      );
      setNotice('Financial ledger statement exported as CSV.');
    } catch (err: any) {
      setError(err.message || 'Unable to export financial statement.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#C6A15B]/45">
        <div>
          <p className="text-xs tracking-[0.18em] text-[#79533C] uppercase font-medium">Platform E · Financial Management &amp; Treasury</p>
          <h1 className="font-heading text-2xl text-[#390B19]">Institutional Treasury, Dual Authorization &amp; Receipts</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {data && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-1.5 border border-[#5A1026] text-[#5A1026] hover:bg-[#F2E8D5] text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export Statement (CSV)
            </button>
          )}
          <div className="text-xs text-[#79533C] flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#C6A15B]" />
            Live Online Withdrawals: <strong>{data?.livePaymentsEnabled ? 'Enabled' : 'Disabled Pending Banking Config'}</strong>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-[#991B1B]/10 border border-[#991B1B]/30 text-xs text-[#991B1B] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}
      {notice && (
        <div className="p-3 bg-[#166534]/10 border border-[#166534]/30 text-xs text-[#166534] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}

      {/* Live Financial Statement KPIs */}
      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            ['Total Income', formatPhp(data.statement.totalIncome)],
            ['Donations', formatPhp(data.statement.totalDonations)],
            ['Dues & Grants', formatPhp(data.statement.totalContributions)],
            ['Total Disbursed', formatPhp(data.statement.totalDisbursed)],
            ['Net Fund Balance', formatPhp(data.statement.netFundBalance)],
          ].map(([label, value]) => (
            <div key={label} className="p-4 bg-white border border-[#C6A15B]/45 border-t-2 border-t-[#5A1026]">
              <div className="text-[11px] text-[#79533C]">{label}</div>
              <div className="font-mono text-lg font-semibold text-[#390B19] mt-1 tabular-nums">{value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Action Forms for Treasurer */}
      {canRecord && data && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleRecordDonation} className="p-5 bg-white border border-[#79533C]/20 space-y-3">
            <h2 className="font-heading text-base text-[#5A1026]">Record Donation &amp; Issue OR</h2>
            <input required value={donorName} onChange={(e) => setDonorName(e.target.value)} placeholder="Donor Full Name / Organization" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <input required type="number" min="1" step="0.01" value={donAmount} onChange={(e) => setDonAmount(e.target.value)} placeholder="Amount (PHP)" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30 tabular-nums" />
            <select value={donAccount} onChange={(e) => setDonAccount(e.target.value)} className="w-full px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
              {(data.accounts || []).map((a: any) => <option key={a.id} value={a.id}>{a.account_code} — {a.account_name}</option>)}
            </select>
            <input required value={donPurpose} onChange={(e) => setDonPurpose(e.target.value)} placeholder="Designated Purpose" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={donRestricted} onChange={(e) => setDonRestricted(e.target.checked)} className="accent-[#5A1026]" />
              <span>Restricted Fund Designation</span>
            </label>
            <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Record Donation &amp; Issue Receipt</button>
          </form>

          <form onSubmit={handleSubmitExpense} className="p-5 bg-white border border-[#79533C]/20 space-y-3">
            <h2 className="font-heading text-base text-[#5A1026]">Submit Expense (Dual-Auth Required)</h2>
            <input required value={expPayee} onChange={(e) => setExpPayee(e.target.value)} placeholder="Payee Name" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <div className="grid grid-cols-2 gap-2">
              <input required value={expCategory} onChange={(e) => setExpCategory(e.target.value)} placeholder="Category" className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <input required type="number" min="1" step="0.01" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="Amount (PHP)" className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30 tabular-nums" />
            </div>
            <input required value={expDocRef} onChange={(e) => setExpDocRef(e.target.value)} placeholder="Supporting Document / Invoice Ref (Mandatory)" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <input required value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="Expense description" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Queue for Dual Authorization</button>
          </form>

          <div className="space-y-4">
            <form onSubmit={handleAddBudget} className="p-4 bg-white border border-[#79533C]/20 space-y-2.5">
              <h2 className="font-heading text-sm text-[#5A1026]">Fiscal Year Budget Allocation</h2>
              <input required value={budCat} onChange={(e) => setBudCat(e.target.value)} placeholder="Budget Line Category" className="w-full px-2.5 py-1.5 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <div className="grid grid-cols-2 gap-2">
                <input required type="number" min="0" value={budAmount} onChange={(e) => setBudAmount(e.target.value)} placeholder="PHP Amount" className="px-2.5 py-1.5 text-xs bg-[#FAF6EE] border border-[#79533C]/30 tabular-nums" />
                <input value={budResRef} onChange={(e) => setBudResRef(e.target.value)} placeholder="Board Res Ref" className="px-2.5 py-1.5 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              </div>
              <button type="submit" className="w-full py-1.5 bg-[#76243B] text-[#F2E8D5] text-xs">Record Budget</button>
            </form>

            <form onSubmit={handleReconciliation} className="p-4 bg-white border border-[#79533C]/20 space-y-2.5">
              <h2 className="font-heading text-sm text-[#5A1026]">Bank Reconciliation Log</h2>
              <input required value={recPeriod} onChange={(e) => setRecPeriod(e.target.value)} placeholder="Period (e.g. 2027-01)" className="w-full px-2.5 py-1.5 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <div className="grid grid-cols-2 gap-2">
                <input required type="number" step="0.01" value={recStmt} onChange={(e) => setRecStmt(e.target.value)} placeholder="Bank Stmt Balance" className="px-2.5 py-1.5 text-xs bg-[#FAF6EE] border border-[#79533C]/30 tabular-nums" />
                <input required type="number" step="0.01" value={recLedger} onChange={(e) => setRecLedger(e.target.value)} placeholder="Ledger Balance" className="px-2.5 py-1.5 text-xs bg-[#FAF6EE] border border-[#79533C]/30 tabular-nums" />
              </div>
              <button type="submit" className="w-full py-1.5 bg-[#76243B] text-[#F2E8D5] text-xs">Log Reconciliation</button>
            </form>
          </div>
        </div>
      )}

      {/* Dual Authorization Expenses Table */}
      {data && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg text-[#390B19]">Expense &amp; Dual-Authorization Ledger</h2>
            <span className="text-xs text-[#79533C]">Controls: No self-approval · 2 distinct officers required before disbursement</span>
          </div>
          <div className="bg-white border border-[#79533C]/20 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F2E8D5] text-[#390B19] border-b border-[#79533C]/20">
                  <th className="py-3 px-4">Payee &amp; Supporting Doc</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Approvals</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#79533C]/15">
                {(data.expenses || []).length === 0 ? (
                  <tr><td colSpan={5} className="py-6 px-4 text-center text-[#79533C]">No expenses recorded yet.</td></tr>
                ) : (
                  (data.expenses || []).map((ex: any) => (
                    <tr key={ex.id}>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#242020]">{ex.payee_name}</div>
                        <InlineMeta items={[ex.category, `Doc: ${ex.supporting_doc_ref}`, `By: ${ex.created_by_name || 'Officer'}`]} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{formatPhp(ex.amount)}</td>
                      <td className="py-3 px-4 text-[11px] text-[#79533C]">
                        <div>1st: {ex.first_approver_name || 'Pending'}</div>
                        <div>2nd: {ex.second_approver_name || 'Pending'}</div>
                      </td>
                      <td className="py-3 px-4"><StatusLabel status={ex.status} /></td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        {canApprove && ['PENDING_FIRST_APPROVAL', 'PENDING_SECOND_APPROVAL'].includes(ex.status) && (
                          <>
                            <button type="button" onClick={() => handleApproveExpense(ex.id, 'APPROVED')} className="px-2.5 py-1 bg-[#166534] text-white text-[11px]">Approve</button>
                            <button type="button" onClick={() => handleApproveExpense(ex.id, 'REJECTED')} className="px-2.5 py-1 bg-[#991B1B] text-white text-[11px]">Reject</button>
                          </>
                        )}
                        {canRecord && ex.status === 'APPROVED' && (
                          <button type="button" onClick={() => handleDisburse(ex.id)} className="px-2.5 py-1 bg-[#5A1026] text-[#F2E8D5] text-[11px]">Issue Voucher</button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Official Receipts & Formal Preview */}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-[#79533C]/20 overflow-x-auto">
            <div className="px-4 py-3 bg-[#F2E8D5] border-b border-[#79533C]/20 font-heading text-sm text-[#390B19]">
              Official Receipts Issued ({(data.receipts || []).length})
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <tbody className="divide-y divide-[#79533C]/15">
                {(data.receipts || []).length === 0 ? (
                  <tr><td className="py-6 px-4 text-center text-[#79533C]">No official receipts issued yet.</td></tr>
                ) : (
                  (data.receipts || []).map((r: any) => (
                    <tr key={r.id} className="hover:bg-[#FAF6EE]">
                      <td className="py-3 px-4 font-mono text-[#5A1026]">{r.receipt_number}</td>
                      <td className="py-3 px-4">{r.payer_name} · {r.receipt_type}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{formatPhp(r.amount)}</td>
                      <td className="py-3 px-4 text-right">
                        <button type="button" onClick={() => setSelectedReceipt(r)} className="text-[#5A1026] hover:underline inline-flex items-center gap-1">
                          <Receipt className="w-3.5 h-3.5" /> View OR
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-5">
            {selectedReceipt ? (
              <div className="p-6 bg-[#FAF6EE] border-2 border-[#C6A15B] space-y-4">
                <div className="flex items-center gap-3 pb-3 border-b border-[#79533C]/25">
                  <PplaEmblem size="sm" surface="light" />
                  <div>
                    <div className="font-display text-xs text-[#5A1026]">PEDRO PERLAS LANGUISAN ASSOCIATION</div>
                    <div className="font-formal italic text-sm text-[#79533C]">Official Treasury Acknowledgement Receipt</div>
                  </div>
                </div>
                <div className="font-formal text-base space-y-1.5 text-[#242020]">
                  <div className="flex justify-between"><span>Receipt No.:</span><strong className="font-mono text-xs">{selectedReceipt.receipt_number}</strong></div>
                  <div className="flex justify-between"><span>Date Issued:</span><span>{formatDate(selectedReceipt.issued_at)}</span></div>
                  <div className="flex justify-between"><span>Received From:</span><strong>{selectedReceipt.payer_name}</strong></div>
                  <div className="flex justify-between"><span>Amount:</span><strong className="font-mono">{formatPhp(selectedReceipt.amount)}</strong></div>
                  <div className="pt-2 border-t border-[#79533C]/20 text-sm">
                    <strong>Purpose:</strong> {selectedReceipt.purpose}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6 bg-[#F2E8D5] border border-[#79533C]/20 text-xs text-[#79533C]">
                Select any Official Receipt from the ledger to inspect its formal institutional format.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
