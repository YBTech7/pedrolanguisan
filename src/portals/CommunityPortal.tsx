import React, { useEffect, useState } from 'react';
import { HeartHandshake, GraduationCap, CheckCircle2 } from 'lucide-react';
import { apiRequest, formatPhp } from '../lib/api.ts';
import type { AuthUser } from '../shared/types.ts';
import { InlineMeta, StatusLabel } from '../components/BrandElements.tsx';

interface CommunityPortalProps {
  user: AuthUser;
}

const PROGRAM_AREAS = [
  'SCHOLARSHIPS',
  'EDUCATION_ASSISTANCE',
  'YOUTH_LEADERSHIP',
  'CULTURAL_PRESERVATION',
  'COMMUNITY_ASSISTANCE',
  'HUMANITARIAN',
  'NUEVA_ERA_DEVELOPMENT',
  'HERITAGE_RESTORATION',
  'VOLUNTEER_INITIATIVE',
  'INSTITUTIONAL_PARTNERSHIP',
];

export const CommunityPortal: React.FC<CommunityPortalProps> = ({ user }) => {
  const [data, setData] = useState<any>({ programs: [], scholarships: [], volunteers: [], partnerships: [] });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Program Form
  const [pTitle, setPTitle] = useState('');
  const [pArea, setPArea] = useState('NUEVA_ERA_DEVELOPMENT');
  const [pManager, setPManager] = useState('');
  const [pBudget, setPBudget] = useState('0');
  const [pSchedule, setPSchedule] = useState('');
  const [pObjectives, setPObjectives] = useState('');
  const [pDesc, setPDesc] = useState('');

  // Scholarship Form
  const [sYear, setSYear] = useState('2027-2028');
  const [sCode, setSCode] = useState('');
  const [sLevel, setSLevel] = useState('Tertiary / College');
  const [sGrant, setSGrant] = useState('15000');

  // Partnership Form
  const [ptOrg, setPtOrg] = useState('');
  const [ptType, setPtType] = useState('Local Government / Civic');
  const [ptGrant, setPtGrant] = useState('0');
  const [ptScope, setPtScope] = useState('');

  const canManage = user.permissions.includes('community:manage');

  const loadData = async () => {
    setError('');
    try {
      const res = await apiRequest<any>('/community/overview');
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Unable to load community development records.');
    }
  };

  useEffect(() => {
    loadData();
  }, [user.id]);

  const handleCreateProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/community/programs', {
        method: 'POST',
        body: {
          title: pTitle,
          programArea: pArea,
          projectManagerName: pManager,
          budgetAmount: Number(pBudget),
          implementationSchedule: pSchedule,
          objectives: pObjectives,
          description: pDesc,
          status: 'ACTIVE',
          isPublic: true,
        },
      });
      setNotice(`Community program "${pTitle}" established and published.`);
      setPTitle('');
      setPManager('');
      setPObjectives('');
      setPDesc('');
      await loadData();
    } catch (err: any) { setError(err.message); }
  };

  const handleRecordScholarship = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/community/scholarships', {
        method: 'POST',
        body: { academicYear: sYear, scholarCode: sCode, schoolLevel: sLevel, grantAmount: Number(sGrant) },
      });
      setNotice(`Scholarship grant ${sCode} recorded (anonymized code for RA 10173 beneficiary privacy).`);
      setSCode('');
      await loadData();
    } catch (err: any) { setError(err.message); }
  };

  const handleCreatePartnership = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/community/partnerships', {
        method: 'POST',
        body: { organizationName: ptOrg, partnerType: ptType, grantValue: Number(ptGrant), scopeSummary: ptScope, isPublic: true },
      });
      setNotice(`Institutional partnership with ${ptOrg} recorded.`);
      setPtOrg('');
      setPtScope('');
      await loadData();
    } catch (err: any) { setError(err.message); }
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#C6A15B]/45">
        <p className="text-xs tracking-[0.18em] text-[#79533C] uppercase font-medium">Community Development, Scholarships &amp; Partnerships</p>
        <h1 className="font-heading text-2xl text-[#390B19]">Nueva Era Initiatives, Scholarships &amp; Grants</h1>
      </div>

      {error && <div className="p-3 bg-[#991B1B]/10 border border-[#991B1B]/30 text-xs text-[#991B1B]">{error}</div>}
      {notice && (
        <div className="p-3 bg-[#166534]/10 border border-[#166534]/30 text-xs text-[#166534] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}

      {canManage && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleCreateProgram} className="p-5 bg-white border border-[#79533C]/20 space-y-3">
            <h2 className="font-heading text-base text-[#5A1026] flex items-center gap-1.5">
              <HeartHandshake className="w-4 h-4 text-[#C6A15B]" /> Launch Community Program
            </h2>
            <input required value={pTitle} onChange={(e) => setPTitle(e.target.value)} placeholder="Program Title" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <select value={pArea} onChange={(e) => setPArea(e.target.value)} className="w-full px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
              {PROGRAM_AREAS.map((a) => <option key={a} value={a}>{a.replaceAll('_', ' ')}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input value={pManager} onChange={(e) => setPManager(e.target.value)} placeholder="Project Manager" className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <input type="number" min="0" value={pBudget} onChange={(e) => setPBudget(e.target.value)} placeholder="Budget (PHP)" className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30 tabular-nums" />
            </div>
            <input value={pSchedule} onChange={(e) => setPSchedule(e.target.value)} placeholder="Implementation Schedule" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <input required value={pObjectives} onChange={(e) => setPObjectives(e.target.value)} placeholder="Measurable Program Objectives" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <textarea required rows={2} value={pDesc} onChange={(e) => setPDesc(e.target.value)} placeholder="Program Description" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Create Program</button>
          </form>

          <form onSubmit={handleRecordScholarship} className="p-5 bg-white border border-[#79533C]/20 space-y-3">
            <h2 className="font-heading text-base text-[#5A1026] flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-[#C6A15B]" /> Record Scholarship Grant
            </h2>
            <input required value={sYear} onChange={(e) => setSYear(e.target.value)} placeholder="Academic Year" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <input required value={sCode} onChange={(e) => setSCode(e.target.value)} placeholder="Anonymized Scholar Code (e.g. SCH-2027-01)" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <input required value={sLevel} onChange={(e) => setSLevel(e.target.value)} placeholder="School Level" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <input required type="number" min="0" value={sGrant} onChange={(e) => setSGrant(e.target.value)} placeholder="Grant Amount (PHP)" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30 tabular-nums" />
            <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Record Scholarship</button>
          </form>

          <form onSubmit={handleCreatePartnership} className="p-5 bg-white border border-[#79533C]/20 space-y-3">
            <h2 className="font-heading text-base text-[#5A1026]">Register Institutional Partnership</h2>
            <input required value={ptOrg} onChange={(e) => setPtOrg(e.target.value)} placeholder="Partner Organization Name" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <input required value={ptType} onChange={(e) => setPtType(e.target.value)} placeholder="Partner Type (LGU, Academic, NGO)" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <input type="number" min="0" value={ptGrant} onChange={(e) => setPtGrant(e.target.value)} placeholder="Grant / Co-Funding Value (PHP)" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30 tabular-nums" />
            <textarea required rows={3} value={ptScope} onChange={(e) => setPtScope(e.target.value)} placeholder="Partnership Scope & Deliverables" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Record Partnership</button>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h2 className="font-heading text-lg text-[#390B19]">Active Community Programs ({(data.programs || []).length})</h2>
          {(data.programs || []).length === 0 ? (
            <div className="p-5 bg-[#F2E8D5] border border-[#79533C]/20 text-xs text-[#79533C]">No community programs recorded yet.</div>
          ) : (
            (data.programs || []).map((p: any) => (
              <div key={p.id} className="p-5 bg-white border border-[#79533C]/20 space-y-2">
                <div className="flex items-center justify-between">
                  <InlineMeta items={[p.program_area.replaceAll('_', ' '), formatPhp(p.budget_amount)]} />
                  <StatusLabel status={p.status} />
                </div>
                <h3 className="font-heading text-base text-[#390B19]">{p.title}</h3>
                <p className="text-xs text-[#242020]/80">{p.description}</p>
                <div className="text-[11px] text-[#79533C]">Objectives: {p.objectives}</div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <h2 className="font-heading text-lg text-[#390B19]">Scholarships ({(data.scholarships || []).length})</h2>
            <div className="bg-white border border-[#79533C]/20 divide-y divide-[#79533C]/15 text-xs">
              {(data.scholarships || []).length === 0 ? (
                <div className="p-4 text-[#79533C]">No scholarship grants logged yet.</div>
              ) : (
                (data.scholarships || []).map((s: any) => (
                  <div key={s.id} className="p-3.5 flex items-center justify-between">
                    <div>
                      <span className="font-mono font-semibold text-[#5A1026]">{s.scholar_code}</span> · {s.school_level} ({s.academic_year})
                    </div>
                    <span className="font-mono tabular-nums">{formatPhp(s.grant_amount)}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="font-heading text-lg text-[#390B19]">Partnerships &amp; Grants ({(data.partnerships || []).length})</h2>
            <div className="bg-white border border-[#79533C]/20 divide-y divide-[#79533C]/15 text-xs">
              {(data.partnerships || []).length === 0 ? (
                <div className="p-4 text-[#79533C]">No institutional partnerships recorded yet.</div>
              ) : (
                (data.partnerships || []).map((pt: any) => (
                  <div key={pt.id} className="p-3.5 space-y-1">
                    <div className="flex justify-between">
                      <strong className="text-[#390B19]">{pt.organization_name}</strong>
                      <span className="font-mono tabular-nums">{formatPhp(pt.grant_value)}</span>
                    </div>
                    <div className="text-[#79533C]">{pt.partner_type} — {pt.scope_summary}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
