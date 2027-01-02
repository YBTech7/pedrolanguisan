import React, { useState } from 'react';
import { ArrowRight, Mail, MapPin, Phone, Shield } from 'lucide-react';
import { PPLA_ASSETS, PPLA_MOTTO } from '../lib/assets.ts';
import { apiRequest, formatDate } from '../lib/api.ts';
import type { AuthUser, InstitutionalSettings, MembershipCategory } from '../shared/types.ts';
import {
  HeritageImage,
  InlineMeta,
  PplaEmblem,
  StatusLabel,
} from '../components/BrandElements.tsx';
import {
  AncestralIdentitySection,
  AncestralSymbols,
  GenerationalLegacySection,
  HeritageGallery,
  HeritageHero,
  InstitutionalPlatforms,
  PedroLanguisanBiography,
} from '../components/heritage/AboutHeritageSections.tsx';
import {
  AncestralHomeGallery,
  AnimatedMountainBackground,
  CulturalActivityGallery,
  CulturalCelebrationShowcase,
  CulturalImageCard,
  DrumAnimation,
  GoldOrnamentalDivider,
  GongAnimation,
  HeritagePageBanner,
  HeritageTimeline,
  InstitutionalSectionHeader,
  PPLAFooter,
  PPLAHeader,
  TribalPatternBackground,
  TribalWeaveBorder,
  WeavingAnimation,
} from '../components/heritage/HeritageDesignSystem.tsx';
import { VisionMissionPage } from '../components/heritage/VisionMissionPage.tsx';
import { FoundingHistoryPage } from '../components/heritage/FoundingHistoryPage.tsx';

export type PublicPageId =
  | 'home'
  | 'about'
  | 'vision-mission'
  | 'founding-history'
  | 'pedro-perlas-languisan'
  | 'family-heritage'
  | 'leadership'
  | 'board'
  | 'committees'
  | 'programs'
  | 'education-youth'
  | 'cultural-preservation'
  | 'community-development'
  | 'news'
  | 'events'
  | 'partnerships'
  | 'membership-info'
  | 'membership-apply'
  | 'contact'
  | 'privacy'
  | 'terms';

export interface PublicData {
  settings: Partial<InstitutionalSettings>;
  announcements: any[];
  committees: any[];
  trustees: any[];
  programs: any[];
  partnerships: any[];
  branches: any[];
  publicStats: {
    publishedPublicAncestors: number;
    publishedPublicArchiveItems: number;
    activeCommittees: number;
    publicPrograms: number;
    activeTrustees: number;
  };
}

interface PublicSiteProps {
  page: PublicPageId;
  onNavigate: (page: PublicPageId) => void;
  publicData: PublicData | null;
  user: AuthUser | null;
  onOpenAuth: (mode?: 'login' | 'register' | 'bootstrap') => void;
  onEnterPortal: (section?: string) => void;
  onRefreshPublic: () => void;
}

const SECTION_SUBNAVS: Record<string, Array<{ id: PublicPageId; label: string }>> = {
  heritage: [
    { id: 'about', label: 'About PPLA' },
    { id: 'vision-mission', label: 'Vision & Mission' },
    { id: 'founding-history', label: 'Founding History' },
    { id: 'pedro-perlas-languisan', label: 'Hon. Pedro Perlas Languisan' },
    { id: 'family-heritage', label: 'Family Heritage' },
  ],
  governance: [
    { id: 'leadership', label: 'Institutional Leadership' },
    { id: 'board', label: 'Board of Trustees' },
    { id: 'committees', label: 'Standing Committees' },
  ],
  programs: [
    { id: 'programs', label: 'All Programs' },
    { id: 'education-youth', label: 'Education & Youth' },
    { id: 'cultural-preservation', label: 'Cultural Preservation' },
    { id: 'community-development', label: 'Community Development' },
    { id: 'partnerships', label: 'Partnerships' },
  ],
  updates: [
    { id: 'news', label: 'News & Publications' },
    { id: 'events', label: 'Events & Announcements' },
  ],
  membership: [
    { id: 'membership-info', label: 'Membership Information' },
    { id: 'membership-apply', label: 'Membership Application' },
    { id: 'contact', label: 'Contact Secretariat' },
  ],
};

const MEMBERSHIP_STAGES = [
  { step: '01', label: 'Submitted' },
  { step: '02', label: 'Identity Check' },
  { step: '03', label: 'Lineage Review' },
  { step: '04', label: 'Committee Review' },
  { step: '05', label: 'Board Decision' },
  { step: '06', label: 'Written Notice' },
  { step: '07', label: 'Digital ID Issued' },
  { step: '08', label: 'Active Member' },
] as const;

function getActiveGroup(page: PublicPageId): string | null {
  for (const [group, items] of Object.entries(SECTION_SUBNAVS)) {
    if (items.some((i) => i.id === page)) return group;
  }
  return null;
}

export const PublicSite: React.FC<PublicSiteProps> = ({
  page,
  onNavigate,
  publicData,
  user,
  onOpenAuth,
  onEnterPortal,
  onRefreshPublic,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Contact form state
  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cSubject, setCSubject] = useState('');
  const [cMessage, setCMessage] = useState('');
  const [cPrivacy, setCPrivacy] = useState(false);
  const [cStatus, setCStatus] = useState('');
  const [cError, setCError] = useState('');

  // Public membership application form state
  const [appCategory, setAppCategory] = useState<MembershipCategory>('REGULAR');
  const [appBranchId, setAppBranchId] = useState('');
  const [appBranchDeclared, setAppBranchDeclared] = useState('');
  const [appDeclaration, setAppDeclaration] = useState('');
  const [appIdType, setAppIdType] = useState('Philippine National ID (PhilSys)');
  const [appIdRef, setAppIdRef] = useState('');
  const [appConsent, setAppConsent] = useState(false);
  const [appMsg, setAppMsg] = useState('');
  const [appErr, setAppErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const settings = publicData?.settings || {};
  const activeGroup = getActiveGroup(page);
  const isIncorporated = settings.incorporation_status === 'INCORPORATED_VERIFIED';

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCError('');
    setCStatus('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/public/contact', {
        method: 'POST',
        body: {
          senderName: cName,
          senderEmail: cEmail,
          subject: cSubject,
          message: cMessage,
          privacyAcknowledged: cPrivacy,
        },
      });
      setCStatus(res.message);
      setCName('');
      setCEmail('');
      setCSubject('');
      setCMessage('');
      setCPrivacy(false);
    } catch (err: any) {
      setCError(err.message || 'Unable to submit inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplicationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAppErr('');
    setAppMsg('');
    if (!user) {
      onOpenAuth('register');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/membership/applications', {
        method: 'POST',
        body: {
          category: appCategory,
          branchId: appBranchId || undefined,
          branchDeclared: appBranchDeclared || undefined,
          familyRelationshipDeclaration: appDeclaration,
          identityDocumentType: appIdType,
          identityReferenceCode: appIdRef,
          privacyConsentAccepted: appConsent,
        },
      });
      setAppMsg(
        'Your membership application has been submitted and recorded in the institutional registry. You may now track verification and upload supporting documents inside the Member Portal.'
      );
      setAppDeclaration('');
      setAppIdRef('');
      onRefreshPublic();
    } catch (err: any) {
      setAppErr(err.message || 'Unable to submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  const navTo = (target: PublicPageId) => {
    onNavigate(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6EE] text-[#242020]">
      {/* GLOBAL PPLA ANCESTRAL HERITAGE HEADER */}
      <PPLAHeader
        page={page}
        activeGroup={activeGroup}
        sectionSubnavs={SECTION_SUBNAVS}
        user={user}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        onNavigate={navTo}
        onOpenAuth={onOpenAuth}
        onEnterPortal={onEnterPortal}
      />

      {/* MAIN CONTENT — ALL 21 INSTITUTIONAL ROUTES */}
      <main className="flex-1">
        {/* ======================== 1. HOMEPAGE ======================== */}
        {page === 'home' && (
          <div>
            {/* HERO — Ancestral Mountains, Official Emblem, Motto, Dual CTAs */}
            <section className="relative bg-[#390B19] text-[#F2E8D5] overflow-hidden">
              <AnimatedMountainBackground
                imageSrc={PPLA_ASSETS.nuevaEraMountains}
                imageAlt="Ancestral mountain ranges of Nueva Era, Ilocos Norte at golden sunrise"
                scrimTone="hero"
              />
              <TribalPatternBackground variant="gold" position="background" />

              <div className="relative max-w-6xl mx-auto px-6 py-16 md:py-24 lg:py-28">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  <div className="lg:col-span-8 space-y-6">
                    <p className="text-xs tracking-[0.22em] text-[#DFC389] font-medium">
                      OFFICIAL DIGITAL INSTITUTION · NUEVA ERA &amp; GLOBAL DESCENDANTS
                    </p>
                    <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.4rem] leading-[1.12] text-[#F2E8D5]">
                      Pedro Perlas Languisan Association
                    </h1>
                    <p className="font-formal italic text-xl sm:text-2xl text-[#DFC389] leading-relaxed max-w-2xl">
                      &ldquo;{PPLA_MOTTO.line1} {PPLA_MOTTO.line2} {PPLA_MOTTO.line3}&rdquo;
                    </p>
                    <p className="text-sm sm:text-base text-[#F2E8D5]/88 leading-relaxed max-w-2xl">
                      A permanent ancestral heritage and democratic family institution dedicated to safeguarding multi-generational lineage, preserving cultural identity, advancing education and youth leadership, and strengthening community development.
                    </p>
                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      <button
                        type="button"
                        onClick={() => navTo('about')}
                        className="px-6 py-3 bg-[#C6A15B] hover:bg-[#DFC389] text-[#390B19] text-sm font-semibold tracking-wide transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                      >
                        Explore Our Heritage
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navTo('membership-apply')}
                        className="px-6 py-3 border border-[#C6A15B]/75 hover:bg-[#C6A15B]/15 text-[#F2E8D5] text-sm font-medium tracking-wide transition-colors whitespace-nowrap"
                      >
                        Become a Member
                      </button>
                    </div>
                  </div>
                  <div className="lg:col-span-4 flex flex-col items-center lg:items-end">
                    <div className="relative flex items-center justify-center">
                      <PplaEmblem size="hero" surface="dark" priority variant="hero" />
                    </div>
                    <p className="mt-4 text-xs font-display tracking-[0.2em] text-[#DFC389] text-center lg:text-right">
                      OFFICIAL INSTITUTIONAL SEAL
                    </p>
                  </div>
                </div>
              </div>

              {/* Live Public Registry Strip (Zero Fabricated Numbers — Real SQL Counts) */}
              <div className="relative border-t border-[#C6A15B]/35 bg-[#390B19]/92">
                <div className="max-w-6xl mx-auto px-6 py-5 grid grid-cols-2 md:grid-cols-4 gap-6">
                  <div>
                    <div className="font-display text-2xl text-[#C6A15B] tabular-nums">
                      {publicData?.publicStats.activeCommittees ?? 9}
                    </div>
                    <div className="text-xs text-[#F2E8D5]/80 mt-0.5">Standing Committees</div>
                  </div>
                  <div>
                    <div className="font-display text-2xl text-[#C6A15B] tabular-nums">
                      {publicData?.publicStats.activeTrustees ?? 0} / 9
                    </div>
                    <div className="text-xs text-[#F2E8D5]/80 mt-0.5">Board of Trustees Configured</div>
                  </div>
                  <div>
                    <div className="font-display text-2xl text-[#C6A15B] tabular-nums">
                      {publicData?.publicStats.publishedPublicAncestors ?? 0}
                    </div>
                    <div className="text-xs text-[#F2E8D5]/80 mt-0.5">Published Public Ancestor Profiles</div>
                  </div>
                  <div>
                    <div className="font-display text-2xl text-[#C6A15B] tabular-nums">
                      {publicData?.publicStats.publishedPublicArchiveItems ?? 0}
                    </div>
                    <div className="text-xs text-[#F2E8D5]/80 mt-0.5">Published Heritage Archive Records</div>
                  </div>
                </div>
              </div>
            </section>

            {/* OUR ANCESTRAL HERITAGE & FAMILY LEGACY */}
            <section className="max-w-6xl mx-auto px-6 py-16 md:py-24">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                  <p className="text-xs tracking-[0.2em] text-[#79533C] font-medium">OUR ANCESTRAL HERITAGE</p>
                  <h2 className="font-display text-2xl md:text-3xl text-[#390B19] leading-snug">
                    Rooted in the Mountains, Woven in Shared Memory
                  </h2>
                  <p className="text-sm md:text-base text-[#242020]/85 leading-relaxed">
                    The Pedro Perlas Languisan Association unites descendants across generations through verifiable genealogical preservation, respectful cultural documentation, and accountable institutional stewardship. Every motif in our official emblem—Mount Simminublan, the sun and stars, traditional hunting spear and wide hunting net, faithful native hunting dog, surrounding forest and mountain vegetation, traditional gong and wooden beater, drum, woven tribal cloth, and ancestral homes—embodies enduring continuity between ancestors and future generations.
                  </p>
                  <div className="flex flex-wrap gap-6 pt-2 text-sm font-semibold text-[#5A1026]">
                    <button type="button" onClick={() => navTo('pedro-perlas-languisan')} className="hover:underline inline-flex items-center gap-1.5">
                      Hon. Pedro Perlas Languisan <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => navTo('vision-mission')} className="hover:underline inline-flex items-center gap-1.5">
                      Vision &amp; Core Values <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => navTo('founding-history')} className="hover:underline inline-flex items-center gap-1.5">
                      Founding History <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="lg:col-span-6">
                  <HeritageImage
                    src={PPLA_ASSETS.ancestralHomes}
                    alt="Traditional Northern Philippine ancestral timber homes nestled in terraced mountain foothills"
                    caption="Ancestral Homes — Symbol of Family Continuity and Community"
                    aspectClass="aspect-[4/3] lg:h-full"
                  />
                </div>
              </div>

              <GoldOrnamentalDivider className="my-16" />

              {/* OUR MISSION, VISION & FIVE INSTITUTIONAL PILLARS */}
              <div className="space-y-10">
                <InstitutionalSectionHeader
                  kicker="OUR MISSION AND VISION"
                  title="Five Pillars of the PPLA Institutional Charter"
                  action={
                    <button
                      type="button"
                      onClick={() => navTo('vision-mission')}
                      className="text-xs font-semibold text-[#5A1026] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      Read Full Vision &amp; Values <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  }
                />
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6">
                  {[
                    { title: 'Ancestral Heritage', text: 'Documenting verified multi-generational lineage with archival integrity and living-person privacy.' },
                    { title: 'Family Unity', text: 'Connecting branches across Nueva Era and the global diaspora through transparent membership.' },
                    { title: 'Cultural Preservation', text: 'Safeguarding oral histories, woven traditions, music, and historical photographs.' },
                    { title: 'Community Development', text: 'Advancing scholarships, youth leadership, humanitarian aid, and local partnerships.' },
                    { title: 'Generational Legacy', text: 'Building democratic, auditable governance designed to endure for future generations.' },
                  ].map((pillar, i) => (
                    <div key={pillar.title} className="p-5 bg-white border border-[#C6A15B]/40 border-t-2 border-t-[#5A1026] space-y-2">
                      <span className="text-xs font-display text-[#C6A15B] font-semibold tabular-nums">0{i + 1}</span>
                      <h3 className="font-heading text-base text-[#5A1026]">{pillar.title}</h3>
                      <p className="text-xs leading-relaxed text-[#242020]/80">{pillar.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <TribalWeaveBorder variant="gold" />

            {/* CULTURAL PRESERVATION, EDUCATION & GOVERNANCE SHOWCASE */}
            <section className="bg-[#F2E8D5] py-16 md:py-24">
              <div className="max-w-6xl mx-auto px-6 space-y-12">
                <InstitutionalSectionHeader
                  kicker="INSTITUTIONAL STEWARDSHIP"
                  title="Culture, Youth Formation, and Democratic Governance"
                  action={
                    <button
                      type="button"
                      onClick={() => navTo('programs')}
                      className="text-sm font-medium text-[#5A1026] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      View Programs &amp; Initiatives <ArrowRight className="w-4 h-4" />
                    </button>
                  }
                />

                <CulturalActivityGallery
                  onNavigateCultural={() => navTo('cultural-preservation')}
                  onNavigateEducation={() => navTo('education-youth')}
                  onNavigateGovernance={() => navTo('board')}
                />
              </div>
            </section>

            {/* LATEST ANNOUNCEMENTS & UPCOMING EVENTS (Live Database Queries Only) */}
            <section className="max-w-6xl mx-auto px-6 py-16 md:py-24">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                <div>
                  <div className="flex items-baseline justify-between mb-6 pb-3 border-b border-[#C6A15B]/50">
                    <h2 className="font-heading text-xl text-[#390B19]">Latest Announcements &amp; News</h2>
                    <button type="button" onClick={() => navTo('news')} className="text-xs font-semibold text-[#5A1026] hover:underline">
                      All Publications
                    </button>
                  </div>
                  {(publicData?.announcements || []).filter((a) => a.category !== 'EVENT').length === 0 ? (
                    <div className="p-6 bg-[#F2E8D5]/70 border border-[#C6A15B]/40 text-sm text-[#79533C]">
                      No public announcements have been published by the Secretariat yet. Authorized officers can publish announcements via the Executive Administration portal.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#79533C]/15">
                      {(publicData?.announcements || [])
                        .filter((a) => a.category !== 'EVENT')
                        .slice(0, 4)
                        .map((item) => (
                          <div key={item.id} className="py-4 space-y-1.5">
                            <InlineMeta items={[item.category, formatDate(item.published_at || item.created_at)]} />
                            <h3 className="font-heading text-base text-[#242020]">{item.title}</h3>
                            <p className="text-xs text-[#242020]/75 leading-relaxed">{item.summary}</p>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-baseline justify-between mb-6 pb-3 border-b border-[#C6A15B]/50">
                    <h2 className="font-heading text-xl text-[#390B19]">Upcoming Events &amp; Assemblies</h2>
                    <button type="button" onClick={() => navTo('events')} className="text-xs font-semibold text-[#5A1026] hover:underline">
                      Full Calendar
                    </button>
                  </div>
                  {(publicData?.announcements || []).filter((a) => a.category === 'EVENT').length === 0 ? (
                    <div className="p-6 bg-[#F2E8D5]/70 border border-[#C6A15B]/40 text-sm text-[#79533C]">
                      No upcoming public events are currently scheduled in the official calendar. Check back or sign in to view General Assembly notices.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#79533C]/15">
                      {(publicData?.announcements || [])
                        .filter((a) => a.category === 'EVENT')
                        .slice(0, 4)
                        .map((ev) => (
                          <div key={ev.id} className="py-4 space-y-1.5">
                            <InlineMeta items={[formatDate(ev.event_date), ev.event_location || 'Location TBA']} />
                            <h3 className="font-heading text-base text-[#242020]">{ev.title}</h3>
                            <p className="text-xs text-[#242020]/75 leading-relaxed">{ev.summary}</p>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* SIX-STAGE GENERATIONAL LEGACY & MEMBERSHIP INVITATION */}
            <GenerationalLegacySection
              onBecomeMember={() => navTo('membership-apply')}
              onExplorePrograms={() => navTo('programs')}
              onExploreYouth={() => navTo('education-youth')}
            />
          </div>
        )}

        {/* ======================== 2. ABOUT PPLA ======================== */}
        {page === 'about' && (
          <div>
            <HeritageHero
              incorporationStatus={settings.incorporation_status}
              onExploreHeritage={() => {
                const el = document.getElementById('cultural-heritage-gallery');
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth' });
                } else {
                  navTo('family-heritage');
                }
              }}
              onDiscoverHistory={() => navTo('founding-history')}
              onBecomeMember={() => navTo('membership-apply')}
            />
            <AncestralIdentitySection settings={settings} onNavigate={navTo} />
            <HeritageGallery />
            <AncestralSymbols />
            <PedroLanguisanBiography onOpenDetailedBio={() => navTo('pedro-perlas-languisan')} />
            <InstitutionalPlatforms
              user={user}
              onNavigate={navTo}
              onEnterPortal={onEnterPortal}
              onOpenAuth={onOpenAuth}
            />
            <GenerationalLegacySection
              onBecomeMember={() => navTo('membership-apply')}
              onExplorePrograms={() => navTo('programs')}
              onExploreYouth={() => navTo('education-youth')}
            />
          </div>
        )}

        {/* ======================== 3. VISION, MISSION & CORE VALUES ======================== */}
        {page === 'vision-mission' && (
          <VisionMissionPage
            incorporationStatus={settings.incorporation_status}
            onNavigate={navTo}
          />
        )}

        {/* ======================== 4. FOUNDING HISTORY ======================== */}
        {page === 'founding-history' && (
          <FoundingHistoryPage
            settings={settings}
            publicStats={publicData?.publicStats}
            user={user}
            onNavigate={navTo}
            onOpenAuth={onOpenAuth}
            onEnterPortal={onEnterPortal}
          />
        )}

        {/* ======================== 5. HON. PEDRO PERLAS LANGUISAN ======================== */}
        {page === 'pedro-perlas-languisan' && (
          <div>
            <HeritagePageBanner
              kicker="ANCESTRAL PROGENITOR & TRIBUTE"
              title="Hon. Pedro Perlas Languisan"
              subtitle="Hon. Pedro Languisan · Municipal President of Nueva Era, Ilocos Norte (1922–1925) — Preserving documented civic service and enduring family legacy."
              backgroundImage={PPLA_ASSETS.nuevaEraMountains}
              backgroundAlt="Misty mountain peaks of Nueva Era, Ilocos Norte honoring Hon. Pedro Languisan"
              metaItems={['Municipal President (1922–1925)', 'Nueva Era, Ilocos Norte', 'Zero Fabricated Facts']}
            />

            <div className="max-w-6xl mx-auto px-6 py-16 space-y-14">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                <div className="lg:col-span-5 relative p-8 bg-[#390B19] text-[#F2E8D5] border border-[#C6A15B]/55 text-center space-y-5 overflow-hidden">
                  <TribalPatternBackground variant="gold" position="background" />
                  <div className="relative flex flex-col items-center space-y-4">
                    <PplaEmblem size="xl" surface="dark" variant="hero" />
                    <h2 className="font-display text-xl text-[#DFC389]">Hon. Pedro Perlas Languisan</h2>
                    <p className="text-xs tracking-[0.18em] text-[#C6A15B]">
                      MUNICIPAL PRESIDENT OF NUEVA ERA, ILOCOS NORTE · 1922–1925
                    </p>
                    <p className="font-formal italic text-base text-[#F2E8D5]/90">
                      &ldquo;{PPLA_MOTTO.full}&rdquo;
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-7 space-y-6 text-sm md:text-base leading-relaxed">
                  <p className="text-xs tracking-[0.2em] text-[#79533C] font-semibold">
                    VERIFIED BIOGRAPHICAL ARCHIVE
                  </p>
                  <h3 className="font-display text-2xl sm:text-3xl text-[#390B19]">
                    Honoring Documented Civic Leadership
                  </h3>
                  <p className="text-[#242020]/85">
                    This dedicated institutional biography honors Hon. Pedro Perlas Languisan—remembered as Municipal President of Nueva Era, Ilocos Norte from 1922 to 1925—whose name and ancestral heritage unite the family branches of the Association.
                  </p>

                  <HeritageTimeline
                    milestones={[
                      {
                        era: '1922–1925',
                        title: 'Municipal President of Nueva Era, Ilocos Norte',
                        summary:
                          'Historical service period recorded in the PPLA Founding Charter (dated January 1, 2027) honoring civic leadership in Nueva Era, Ilocos Norte; primary-source municipal and archival verification remains outstanding.',
                        sourceNote: 'Recorded in Founding Charter · Primary-Source Verification Outstanding',
                      },
                      {
                        era: 'ONGOING ARCHIVE',
                        title: 'Curated Biographical Manuscripts & Family Testimony',
                        summary:
                          'To uphold strict historical accuracy, no invented portraits or undocumented biographical details are fabricated here. Additional vital citations, photographs, and verified biographical manuscripts are curated exclusively by the Heritage & Archives Committee.',
                        sourceNote: 'Archival Accuracy Standard',
                      },
                    ]}
                  />

                  <div className="p-6 bg-[#F2E8D5] border border-[#C6A15B]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-heading text-sm font-semibold text-[#5A1026]">
                        Contribute Verified Historical Citations
                      </p>
                      <p className="text-xs text-[#242020]/80">
                        Sign in to submit documented photographs, civil registry excerpts, or family manuscripts for Heritage Committee review.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => (user ? onEnterPortal('genealogy') : onOpenAuth('login'))}
                      className="px-4 py-2.5 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                    >
                      Open Heritage Archive →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======================== 6. FAMILY HERITAGE ======================== */}
        {page === 'family-heritage' && (
          <div>
            <HeritagePageBanner
              kicker="GENEALOGY & LINEAGE"
              title="Family Heritage &amp; Ancestral Branches"
              subtitle="Documented family branches, archival preservation standards, and privacy-protected multi-generational lineage."
              backgroundImage={PPLA_ASSETS.valleyTerraceSunrise}
              backgroundAlt="Terraced mountain valleys and rural ancestral homesteads at sunrise"
              metaItems={['Source-Cited Genealogy', 'RA 10173 Living-Person Shield']}
            />

            <div className="max-w-6xl mx-auto px-6 py-16 space-y-14">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-7 space-y-5">
                  <p className="text-xs tracking-[0.2em] text-[#79533C] font-semibold">
                    ARCHIVAL GENEALOGY STANDARD
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl text-[#390B19]">
                    Multi-Generational Genealogy with Archival Rigor
                  </h2>
                  <p className="text-sm sm:text-base text-[#242020]/85 leading-relaxed">
                    Every family relationship recorded in PPLA carries explicit source evidence, verification status (Documented, Family Testimony, Unverified, or Disputed), and review history. Living individuals are protected under Philippine Republic Act No. 10173 until documented consent is recorded.
                  </p>
                  <button
                    type="button"
                    onClick={() => (user ? onEnterPortal('genealogy') : onOpenAuth('login'))}
                    className="px-6 py-3 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] text-sm font-semibold transition-colors inline-flex items-center gap-2"
                  >
                    {user ? 'Explore Interactive Family Tree' : 'Sign In to Access Family Tree & Archive'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="lg:col-span-5">
                  <HeritageImage
                    src={PPLA_ASSETS.wovenTextile}
                    alt="Indigenous-inspired woven maroon and gold motif representing interconnected family branches"
                    caption="Interwoven lineage across generations (contemporary PPLA heritage motif)"
                  />
                </div>
              </div>

              <div className="space-y-6">
                <InstitutionalSectionHeader
                  kicker="OFFICIAL LINEAGE REGISTRY"
                  title="Registered Family Branches"
                />
                {(publicData?.branches || []).length === 0 ? (
                  <div className="p-8 bg-[#F2E8D5] border border-[#C6A15B]/45 text-sm text-[#79533C]">
                    No family branches have been published yet. The Heritage &amp; Archives Committee can configure official family branches in the Genealogy Portal without fabricating relationships.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {(publicData?.branches || []).map((b) => (
                      <div key={b.id} className="p-6 bg-white border border-[#C6A15B]/45 border-t-2 border-t-[#5A1026] space-y-2">
                        <h4 className="font-heading text-base text-[#5A1026]">{b.name}</h4>
                        <InlineMeta
                          items={[
                            b.progenitor_name ? `Progenitor: ${b.progenitor_name}` : null,
                            b.region_origin,
                          ]}
                        />
                        {b.description && (
                          <p className="text-xs text-[#242020]/80 leading-relaxed">{b.description}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <GoldOrnamentalDivider />
              <WeavingAnimation />
              <AncestralHomeGallery />
            </div>
          </div>
        )}

        {/* ======================== 7. INSTITUTIONAL LEADERSHIP ======================== */}
        {page === 'leadership' && (
          <div>
            <HeritagePageBanner
              kicker="EXECUTIVE STEWARDSHIP"
              title="Institutional Leadership"
              subtitle="Constitutional officers appointed and elected under approved PPLA Bylaws, with strict separation between governance authority and technical administration."
              backgroundImage={PPLA_ASSETS.governancePavilion}
              backgroundAlt="Hardwood council pavilion representing dignified constitutional leadership"
              incorporationStatus={settings.incorporation_status}
              metaItems={['Bylaws-Governed Offices', 'Strict Separation of Duties']}
            />

            <div className="max-w-6xl mx-auto px-6 py-16 space-y-12">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {['President', 'Vice President', 'Corporate Secretary', 'Treasurer'].map((office, idx) => {
                  const match = (publicData?.trustees || []).find(
                    (t) =>
                      t.status === 'ACTIVE' &&
                      String(t.officer_title || '')
                        .toLowerCase()
                        .includes(office.toLowerCase().split(' ')[0])
                  );
                  return (
                    <div
                      key={office}
                      className="p-7 bg-white border border-[#C6A15B]/45 border-t-2 border-t-[#5A1026] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs tracking-[0.18em] text-[#79533C] uppercase font-semibold">
                          {office}
                        </p>
                        <span className="font-display text-xs text-[#C6A15B] tabular-nums">
                          0{idx + 1}
                        </span>
                      </div>
                      <h3 className="font-heading text-xl text-[#390B19]">
                        {match ? match.full_name : 'Pending Official Appointment Configuration'}
                      </h3>
                      <InlineMeta
                        items={[
                          match ? `Seat ${match.seat_number}` : 'Unassigned',
                          match?.term_label || 'Term pending configuration',
                        ]}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="p-6 bg-[#F2E8D5] border border-[#C6A15B]/55 text-xs sm:text-sm text-[#242020]/85 leading-relaxed">
                <strong className="text-[#5A1026]">Separation of Governance &amp; System Administration:</strong>{' '}
                Technical system administrators never automatically receive officer authority, Board voting privileges, financial disbursement authorization, or access to confidential ethics or private member records.
              </div>
            </div>
          </div>
        )}

        {/* ======================== 8. BOARD OF TRUSTEES ======================== */}
        {page === 'board' && (
          <div>
            <HeritagePageBanner
              kicker="DEMOCRATIC GOVERNANCE"
              title="Board of Trustees"
              subtitle="Nine-member Board of Trustees governing PPLA in accordance with approved Bylaws, staggered terms, and documented resolutions."
              backgroundImage={PPLA_ASSETS.archivalManuscripts}
              backgroundAlt="Archival resolutions and bound ledgers symbolizing Board accountability"
              incorporationStatus={settings.incorporation_status}
              metaItems={['Nine Constitutional Seats', 'Staggered Term Accountability']}
            />

            <div className="max-w-6xl mx-auto px-6 py-16 space-y-10">
              <InstitutionalSectionHeader
                kicker="BOARD REGISTRY"
                title="Nine-Seat Constitutional Roster"
                subtitle="Published trustee records reflect strictly verified Board appointments configured in the Governance & Elections Portal."
                action={
                  <button
                    type="button"
                    onClick={() => navTo('committees')}
                    className="text-xs font-semibold text-[#5A1026] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    View Standing Committees <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                }
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((seat) => {
                  const occupant = (publicData?.trustees || []).find(
                    (t) => Number(t.seat_number) === seat && t.status === 'ACTIVE'
                  );
                  return (
                    <div
                      key={seat}
                      className="p-6 bg-white border border-[#C6A15B]/45 border-t-2 border-t-[#5A1026] space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-display text-[#C6A15B] font-semibold tabular-nums">
                          SEAT 0{seat}
                        </span>
                        <StatusLabel status={occupant ? 'ACTIVE' : 'VACANT'} />
                      </div>
                      <h3 className="font-heading text-base text-[#390B19]">
                        {occupant ? occupant.full_name : 'Pending Official Trustee Record'}
                      </h3>
                      <InlineMeta
                        items={[
                          occupant?.officer_title || 'Board Trustee',
                          occupant?.stagger_class || 'Staggered class configurable',
                          occupant?.term_label || 'Term pending',
                        ]}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ======================== 9. COMMITTEES ======================== */}
        {page === 'committees' && (
          <div>
            <HeritagePageBanner
              kicker="INSTITUTIONAL WORKSPACES"
              title="Standing Committees"
              subtitle="Nine constitutional committees executing PPLA's governance, verification, audit, heritage, and community mandates."
              backgroundImage={PPLA_ASSETS.communityHall}
              backgroundAlt="Heritage learning and institutional deliberation hall in Northern Philippines"
              metaItems={['Nine Standing Mandates', 'Transparent Committee Schedules']}
            />

            <div className="max-w-6xl mx-auto px-6 py-16">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {(publicData?.committees || []).map((c, idx) => (
                  <div
                    key={c.id}
                    className="p-6 bg-white border border-[#C6A15B]/45 border-t-2 border-t-[#5A1026] flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <span className="font-display text-[11px] text-[#C6A15B] font-semibold tabular-nums">
                        COMMITTEE 0{idx + 1}
                      </span>
                      <h3 className="font-heading text-base text-[#5A1026]">{c.name}</h3>
                      <p className="text-xs text-[#242020]/80 leading-relaxed">{c.mandate}</p>
                    </div>
                    <div className="pt-3 border-t border-[#79533C]/15 text-xs text-[#79533C] space-y-1">
                      <div>
                        <strong className="text-[#390B19]">Chairperson:</strong>{' '}
                        {c.chairperson_name || 'Pending Committee Appointment'}
                      </div>
                      <div>
                        <strong className="text-[#390B19]">Schedule:</strong>{' '}
                        {c.meeting_schedule || 'Pending configuration'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ======================== 10–13. PROGRAMS & INITIATIVES ======================== */}
        {(page === 'programs' ||
          page === 'education-youth' ||
          page === 'cultural-preservation' ||
          page === 'community-development') && (
          <div>
            <HeritagePageBanner
              kicker="PROGRAMS & INITIATIVES"
              title={
                page === 'education-youth'
                  ? 'Education and Youth Development'
                  : page === 'cultural-preservation'
                    ? 'Cultural Preservation'
                    : page === 'community-development'
                      ? 'Community Development & Nueva Era Initiatives'
                      : 'Programs and Initiatives'
              }
              subtitle={
                page === 'education-youth'
                  ? 'Scholarships, academic mentorship, and age-appropriate Youth Participant programs cultivating tomorrow’s heritage stewards.'
                  : page === 'cultural-preservation'
                    ? 'Preserving ceremonial bronze gong and hardwood drum heritage, handwoven artistry, manuscripts, and oral histories.'
                    : page === 'community-development'
                      ? 'Committee-led civic welfare, humanitarian support, and local community partnerships rooted in Nueva Era, Ilocos Norte.'
                      : 'Structured, budgeted, and committee-led initiatives advancing scholarships, ancestral culture, and community well-being.'
              }
              backgroundImage={
                page === 'education-youth'
                  ? PPLA_ASSETS.youthEldersEducation
                  : page === 'cultural-preservation'
                    ? PPLA_ASSETS.ceremonialGong
                    : page === 'community-development'
                      ? PPLA_ASSETS.valleyTerraceSunrise
                      : PPLA_ASSETS.communityHall
              }
              backgroundAlt={
                page === 'education-youth'
                  ? 'Elders and youth reviewing family heritage albums and books'
                  : page === 'cultural-preservation'
                    ? 'Hammered bronze ceremonial gong representing Northern Philippine musical heritage'
                    : page === 'community-development'
                      ? 'Mountain valleys and homesteads of Nueva Era, Ilocos Norte'
                      : 'Community education hall and heritage pavilion'
              }
            />

            <div className="max-w-6xl mx-auto px-6 py-16 space-y-14">
              {/* Contextual Heritage Visuals for each Program Portfolio */}
              {page === 'cultural-preservation' && (
                <div className="space-y-8">
                  <InstitutionalSectionHeader
                    kicker="LIVING CULTURAL HERITAGE"
                    title="Traditional Music & Indigenous-Inspired Craft"
                    subtitle="Interactive visual showcases celebrating ceremonial gong and drum traditions and handloom artistry."
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <GongAnimation />
                    <DrumAnimation />
                  </div>
                  <WeavingAnimation />
                  <GoldOrnamentalDivider />
                </div>
              )}

              {page === 'education-youth' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <CulturalImageCard
                    src={PPLA_ASSETS.youthEldersEducation}
                    alt="Elders mentoring youth with heritage books and archival albums"
                    kicker="SCHOLARSHIPS & MENTORSHIP"
                    title="Intergenerational Knowledge Transfer"
                    description="Connecting youth descendants with elders, educators, and verified family archives while supporting academic excellence."
                    attribution="Education & Youth Committee"
                  />
                  <CulturalImageCard
                    src={PPLA_ASSETS.intergenerationalVista}
                    alt="Elders, parents, and youth facing sunrise over mountain peaks"
                    kicker="YOUTH PARTICIPANT TRACK"
                    title="Preparing Future Heritage Stewards"
                    description="Age-appropriate Youth Participant access under approved Bylaws—fostering civic service, cultural literacy, and leadership."
                    attribution="Future Generations Initiative"
                  />
                </div>
              )}

              {page === 'community-development' && (
                <CulturalCelebrationShowcase onExplorePrograms={() => navTo('programs')} />
              )}

              {page === 'programs' && (
                <CulturalActivityGallery
                  onNavigateCultural={() => navTo('cultural-preservation')}
                  onNavigateEducation={() => navTo('education-youth')}
                  onNavigateGovernance={() => navTo('board')}
                />
              )}

              {/* Live SQL Programs List */}
              <div className="space-y-6">
                <InstitutionalSectionHeader
                  kicker="PUBLISHED INITIATIVES"
                  title="Active Institutional Programs"
                />
                {(() => {
                  const areaFilter: Record<string, string[] | null> = {
                    programs: null,
                    'education-youth': ['SCHOLARSHIPS', 'EDUCATION_ASSISTANCE', 'YOUTH_LEADERSHIP'],
                    'cultural-preservation': ['CULTURAL_PRESERVATION', 'HERITAGE_RESTORATION'],
                    'community-development': [
                      'COMMUNITY_ASSISTANCE',
                      'HUMANITARIAN',
                      'NUEVA_ERA_DEVELOPMENT',
                      'VOLUNTEER_INITIATIVE',
                    ],
                  };
                  const allowed = areaFilter[page];
                  const list = (publicData?.programs || []).filter(
                    (p) => !allowed || allowed.includes(p.program_area)
                  );
                  if (list.length === 0) {
                    return (
                      <div className="p-8 bg-[#F2E8D5] border border-[#C6A15B]/50 space-y-3">
                        <h3 className="font-heading text-lg text-[#390B19]">
                          No Published Programs in This Portfolio Yet
                        </h3>
                        <p className="text-sm text-[#242020]/80 max-w-2xl">
                          Authorized officers and committee chairs can establish scholarships, Nueva Era development initiatives, heritage restoration projects, and volunteer drives inside the Community Development Portal.
                        </p>
                        <button
                          type="button"
                          onClick={() => (user ? onEnterPortal('community') : onOpenAuth('login'))}
                          className="px-5 py-2.5 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] text-xs font-semibold transition-colors"
                        >
                          {user ? 'Manage Programs in Portal' : 'Officer Sign In'}
                        </button>
                      </div>
                    );
                  }
                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {list.map((p) => (
                        <article
                          key={p.id}
                          className="p-6 bg-white border border-[#C6A15B]/45 border-t-2 border-t-[#5A1026] space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <InlineMeta
                              items={[
                                p.program_area.replaceAll('_', ' '),
                                p.committee_name || 'PPLA Committee',
                              ]}
                            />
                            <StatusLabel status={p.status} />
                          </div>
                          <h3 className="font-heading text-lg text-[#390B19]">{p.title}</h3>
                          <p className="text-sm text-[#242020]/80 leading-relaxed">{p.description}</p>
                          <div className="pt-3 border-t border-[#79533C]/15 text-xs text-[#79533C] space-y-1">
                            <div>
                              <strong className="text-[#390B19]">Objectives:</strong> {p.objectives}
                            </div>
                            {p.implementation_schedule && (
                              <div>
                                <strong className="text-[#390B19]">Schedule:</strong>{' '}
                                {p.implementation_schedule}
                              </div>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* ======================== 14–15. NEWS & EVENTS ======================== */}
        {(page === 'news' || page === 'events') && (
          <div>
            <HeritagePageBanner
              kicker="OFFICIAL COMMUNICATIONS"
              title={page === 'news' ? 'News and Publications' : 'Events and Announcements'}
              subtitle="Verified public bulletins, institutional publications, and scheduled family gatherings issued by the PPLA Secretariat."
              backgroundImage={
                page === 'news' ? PPLA_ASSETS.archivalManuscripts : PPLA_ASSETS.familyGathering
              }
              backgroundAlt={
                page === 'news'
                  ? 'Archival manuscripts and institutional seal for verified news publications'
                  : 'Multi-generational family gathering in a highland timber pavilion'
              }
            />

            <div className="max-w-5xl mx-auto px-6 py-16 space-y-8">
              {(() => {
                const items = (publicData?.announcements || []).filter((a) =>
                  page === 'news'
                    ? ['NEWS', 'PUBLICATION'].includes(a.category)
                    : ['EVENT', 'ANNOUNCEMENT'].includes(a.category)
                );
                if (items.length === 0) {
                  return (
                    <div className="p-8 bg-[#F2E8D5] border border-[#C6A15B]/50 text-sm text-[#79533C]">
                      No published items in this category yet. Official bulletins published by the Secretariat appear here immediately.
                    </div>
                  );
                }
                return items.map((item) => (
                  <article
                    key={item.id}
                    className="p-7 bg-white border border-[#C6A15B]/45 border-t-2 border-t-[#5A1026] space-y-2.5"
                  >
                    <InlineMeta
                      items={[
                        item.category,
                        item.event_date
                          ? `Event: ${formatDate(item.event_date)}`
                          : formatDate(item.published_at || item.created_at),
                        item.event_location,
                      ]}
                    />
                    <h2 className="font-heading text-xl text-[#390B19]">{item.title}</h2>
                    <p className="text-sm font-medium text-[#5A1026]">{item.summary}</p>
                    <p className="text-sm text-[#242020]/85 leading-relaxed whitespace-pre-line">
                      {item.body}
                    </p>
                  </article>
                ));
              })()}

              {page === 'events' && (
                <>
                  <GoldOrnamentalDivider />
                  <CulturalCelebrationShowcase onExplorePrograms={() => navTo('programs')} />
                </>
              )}
            </div>
          </div>
        )}

        {/* ======================== 16. PARTNERSHIPS ======================== */}
        {page === 'partnerships' && (
          <div>
            <HeritagePageBanner
              kicker="INSTITUTIONAL COLLABORATION"
              title="Partnerships &amp; Grants"
              subtitle="Civic, academic, cultural, and community partners collaborating with PPLA on heritage preservation and local development."
              backgroundImage={PPLA_ASSETS.communityHall}
              backgroundAlt="Heritage learning pavilion representing institutional and community collaboration"
            />

            <div className="max-w-5xl mx-auto px-6 py-16 space-y-10">
              {(publicData?.partnerships || []).length === 0 ? (
                <div className="p-8 bg-[#F2E8D5] border border-[#C6A15B]/50 space-y-3 text-sm text-[#79533C]">
                  <p>
                    No public institutional partnerships are currently published. Authorized officers can record partnerships and grants via the Community &amp; Partnerships portal.
                  </p>
                  <button
                    type="button"
                    onClick={() => navTo('contact')}
                    className="text-xs font-semibold text-[#5A1026] hover:underline"
                  >
                    Propose an Institutional Partnership →
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {(publicData?.partnerships || []).map((pt) => (
                    <div
                      key={pt.id}
                      className="p-6 bg-white border border-[#C6A15B]/45 border-t-2 border-t-[#5A1026] space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <InlineMeta items={[pt.partner_type]} />
                        <StatusLabel status={pt.status} />
                      </div>
                      <h3 className="font-heading text-lg text-[#390B19]">{pt.organization_name}</h3>
                      <p className="text-sm text-[#242020]/80 leading-relaxed">{pt.scope_summary}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================== 17. MEMBERSHIP INFORMATION ======================== */}
        {page === 'membership-info' && (
          <div>
            <HeritagePageBanner
              kicker="MEMBERSHIP REGISTRY"
              title="Membership Information &amp; Categories"
              subtitle="Structured verification, constitutional membership categories, and Bylaws-governed timelines."
              backgroundImage={PPLA_ASSETS.wovenTextile}
              backgroundAlt="Handwoven maroon and gold geometric textile symbolizing interwoven family membership"
              metaItems={['Three Membership Categories', 'Eight-Stage Verification', 'RA 10173 Protected']}
            />

            <div className="max-w-6xl mx-auto px-6 py-16 space-y-12">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-7 bg-white border border-[#C6A15B]/45 border-t-2 border-t-[#5A1026] space-y-3">
                  <p className="text-xs tracking-[0.2em] text-[#C6A15B] font-semibold">CATEGORY I</p>
                  <h2 className="font-heading text-lg text-[#390B19]">Regular Member</h2>
                  <ul className="text-xs text-[#242020]/85 space-y-2 list-disc pl-4 leading-relaxed">
                    <li>Voting eligibility in accordance with approved Bylaws and good standing.</li>
                    <li>Eligible for authorized organizational and committee participation.</li>
                    <li>Elective-office eligibility subject to constitutional requirements.</li>
                    <li>Digital Membership ID and consent-controlled directory access.</li>
                  </ul>
                </div>
                <div className="p-7 bg-white border border-[#C6A15B]/45 border-t-2 border-t-[#5A1026] space-y-3">
                  <p className="text-xs tracking-[0.2em] text-[#C6A15B] font-semibold">CATEGORY II</p>
                  <h2 className="font-heading text-lg text-[#390B19]">Honorary Member</h2>
                  <ul className="text-xs text-[#242020]/85 space-y-2 list-disc pl-4 leading-relaxed">
                    <li>Institutional recognition and authorized cultural participation.</li>
                    <li>No voting or elective-office eligibility where prohibited by Bylaws.</li>
                    <li>Access to public and member heritage initiatives as authorized.</li>
                  </ul>
                </div>
                <div className="p-7 bg-white border border-[#C6A15B]/45 border-t-2 border-t-[#5A1026] space-y-3">
                  <p className="text-xs tracking-[0.2em] text-[#C6A15B] font-semibold">CATEGORY III</p>
                  <h2 className="font-heading text-lg text-[#390B19]">Youth Participant</h2>
                  <ul className="text-xs text-[#242020]/85 space-y-2 list-disc pl-4 leading-relaxed">
                    <li>Dedicated educational, scholarship, and cultural heritage participation.</li>
                    <li>Age-appropriate portal access and mentorship programs.</li>
                    <li>No institutional voting privileges.</li>
                  </ul>
                </div>
              </div>

              {/* Eight-Stage Visual Verification Workflow */}
              <div className="p-7 sm:p-8 bg-[#F2E8D5] border border-[#C6A15B]/55 space-y-6">
                <div className="space-y-2">
                  <p className="text-xs tracking-[0.2em] text-[#79533C] font-semibold">
                    TRANSPARENT VERIFICATION PROCESS
                  </p>
                  <h3 className="font-heading text-xl text-[#5A1026]">
                    Eight-Stage Membership Verification Workflow
                  </h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                  {MEMBERSHIP_STAGES.map((s) => (
                    <div
                      key={s.step}
                      className="p-3 bg-white border border-[#C6A15B]/40 text-center space-y-1"
                    >
                      <span className="font-display text-xs text-[#C6A15B] font-semibold tabular-nums block">
                        {s.step}
                      </span>
                      <span className="text-[11px] font-medium text-[#390B19] leading-tight block">
                        {s.label}
                      </span>
                    </div>
                  ))}
                </div>
                <InlineMeta
                  items={[
                    `Configurable Review Deadline: ${settings.bylaws_review_deadline_days || '30'} days`,
                    `Configurable Appeal Window: ${settings.bylaws_appeal_deadline_days || '15'} days`,
                    `Configured Annual Dues: PHP ${settings.bylaws_regular_dues_php || '0'} (subject to approved Bylaws)`,
                  ]}
                />
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => navTo('membership-apply')}
                    className="px-6 py-3 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] text-sm font-semibold transition-colors inline-flex items-center gap-2"
                  >
                    Proceed to Membership Application <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======================== 18. MEMBERSHIP APPLICATION ======================== */}
        {page === 'membership-apply' && (
          <div>
            <HeritagePageBanner
              kicker="OFFICIAL APPLICATION"
              title="Membership Application"
              subtitle="Submit your identity declaration, family branch affiliation, and genealogical relationship for Membership Committee verification."
              backgroundImage={PPLA_ASSETS.familyGathering}
              backgroundAlt="Multi-generational family gathering welcoming new association members"
              compact
            />

            <div className="max-w-3xl mx-auto px-6 py-14 space-y-6">
              {!user && (
                <div className="p-6 bg-[#F2E8D5] border border-[#C6A15B]/55 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="font-heading text-base text-[#5A1026]">
                      Applicant Account Required
                    </h2>
                    <p className="text-xs text-[#242020]/80">
                      Register or sign in first so your application, email verification, supporting documents, and Board notices remain securely linked to your account.
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenAuth('register')}
                      className="px-4 py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-semibold whitespace-nowrap"
                    >
                      Register Now
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="px-4 py-2 border border-[#5A1026] text-[#5A1026] text-xs font-semibold whitespace-nowrap"
                    >
                      Sign In
                    </button>
                  </div>
                </div>
              )}

              {appMsg && (
                <div className="p-4 bg-[#166534]/10 border border-[#166534]/30 text-sm text-[#166534] space-y-2">
                  <p>{appMsg}</p>
                  <button
                    type="button"
                    onClick={() => onEnterPortal('membership')}
                    className="text-xs font-semibold underline"
                  >
                    Go to Applicant Dashboard →
                  </button>
                </div>
              )}
              {appErr && (
                <div className="p-4 bg-[#991B1B]/10 border border-[#991B1B]/30 text-sm text-[#991B1B]">
                  {appErr}
                </div>
              )}

              <form
                onSubmit={handleApplicationSubmit}
                className="p-6 md:p-8 bg-white border border-[#C6A15B]/55 border-t-4 border-t-[#5A1026] space-y-5"
              >
                <div className="flex items-center gap-4 pb-4 border-b border-[#79533C]/15">
                  <PplaEmblem size="sm" surface="light" />
                  <div>
                    <h2 className="font-heading text-base text-[#390B19]">
                      Official PPLA Registry Submission
                    </h2>
                    <p className="text-xs text-[#79533C]">
                      Reviewed confidentially by the Membership Committee &amp; Board of Trustees
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#390B19] mb-1.5">
                    Membership Category
                  </label>
                  <select
                    value={appCategory}
                    onChange={(e) => setAppCategory(e.target.value as MembershipCategory)}
                    className="w-full px-3 py-2.5 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
                  >
                    <option value="REGULAR">Regular Member</option>
                    <option value="HONORARY">Honorary Member</option>
                    <option value="YOUTH_PARTICIPANT">Youth Participant</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#390B19] mb-1.5">
                      Registered Family Branch (if listed)
                    </label>
                    <select
                      value={appBranchId}
                      onChange={(e) => setAppBranchId(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
                    >
                      <option value="">Select or declare below</option>
                      {(publicData?.branches || []).map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#390B19] mb-1.5">
                      Declared Family Branch / Lineage Line
                    </label>
                    <input
                      value={appBranchDeclared}
                      onChange={(e) => setAppBranchDeclared(e.target.value)}
                      placeholder="Specify family line or branch"
                      className="w-full px-3 py-2.5 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#390B19] mb-1.5">
                    Family Relationship Declaration
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={appDeclaration}
                    onChange={(e) => setAppDeclaration(e.target.value)}
                    placeholder="State your documented lineage or relationship to the Pedro Perlas Languisan family, including parents/grandparents and municipality of origin."
                    className="w-full px-3 py-2.5 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#390B19] mb-1.5">
                      Government / Supporting Identity Document Type
                    </label>
                    <select
                      value={appIdType}
                      onChange={(e) => setAppIdType(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
                    >
                      <option>Philippine National ID (PhilSys)</option>
                      <option>Philippine Passport</option>
                      <option>PSA Birth Certificate</option>
                      <option>Driver&apos;s License / UMID</option>
                      <option>School ID (Youth Participant)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#390B19] mb-1.5">
                      Document Reference (Restricted to Verifying Officer)
                    </label>
                    <input
                      value={appIdRef}
                      onChange={(e) => setAppIdRef(e.target.value)}
                      placeholder="Last 4 digits or document control reference"
                      className="w-full px-3 py-2.5 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#242020] cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={appConsent}
                    onChange={(e) => setAppConsent(e.target.checked)}
                    className="mt-0.5 accent-[#5A1026]"
                  />
                  <span>
                    I declare that the information provided is true and consent to its confidential review by the Membership Committee, Heritage &amp; Archives Committee, and Board of Trustees pursuant to Republic Act No. 10173.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-6 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  {user
                    ? submitting
                      ? 'Submitting Application...'
                      : 'Submit Official Application'
                    : 'Register / Sign In to Submit Application'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ======================== 19. CONTACT ======================== */}
        {page === 'contact' && (
          <div>
            <HeritagePageBanner
              kicker="INSTITUTIONAL SECRETARIAT"
              title="Contact the Association"
              subtitle="Reach the PPLA Secretariat regarding membership verification, heritage archives, partnerships, or data privacy requests."
              backgroundImage={PPLA_ASSETS.wovenStillLife}
              backgroundAlt="Handwoven textiles and carved vessels welcoming official Secretariat correspondence"
              compact
            />

            <div className="max-w-5xl mx-auto px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-5 p-6 bg-[#F2E8D5] border border-[#C6A15B]/50 space-y-5 h-fit">
                <div className="flex items-center gap-3 pb-3 border-b border-[#79533C]/20">
                  <PplaEmblem size="sm" surface="light" />
                  <h2 className="font-heading text-lg text-[#390B19]">Official Secretariat Registry</h2>
                </div>
                <div className="space-y-4 text-sm text-[#242020]/85">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#5A1026] shrink-0 mt-1" />
                    <div>
                      <div className="text-xs font-semibold text-[#5A1026]">Institutional Address</div>
                      <div>{settings.official_address || 'Pending official configuration'}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-[#5A1026] shrink-0 mt-1" />
                    <div>
                      <div className="text-xs font-semibold text-[#5A1026]">Secretariat Email</div>
                      <div>{settings.official_email || 'Pending official configuration'}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#5A1026] shrink-0 mt-1" />
                    <div>
                      <div className="text-xs font-semibold text-[#5A1026]">Telephone</div>
                      <div>{settings.official_phone || 'Pending official configuration'}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Shield className="w-4 h-4 text-[#5A1026] shrink-0 mt-1" />
                    <div>
                      <div className="text-xs font-semibold text-[#5A1026]">
                        Data Protection Officer (RA 10173)
                      </div>
                      <div>{settings.dpo_contact_email || 'Pending official DPO designation'}</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                {cStatus && (
                  <div className="mb-4 p-3.5 bg-[#166534]/10 border border-[#166534]/30 text-xs text-[#166534]">
                    {cStatus}
                  </div>
                )}
                {cError && (
                  <div className="mb-4 p-3.5 bg-[#991B1B]/10 border border-[#991B1B]/30 text-xs text-[#991B1B]">
                    {cError}
                  </div>
                )}
                <form
                  onSubmit={handleContactSubmit}
                  className="p-6 sm:p-8 bg-white border border-[#C6A15B]/50 border-t-4 border-t-[#5A1026] space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#390B19] mb-1">Full Name</label>
                      <input
                        required
                        value={cName}
                        onChange={(e) => setCName(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#390B19] mb-1">
                        Email Address
                      </label>
                      <input
                        required
                        type="email"
                        value={cEmail}
                        onChange={(e) => setCEmail(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#390B19] mb-1">Subject</label>
                    <input
                      required
                      value={cSubject}
                      onChange={(e) => setCSubject(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#390B19] mb-1">Message</label>
                    <textarea
                      required
                      rows={4}
                      value={cMessage}
                      onChange={(e) => setCMessage(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF6EE] border border-[#79533C]/30"
                    />
                  </div>
                  <label className="flex items-start gap-2 text-xs text-[#242020] cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={cPrivacy}
                      onChange={(e) => setCPrivacy(e.target.checked)}
                      className="mt-0.5 accent-[#5A1026]"
                    />
                    <span>
                      I acknowledge that my inquiry will be logged and processed by the PPLA Secretariat in compliance with Republic Act No. 10173.
                    </span>
                  </label>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] text-sm font-semibold transition-colors"
                  >
                    {submitting ? 'Submitting...' : 'Send Message to Secretariat'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* ======================== 20. PRIVACY POLICY (RA 10173) ======================== */}
        {page === 'privacy' && (
          <div>
            <HeritagePageBanner
              kicker="DATA PROTECTION & PRIVACY"
              title="Privacy Policy (Republic Act No. 10173)"
              subtitle="Institutional privacy safeguards aligned with the Philippine Data Privacy Act of 2012 and National Privacy Commission issuances."
              backgroundImage={PPLA_ASSETS.governancePavilion}
              backgroundAlt="Council pavilion symbolizing institutional privacy governance and accountability"
              compact
            />

            <div className="max-w-4xl mx-auto px-6 py-16 space-y-6 text-sm leading-relaxed text-[#242020]/85">
              {[
                {
                  num: '01',
                  title: 'Lawful Basis & Consent',
                  body: 'PPLA collects personal and genealogical information strictly upon documented consent, legitimate institutional stewardship, and compliance with applicable Philippine laws. Every registration and membership submission records an auditable consent log.',
                },
                {
                  num: '02',
                  title: 'Living-Person Genealogical Protections',
                  body: 'Personal details of living individuals in the genealogy registry are shielded from public display by default. Publication requires documented consent and verified legal basis logged by the Heritage & Archives Committee or Data Protection Officer.',
                },
                {
                  num: '03',
                  title: 'Role Segregation & Private Document Controls',
                  body: 'Access to applicant identity documents and private member records is restricted to authorized verifying officers and the Data Protection Officer. Technical System Administrators are explicitly excluded from viewing private member PII and confidential ethics files.',
                },
                {
                  num: '04',
                  title: 'Data Subject Rights',
                  body: `Members and applicants retain the right to be informed, access, correct, object, withdraw directory consent, and request erasure or blocking of inaccurate data through the Data Protection Officer (${settings.dpo_contact_email || 'Pending official DPO designation'}).`,
                },
              ].map((clause) => (
                <section
                  key={clause.num}
                  className="p-6 bg-white border border-[#C6A15B]/45 space-y-2"
                >
                  <span className="font-display text-xs text-[#C6A15B] font-semibold tabular-nums">
                    SECTION {clause.num}
                  </span>
                  <h2 className="font-heading text-lg text-[#390B19]">{clause.title}</h2>
                  <p>{clause.body}</p>
                </section>
              ))}
            </div>
          </div>
        )}

        {/* ======================== 21. TERMS OF USE ======================== */}
        {page === 'terms' && (
          <div>
            <HeritagePageBanner
              kicker="INSTITUTIONAL TERMS"
              title="Terms of Use &amp; Legal Disclosures"
              subtitle="Conditions governing public and member access to PPLA's digital platforms."
              backgroundImage={PPLA_ASSETS.archivalManuscripts}
              backgroundAlt="Archival records and institutional brass seal representing legal disclosures"
              incorporationStatus={settings.incorporation_status}
              compact
            />

            <div className="max-w-4xl mx-auto px-6 py-16 space-y-6 text-sm leading-relaxed text-[#242020]/85">
              <section className="p-6 bg-[#F2E8D5] border border-[#C6A15B]/55 space-y-2">
                <span className="font-display text-xs text-[#79533C] font-semibold">
                  SECTION 01 · REPUBLIC ACT NO. 11232
                </span>
                <h2 className="font-heading text-lg text-[#390B19]">
                  Incorporation Transparency (Republic Act No. 11232)
                </h2>
                <p>
                  Current Status:{' '}
                  <strong>
                    {isIncorporated
                      ? `Incorporated (SEC No. ${settings.sec_registration_number})`
                      : 'Pre-Incorporation — Pending SEC Certificate Verification'}
                  </strong>
                  . PPLA is not represented as an incorporated entity until the official Philippine SEC Certificate of Incorporation is verified and recorded by authorized officers.
                </p>
              </section>
              <section className="p-6 bg-white border border-[#C6A15B]/45 space-y-2">
                <span className="font-display text-xs text-[#C6A15B] font-semibold">SECTION 02</span>
                <h2 className="font-heading text-lg text-[#390B19]">Archival &amp; Emblem Integrity</h2>
                <p>
                  The official PPLA circular emblem, motto, and archival records may not be altered, misrepresented, or commercially exploited without written Board authorization.
                </p>
              </section>
              <section className="p-6 bg-white border border-[#C6A15B]/45 space-y-2">
                <span className="font-display text-xs text-[#C6A15B] font-semibold">SECTION 03</span>
                <h2 className="font-heading text-lg text-[#390B19]">
                  Electronic Elections &amp; Financial Controls
                </h2>
                <p>
                  Binding electronic secret ballots remain unavailable unless an independently audited cryptographic voting system is formally commissioned and authorized under approved Bylaws. Live automated payment withdrawals remain disabled until authorized institutional banking credentials are configured.
                </p>
              </section>
            </div>
          </div>
        )}
      </main>

      {/* GLOBAL PPLA ANCESTRAL HERITAGE FOOTER */}
      <PPLAFooter settings={settings} isIncorporated={isIncorporated} onNavigate={navTo} />
    </div>
  );
};
