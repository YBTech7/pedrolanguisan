import React, { useEffect, useState } from 'react';
import { ShieldCheck, FileText, CreditCard, Users, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest, formatDate, formatPhp, setSessionToken } from '../lib/api.ts';
import type { AuthUser, MembershipCategory } from '../shared/types.ts';
import { InlineMeta, PplaEmblem, StatusLabel } from '../components/BrandElements.tsx';

interface MembershipPortalProps {
  user: AuthUser;
  onRefreshUser: () => void;
}

export const MembershipPortal: React.FC<MembershipPortalProps> = ({ user, onRefreshUser }) => {
  const [tab, setTab] = useState<'overview' | 'applications' | 'directory' | 'dues' | 'security'>('overview');
  const [applications, setApplications] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [dues, setDues] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // New Application Form
  const [category, setCategory] = useState<MembershipCategory>('REGULAR');
  const [branchId, setBranchId] = useState('');
  const [branchDeclared, setBranchDeclared] = useState('');
  const [declaration, setDeclaration] = useState('');
  const [idDocType, setIdDocType] = useState('Philippine National ID (PhilSys)');
  const [idRef, setIdRef] = useState('');
  const [consent, setConsent] = useState(true);

  // Supporting Document Form
  const [docAppId, setDocAppId] = useState('');
  const [docType, setDocType] = useState('PSA Birth Certificate');
  const [docFileName, setDocFileName] = useState('');

  // Review / Decision Form
  const [reviewAppId, setReviewAppId] = useState('');
  const [nextStage, setNextStage] = useState('IDENTITY_VERIFICATION');
  const [recommendation, setRecommendation] = useState('VERIFIED');
  const [reviewNotes, setReviewNotes] = useState('');
  const [boardResRef, setBoardResRef] = useState('');
  const [writtenNotice, setWrittenNotice] = useState('');

  // Appeal Form
  const [appealAppId, setAppealAppId] = useState('');
  const [appealGrounds, setAppealGrounds] = useState('');

  // Dues Form
  const [duesMemberId, setDuesMemberId] = useState('');
  const [duesYear, setDuesYear] = useState(String(new Date().getFullYear()));
  const [duesAmount, setDuesAmount] = useState('500');

  // Profile & MFA
  const [directoryConsent, setDirectoryConsent] = useState(false);
  const [mfaSecret, setMfaSecret] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [regenTotpCode, setRegenTotpCode] = useState('');

  const canReview = user.permissions.includes('membership:review');
  const canDecide = user.permissions.includes('membership:decide');
  const canViewDir =
    user.permissions.includes('membership:directory_view') || canReview || canDecide;
  const canRecordDues = user.permissions.includes('finance:record');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [appsRes, duesRes, pubRes, meRes] = await Promise.all([
        apiRequest<{ applications: any[] }>('/membership/applications'),
        apiRequest<{ dues: any[] }>('/membership/dues'),
        apiRequest<{ branches: any[] }>('/public/overview'),
        apiRequest<{ profile: any }>('/auth/me'),
      ]);
      setApplications(appsRes.applications || []);
      setDues(duesRes.dues || []);
      setBranches(pubRes.branches || []);
      setDirectoryConsent(Boolean(meRes.profile?.directory_consent));

      if (canViewDir) {
        const memRes = await apiRequest<{ members: any[] }>('/membership/members');
        setMembers(memRes.members || []);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load membership data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user.id]);

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/membership/applications', {
        method: 'POST',
        body: {
          category,
          branchId: branchId || undefined,
          branchDeclared: branchDeclared || undefined,
          familyRelationshipDeclaration: declaration,
          identityDocumentType: idDocType,
          identityReferenceCode: idRef,
          privacyConsentAccepted: consent,
        },
      });
      setNotice('Membership application submitted into the official verification workflow.');
      setDeclaration('');
      setIdRef('');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAttachDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docAppId || !docFileName) return;
    setError('');
    try {
      await apiRequest(`/membership/applications/${docAppId}/documents`, {
        method: 'POST',
        body: {
          documentType: docType,
          fileName: docFileName,
          mimeType: docFileName.toLowerCase().endsWith('.png') ? 'image/png' : 'application/pdf',
          fileSizeBytes: 245000,
        },
      });
      setNotice('Supporting document recorded in private membership verification registry.');
      setDocFileName('');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAdvanceStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewAppId) return;
    setError('');
    try {
      await apiRequest(`/membership/applications/${reviewAppId}/advance`, {
        method: 'POST',
        body: { nextStage, recommendation, notes: reviewNotes },
      });
      setNotice(`Application advanced to ${nextStage.replaceAll('_', ' ')}.`);
      setReviewNotes('');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleBoardDecision = async (appId: string, decision: 'APPROVED' | 'REJECTED') => {
    setError('');
    try {
      const res = await apiRequest<{ membershipNumber?: string }>(`/membership/applications/${appId}/decide`, {
        method: 'POST',
        body: {
          decision,
          boardResolutionRef: boardResRef || 'BOARD-MIN-PENDING',
          writtenNotice:
            writtenNotice ||
            (decision === 'APPROVED'
              ? 'The Board of Trustees has approved your membership application and authorized issuance of your official PPLA Membership ID.'
              : 'The Board of Trustees was unable to approve your application at this time. You may file a formal appeal within the Bylaws appeal window.'),
        },
      });
      setNotice(
        decision === 'APPROVED'
          ? `Board decision APPROVED recorded. Assigned Membership ID: ${res.membershipNumber}.`
          : 'Board decision REJECTED recorded with written notice and appeal window.'
      );
      setWrittenNotice('');
      await loadData();
      onRefreshUser();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealAppId) return;
    setError('');
    try {
      await apiRequest(`/membership/applications/${appealAppId}/appeal`, {
        method: 'POST',
        body: { grounds: appealGrounds },
      });
      setNotice('Formal membership appeal recorded for Board review.');
      setAppealGrounds('');
      setAppealAppId('');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleResolveAppeal = async (appealId: string, outcome: 'UPHELD' | 'DENIED') => {
    setError('');
    try {
      await apiRequest(`/membership/appeals/${appealId}/resolve`, {
        method: 'POST',
        body: {
          outcome,
          resolutionNotes: `Board appeal determination: ${outcome}.`,
        },
      });
      setNotice(`Appeal ${outcome}.`);
      await loadData();
      onRefreshUser();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleMemberStatusAction = async (memberId: string, action: string) => {
    setError('');
    try {
      await apiRequest(`/membership/members/${memberId}/status`, {
        method: 'POST',
        body: { action, reason: `Initiated via Membership Portal (${action})` },
      });
      setNotice(`Membership status action (${action.replaceAll('_', ' ')}) recorded.`);
      await loadData();
      onRefreshUser();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRecordDues = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ receiptNumber: string | null }>('/membership/dues', {
        method: 'POST',
        body: {
          memberId: duesMemberId,
          fiscalYear: Number(duesYear),
          amount: Number(duesAmount),
          status: 'PAID',
        },
      });
      setNotice(`Membership dues recorded.${res.receiptNumber ? ` Official Receipt: ${res.receiptNumber}` : ''}`);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSaveDirectoryConsent = async () => {
    setError('');
    try {
      await apiRequest('/auth/profile', {
        method: 'PATCH',
        body: {
          firstName: user.firstName,
          middleName: user.middleName || '',
          lastName: user.lastName,
          directoryConsent,
        },
      });
      setNotice('Privacy & Member Directory consent preference saved.');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleMfaSetup = async () => {
    setError('');
    try {
      const res = await apiRequest<{ secret: string }>('/auth/mfa/setup', { method: 'POST' });
      setMfaSecret(res.secret);
      setNotice('Add this secret key to your TOTP authenticator app, then enter the 6-digit code below to activate MFA.');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleMfaEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ mfaEnabled: boolean; token?: string; recoveryCodes?: string[] }>('/auth/mfa/enable', {
        method: 'POST',
        body: { code: mfaCode },
      });
      if (res.token) {
        setSessionToken(res.token);
      }
      if (res.recoveryCodes?.length) {
        setRecoveryCodes(res.recoveryCodes);
      }
      setNotice('Multi-Factor Authentication (TOTP) is now active. Store your single-use recovery codes securely — they will only be shown once.');
      setMfaSecret('');
      setMfaCode('');
      onRefreshUser();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRegenerateRecoveryCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ recoveryCodes: string[] }>('/auth/mfa/recovery-codes/regenerate', {
        method: 'POST',
        body: { code: regenTotpCode },
      });
      setRecoveryCodes(res.recoveryCodes || []);
      setRegenTotpCode('');
      setNotice('New single-use MFA recovery codes generated. Previous unused codes have been revoked.');
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#C6A15B]/45">
        <div>
          <p className="text-xs tracking-[0.18em] text-[#79533C] uppercase font-medium">Platform B · Membership Management</p>
          <h1 className="font-heading text-2xl text-[#390B19]">Member Registry &amp; Verification Lifecycle</h1>
        </div>
        <div className="flex flex-wrap gap-1 bg-[#F2E8D5] p-1 border border-[#C6A15B]/45 text-xs font-medium">
          {[
            ['overview', 'My Card & Status'],
            ['applications', 'Applications & Review'],
            ...(canViewDir ? [['directory', 'Member Directory']] : []),
            ['dues', 'Membership Dues'],
            ['security', 'Privacy & MFA'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as any)}
              className={`px-3 py-1.5 whitespace-nowrap transition-colors ${
                tab === id ? 'bg-[#5A1026] text-[#F2E8D5]' : 'text-[#390B19] hover:bg-[#FAF6EE]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-[#991B1B]/10 border border-[#991B1B]/30 text-xs text-[#991B1B] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 bg-[#166534]/10 border border-[#166534]/30 text-xs text-[#166534] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}

      {/* TAB 1: DIGITAL MEMBERSHIP CARD & PERSONAL STATUS */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6">
            {user.membership ? (
              <div className="bg-[#390B19] text-[#F2E8D5] border-2 border-[#C6A15B] p-6 sm:p-8 space-y-6 relative overflow-hidden">
                <div className="ppla-weave-border h-1.5 w-full absolute top-0 left-0" aria-hidden="true" />
                <div className="ppla-weave-border h-1 w-full absolute bottom-0 left-0 opacity-70" aria-hidden="true" />
                <div className="flex items-center justify-between gap-4 relative">
                  <div className="flex items-center gap-3">
                    <PplaEmblem size="md" surface="dark" />
                    <div>
                      <div className="font-display text-xs tracking-[0.2em] text-[#DFC389]">OFFICIAL MEMBERSHIP CARD</div>
                      <div className="font-display text-sm text-[#F2E8D5]">PEDRO PERLAS LANGUISAN ASSOCIATION</div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#C6A15B]/30 grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-[11px] text-[#C6A15B] uppercase tracking-wider">Member Name</div>
                    <div className="font-formal text-xl text-[#F2E8D5]">
                      {user.firstName} {user.lastName}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[#C6A15B] uppercase tracking-wider">Membership ID</div>
                    <div className="font-mono text-base text-[#DFC389] tabular-nums">{user.membership.membershipNumber}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#C6A15B] uppercase tracking-wider">Category</div>
                    <div className="text-xs font-medium">{user.membership.category.replaceAll('_', ' ')}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[#C6A15B] uppercase tracking-wider">Standing &amp; Voting</div>
                    <div className="text-xs">
                      {user.membership.status} · {user.membership.votingEligible ? 'Voting Eligible' : 'Non-Voting'}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#C6A15B]/25 flex items-center justify-between text-[11px] text-[#F2E8D5]/75">
                  <span>Card Serial: {user.membership.cardSerial || 'Issued'}</span>
                  <span>Renewal Due: {formatDate(user.membership.renewalDueAt)}</span>
                </div>
              </div>
            ) : (
              <div className="p-6 bg-[#F2E8D5] border border-[#C6A15B]/45 space-y-3">
                <div className="flex items-center gap-2 text-[#5A1026] font-heading text-lg">
                  <CreditCard className="w-5 h-5 text-[#C6A15B]" />
                  No Active Digital Membership Card Yet
                </div>
                <p className="text-xs text-[#242020]/80 leading-relaxed">
                  Once your membership application completes Identity Verification, Family Relationship Verification, Membership Committee Review, and Board of Trustees Approval, your official Membership ID and Digital Membership Card will appear here.
                </p>
              </div>
            )}

            {user.membership && (
              <div className="mt-4 flex flex-wrap gap-3">
                {user.membership.status === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => handleMemberStatusAction(user.membership!.id, 'VOLUNTARY_RESIGN')}
                    className="px-4 py-2 text-xs border border-[#991B1B]/40 text-[#991B1B] hover:bg-[#991B1B]/5"
                  >
                    File Voluntary Resignation
                  </button>
                )}
                {user.membership.status === 'RESIGNED' && (
                  <button
                    type="button"
                    onClick={() => handleMemberStatusAction(user.membership!.id, 'REQUEST_REINSTATEMENT')}
                    className="px-4 py-2 text-xs bg-[#5A1026] text-[#F2E8D5]"
                  >
                    Request Membership Reinstatement
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Submit New Application Form */}
          <div className="lg:col-span-6 p-6 bg-white border border-[#79533C]/20 space-y-4">
            <h2 className="font-heading text-lg text-[#390B19]">Submit Membership Application</h2>
            <form onSubmit={handleSubmitApplication} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value as MembershipCategory)} className="w-full px-3 py-2 text-sm bg-[#FAF6EE] border border-[#79533C]/30">
                    <option value="REGULAR">Regular Member</option>
                    <option value="HONORARY">Honorary Member</option>
                    <option value="YOUTH_PARTICIPANT">Youth Participant</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Family Branch</label>
                  <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF6EE] border border-[#79533C]/30">
                    <option value="">Declare manually</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <input
                value={branchDeclared}
                onChange={(e) => setBranchDeclared(e.target.value)}
                placeholder="Declared family branch / ancestral line"
                className="w-full px-3 py-2 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
              />
              <textarea
                required
                rows={3}
                value={declaration}
                onChange={(e) => setDeclaration(e.target.value)}
                placeholder="Family relationship declaration (parents, grandparents, lineage branch)"
                className="w-full px-3 py-2 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={idDocType}
                  onChange={(e) => setIdDocType(e.target.value)}
                  placeholder="Identity Document Type"
                  className="w-full px-3 py-2 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
                />
                <input
                  value={idRef}
                  onChange={(e) => setIdRef(e.target.value)}
                  placeholder="Document Reference Code"
                  className="w-full px-3 py-2 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
                />
              </div>
              <label className="flex items-start gap-2 text-xs cursor-pointer">
                <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#5A1026]" />
                <span>I grant RA 10173 consent for confidential Membership Committee and Board review.</span>
              </label>
              <button type="submit" className="px-5 py-2.5 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] text-xs font-medium">
                Submit Application
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: APPLICATIONS LIFECYCLE, SUPPORTING DOCS, COMMITTEE REVIEW, BOARD DECISION, APPEALS */}
      {tab === 'applications' && (
        <div className="space-y-6">
          {loading ? (
            <p className="text-sm text-[#79533C]">Loading applications...</p>
          ) : applications.length === 0 ? (
            <div className="p-6 bg-[#F2E8D5] border border-[#79533C]/20 text-sm text-[#79533C]">
              No membership applications recorded yet.
            </div>
          ) : (
            <div className="space-y-4">
              {applications.map((app) => (
                <div key={app.id} className="p-5 bg-white border border-[#79533C]/25 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-heading text-base text-[#390B19]">{app.applicant_name}</h3>
                      <InlineMeta
                        items={[
                          app.category.replaceAll('_', ' '),
                          app.branch_name || app.branch_declared || 'Branch pending',
                          `Submitted ${formatDate(app.submitted_at)}`,
                          app.review_deadline_at ? `Review Due ${formatDate(app.review_deadline_at)}` : null,
                        ]}
                      />
                    </div>
                    <StatusLabel status={app.status} />
                  </div>

                  <p className="text-xs text-[#242020]/85 leading-relaxed">
                    <strong>Lineage Declaration:</strong> {app.family_relationship_declaration}
                  </p>
                  <div className="text-xs text-[#79533C]">
                    <strong>Identity Document:</strong> {app.identity_document_type} ({app.identity_reference_code || 'Not provided'}) ·{' '}
                    <strong>Supporting Files:</strong> {(app.documents || []).length}
                  </div>

                  {/* Supporting Document Upload Form for Applicant / Reviewer */}
                  <div className="pt-3 border-t border-[#79533C]/15 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDocAppId(docAppId === app.id ? '' : app.id)}
                      className="text-xs font-medium text-[#5A1026] hover:underline inline-flex items-center gap-1"
                    >
                      <FileText className="w-3.5 h-3.5" /> Attach Supporting Document Metadata
                    </button>
                    {canReview && !['ACTIVE', 'APPROVED', 'REJECTED'].includes(app.status) && (
                      <button
                        type="button"
                        onClick={() => setReviewAppId(reviewAppId === app.id ? '' : app.id)}
                        className="text-xs font-medium text-[#79533C] hover:text-[#5A1026] hover:underline ml-4"
                      >
                        Committee Review / Advance Stage
                      </button>
                    )}
                    {canDecide && !['ACTIVE', 'APPROVED'].includes(app.status) && (
                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="button"
                          onClick={() => handleBoardDecision(app.id, 'APPROVED')}
                          className="px-3 py-1.5 bg-[#166534] text-white text-xs font-medium"
                        >
                          Board Approve &amp; Issue ID
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBoardDecision(app.id, 'REJECTED')}
                          className="px-3 py-1.5 bg-[#991B1B] text-white text-xs font-medium"
                        >
                          Board Reject
                        </button>
                      </div>
                    )}
                    {app.status === 'REJECTED' && app.user_id === user.id && (
                      <button
                        type="button"
                        onClick={() => setAppealAppId(app.id)}
                        className="px-3 py-1.5 bg-[#C6A15B] text-[#390B19] text-xs font-semibold ml-auto"
                      >
                        File Formal Appeal
                      </button>
                    )}
                  </div>

                  {docAppId === app.id && (
                    <form onSubmit={handleAttachDoc} className="p-3 bg-[#FAF6EE] border border-[#79533C]/20 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input value={docType} onChange={(e) => setDocType(e.target.value)} placeholder="Document type" className="px-2.5 py-1.5 text-xs bg-white border border-[#79533C]/30" />
                      <input required value={docFileName} onChange={(e) => setDocFileName(e.target.value)} placeholder="Filename (e.g. psa_birth_cert.pdf)" className="px-2.5 py-1.5 text-xs bg-white border border-[#79533C]/30" />
                      <button type="submit" className="px-3 py-1.5 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Record Supporting Doc</button>
                    </form>
                  )}

                  {reviewAppId === app.id && (
                    <form onSubmit={handleAdvanceStage} className="p-4 bg-[#F2E8D5]/70 border border-[#C6A15B]/40 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <select value={nextStage} onChange={(e) => setNextStage(e.target.value)} className="px-3 py-1.5 text-xs bg-white border border-[#79533C]/30">
                          <option value="IDENTITY_VERIFICATION">Stage 2: Identity Verification</option>
                          <option value="FAMILY_RELATIONSHIP_VERIFICATION">Stage 3: Family Relationship Verification</option>
                          <option value="MEMBERSHIP_COMMITTEE_REVIEW">Stage 4: Membership Committee Review</option>
                          <option value="BOARD_DECISION">Stage 5: Ready for Board Decision</option>
                        </select>
                        <select value={recommendation} onChange={(e) => setRecommendation(e.target.value)} className="px-3 py-1.5 text-xs bg-white border border-[#79533C]/30">
                          <option value="VERIFIED">Verified</option>
                          <option value="APPROVE">Recommend Approval</option>
                          <option value="REQUEST_INFO">Request Additional Info</option>
                          <option value="REJECT">Recommend Rejection</option>
                        </select>
                      </div>
                      <input required value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} placeholder="Committee verification and recommendation notes" className="w-full px-3 py-1.5 text-xs bg-white border border-[#79533C]/30" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input value={boardResRef} onChange={(e) => setBoardResRef(e.target.value)} placeholder="Board Resolution Ref (for approval/rejection)" className="px-3 py-1.5 text-xs bg-white border border-[#79533C]/30" />
                        <input value={writtenNotice} onChange={(e) => setWrittenNotice(e.target.value)} placeholder="Optional custom written decision notice" className="px-3 py-1.5 text-xs bg-white border border-[#79533C]/30" />
                      </div>
                      <button type="submit" className="px-4 py-1.5 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">
                        Record Stage Review
                      </button>
                    </form>
                  )}

                  {appealAppId === app.id && (
                    <form onSubmit={handleSubmitAppeal} className="p-4 bg-[#F2E8D5] border border-[#C6A15B]/50 space-y-3">
                      <textarea required rows={3} value={appealGrounds} onChange={(e) => setAppealGrounds(e.target.value)} placeholder="State factual and genealogical grounds for appeal" className="w-full px-3 py-2 text-xs bg-white border border-[#79533C]/30" />
                      <button type="submit" className="px-4 py-1.5 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Submit Formal Appeal</button>
                    </form>
                  )}

                  {/* Review, Decision & Appeal Audit Trail */}
                  {(app.reviews?.length > 0 || app.decisions?.length > 0 || app.appeals?.length > 0) && (
                    <div className="pt-3 border-t border-[#79533C]/15 space-y-2 text-xs">
                      {(app.reviews || []).map((r: any) => (
                        <div key={r.id} className="text-[#242020]/80">
                          <strong>{r.stage.replaceAll('_', ' ')}</strong> ({r.recommendation}) — {r.notes}
                        </div>
                      ))}
                      {(app.decisions || []).map((d: any) => (
                        <div key={d.id} className="p-2.5 bg-[#FAF6EE] border border-[#C6A15B]/35">
                          <strong>Board Decision: {d.decision}</strong> ({d.board_resolution_ref}) — {d.written_notice}
                        </div>
                      ))}
                      {(app.appeals || []).map((ap: any) => (
                        <div key={ap.id} className="p-2.5 bg-[#F2E8D5]/80 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <strong>Appeal ({ap.status}):</strong> {ap.grounds}
                          </div>
                          {canDecide && ap.status === 'PENDING' && (
                            <div className="flex gap-2">
                              <button type="button" onClick={() => handleResolveAppeal(ap.id, 'UPHELD')} className="px-2.5 py-1 bg-[#166534] text-white text-[11px]">Uphold &amp; Activate</button>
                              <button type="button" onClick={() => handleResolveAppeal(ap.id, 'DENIED')} className="px-2.5 py-1 bg-[#991B1B] text-white text-[11px]">Deny Appeal</button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MEMBER DIRECTORY */}
      {tab === 'directory' && canViewDir && (
        <div className="bg-white border border-[#79533C]/20 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2E8D5] text-[#390B19] border-b border-[#79533C]/20">
                <th className="py-3 px-4 font-semibold">Member ID</th>
                <th className="py-3 px-4 font-semibold">Full Name</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Branch</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Voting</th>
                {canDecide && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#79533C]/15">
              {members.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 px-4 text-center text-[#79533C]">
                    No members with directory visibility recorded yet.
                  </td>
                </tr>
              ) : (
                members.map((m) => (
                  <tr key={m.id} className="hover:bg-[#FAF6EE]">
                    <td className="py-3 px-4 font-mono tabular-nums text-[#5A1026]">{m.membership_number}</td>
                    <td className="py-3 px-4 font-medium">{m.first_name} {m.last_name}</td>
                    <td className="py-3 px-4">{String(m.category).replaceAll('_', ' ')}</td>
                    <td className="py-3 px-4">{m.branch_name || '—'}</td>
                    <td className="py-3 px-4"><StatusLabel status={m.status} /></td>
                    <td className="py-3 px-4">{m.voting_eligible ? 'Eligible' : 'Non-Voting'}</td>
                    {canDecide && (
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button type="button" onClick={() => handleMemberStatusAction(m.id, 'RENEW')} className="text-[#5A1026] hover:underline">Renew</button>
                        {m.status === 'REINSTATEMENT_PENDING' && (
                          <button type="button" onClick={() => handleMemberStatusAction(m.id, 'APPROVE_REINSTATEMENT')} className="text-[#166534] hover:underline">Reinstate</button>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: MEMBERSHIP DUES */}
      {tab === 'dues' && (
        <div className="space-y-6">
          {canRecordDues && (
            <form onSubmit={handleRecordDues} className="p-5 bg-white border border-[#79533C]/20 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium mb-1">Member</label>
                <select required value={duesMemberId} onChange={(e) => setDuesMemberId(e.target.value)} className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
                  <option value="">Select member</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>{m.membership_number} — {m.first_name} {m.last_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Fiscal Year</label>
                <input required type="number" value={duesYear} onChange={(e) => setDuesYear(e.target.value)} className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30 tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Amount (PHP)</label>
                <input required type="number" min="0" step="0.01" value={duesAmount} onChange={(e) => setDuesAmount(e.target.value)} className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30 tabular-nums" />
              </div>
              <button type="submit" className="px-4 py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">
                Record Paid Dues &amp; Issue OR
              </button>
            </form>
          )}
          <div className="bg-white border border-[#79533C]/20 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F2E8D5] text-[#390B19] border-b border-[#79533C]/20">
                  <th className="py-3 px-4">Member ID</th>
                  <th className="py-3 px-4">Fiscal Year</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Official Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#79533C]/15">
                {dues.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 px-4 text-center text-[#79533C]">No membership dues entries recorded yet.</td>
                  </tr>
                ) : (
                  dues.map((d) => (
                    <tr key={d.id}>
                      <td className="py-3 px-4 font-mono">{d.membership_number}</td>
                      <td className="py-3 px-4 tabular-nums">{d.fiscal_year}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{formatPhp(d.amount)}</td>
                      <td className="py-3 px-4"><StatusLabel status={d.status} /></td>
                      <td className="py-3 px-4 font-mono">{d.receipt_number || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: RA 10173 PRIVACY CONSENT & PRIVILEGED TOTP MFA */}
      {tab === 'security' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 bg-white border border-[#79533C]/20 space-y-4">
            <div className="flex items-center gap-2 text-[#5A1026] font-heading text-base">
              <Users className="w-4 h-4 text-[#C6A15B]" />
              Member Directory Privacy (RA 10173)
            </div>
            <label className="flex items-start gap-2.5 text-xs text-[#242020] cursor-pointer">
              <input
                type="checkbox"
                checked={directoryConsent}
                onChange={(e) => setDirectoryConsent(e.target.checked)}
                className="mt-0.5 accent-[#5A1026]"
              />
              <span>
                Allow my name, family branch, and municipality to appear in the internal PPLA Member Directory visible to verified Association members.
              </span>
            </label>
            <button type="button" onClick={handleSaveDirectoryConsent} className="px-4 py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">
              Save Privacy Preference
            </button>
          </div>

          <div className="p-6 bg-white border border-[#79533C]/20 space-y-4">
            <div className="flex items-center gap-2 text-[#5A1026] font-heading text-base">
              <ShieldCheck className="w-4 h-4 text-[#C6A15B]" />
              Multi-Factor Authentication (TOTP MFA)
            </div>
            <p className="text-xs text-[#242020]/80 leading-relaxed">
              Status: <strong>{user.mfaEnabled ? 'Enabled (Protected)' : 'Not Enabled'}</strong>. Privileged officers (Trustees, Treasurer, Secretary, Election Committee, DPO, System Administrator) are strongly advised to enroll TOTP MFA.
            </p>
            {!user.mfaEnabled && !mfaSecret && (
              <button type="button" onClick={handleMfaSetup} className="px-4 py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">
                Generate Authenticator Secret
              </button>
            )}
            {mfaSecret && (
              <form onSubmit={handleMfaEnable} className="space-y-3 pt-2 border-t border-[#79533C]/15">
                <div className="p-3 bg-[#FAF6EE] border border-[#C6A15B]/40 text-xs font-mono break-all">
                  Secret Key: {mfaSecret}
                </div>
                <input
                  required
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="Enter 6-digit code from authenticator app"
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#79533C]/30"
                />
                <button type="submit" className="px-4 py-2 bg-[#166534] text-white text-xs font-medium">
                  Verify &amp; Activate MFA
                </button>
              </form>
            )}
            {recoveryCodes.length > 0 && (
              <div className="p-4 bg-[#FAF6EE] border border-[#C6A15B] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5A1026]">Single-Use MFA Recovery Codes (Save Now)</span>
                  <button
                    type="button"
                    onClick={() => setRecoveryCodes([])}
                    className="text-[11px] text-[#79533C] hover:text-[#390B19]"
                  >
                    Dismiss
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] text-[#390B19]">
                  {recoveryCodes.map((code) => (
                    <div key={code} className="px-2 py-1 bg-white border border-[#79533C]/20">{code}</div>
                  ))}
                </div>
              </div>
            )}
            {user.mfaEnabled && (
              <form onSubmit={handleRegenerateRecoveryCodes} className="space-y-2.5 pt-3 border-t border-[#79533C]/15">
                <div className="text-[11px] font-medium text-[#79533C]">Regenerate Single-Use Recovery Codes</div>
                <div className="flex gap-2">
                  <input
                    required
                    maxLength={6}
                    value={regenTotpCode}
                    onChange={(e) => setRegenTotpCode(e.target.value)}
                    placeholder="Current 6-digit TOTP code"
                    className="flex-1 px-3 py-1.5 text-xs font-mono bg-[#FAF6EE] border border-[#79533C]/30"
                  />
                  <button type="submit" className="px-3 py-1.5 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium whitespace-nowrap">
                    Regenerate Codes
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
