import React, { useEffect, useMemo, useState } from 'react';
import { GitBranch, Archive, Search, ShieldAlert, CheckCircle2, Plus } from 'lucide-react';
import { apiRequest, formatDate } from '../lib/api.ts';
import type { AuthUser } from '../shared/types.ts';
import { InlineMeta, StatusLabel } from '../components/BrandElements.tsx';

interface GenealogyHeritagePortalProps {
  user: AuthUser;
}

export const GenealogyHeritagePortal: React.FC<GenealogyHeritagePortalProps> = ({ user }) => {
  const [tab, setTab] = useState<'tree' | 'contribute' | 'archive'>('tree');
  const [branches, setBranches] = useState<any[]>([]);
  const [ancestors, setAncestors] = useState<any[]>([]);
  const [relationships, setRelationships] = useState<any[]>([]);
  const [sources, setSources] = useState<any[]>([]);
  const [archiveCategories, setArchiveCategories] = useState<any[]>([]);
  const [archiveRecords, setArchiveRecords] = useState<any[]>([]);
  const [selectedAncestorId, setSelectedAncestorId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Branch Form
  const [bName, setBName] = useState('');
  const [bProgenitor, setBProgenitor] = useState('');
  const [bRegion, setBRegion] = useState('Nueva Era, Ilocos Norte');
  const [bDesc, setBDesc] = useState('');

  // Ancestor Form
  const [aName, setAName] = useState('');
  const [aBranch, setABranch] = useState('');
  const [aGen, setAGen] = useState('1');
  const [aLiving, setALiving] = useState(false);
  const [aBirthDate, setABirthDate] = useState('');
  const [aBirthPlace, setABirthPlace] = useState('');
  const [aDeathDate, setADeathDate] = useState('');
  const [aBio, setABio] = useState('');
  const [aVis, setAVis] = useState('MEMBERS_ONLY');

  // Relationship Form
  const [rFrom, setRFrom] = useState('');
  const [rTo, setRTo] = useState('');
  const [rType, setRType] = useState('PARENT_CHILD');
  const [rEvidence, setREvidence] = useState('');

  // Archive Form
  const [hTitle, setHTitle] = useState('');
  const [hType, setHType] = useState('DOCUMENT');
  const [hCat, setHCat] = useState('');
  const [hPeriod, setHPeriod] = useState('');
  const [hCitation, setHCitation] = useState('');
  const [hClass, setHClass] = useState('MEMBERS_ONLY');
  const [hSummary, setHSummary] = useState('');

  const canVerifyGenealogy = user.permissions.includes('genealogy:verify');
  const canPublishArchive = user.permissions.includes('heritage:publish');
  const canContribute = user.permissions.includes('genealogy:contribute') || canVerifyGenealogy;

  const loadAll = async () => {
    setError('');
    try {
      const [gRes, hRes] = await Promise.all([
        apiRequest<any>('/genealogy/tree'),
        apiRequest<any>('/heritage/records'),
      ]);
      setBranches(gRes.branches || []);
      setAncestors(gRes.ancestors || []);
      setRelationships(gRes.relationships || []);
      setSources(gRes.sources || []);
      setArchiveCategories(hRes.categories || []);
      setArchiveRecords(hRes.records || []);
    } catch (err: any) {
      setError(err.message || 'Unable to load genealogy and heritage archive.');
    }
  };

  useEffect(() => {
    loadAll();
  }, [user.id]);

  const filteredAncestors = useMemo(() => {
    return ancestors.filter((a) => {
      const matchesBranch = branchFilter === 'ALL' || a.branch_id === branchFilter;
      const matchesSearch =
        !searchQuery.trim() ||
        String(a.full_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(a.birth_place || '').toLowerCase().includes(searchQuery.toLowerCase());
      return matchesBranch && matchesSearch;
    });
  }, [ancestors, branchFilter, searchQuery]);

  const generations = useMemo(() => {
    const map = new Map<number, any[]>();
    for (const a of filteredAncestors) {
      const gen = Number(a.generation_level) || 1;
      const list = map.get(gen) || [];
      list.push(a);
      map.set(gen, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [filteredAncestors]);

  const selectedAncestor = ancestors.find((a) => a.id === selectedAncestorId) || null;
  const selectedRelations = relationships.filter(
    (r) => r.ancestor_id === selectedAncestorId || r.related_ancestor_id === selectedAncestorId
  );

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/genealogy/branches', {
        method: 'POST',
        body: { name: bName, progenitorName: bProgenitor, regionOrigin: bRegion, description: bDesc },
      });
      setNotice(`Family branch "${bName}" recorded.`);
      setBName('');
      setBProgenitor('');
      setBDesc('');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCreateAncestor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/genealogy/ancestors', {
        method: 'POST',
        body: {
          fullName: aName,
          branchId: aBranch || undefined,
          generationLevel: Number(aGen),
          isLiving: aLiving,
          birthDate: aBirthDate,
          birthPlace: aBirthPlace,
          deathDate: aLiving ? undefined : aDeathDate,
          biography: aBio,
          visibility: aVis,
        },
      });
      setNotice('Profile submitted as UNVERIFIED and UNPUBLISHED pending Heritage Officer curation.');
      setAName('');
      setABirthDate('');
      setABirthPlace('');
      setADeathDate('');
      setABio('');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCreateRelationship = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/genealogy/relationships', {
        method: 'POST',
        body: {
          ancestorId: rFrom,
          relatedAncestorId: rTo,
          relationshipType: rType,
          sourceEvidence: rEvidence,
        },
      });
      setNotice('Family relationship submitted with source evidence for genealogical verification.');
      setREvidence('');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleVerifyAncestor = async (id: string, verificationStatus: string, publish: boolean) => {
    setError('');
    try {
      await apiRequest('/genealogy/verify', {
        method: 'POST',
        body: {
          entityType: 'ANCESTOR',
          entityId: id,
          verificationStatus,
          publish,
          reviewNotes: `Curatorial review by Heritage Officer (${verificationStatus}, published=${publish})`,
        },
      });
      setNotice(`Ancestor verification updated to ${verificationStatus}.`);
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRecordLivingConsent = async (ancestorId: string) => {
    setError('');
    try {
      await apiRequest('/genealogy/consents', {
        method: 'POST',
        body: {
          ancestorId,
          consentGranted: true,
          legalBasis: 'Explicit Informed Consent (Republic Act No. 10173, Sec. 12(a))',
          consentScope: 'Approved display in PPLA internal family genealogy registry',
        },
      });
      setNotice('Documented living-person RA 10173 consent recorded.');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRevokeLivingConsent = async (ancestorId: string) => {
    setError('');
    try {
      await apiRequest(`/genealogy/consents/${ancestorId}/revoke`, {
        method: 'POST',
        body: {
          reason: 'Consent withdrawn per Republic Act No. 10173 data subject rights',
        },
      });
      setNotice('Living-person consent revoked. RA 10173 privacy shielding has been re-applied.');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSubmitArchive = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ accessionNumber: string }>('/heritage/records', {
        method: 'POST',
        body: {
          title: hTitle,
          recordType: hType,
          categoryId: hCat || undefined,
          historicalPeriod: hPeriod,
          sourceCitation: hCitation,
          classification: hClass,
          summary: hSummary,
        },
      });
      setNotice(`Archival record ${res.accessionNumber} logged (unpublished until Heritage Officer review).`);
      setHTitle('');
      setHPeriod('');
      setHCitation('');
      setHSummary('');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCurateArchive = async (id: string, verificationStatus: string, classification: string, publish: boolean) => {
    setError('');
    try {
      await apiRequest(`/heritage/records/${id}/verify`, {
        method: 'POST',
        body: { verificationStatus, classification, publish, changeSummary: `Curated as ${verificationStatus} / ${classification}` },
      });
      setNotice('Archival record curation and version history updated.');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#C6A15B]/45">
        <div>
          <p className="text-xs tracking-[0.18em] text-[#79533C] uppercase font-medium">Platform D · Genealogy &amp; Heritage Archive</p>
          <h1 className="font-heading text-2xl text-[#390B19]">Ancestral Family Tree &amp; Digital Archive</h1>
        </div>
        <div className="flex flex-wrap gap-1 bg-[#F2E8D5] p-1 border border-[#C6A15B]/45 text-xs font-medium">
          {[
            ['tree', 'Interactive Family Tree'],
            ...(canContribute ? [['contribute', 'Branches, Profiles & Links']] : []),
            ['archive', 'Heritage Archive'],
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

      {/* TAB 1: INTERACTIVE MULTI-GENERATIONAL FAMILY TREE */}
      {tab === 'tree' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#79533C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ancestors, descendants, or birthplaces..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#79533C]/30"
              />
            </div>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-[#79533C]/30"
            >
              <option value="ALL">All Family Branches ({ancestors.length})</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>

          {generations.length === 0 ? (
            <div className="p-8 bg-[#F2E8D5] border border-[#C6A15B]/40 space-y-2">
              <h2 className="font-heading text-lg text-[#390B19]">Genealogical Tree Ready for Verified Entries</h2>
              <p className="text-xs text-[#242020]/80 max-w-2xl leading-relaxed">
                Per PPLA institutional integrity policy, no family relationships or ancestors are invented automatically. Heritage Officers and verified members can submit documented ancestral profiles and cited relationships under &ldquo;Branches, Profiles &amp; Links&rdquo;.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-6">
                {generations.map(([gen, membersList]) => (
                  <div key={gen} className="space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="font-display text-xs tracking-widest text-[#C6A15B] font-semibold">
                        GENERATION {gen}
                      </span>
                      <div className="h-px flex-1 bg-[#79533C]/20" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {membersList.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setSelectedAncestorId(a.id)}
                          className={`text-left p-4 border transition-colors ${
                            selectedAncestorId === a.id
                              ? 'bg-[#390B19] text-[#F2E8D5] border-[#C6A15B]'
                              : 'bg-white text-[#242020] border-[#79533C]/25 hover:border-[#C6A15B]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-heading text-sm font-semibold">{a.full_name}</span>
                            {!a.is_published && (
                              <span className="text-[10px] text-[#C6A15B] uppercase">Draft</span>
                            )}
                          </div>
                          <InlineMeta
                            light={selectedAncestorId === a.id}
                            items={[
                              a.branch_name || 'Unassigned Branch',
                              a.birth_date ? `b. ${a.birth_date}` : null,
                              a.is_living ? 'Living' : a.death_date ? `d. ${a.death_date}` : null,
                              a.verification_status,
                            ]}
                            className="mt-1.5"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Ancestor Inspector Panel */}
              <div className="lg:col-span-4 p-5 bg-white border border-[#79533C]/25 space-y-4">
                {!selectedAncestor ? (
                  <div className="text-xs text-[#79533C] py-8 text-center">
                    Select any ancestor or descendant node from the tree to inspect vital citations, relationships, and privacy status.
                  </div>
                ) : (
                  <>
                    <div className="space-y-1 pb-3 border-b border-[#79533C]/15">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-display text-[#79533C]">GEN {selectedAncestor.generation_level}</span>
                        <StatusLabel status={selectedAncestor.verification_status} />
                      </div>
                      <h3 className="font-heading text-lg text-[#390B19]">{selectedAncestor.full_name}</h3>
                      <InlineMeta items={[selectedAncestor.branch_name, selectedAncestor.visibility, selectedAncestor.is_published ? 'Published' : 'Unpublished']} />
                    </div>

                    {selectedAncestor.privacy_shielded && (
                      <div className="p-3 bg-[#F2E8D5] border border-[#C6A15B]/50 text-xs text-[#5A1026] flex items-start gap-2">
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>Living-person personal details shielded under RA 10173 pending documented consent.</span>
                      </div>
                    )}

                    <dl className="text-xs space-y-2">
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#79533C]">Birth</dt>
                        <dd className="text-right">{selectedAncestor.birth_date || '—'} {selectedAncestor.birth_place ? `(${selectedAncestor.birth_place})` : ''}</dd>
                      </div>
                      {!selectedAncestor.is_living && (
                        <div className="flex justify-between gap-2">
                          <dt className="text-[#79533C]">Death</dt>
                          <dd className="text-right">{selectedAncestor.death_date || '—'} {selectedAncestor.death_place ? `(${selectedAncestor.death_place})` : ''}</dd>
                        </div>
                      )}
                    </dl>

                    {selectedAncestor.biography && (
                      <p className="text-xs text-[#242020]/85 leading-relaxed">{selectedAncestor.biography}</p>
                    )}

                    <div className="pt-3 border-t border-[#79533C]/15 space-y-2">
                      <h4 className="text-xs font-semibold text-[#5A1026]">Linked Relationships ({selectedRelations.length})</h4>
                      {selectedRelations.length === 0 ? (
                        <p className="text-xs text-[#79533C]">No linked relationships recorded yet.</p>
                      ) : (
                        selectedRelations.map((rel) => {
                          const otherId = rel.ancestor_id === selectedAncestor.id ? rel.related_ancestor_id : rel.ancestor_id;
                          const other = ancestors.find((x) => x.id === otherId);
                          return (
                            <div key={rel.id} className="p-2.5 bg-[#FAF6EE] border border-[#79533C]/15 text-xs space-y-0.5">
                              <div className="flex justify-between">
                                <span className="font-medium">{other?.full_name || 'Related Record'}</span>
                                <span className="text-[#79533C]">{rel.relationship_type.replaceAll('_', ' ')}</span>
                              </div>
                              <div className="text-[11px] text-[#79533C]">
                                Evidence: {rel.source_evidence} · {rel.verification_status}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {canVerifyGenealogy && (
                      <div className="pt-3 border-t border-[#79533C]/15 space-y-2">
                        <div className="text-[11px] font-semibold text-[#5A1026]">Heritage Officer Curation</div>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={() => handleVerifyAncestor(selectedAncestor.id, 'DOCUMENTED', true)} className="px-2.5 py-1.5 bg-[#166534] text-white text-[11px]">Verify Documented &amp; Publish</button>
                          <button type="button" onClick={() => handleVerifyAncestor(selectedAncestor.id, 'FAMILY TESTIMONY', true)} className="px-2.5 py-1.5 bg-[#79533C] text-white text-[11px]">Family Testimony</button>
                          <button type="button" onClick={() => handleVerifyAncestor(selectedAncestor.id, 'DISPUTED', false)} className="px-2.5 py-1.5 bg-[#991B1B] text-white text-[11px]">Mark Disputed</button>
                        </div>
                        {Boolean(selectedAncestor.is_living) && (
                          <div className="grid grid-cols-1 gap-1.5">
                            <button type="button" onClick={() => handleRecordLivingConsent(selectedAncestor.id)} className="w-full py-1.5 border border-[#5A1026] text-[#5A1026] text-[11px] font-medium">
                              Record RA 10173 Living-Person Consent
                            </button>
                            <button type="button" onClick={() => handleRevokeLivingConsent(selectedAncestor.id)} className="w-full py-1.5 border border-[#991B1B]/50 text-[#991B1B] text-[11px] font-medium hover:bg-[#991B1B]/5">
                              Revoke Consent &amp; Re-Shield Profile
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BRANCHES, ANCESTOR PROFILES & RELATIONSHIPS */}
      {tab === 'contribute' && canContribute && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {canVerifyGenealogy && (
            <form onSubmit={handleCreateBranch} className="p-5 bg-white border border-[#79533C]/20 space-y-3">
              <h2 className="font-heading text-base text-[#5A1026] flex items-center gap-1.5">
                <GitBranch className="w-4 h-4 text-[#C6A15B]" /> Register Family Branch
              </h2>
              <input required value={bName} onChange={(e) => setBName(e.target.value)} placeholder="Branch Name" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <input value={bProgenitor} onChange={(e) => setBProgenitor(e.target.value)} placeholder="Branch Progenitor (documented)" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <input value={bRegion} onChange={(e) => setBRegion(e.target.value)} placeholder="Municipality / Region of Origin" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <textarea rows={2} value={bDesc} onChange={(e) => setBDesc(e.target.value)} placeholder="Historical branch notes" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Create Family Branch</button>
            </form>
          )}

          <form onSubmit={handleCreateAncestor} className="p-5 bg-white border border-[#79533C]/20 space-y-3">
            <h2 className="font-heading text-base text-[#5A1026] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#C6A15B]" /> Submit Ancestor / Descendant
            </h2>
            <input required value={aName} onChange={(e) => setAName(e.target.value)} placeholder="Full Name" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <div className="grid grid-cols-2 gap-2">
              <select value={aBranch} onChange={(e) => setABranch(e.target.value)} className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
                <option value="">Select branch</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <input type="number" min="1" max="20" value={aGen} onChange={(e) => setAGen(e.target.value)} placeholder="Generation #" className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input value={aBirthDate} onChange={(e) => setABirthDate(e.target.value)} placeholder="Birth Date / Year" className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <input value={aBirthPlace} onChange={(e) => setABirthPlace(e.target.value)} placeholder="Birthplace" className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            </div>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={aLiving} onChange={(e) => setALiving(e.target.checked)} className="accent-[#5A1026]" />
              <span>Living Individual (activates RA 10173 privacy shield)</span>
            </label>
            {!aLiving && (
              <input value={aDeathDate} onChange={(e) => setADeathDate(e.target.value)} placeholder="Death Date / Year (if applicable)" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            )}
            <select value={aVis} onChange={(e) => setAVis(e.target.value)} className="w-full px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
              <option value="PRIVATE">Private Archive</option>
              <option value="MEMBERS_ONLY">Members Only</option>
              <option value="PUBLIC">Public (Deceased Only)</option>
            </select>
            <textarea rows={2} value={aBio} onChange={(e) => setABio(e.target.value)} placeholder="Historical biography & citations" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Submit for Heritage Review</button>
          </form>

          <form onSubmit={handleCreateRelationship} className="p-5 bg-white border border-[#79533C]/20 space-y-3">
            <h2 className="font-heading text-base text-[#5A1026]">Link Family Relationship</h2>
            <select required value={rFrom} onChange={(e) => setRFrom(e.target.value)} className="w-full px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
              <option value="">Select First Individual</option>
              {ancestors.map((a) => <option key={a.id} value={a.id}>{a.full_name} (Gen {a.generation_level})</option>)}
            </select>
            <select value={rType} onChange={(e) => setRType(e.target.value)} className="w-full px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
              <option value="PARENT_CHILD">Parent &amp; Child</option>
              <option value="SPOUSE">Spouse</option>
              <option value="SIBLING">Sibling</option>
              <option value="ADOPTIVE">Adoptive (Documented)</option>
              <option value="OTHER_APPROVED">Other Approved Relationship</option>
            </select>
            <select required value={rTo} onChange={(e) => setRTo(e.target.value)} className="w-full px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
              <option value="">Select Related Individual</option>
              {ancestors.map((a) => <option key={a.id} value={a.id}>{a.full_name} (Gen {a.generation_level})</option>)}
            </select>
            <textarea required rows={3} value={rEvidence} onChange={(e) => setREvidence(e.target.value)} placeholder="Source evidence / civil registry or baptismal citation" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Record Relationship Claim</button>
          </form>
        </div>
      )}

      {/* TAB 3: HERITAGE ARCHIVE */}
      {tab === 'archive' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSubmitArchive} className="lg:col-span-4 p-5 bg-white border border-[#79533C]/20 space-y-3">
            <h2 className="font-heading text-base text-[#5A1026] flex items-center gap-1.5">
              <Archive className="w-4 h-4 text-[#C6A15B]" /> Submit Archival Record
            </h2>
            <p className="text-[11px] text-[#79533C]">Uploaded records are never auto-published and require Heritage Officer curation.</p>
            <input required value={hTitle} onChange={(e) => setHTitle(e.target.value)} placeholder="Document / Photograph / Oral History Title" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <div className="grid grid-cols-2 gap-2">
              <select value={hType} onChange={(e) => setHType(e.target.value)} className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
                <option value="DOCUMENT">Historical Document</option>
                <option value="PHOTOGRAPH">Historical Photograph</option>
                <option value="ORAL_HISTORY">Oral History Recording</option>
                <option value="MAP">Historical Map</option>
                <option value="ARTIFACT">Cultural Artifact</option>
              </select>
              <select value={hCat} onChange={(e) => setHCat(e.target.value)} className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
                <option value="">Category</option>
                {archiveCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input value={hPeriod} onChange={(e) => setHPeriod(e.target.value)} placeholder="Historical Period / Year" className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <select value={hClass} onChange={(e) => setHClass(e.target.value)} className="px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
                <option value="CONFIDENTIAL">Confidential</option>
                <option value="MEMBERS_ONLY">Members Only</option>
                <option value="PUBLIC">Public (After Curation)</option>
              </select>
            </div>
            <input value={hCitation} onChange={(e) => setHCitation(e.target.value)} placeholder="Archival Reference / Source Citation" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <textarea required rows={3} value={hSummary} onChange={(e) => setHSummary(e.target.value)} placeholder="Archival summary, provenance, or transcript excerpt" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <button type="submit" className="w-full py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Log Archival Submission</button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {archiveRecords.length === 0 ? (
              <div className="p-6 bg-[#F2E8D5] border border-[#79533C]/20 text-xs text-[#79533C]">
                No archival records visible at your current access level yet.
              </div>
            ) : (
              archiveRecords.map((rec) => (
                <div key={rec.id} className="p-5 bg-white border border-[#79533C]/20 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <InlineMeta items={[rec.accession_number, rec.record_type.replaceAll('_', ' '), rec.classification, rec.is_published ? 'Published' : 'Unpublished Draft']} />
                      <h3 className="font-heading text-base text-[#390B19] mt-1">{rec.title}</h3>
                    </div>
                    <StatusLabel status={rec.verification_status} />
                  </div>
                  <p className="text-xs text-[#242020]/85 leading-relaxed">{rec.summary}</p>
                  <InlineMeta items={[rec.historical_period ? `Period: ${rec.historical_period}` : null, rec.source_citation ? `Citation: ${rec.source_citation}` : null, `Versions: ${(rec.versions || []).length}`, formatDate(rec.created_at)]} />
                  {canPublishArchive && (
                    <div className="pt-2 border-t border-[#79533C]/15 flex flex-wrap gap-2">
                      <button type="button" onClick={() => handleCurateArchive(rec.id, 'DOCUMENTED', 'PUBLIC', true)} className="px-2.5 py-1 bg-[#166534] text-white text-[11px]">Verify &amp; Publish Public</button>
                      <button type="button" onClick={() => handleCurateArchive(rec.id, 'DOCUMENTED', 'MEMBERS_ONLY', true)} className="px-2.5 py-1 bg-[#5A1026] text-white text-[11px]">Publish Members Only</button>
                      <button type="button" onClick={() => handleCurateArchive(rec.id, 'UNVERIFIED', 'CONFIDENTIAL', false)} className="px-2.5 py-1 border border-[#79533C]/40 text-[#390B19] text-[11px]">Keep Confidential</button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
