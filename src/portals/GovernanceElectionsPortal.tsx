import React, { useEffect, useState } from 'react';
import { Landmark, Scale, ShieldAlert, CheckCircle2, Vote, FileCheck } from 'lucide-react';
import { apiRequest, formatDate } from '../lib/api.ts';
import type { AuthUser } from '../shared/types.ts';
import { InlineMeta, StatusLabel } from '../components/BrandElements.tsx';

interface GovernanceElectionsPortalProps {
  user: AuthUser;
  initialSubTab?: 'board' | 'assemblies' | 'committees' | 'elections';
}

export const GovernanceElectionsPortal: React.FC<GovernanceElectionsPortalProps> = ({
  user,
  initialSubTab = 'board',
}) => {
  const [tab, setTab] = useState<'board' | 'assemblies' | 'committees' | 'elections'>(initialSubTab);
  const [gov, setGov] = useState<any>({ terms: [], trustees: [], committees: [], assemblies: [], resolutions: [] });
  const [elections, setElections] = useState<any[]>([]);
  const [selectedCommitteeId, setSelectedCommitteeId] = useState<string>('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Board forms
  const [termLabel, setTermLabel] = useState('');
  const [termStart, setTermStart] = useState('2027-01-01');
  const [termEnd, setTermEnd] = useState('2029-12-31');
  const [seatNumber, setSeatNumber] = useState('1');
  const [trusteeName, setTrusteeName] = useState('');
  const [officerTitle, setOfficerTitle] = useState('');
  const [staggerClass, setStaggerClass] = useState('Class A');
  const [resTitle, setResTitle] = useState('');
  const [resBody, setResBody] = useState('');

  // Assembly forms
  const [asmTitle, setAsmTitle] = useState('');
  const [asmType, setAsmType] = useState('REGULAR_GENERAL_ASSEMBLY');
  const [asmDate, setAsmDate] = useState('2027-06-15T09:00');
  const [asmLoc, setAsmLoc] = useState('Nueva Era, Ilocos Norte');
  const [asmEligible, setAsmEligible] = useState('10');
  const [attName, setAttName] = useState('');
  const [attAssemblyId, setAttAssemblyId] = useState('');

  // Committee forms
  const [cmChair, setCmChair] = useState('');
  const [cmSchedule, setCmSchedule] = useState('');
  const [cmMemberName, setCmMemberName] = useState('');
  const [wiTitle, setWiTitle] = useState('');
  const [wiDesc, setWiDesc] = useState('');
  const [repTitle, setRepTitle] = useState('');
  const [repPeriod, setRepPeriod] = useState('Q1 2027');
  const [repSummary, setRepSummary] = useState('');

  // Election forms
  const [elTitle, setElTitle] = useState('');
  const [elDesc, setElDesc] = useState('');
  const [nomElectionId, setNomElectionId] = useState('');
  const [nomName, setNomName] = useState('');
  const [nomPos, setNomPos] = useState('Board Trustee');
  const [protestText, setProtestText] = useState('');

  const canManageBoard = user.permissions.includes('governance:manage_board');
  const canVoteRes = user.permissions.includes('governance:vote_resolution');
  const canManageComm = user.permissions.includes('committee:manage');
  const canAdminElections = user.permissions.includes('election:administer');

  const loadAll = async () => {
    setError('');
    try {
      const [gRes, eRes] = await Promise.all([
        apiRequest<any>('/governance/overview'),
        apiRequest<{ elections: any[] }>('/elections'),
      ]);
      setGov(gRes);
      setElections(eRes.elections || []);
      if (!selectedCommitteeId && gRes.committees?.length > 0) {
        setSelectedCommitteeId(gRes.committees[0].id);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load governance and elections data.');
    }
  };

  useEffect(() => {
    loadAll();
  }, [user.id]);

  const activeCommittee = (gov.committees || []).find((c: any) => c.id === selectedCommitteeId) || null;

  const handleCreateTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/governance/terms', { method: 'POST', body: { termLabel, startDate: termStart, endDate: termEnd, isCurrent: true } });
      setNotice(`Board term "${termLabel}" created.`);
      setTermLabel('');
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  const handleRecordTrustee = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/governance/trustees', {
        method: 'POST',
        body: {
          seatNumber: Number(seatNumber),
          fullName: trusteeName,
          officerTitle,
          staggerClass,
          termId: gov.terms?.[0]?.id,
          status: 'ACTIVE',
        },
      });
      setNotice(`Trustee seat ${seatNumber} recorded for ${trusteeName}.`);
      setTrusteeName('');
      setOfficerTitle('');
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  const handleAdoptResolution = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ resolutionNumber: string }>('/governance/resolutions', {
        method: 'POST',
        body: { title: resTitle, body: resBody, status: 'ADOPTED' },
      });
      setNotice(`Resolution ${res.resolutionNumber} adopted and archived.`);
      setResTitle('');
      setResBody('');
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  const handleScheduleAssembly = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/governance/assemblies', {
        method: 'POST',
        body: {
          title: asmTitle,
          assemblyType: asmType,
          scheduledAt: asmDate,
          location: asmLoc,
          eligibleVotersCount: Number(asmEligible),
          agendaItems: ['Call to Order & Roll Call', 'Determination of Quorum', 'Institutional Reports', 'Resolutions & Adjournment'],
        },
      });
      setNotice(`Assembly "${asmTitle}" scheduled with automatic quorum calculation.`);
      setAsmTitle('');
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  const handleCheckInAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attAssemblyId || !attName) return;
    setError('');
    try {
      await apiRequest(`/governance/assemblies/${attAssemblyId}/attendance`, {
        method: 'POST',
        body: { attendeeName: attName, attendanceMode: 'IN_PERSON', isVotingMember: true },
      });
      setNotice(`Attendance recorded for ${attName}; quorum recalculated.`);
      setAttName('');
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  const handleUpdateCommittee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCommittee) return;
    setError('');
    try {
      await apiRequest(`/governance/committees/${activeCommittee.id}`, {
        method: 'PATCH',
        body: { chairpersonName: cmChair, meetingSchedule: cmSchedule },
      });
      setNotice('Committee leadership and schedule updated.');
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  const handleAddCommitteeMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCommittee || !cmMemberName) return;
    setError('');
    try {
      await apiRequest(`/governance/committees/${activeCommittee.id}/members`, {
        method: 'POST',
        body: { memberName: cmMemberName, committeeRole: 'MEMBER' },
      });
      setNotice(`${cmMemberName} added to ${activeCommittee.name}.`);
      setCmMemberName('');
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  const handleAddWorkItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCommittee) return;
    setError('');
    try {
      await apiRequest(`/governance/committees/${activeCommittee.id}/work-items`, {
        method: 'POST',
        body: { title: wiTitle, description: wiDesc },
      });
      setNotice('Committee work item logged.');
      setWiTitle('');
      setWiDesc('');
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  const handleAddReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCommittee) return;
    setError('');
    try {
      await apiRequest(`/governance/committees/${activeCommittee.id}/reports`, {
        method: 'POST',
        body: { title: repTitle, reportingPeriod: repPeriod, summary: repSummary },
      });
      setNotice('Committee report archived.');
      setRepTitle('');
      setRepSummary('');
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  const handleCreateElection = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/elections', {
        method: 'POST',
        body: {
          title: elTitle,
          description: elDesc,
          nominationStart: '2027-04-01',
          nominationEnd: '2027-05-01',
          votingStart: '2027-06-01',
          votingEnd: '2027-06-15',
        },
      });
      setNotice(`Election "${elTitle}" created with binding electronic ballots safely locked pending independent cryptographic commissioning.`);
      setElTitle('');
      setElDesc('');
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  const handleSubmitNomination = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomElectionId) return;
    setError('');
    try {
      await apiRequest(`/elections/${nomElectionId}/nominations`, {
        method: 'POST',
        body: { nomineeName: nomName, positionTitle: nomPos },
      });
      setNotice(`Nomination for ${nomName} recorded for Election Committee eligibility review.`);
      setNomName('');
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  const handleVerifyNomination = async (nomId: string, eligibilityStatus: 'VERIFIED' | 'DISQUALIFIED') => {
    setError('');
    try {
      await apiRequest(`/elections/nominations/${nomId}/verify`, {
        method: 'POST',
        body: { eligibilityStatus, verificationNotes: `Election Committee eligibility check: ${eligibilityStatus}` },
      });
      setNotice(`Nomination ${eligibilityStatus}.`);
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  const handleFreezeSnapshot = async (electionId: string) => {
    setError('');
    try {
      const res = await apiRequest<{ eligibleCount: number; snapshotHash: string }>(`/elections/${electionId}/freeze-eligibility`, {
        method: 'POST',
      });
      setNotice(`Voter eligibility snapshot frozen (${res.eligibleCount} active voting Regular Members). Hash: ${res.snapshotHash.slice(0, 16)}...`);
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  const handleTestSecretBallotGate = async (electionId: string) => {
    setError('');
    try {
      await apiRequest(`/elections/${electionId}/cast-ballot`, {
        method: 'POST',
        body: { encryptedPayload: 'verification-check' },
      });
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleFileProtest = async (electionId: string) => {
    if (!protestText.trim()) return;
    setError('');
    try {
      await apiRequest(`/elections/${electionId}/protests`, {
        method: 'POST',
        body: { grounds: protestText },
      });
      setNotice('Election protest logged in official audit trail.');
      setProtestText('');
      await loadAll();
    } catch (err: any) { setError(err.message); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#C6A15B]/45">
        <div>
          <p className="text-xs tracking-[0.18em] text-[#79533C] uppercase font-medium">Platform C · Democratic Governance &amp; Elections</p>
          <h1 className="font-heading text-2xl text-[#390B19]">Board of Trustees, Assemblies, Committees &amp; Elections</h1>
        </div>
        <div className="flex flex-wrap gap-1 bg-[#F2E8D5] p-1 border border-[#C6A15B]/45 text-xs font-medium">
          {[
            ['board', 'Board & Resolutions'],
            ['assemblies', 'General Assembly'],
            ['committees', '9 Standing Committees'],
            ['elections', 'Election Management'],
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

      {error && <div className="p-3 bg-[#991B1B]/10 border border-[#991B1B]/30 text-xs text-[#991B1B]">{error}</div>}
      {notice && (
        <div className="p-3 bg-[#166534]/10 border border-[#166534]/30 text-xs text-[#166534] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}

      {/* TAB 1: 9-MEMBER BOARD OF TRUSTEES & RESOLUTIONS */}
      {tab === 'board' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((seat) => {
              const occ = (gov.trustees || []).find((t: any) => Number(t.seat_number) === seat && t.status === 'ACTIVE');
              return (
                <div key={seat} className="p-4 bg-white border border-[#79533C]/20 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs text-[#C6A15B] font-semibold">SEAT 0{seat}</span>
                    <StatusLabel status={occ ? 'ACTIVE' : 'VACANT'} />
                  </div>
                  <div className="font-heading text-sm text-[#390B19]">{occ ? occ.full_name : 'Vacant / Pending Configuration'}</div>
                  <InlineMeta items={[occ?.officer_title || 'Trustee', occ?.stagger_class || 'Class pending', occ?.term_label]} />
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {canManageBoard && (
              <>
                <form onSubmit={handleCreateTerm} className="p-5 bg-white border border-[#79533C]/20 space-y-3">
                  <h2 className="font-heading text-base text-[#5A1026]">Configure Board Term</h2>
                  <input required value={termLabel} onChange={(e) => setTermLabel(e.target.value)} placeholder="e.g., 2027–2029 Term" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
                  <div className="grid grid-cols-2 gap-2">
                    <input required type="date" value={termStart} onChange={(e) => setTermStart(e.target.value)} className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
                    <input required type="date" value={termEnd} onChange={(e) => setTermEnd(e.target.value)} className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
                  </div>
                  <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Create Board Term</button>
                </form>

                <form onSubmit={handleRecordTrustee} className="p-5 bg-white border border-[#79533C]/20 space-y-3">
                  <h2 className="font-heading text-base text-[#5A1026]">Record Trustee Seat (1–9)</h2>
                  <div className="grid grid-cols-2 gap-2">
                    <select value={seatNumber} onChange={(e) => setSeatNumber(e.target.value)} className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => <option key={s} value={s}>Seat {s}</option>)}
                    </select>
                    <input value={staggerClass} onChange={(e) => setStaggerClass(e.target.value)} placeholder="Stagger Class" className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
                  </div>
                  <input required value={trusteeName} onChange={(e) => setTrusteeName(e.target.value)} placeholder="Trustee Full Name" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
                  <input value={officerTitle} onChange={(e) => setOfficerTitle(e.target.value)} placeholder="Officer Title (e.g., President, Secretary)" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
                  <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Record Trustee</button>
                </form>
              </>
            )}

            {canVoteRes && (
              <form onSubmit={handleAdoptResolution} className="p-5 bg-white border border-[#79533C]/20 space-y-3">
                <h2 className="font-heading text-base text-[#5A1026] flex items-center gap-1.5">
                  <FileCheck className="w-4 h-4 text-[#C6A15B]" /> Adopt Board Resolution
                </h2>
                <input required value={resTitle} onChange={(e) => setResTitle(e.target.value)} placeholder="Resolution Title" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
                <textarea required rows={3} value={resBody} onChange={(e) => setResBody(e.target.value)} placeholder="Resolved clauses and constitutional basis" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
                <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Adopt &amp; Number Resolution</button>
              </form>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="font-heading text-lg text-[#390B19]">Adopted Institutional Resolutions</h2>
            {(gov.resolutions || []).length === 0 ? (
              <p className="text-xs text-[#79533C]">No resolutions adopted yet.</p>
            ) : (
              (gov.resolutions || []).map((r: any) => (
                <div key={r.id} className="p-5 bg-white border border-[#79533C]/20 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-[#5A1026] font-semibold">{r.resolution_number}</span>
                    <StatusLabel status={r.status} />
                  </div>
                  <h3 className="font-formal text-lg text-[#390B19] font-semibold">{r.title}</h3>
                  <p className="text-xs text-[#242020]/85 whitespace-pre-line leading-relaxed">{r.body}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: GENERAL ASSEMBLY & AUTOMATIC QUORUM CALCULATIONS */}
      {tab === 'assemblies' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {canManageBoard && (
            <form onSubmit={handleScheduleAssembly} className="lg:col-span-4 p-5 bg-white border border-[#79533C]/20 space-y-3">
              <h2 className="font-heading text-base text-[#5A1026] flex items-center gap-1.5">
                <Landmark className="w-4 h-4 text-[#C6A15B]" /> Schedule Assembly / Board Meeting
              </h2>
              <input required value={asmTitle} onChange={(e) => setAsmTitle(e.target.value)} placeholder="Assembly Title" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <select value={asmType} onChange={(e) => setAsmType(e.target.value)} className="w-full px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
                <option value="REGULAR_GENERAL_ASSEMBLY">Regular General Assembly</option>
                <option value="SPECIAL_GENERAL_ASSEMBLY">Special General Assembly</option>
                <option value="BOARD_MEETING">Board of Trustees Meeting</option>
              </select>
              <input required type="datetime-local" value={asmDate} onChange={(e) => setAsmDate(e.target.value)} className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <input required value={asmLoc} onChange={(e) => setAsmLoc(e.target.value)} placeholder="Venue / Location" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <div>
                <label className="block text-[11px] text-[#79533C] mb-1">Eligible Voting Baseline (auto-defaults to active voters if 0)</label>
                <input type="number" min="0" value={asmEligible} onChange={(e) => setAsmEligible(e.target.value)} className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30 tabular-nums" />
              </div>
              <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Schedule Assembly</button>
            </form>
          )}

          <div className={`${canManageBoard ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-4`}>
            {(gov.assemblies || []).length === 0 ? (
              <div className="p-6 bg-[#F2E8D5] border border-[#79533C]/20 text-xs text-[#79533C]">
                No General Assemblies or Board Meetings scheduled yet.
              </div>
            ) : (
              (gov.assemblies || []).map((a: any) => (
                <div key={a.id} className="p-5 bg-white border border-[#79533C]/20 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <InlineMeta items={[a.assembly_type.replaceAll('_', ' '), formatDate(a.scheduled_at), a.location]} />
                      <h3 className="font-heading text-base text-[#390B19] mt-1">{a.title}</h3>
                    </div>
                    <StatusLabel status={a.quorum?.met ? 'QUORUM_MET' : 'AWAITING_QUORUM'} />
                  </div>

                  <div className="p-3 bg-[#FAF6EE] border border-[#79533C]/15 grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <div className="text-[#79533C]">Voting Present</div>
                      <div className="font-mono font-semibold text-[#390B19] tabular-nums">{a.quorum?.votingPresent ?? 0}</div>
                    </div>
                    <div>
                      <div className="text-[#79533C]">Quorum Required ({a.quorum?.requiredPercent}%)</div>
                      <div className="font-mono font-semibold text-[#390B19] tabular-nums">{a.quorum?.requiredCount ?? 0} of {a.quorum?.eligibleVoters ?? 0}</div>
                    </div>
                    <div>
                      <div className="text-[#79533C]">Agenda Items</div>
                      <div className="font-mono font-semibold text-[#390B19] tabular-nums">{(a.agendas || []).length}</div>
                    </div>
                  </div>

                  {canManageBoard && (
                    <form
                      onSubmit={(e) => {
                        setAttAssemblyId(a.id);
                        handleCheckInAttendance(e);
                      }}
                      className="flex gap-2"
                    >
                      <input
                        value={attAssemblyId === a.id ? attName : ''}
                        onFocus={() => setAttAssemblyId(a.id)}
                        onChange={(e) => { setAttAssemblyId(a.id); setAttName(e.target.value); }}
                        placeholder="Record voting member attendance name"
                        className="flex-1 px-3 py-1.5 text-xs bg-[#FAF6EE] border border-[#79533C]/30"
                      />
                      <button type="submit" className="px-3 py-1.5 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium whitespace-nowrap">
                        Check In Voter
                      </button>
                    </form>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ALL 9 STANDING COMMITTEE WORKSPACES */}
      {tab === 'committees' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-1.5">
            {(gov.committees || []).map((c: any) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCommitteeId(c.id);
                  setCmChair(c.chairperson_name || '');
                  setCmSchedule(c.meeting_schedule || '');
                }}
                className={`w-full text-left px-4 py-3 border text-xs transition-colors ${
                  selectedCommitteeId === c.id
                    ? 'bg-[#390B19] text-[#F2E8D5] border-[#C6A15B]'
                    : 'bg-white text-[#242020] border-[#79533C]/20 hover:bg-[#F2E8D5]'
                }`}
              >
                <div className="font-heading text-sm">{c.name}</div>
                <div className={`text-[11px] mt-0.5 ${selectedCommitteeId === c.id ? 'text-[#C6A15B]' : 'text-[#79533C]'}`}>
                  {(c.workItems || []).length} work items · {(c.reports || []).length} reports
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8">
            {activeCommittee && (
              <div className="p-6 bg-white border border-[#79533C]/25 space-y-6">
                <div className="space-y-2 pb-4 border-b border-[#79533C]/15">
                  <h2 className="font-heading text-xl text-[#390B19]">{activeCommittee.name}</h2>
                  <p className="text-xs text-[#242020]/85 leading-relaxed">{activeCommittee.mandate}</p>
                  <InlineMeta
                    items={[
                      `Chairperson: ${activeCommittee.chairperson_name || 'Pending Appointment'}`,
                      `Schedule: ${activeCommittee.meeting_schedule || 'Pending configuration'}`,
                      `Members: ${(activeCommittee.members || []).length}`,
                    ]}
                  />
                </div>

                {canManageComm && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <form onSubmit={handleUpdateCommittee} className="p-4 bg-[#FAF6EE] border border-[#79533C]/20 space-y-2.5">
                      <div className="text-xs font-semibold text-[#5A1026]">Leadership &amp; Schedule</div>
                      <input value={cmChair} onChange={(e) => setCmChair(e.target.value)} placeholder="Chairperson Name" className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#79533C]/30" />
                      <input value={cmSchedule} onChange={(e) => setCmSchedule(e.target.value)} placeholder="Meeting Schedule" className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#79533C]/30" />
                      <button type="submit" className="px-3 py-1.5 bg-[#5A1026] text-[#F2E8D5] text-xs">Update Committee</button>
                    </form>

                    <form onSubmit={handleAddCommitteeMember} className="p-4 bg-[#FAF6EE] border border-[#79533C]/20 space-y-2.5">
                      <div className="text-xs font-semibold text-[#5A1026]">Appoint Committee Member</div>
                      <input required value={cmMemberName} onChange={(e) => setCmMemberName(e.target.value)} placeholder="Member Full Name" className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#79533C]/30" />
                      <button type="submit" className="px-3 py-1.5 bg-[#5A1026] text-[#F2E8D5] text-xs">Add to Roster</button>
                    </form>

                    <form onSubmit={handleAddWorkItem} className="p-4 bg-[#FAF6EE] border border-[#79533C]/20 space-y-2.5">
                      <div className="text-xs font-semibold text-[#5A1026]">Add Committee Work Item</div>
                      <input required value={wiTitle} onChange={(e) => setWiTitle(e.target.value)} placeholder="Work Item Title" className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#79533C]/30" />
                      <input required value={wiDesc} onChange={(e) => setWiDesc(e.target.value)} placeholder="Deliverable description" className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#79533C]/30" />
                      <button type="submit" className="px-3 py-1.5 bg-[#5A1026] text-[#F2E8D5] text-xs">Create Work Item</button>
                    </form>

                    <form onSubmit={handleAddReport} className="p-4 bg-[#FAF6EE] border border-[#79533C]/20 space-y-2.5">
                      <div className="text-xs font-semibold text-[#5A1026]">Submit Committee Report</div>
                      <input required value={repTitle} onChange={(e) => setRepTitle(e.target.value)} placeholder="Report Title" className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#79533C]/30" />
                      <input required value={repSummary} onChange={(e) => setRepSummary(e.target.value)} placeholder="Summary of committee findings" className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#79533C]/30" />
                      <button type="submit" className="px-3 py-1.5 bg-[#5A1026] text-[#F2E8D5] text-xs">Archive Report</button>
                    </form>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  <div className="space-y-2">
                    <h3 className="font-semibold text-[#5A1026]">Work Items ({(activeCommittee.workItems || []).length})</h3>
                    {(activeCommittee.workItems || []).map((w: any) => (
                      <div key={w.id} className="p-3 bg-[#FAF6EE] border border-[#79533C]/15 flex justify-between gap-2">
                        <div>
                          <div className="font-medium text-[#242020]">{w.title}</div>
                          <div className="text-[#79533C]">{w.description}</div>
                        </div>
                        <StatusLabel status={w.status} />
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-semibold text-[#5A1026]">Reports ({(activeCommittee.reports || []).length})</h3>
                    {(activeCommittee.reports || []).map((r: any) => (
                      <div key={r.id} className="p-3 bg-[#FAF6EE] border border-[#79533C]/15">
                        <div className="font-medium text-[#242020]">{r.title} · {r.reporting_period}</div>
                        <div className="text-[#79533C] mt-0.5">{r.summary}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ELECTION MANAGEMENT & SECRET BALLOT INTEGRITY SAFEGUARD */}
      {tab === 'elections' && (
        <div className="space-y-6">
          {/* Mandatory Part 8 Cryptographic Transparency Banner */}
          <div className="p-5 bg-[#390B19] text-[#F2E8D5] border border-[#C6A15B] space-y-2">
            <div className="flex items-center gap-2 font-heading text-base text-[#C6A15B]">
              <ShieldAlert className="w-5 h-5" />
              Cryptographic Secret Ballot Integrity Gate (Part 8 Constitutional Safeguard)
            </div>
            <p className="text-xs text-[#F2E8D5]/85 leading-relaxed">
              PPLA strictly prohibits simulated or non-cryptographic electronic secret ballots. Election administration, candidate verification, immutable voter eligibility snapshots, recount procedures, proclamations, and protest adjudication are active below. <strong>Binding electronic ballot casting remains disabled</strong> until an independently audited cryptographic voting backend (blind signatures / verifiable mixnet) is commissioned and remote/proxy rules are constitutionally ratified in the Bylaws.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {canAdminElections && (
              <form onSubmit={handleCreateElection} className="lg:col-span-4 p-5 bg-white border border-[#79533C]/20 space-y-3">
                <h2 className="font-heading text-base text-[#5A1026] flex items-center gap-1.5">
                  <Vote className="w-4 h-4 text-[#C6A15B]" /> Create Election Cycle
                </h2>
                <input required value={elTitle} onChange={(e) => setElTitle(e.target.value)} placeholder="Election Title (e.g., 2027 Board of Trustees Election)" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
                <textarea required rows={3} value={elDesc} onChange={(e) => setElDesc(e.target.value)} placeholder="Election scope, seats contested, and Bylaws authority" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
                <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Initialize Election</button>
              </form>
            )}

            <div className={`${canAdminElections ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-4`}>
              {elections.length === 0 ? (
                <div className="p-6 bg-[#F2E8D5] border border-[#79533C]/20 text-xs text-[#79533C]">
                  No elections configured yet. The Election Committee can initialize election calendars, nominations, and eligibility snapshots.
                </div>
              ) : (
                elections.map((el) => (
                  <div key={el.id} className="p-5 bg-white border border-[#79533C]/25 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <InlineMeta items={[`Voting: ${el.voting_start} to ${el.voting_end}`, `Snapshot Voters: ${el.eligibleSnapshotCount}`, 'Binding e-Ballot: Locked']} />
                        <h3 className="font-heading text-lg text-[#390B19] mt-1">{el.title}</h3>
                      </div>
                      <StatusLabel status={el.status} />
                    </div>
                    <p className="text-xs text-[#242020]/85">{el.description}</p>
                    {el.snapshotHash && (
                      <div className="text-[11px] font-mono text-[#79533C] bg-[#FAF6EE] p-2 border border-[#79533C]/15 break-all">
                        Immutable Eligibility Snapshot SHA-256: {el.snapshotHash}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {canAdminElections && (
                        <button type="button" onClick={() => handleFreezeSnapshot(el.id)} className="px-3 py-1.5 bg-[#5A1026] text-[#F2E8D5] text-xs">
                          Freeze Voter Eligibility Snapshot
                        </button>
                      )}
                      <button type="button" onClick={() => handleTestSecretBallotGate(el.id)} className="px-3 py-1.5 border border-[#79533C]/40 text-[#390B19] text-xs">
                        Verify Secret-Ballot Safeguard Status
                      </button>
                    </div>

                    {/* Nomination Form */}
                    <form
                      onSubmit={(e) => {
                        setNomElectionId(el.id);
                        handleSubmitNomination(e);
                      }}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3 border-t border-[#79533C]/15"
                    >
                      <input
                        value={nomElectionId === el.id ? nomName : ''}
                        onFocus={() => setNomElectionId(el.id)}
                        onChange={(e) => { setNomElectionId(el.id); setNomName(e.target.value); }}
                        placeholder="Nominee Full Name"
                        className="px-2.5 py-1.5 text-xs bg-[#FAF6EE] border border-[#79533C]/30"
                      />
                      <input value={nomPos} onChange={(e) => setNomPos(e.target.value)} placeholder="Position" className="px-2.5 py-1.5 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
                      <button type="submit" className="px-3 py-1.5 bg-[#76243B] text-[#F2E8D5] text-xs">Submit Nomination</button>
                    </form>

                    {(el.nominations || []).length > 0 && (
                      <div className="space-y-1.5 text-xs">
                        <div className="font-semibold text-[#5A1026]">Nominations ({el.nominations.length})</div>
                        {el.nominations.map((n: any) => (
                          <div key={n.id} className="p-2.5 bg-[#FAF6EE] flex flex-wrap items-center justify-between gap-2">
                            <span><strong>{n.nominee_name}</strong> — {n.position_title}</span>
                            <div className="flex items-center gap-2">
                              <StatusLabel status={n.eligibility_status} />
                              {canAdminElections && n.eligibility_status === 'PENDING' && (
                                <>
                                  <button type="button" onClick={() => handleVerifyNomination(n.id, 'VERIFIED')} className="px-2 py-0.5 bg-[#166534] text-white text-[11px]">Verify</button>
                                  <button type="button" onClick={() => handleVerifyNomination(n.id, 'DISQUALIFIED')} className="px-2 py-0.5 bg-[#991B1B] text-white text-[11px]">Disqualify</button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Protests */}
                    <div className="pt-3 border-t border-[#79533C]/15 flex gap-2">
                      <input value={protestText} onChange={(e) => setProtestText(e.target.value)} placeholder="File formal election protest with factual grounds..." className="flex-1 px-2.5 py-1.5 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
                      <button type="button" onClick={() => handleFileProtest(el.id)} className="px-3 py-1.5 border border-[#991B1B]/40 text-[#991B1B] text-xs">File Protest</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
