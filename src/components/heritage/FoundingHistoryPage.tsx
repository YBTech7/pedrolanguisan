import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Landmark,
  Lock,
  Scale,
  ScrollText,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { PPLA_ASSETS, PPLA_MOTTO } from '../../lib/assets.ts';
import type { AuthUser, InstitutionalSettings } from '../../shared/types.ts';
import type { PublicData, PublicPageId } from '../../pages/PublicSite.tsx';
import { PplaEmblem } from '../BrandElements.tsx';
import { AncestralSymbols, GenerationalLegacySection } from './AboutHeritageSections.tsx';
import {
  DrumAnimation,
  GoldOrnamentalDivider,
  GongAnimation,
  InstitutionalSectionHeader,
  TribalPatternBackground,
  TribalWeaveBorder,
  WeavingAnimation,
} from './HeritageDesignSystem.tsx';

interface FoundingHistoryPageProps {
  settings: Partial<InstitutionalSettings>;
  publicStats?: PublicData['publicStats'];
  user: AuthUser | null;
  onNavigate: (page: PublicPageId) => void;
  onOpenAuth: (mode?: 'login' | 'register' | 'bootstrap') => void;
  onEnterPortal: (section?: string) => void;
}

interface FoundingMilestone {
  id: string;
  era: string;
  shortLabel: string;
  title: string;
  verificationStatus: string;
  summary: string;
  factualBasis: string;
  qualificationNote: string;
  portalTarget?: { label: string; section: string };
}

interface ArchivalDocumentSlot {
  id: string;
  code: string;
  title: string;
  dateLabel: string;
  statusLabel: string;
  classification: string;
  previewImage: string;
  previewAlt: string;
  previewDisclosure: string;
  purpose: string;
  mandatoryQualification: string;
  keyProvisions: string[];
  actionLabel: string;
  actionPortal: 'admin' | 'genealogy' | 'governance';
}

type GalleryCategory =
  | 'All'
  | 'Nueva Era Highlands'
  | 'Ancestral Homes'
  | 'Family Gatherings'
  | 'Weaving & Instruments'
  | 'Archival Materials';

interface FoundingGalleryItem {
  id: string;
  category: Exclude<GalleryCategory, 'All'>;
  title: string;
  src: string;
  alt: string;
  description: string;
  disclosureLabel: string;
}

const FOUNDING_GALLERY_ITEMS: FoundingGalleryItem[] = [
  {
    id: 'fg-highlands',
    category: 'Nueva Era Highlands',
    title: 'Forested Mountain Ridges & River Valley of Nueva Era',
    src: PPLA_ASSETS.nuevaEraForestHighlands,
    alt: 'Forested mountain ridges and winding river valley inspired by Nueva Era, Ilocos Norte at golden dawn',
    description:
      'Atmospheric landscape evoking the forested mountain ranges and river valleys of Nueva Era, Ilocos Norte—homeland of the Languisan lineage.',
    disclosureLabel: 'Illustrative AI-Generated Artwork · Inspired by Nueva Era, Ilocos Norte (Not an archival photograph)',
  },
  {
    id: 'fg-simminublan',
    category: 'Nueva Era Highlands',
    title: 'Misty Northern Highland Peaks at Sunrise',
    src: PPLA_ASSETS.nuevaEraMountains,
    alt: 'Misty Northern Philippine mountain peaks glowing in warm dawn light',
    description:
      'Symbolizes endurance, ancestral permanence, and the mountain heritage echoed in the official PPLA circular emblem.',
    disclosureLabel: 'Illustrative AI-Generated Artwork · Mountain Heritage Study (Not an archival photograph)',
  },
  {
    id: 'fg-homes',
    category: 'Ancestral Homes',
    title: 'Traditional Northern Philippine Timber Homesteads',
    src: PPLA_ASSETS.ancestralHomes,
    alt: 'Elevated traditional Northern Philippine timber ancestral homes nestled in green foothills',
    description:
      'Reflects the warmth, craftsmanship, and shelter of ancestral rural homes where generations gathered and preserved oral history.',
    disclosureLabel: 'Illustrative AI-Generated Artwork · Architectural Heritage Visualization',
  },
  {
    id: 'fg-gathering',
    category: 'Family Gatherings',
    title: 'Intergenerational Highland Pavilion Gathering',
    src: PPLA_ASSETS.familyGathering,
    alt: 'Elders, parents, and youth sharing family stories inside a warm timber pavilion',
    description:
      'Represents living kinship across descendant branches uniting elders and younger generations in shared stewardship.',
    disclosureLabel: 'Illustrative AI-Generated Artwork · Intergenerational Community Study',
  },
  {
    id: 'fg-weaving',
    category: 'Weaving & Instruments',
    title: 'Indigenous-Inspired Handloom Craftsmanship',
    src: PPLA_ASSETS.handloomWeaving,
    alt: 'Artisan handloom weaving imperial maroon and antique gold geometric threads',
    description:
      'Visual study of patient handloom craftsmanship representing how distinct family branches interweave into one lasting institution.',
    disclosureLabel: 'Illustrative AI-Generated Artwork · Contemporary PPLA Heritage Motif (Not a verified historical textile)',
  },
  {
    id: 'fg-gong',
    category: 'Weaving & Instruments',
    title: 'Ceremonial Hammered Bronze Gong',
    src: PPLA_ASSETS.ceremonialGong,
    alt: 'Hammered bronze ceremonial gong with woven cord and carved hardwood beater',
    description:
      'Honors Northern Philippine ceremonial music traditions depicted within the official PPLA circular seal.',
    disclosureLabel: 'Illustrative AI-Generated Artwork · Cultural Instrument Study',
  },
  {
    id: 'fg-drum',
    category: 'Weaving & Instruments',
    title: 'Hand-Carved Hardwood Ceremonial Drum',
    src: PPLA_ASSETS.traditionalDrum,
    alt: 'Carved wooden drum with woven rope tension bindings on antique gold cloth',
    description:
      'Accompanies the ceremonial gong in cultural gatherings, symbolizing rhythm, unity, and collective celebration.',
    disclosureLabel: 'Illustrative AI-Generated Artwork · Cultural Instrument Study',
  },
  {
    id: 'fg-charter',
    category: 'Archival Materials',
    title: 'Archival Founding Charter Folio & Brass Seal',
    src: PPLA_ASSETS.foundingCharterScroll,
    alt: 'Open cream linen-bound archival ledger with brass seal, cotton gloves, and maroon woven ribbon',
    description:
      'Represents PPLA’s disciplined archival standard: every charter, bylaw, and family record must be properly verified before publication.',
    disclosureLabel: 'Illustrative AI-Generated Artwork · Archival Still-Life (Not a scanned original document)',
  },
];

const GALLERY_CATEGORIES: GalleryCategory[] = [
  'All',
  'Nueva Era Highlands',
  'Ancestral Homes',
  'Family Gatherings',
  'Weaving & Instruments',
  'Archival Materials',
];

export const FoundingHistoryPage: React.FC<FoundingHistoryPageProps> = ({
  settings,
  publicStats,
  user,
  onNavigate,
  onOpenAuth,
  onEnterPortal,
}) => {
  const prefersReduced = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);

  const isIncorporated = settings.incorporation_status === 'INCORPORATED_VERIFIED';
  const charterStatusLabel =
    settings.founding_charter_status === 'UPLOADED_VERIFIED'
      ? 'Verified Charter Record Uploaded'
      : 'Founding Charter Dated Jan 1, 2027 · Pending Formal Adoption & Authorized Upload';

  const milestones: FoundingMilestone[] = [
    {
      id: 'm-1922',
      era: '1922–1925',
      shortLabel: '1922–1925 Legacy',
      title: 'Civic Service Period of Hon. Pedro Languisan Recorded in the Charter',
      verificationStatus: 'Recorded in Charter · Primary-Source Verification Outstanding',
      summary:
        'The Founding Charter records that Hon. Pedro Languisan served as Municipal President of Nueva Era, Ilocos Norte during the period 1922–1925, forming the historical civic touchstone honored by the Association.',
      factualBasis:
        'Explicitly recorded in the PPLA Founding Charter as the ancestral service period inspiring the Association’s name and civic ethos.',
      qualificationNote:
        'Primary-source municipal, archival, or civil registry verification for this 1922–1925 service period remains outstanding and is scheduled for formal curatorial confirmation by the Heritage & Archives Committee. No undocumented achievements or portraits are invented.',
      portalTarget: { label: 'Open Heritage & Genealogy Archive', section: 'genealogy' },
    },
    {
      id: 'm-lineage',
      era: 'ACROSS GENERATIONS',
      shortLabel: 'Family Continuity',
      title: 'Intergenerational Kinship & Diaspora Preservation in Nueva Era and Beyond',
      verificationStatus: 'Living Family Heritage · Source-Cited Registry Active',
      summary:
        'Across subsequent decades, descendant branches rooted in Nueva Era, Ilocos Norte expanded across the Philippines and abroad while maintaining oral memory, family solidarity, and cultural identity.',
      factualBasis:
        'Multi-generational kinship motivates the establishment of a structured, privacy-respecting digital registry capable of linking verified branches.',
      qualificationNote:
        'Individual family lines and ancestor relationships are never fabricated; they are entered exclusively with source citations and RA 10173 living-person protections inside the Genealogy Portal.',
      portalTarget: { label: 'Explore Family Tree Registry', section: 'genealogy' },
    },
    {
      id: 'm-charter',
      era: 'JANUARY 1, 2027',
      shortLabel: 'Jan 1, 2027 Charter',
      title: 'Date of the PPLA Founding Charter',
      verificationStatus: 'Charter Dated January 1, 2027 · Formal Adoption Pending',
      summary:
        'The Founding Charter bearing the date January 1, 2027 articulates the institutional vision, official emblem and brand identity, six foundational institutional purposes, and proposed democratic governance structure of the Pedro Perlas Languisan Association.',
      factualBasis:
        'January 1, 2027 is the authoritative date of the Founding Charter instrument guiding the design of this digital institution.',
      qualificationNote:
        'The Founding Charter, Articles of Incorporation, and Constitution & Bylaws are NOT labeled as formally adopted unless and until properly approved through documented organizational action and authorized officer verification.',
      portalTarget: { label: 'Inspect Charter Status in Executive Admin', section: 'admin' },
    },
    {
      id: 'm-org-meeting',
      era: 'ORGANIZATIONAL PHASE',
      shortLabel: 'Org. Meeting',
      title: 'Organizational Meeting, Ratification of Bylaws & Election of Founding Officers',
      verificationStatus: 'Pending Verified Minutes & Authorized Ratification',
      summary:
        'Formal institutional commissioning requires convening the Organizational Meeting, ratifying the Charter, Articles of Incorporation, and Bylaws, electing or confirming the nine-member Board of Trustees, and recording signed minutes.',
      factualBasis:
        'Governance workflows for General Assembly attendance, automatic quorum calculation, and Board Resolutions are engineered in the Governance & Elections Portal to record this milestone once completed.',
      qualificationNote:
        'PPLA does NOT claim that the organizational meeting has been completed or that founding officers have been elected without actual verified minutes and duly executed resolutions.',
      portalTarget: { label: 'Open Governance & Assemblies Portal', section: 'governance' },
    },
    {
      id: 'm-sec',
      era: 'LEGAL REGISTRATION',
      shortLabel: 'SEC Filing',
      title: 'Philippine SEC Non-Stock Corporation Registration (RA 11232)',
      verificationStatus: isIncorporated
        ? `SEC Certificate Verified (${settings.sec_registration_number})`
        : 'Pre-Incorporation · Pending Official SEC Certificate of Incorporation',
      summary:
        'Following proper ratification of the Articles of Incorporation and Bylaws, authorized officers will file PPLA’s incorporation dossier with the Philippine Securities and Exchange Commission under the Revised Corporation Code (Republic Act No. 11232).',
      factualBasis:
        'Institutional compliance tracking in Executive Administration maintains an auditable incorporation status flag locked to Pre-Incorporation until official certification.',
      qualificationNote:
        'PPLA is NOT represented as registered or incorporated until the official Philippine SEC Certificate of Incorporation is issued, verified, and recorded by authorized officers.',
      portalTarget: { label: 'View SEC Compliance Registry', section: 'admin' },
    },
    {
      id: 'm-digital',
      era: 'ESTABLISHED & PLANNED',
      shortLabel: 'Digital Institution',
      title: 'Digital Platform Infrastructure, Ancestral Archive & Community Programs',
      verificationStatus: 'Six Digital Platforms Operational · Archive & Programs Populated via Verification',
      summary:
        'PPLA’s unified digital platform—spanning public website, membership lifecycle, genealogy & heritage archive, governance, dual-authorized treasury, and executive administration—is operational in pre-incorporation readiness, while archival collections, scholarships, and community programs grow strictly as verified records and committee resolutions are enacted.',
      factualBasis: `Live database registry currently holds ${publicStats?.activeCommittees ?? 9} constitutional standing committees, ${publicStats?.activeTrustees ?? 0} of 9 configured trustee seats, ${publicStats?.publishedPublicAncestors ?? 0} published public ancestor profiles, ${publicStats?.publishedPublicArchiveItems ?? 0} published archive items, and ${publicStats?.publicPrograms ?? 0} published community programs.`,
      qualificationNote:
        'Ancestral archive collections, scholarship grants, and Nueva Era development programs are presented transparently as planned or established strictly in accordance with actual verified implementation records.',
      portalTarget: { label: 'View Community Programs Portal', section: 'community' },
    },
  ];

  const archivalDocuments: ArchivalDocumentSlot[] = [
    {
      id: 'doc-charter',
      code: 'PPLA-FD-001',
      title: 'Founding Charter of the Pedro Perlas Languisan Association',
      dateLabel: 'Dated January 1, 2027',
      statusLabel:
        settings.founding_charter_status === 'UPLOADED_VERIFIED'
          ? 'Verified & Recorded'
          : 'Charter Instrument Dated Jan 1, 2027 · Pending Formal Adoption',
      classification: 'Foundational Constitutional Instrument',
      previewImage: PPLA_ASSETS.foundingCharterScroll,
      previewAlt: 'Illustrative linen-bound Founding Charter folio and brass seal on dark narra hardwood',
      previewDisclosure: 'Illustrative AI-generated archival still-life (not a scanned original document)',
      purpose:
        'Establishes the institutional identity, motto, emblem heritage, historical recognition of Hon. Pedro Languisan (1922–1925 service period pending primary-source verification), and the six institutional foundations of PPLA.',
      mandatoryQualification:
        'Not labeled as formally adopted until duly approved by documented organizational meeting action and verified by authorized officers.',
      keyProvisions: [
        'Official Name: Pedro Perlas Languisan Association (PPLA) & Official Circular Emblem.',
        'Official Motto: "Honoring Our Ancestors. Preserving Our Heritage. Empowering Future Generations."',
        'Historical Legacy Clause: Records 1922–1925 Municipal President service period subject to primary-source verification.',
        'Establishes democratic non-stock family heritage mandate and intergenerational empowerment goals.',
      ],
      actionLabel: user ? 'Manage Charter in Executive Admin' : 'Officer Sign In for Full Charter Dossier',
      actionPortal: 'admin',
    },
    {
      id: 'doc-articles',
      code: 'PPLA-FD-002',
      title: 'Draft Articles of Incorporation (Non-Stock, Non-Profit)',
      dateLabel: 'Pre-Incorporation Draft',
      statusLabel: isIncorporated
        ? `Filed & Certified (SEC No. ${settings.sec_registration_number})`
        : 'Draft Instrument · Pending Adoption & SEC Filing',
      classification: 'Corporate Registration Instrument (RA 11232)',
      previewImage: PPLA_ASSETS.archivalManuscripts,
      previewAlt: 'Illustrative archival linen ledger books and brass seal',
      previewDisclosure: 'Illustrative AI-generated still-life representing corporate filings',
      purpose:
        'Defines PPLA’s corporate name, non-stock non-profit purposes, principal office in Nueva Era, Ilocos Norte, perpetual term under RA 11232, and initial Board of Trustees structure for Philippine SEC registration.',
      mandatoryQualification:
        'Not labeled adopted and PPLA is NOT represented as incorporated until formal execution and issuance of the official SEC Certificate of Incorporation.',
      keyProvisions: [
        'Non-stock, non-profit heritage, cultural, educational, and civic purpose clauses.',
        'Nine-seat Board of Trustees framework (no fabricated incorporator names published prior to execution).',
        'Strict prohibition against private inurement; institutional assets dedicated to charitable and heritage purposes.',
      ],
      actionLabel: user ? 'Open SEC Compliance Workspace' : 'Sign In to Review Compliance Status',
      actionPortal: 'admin',
    },
    {
      id: 'doc-bylaws',
      code: 'PPLA-FD-003',
      title: 'Proposed Constitution & Bylaws',
      dateLabel: 'Configurable Institutional Governance Parameters',
      statusLabel: 'Proposed Bylaws · Pending Formal Adoption',
      classification: 'Internal Governance & Accountability Code',
      previewImage: PPLA_ASSETS.governancePavilion,
      previewAlt: 'Illustrative hardwood council pavilion representing constitutional deliberation',
      previewDisclosure: 'Illustrative AI-generated architectural artwork',
      purpose:
        'Governs membership categories (Regular, Honorary, Youth Participant), eight-stage verification, General Assembly quorum rules, nine standing committees, officer separation of duties, and financial dual authorization.',
      mandatoryQualification:
        'Not labeled formally adopted unless ratified by recorded Assembly/Board resolution. Review deadlines and dues remain configurable by authorized governance officers.',
      keyProvisions: [
        `Configured Application Review Deadline: ${settings.bylaws_review_deadline_days || '30'} days (configurable under approved Bylaws).`,
        `Configured Appeal Window: ${settings.bylaws_appeal_deadline_days || '15'} days (written notice and due process required).`,
        'Strict separation between Governance Officers and Technical System Administrators.',
        'Part 8 safeguard: Binding electronic secret ballots remain disabled until independently audited cryptographic voting is authorized.',
      ],
      actionLabel: user ? 'Open Governance & Bylaws Portal' : 'Sign In to Access Governance Portal',
      actionPortal: 'governance',
    },
    {
      id: 'doc-minutes',
      code: 'PPLA-FD-004',
      title: 'Organizational Meeting Minutes & Attendance Quorum Roll',
      dateLabel: 'Pending Convening & Execution',
      statusLabel: 'Awaiting Actual Signed Minutes',
      classification: 'Primary Governance Evidence',
      previewImage: PPLA_ASSETS.familyGathering,
      previewAlt: 'Illustrative highland timber pavilion gathering of multi-generational family members',
      previewDisclosure: 'Illustrative AI-generated artwork (not an actual photograph of a meeting)',
      purpose:
        'Serves as the authoritative evidentiary record confirming attendance quorum, formal adoption of the Charter, Articles, and Bylaws, and election of founding trustees and officers.',
      mandatoryQualification:
        'PPLA strictly refuses to claim completion of the organizational meeting or invent meeting dates, attendee rolls, or resolutions prior to actual signed minutes.',
      keyProvisions: [
        'Verified attendance roster and automated quorum validation recorded in Governance Portal.',
        'Signed resolutions approving the Founding Charter, Articles of Incorporation, and Bylaws.',
        'Official certification by the Corporate Secretary upon formal election.',
      ],
      actionLabel: user ? 'Record Assembly & Minutes in Governance Portal' : 'Sign In for Governance Records',
      actionPortal: 'governance',
    },
    {
      id: 'doc-pedro-verification',
      code: 'PPLA-HA-1922',
      title: 'Primary-Source Verification Dossier: Hon. Pedro Languisan (1922–1925)',
      dateLabel: '1922–1925 Service Period · Verification Outstanding',
      statusLabel: 'Primary-Source Archival Verification Outstanding',
      classification: 'Historical & Archival Curatorial File',
      previewImage: PPLA_ASSETS.nuevaEraForestHighlands,
      previewAlt: 'Illustrative forested mountain highlands inspired by Nueva Era, Ilocos Norte',
      previewDisclosure: 'Illustrative AI-generated landscape (not a historical photograph)',
      purpose:
        'Tracks formal archival verification of Hon. Pedro Languisan’s 1922–1925 service as Municipal President of Nueva Era, Ilocos Norte through municipal records, National Archives of the Philippines holdings, and documented family manuscripts.',
      mandatoryQualification:
        'Recorded in the Founding Charter; primary-source archival citations remain outstanding. No portraits, decrees, or undocumented achievements are fabricated.',
      keyProvisions: [
        'Distinguishes Charter-recorded family/institutional tradition from primary-source certified documents.',
        'Requires curatorial review by the Heritage & Archives Committee before changing verification status.',
        'Preserves authentic historical photographs only when verified provenance is documented.',
      ],
      actionLabel: user ? 'Submit Citation in Heritage Archive' : 'Sign In to Contribute Archival Sources',
      actionPortal: 'genealogy',
    },
    {
      id: 'doc-sec-cert',
      code: 'PPLA-SEC-CERT',
      title: 'Philippine SEC Certificate of Incorporation',
      dateLabel: isIncorporated ? 'Verified Certificate on File' : 'Pending SEC Issuance',
      statusLabel: isIncorporated
        ? `Incorporated · SEC No. ${settings.sec_registration_number}`
        : 'Not Yet Issued · Pre-Incorporation Status Active',
      classification: 'Official Statutory Registration Record',
      previewImage: PPLA_ASSETS.wovenStillLife,
      previewAlt: 'Illustrative folded maroon and gold textiles and hardwood heritage vessels',
      previewDisclosure: 'Illustrative AI-generated archival artwork',
      purpose:
        'Authoritative statutory certificate issued by the Securities and Exchange Commission conferring corporate juridical personality under Republic Act No. 11232.',
      mandatoryQualification:
        'PPLA is not represented as an incorporated entity until the official Philippine SEC Certificate of Incorporation is verified and recorded by authorized officers.',
      keyProvisions: [
        'Public registration disclosures update automatically only upon authorized verification in Executive Administration.',
        'Maintains full transparency with prospective members, donors, and community partners during pre-incorporation.',
      ],
      actionLabel: user ? 'View Incorporation Status in Executive Admin' : 'Officer Sign In',
      actionPortal: 'admin',
    },
  ];

  const [activeMilestoneId, setActiveMilestoneId] = useState<string>(milestones[0].id);
  const [expandedMilestones, setExpandedMilestones] = useState<Record<string, boolean>>({
    'm-1922': true,
    'm-charter': true,
  });
  const [activeDocId, setActiveDocId] = useState<string>(archivalDocuments[0].id);
  const [galleryCategory, setGalleryCategory] = useState<GalleryCategory>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const activeMilestone =
    milestones.find((m) => m.id === activeMilestoneId) || milestones[0];
  const activeDoc =
    archivalDocuments.find((d) => d.id === activeDocId) || archivalDocuments[0];

  const filteredGallery =
    galleryCategory === 'All'
      ? FOUNDING_GALLERY_ITEMS
      : FOUNDING_GALLERY_ITEMS.filter((item) => item.category === galleryCategory);

  const toggleMilestone = (id: string) => {
    setExpandedMilestones((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((idx) => (idx === null ? null : (idx + 1) % filteredGallery.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((idx) =>
          idx === null ? null : (idx - 1 + filteredGallery.length) % filteredGallery.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filteredGallery.length]);

  return (
    <div>
      {/* =====================================================================
          1. IMMERSIVE FOUNDING HISTORY HERO WITH PARALLAX MOUNTAIN SCENERY
         ===================================================================== */}
      <section
        ref={heroRef}
        className="relative bg-[#390B19] text-[#F2E8D5] overflow-hidden border-b border-[#C6A15B]/45"
      >
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          <motion.img
            src={PPLA_ASSETS.nuevaEraForestHighlands}
            alt=""
            referrerPolicy="no-referrer"
            style={prefersReduced ? undefined : { y: bgY }}
            className="w-full h-[120%] -top-[10%] relative object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#390B19]/95 via-[#390B19]/78 to-[#5A1026]/65" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#390B19] via-transparent to-[#390B19]/40" />
          <div className="ppla-mist-layer-a absolute -inset-x-24 bottom-0 h-56 bg-gradient-to-t from-[#F2E8D5]/14 via-[#DFC389]/8 to-transparent blur-2xl" />
          <div className="ppla-mist-layer-b absolute -inset-x-32 top-1/4 h-44 bg-gradient-to-r from-transparent via-[#F2E8D5]/10 to-transparent blur-3xl" />
        </div>
        <TribalPatternBackground variant="gold" position="background" />

        <div className="relative max-w-6xl mx-auto px-6 py-16 md:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-8 space-y-5"
            >
              <p className="text-xs tracking-[0.22em] text-[#DFC389] font-medium">
                FOUNDING CHRONICLE · NUEVA ERA, ILOCOS NORTE · CHARTER DATED JANUARY 1, 2027
              </p>
              <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.2rem] text-[#F2E8D5] leading-[1.12]">
                Founding History of the Pedro Perlas Languisan Association
              </h1>
              <p className="font-formal italic text-lg sm:text-xl text-[#DFC389] leading-relaxed max-w-2xl">
                &ldquo;{PPLA_MOTTO.line1} {PPLA_MOTTO.line2} {PPLA_MOTTO.line3}&rdquo;
              </p>
              <p className="text-sm sm:text-base text-[#F2E8D5]/88 leading-relaxed max-w-2xl">
                An authoritative, transparent historical record of PPLA’s ancestral origins, the January 1, 2027 Founding Charter, its six institutional foundations, and its disciplined commitment to verifiable archival and legal integrity.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="#founding-timeline"
                  className="px-5 py-2.5 bg-[#C6A15B] hover:bg-[#DFC389] text-[#390B19] text-xs sm:text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  Explore Interactive Timeline <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#archival-viewer"
                  className="px-5 py-2.5 border border-[#C6A15B]/75 hover:bg-[#C6A15B]/15 text-[#F2E8D5] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
                >
                  Open Archival Document Viewer
                </a>
              </div>
            </motion.div>

            <motion.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-4 flex flex-col items-center lg:items-end space-y-4"
            >
              <div className="p-3 rounded-full border border-[#C6A15B]/50 bg-[#390B19]/70">
                <PplaEmblem size="xl" surface="dark" />
              </div>
              <div className="text-center lg:text-right text-xs text-[#F2E8D5]/80 space-y-1 max-w-xs">
                <span className="text-[#DFC389] font-medium block">
                  Institutional Registration Status
                </span>
                <span>
                  {isIncorporated
                    ? `SEC Incorporated (${settings.sec_registration_number})`
                    : 'Pre-Incorporation — Pending Official SEC Certificate of Incorporation'}
                </span>
              </div>
            </motion.div>
          </div>

          <div className="mt-10 pt-4 border-t border-[#C6A15B]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#F2E8D5]/65">
            <span>
              Background visual: Illustrative AI-generated mountain landscape inspired by the forested highlands of Nueva Era, Ilocos Norte (not an archival photograph).
            </span>
            <span className="text-[#DFC389] whitespace-nowrap">Charter Date: January 1, 2027</span>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. FOUNDING NARRATIVE & MANDATORY HISTORICAL ACCURACY FRAMEWORK
         ===================================================================== */}
      <section className="bg-[#FAF6EE] py-16 md:py-22">
        <div className="max-w-6xl mx-auto px-6 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs tracking-[0.2em] text-[#79533C] font-semibold">
                INSTITUTIONAL FOUNDING NARRATIVE
              </p>
              <h2 className="font-display text-2xl sm:text-3xl text-[#390B19] leading-snug">
                From Ancestral Kinship in Nueva Era to a Permanent Digital Institution
              </h2>
              <div className="space-y-4 text-sm sm:text-base text-[#242020]/85 leading-relaxed">
                <p>
                  The Pedro Perlas Languisan Association (PPLA) was conceived to give enduring institutional form to the shared ancestral heritage, family solidarity, and civic values linking descendants of Hon. Pedro Perlas Languisan across Nueva Era, Ilocos Norte, the wider Philippine archipelago, and the global diaspora.
                </p>
                <p>
                  Rather than allowing family memory, oral histories, and generational ties to fade across distance and time, the Association’s Founding Charter—dated <strong>January 1, 2027</strong>—sets forth an accountable, non-stock, democratic framework dedicated to verifiable genealogy, cultural preservation, youth and educational formation, and community development.
                </p>
                <p>
                  Equally vital to PPLA’s founding identity is an uncompromising standard of documentary honesty. Every historical period, organizational step, governing instrument, and legal milestone is presented strictly according to verified primary evidence and formal institutional approvals—never through assumptions, embellishment, or premature legal claims.
                </p>
              </div>
            </div>

            {/* Mandatory Factual & Legal Qualifications Panel */}
            <aside className="lg:col-span-5 bg-[#F2E8D5] border border-[#C6A15B]/55 border-t-4 border-t-[#5A1026] p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-2.5 text-[#5A1026]">
                <Scale className="w-4 h-4 text-[#C6A15B] shrink-0" />
                <h3 className="font-heading text-base font-semibold">
                  Mandatory Historical &amp; Legal Qualifications
                </h3>
              </div>
              <p className="text-xs text-[#242020]/80 leading-relaxed">
                To safeguard institutional credibility, PPLA explicitly preserves the following distinctions until updated by verified primary evidence or authorized officer certification:
              </p>
              <dl className="divide-y divide-[#79533C]/15 text-xs space-y-2.5">
                <div className="pt-2 first:pt-0">
                  <dt className="font-semibold text-[#390B19]">1922–1925 Historical Service Period</dt>
                  <dd className="text-[#242020]/80 mt-0.5">
                    Recorded in the Founding Charter; primary-source municipal and archival verification remains outstanding.
                  </dd>
                </div>
                <div className="pt-2.5">
                  <dt className="font-semibold text-[#390B19]">January 1, 2027 Founding Charter</dt>
                  <dd className="text-[#242020]/80 mt-0.5">
                    Authoritative date of the Founding Charter instrument; not labeled formally adopted until properly approved.
                  </dd>
                </div>
                <div className="pt-2.5">
                  <dt className="font-semibold text-[#390B19]">Organizational Meeting &amp; Bylaws</dt>
                  <dd className="text-[#242020]/80 mt-0.5">
                    Organizational meeting completion is not claimed without actual signed minutes; Articles and Bylaws are not labeled adopted without formal approval.
                  </dd>
                </div>
                <div className="pt-2.5">
                  <dt className="font-semibold text-[#390B19]">Philippine SEC Incorporation (RA 11232)</dt>
                  <dd className="text-[#242020]/80 mt-0.5">
                    PPLA is not represented as registered or incorporated until the official Philippine SEC Certificate of Incorporation is issued and verified.
                  </dd>
                </div>
                <div className="pt-2.5">
                  <dt className="font-semibold text-[#390B19]">Archive &amp; Community Programs</dt>
                  <dd className="text-[#242020]/80 mt-0.5">
                    Digital infrastructure is operational; ancestral archive holdings and community initiatives are presented transparently as planned or established per actual implementation records.
                  </dd>
                </div>
              </dl>
            </aside>
          </div>
        </div>
      </section>

      <TribalWeaveBorder variant="gold" />

      {/* =====================================================================
          3. HON. PEDRO LANGUISAN HISTORICAL LEGACY
         ===================================================================== */}
      <section className="relative bg-[#390B19] text-[#F2E8D5] py-16 md:py-24 overflow-hidden">
        <TribalPatternBackground variant="gold" position="background" />

        <div className="relative max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 flex flex-col items-center text-center p-8 bg-[#5A1026]/55 border border-[#C6A15B]/50 space-y-5">
              <div className="p-2.5 rounded-full border border-[#C6A15B]/45 bg-[#390B19]/80">
                <PplaEmblem size="xl" surface="dark" />
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] tracking-[0.2em] text-[#DFC389] font-medium">
                  CHARTER-RECORDED ANCESTRAL LEGACY
                </p>
                <h2 className="font-display text-2xl text-[#F2E8D5]">
                  Hon. Pedro Perlas Languisan
                </h2>
                <p className="text-xs tracking-[0.16em] text-[#C6A15B]">
                  MUNICIPAL PRESIDENT · NUEVA ERA, ILOCOS NORTE · 1922–1925
                </p>
              </div>
              <p className="text-[11px] text-[#F2E8D5]/75 leading-relaxed border-t border-[#C6A15B]/25 pt-4">
                No archival portrait is fabricated here. Authentic photographs will be displayed only upon curatorial provenance verification by the Heritage &amp; Archives Committee.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs tracking-[0.22em] text-[#DFC389] font-medium">
                ANCESTRAL TOUCHSTONE &amp; CIVIC HONOR
              </p>
              <h2 className="font-display text-2xl sm:text-3xl text-[#F2E8D5] leading-snug">
                Honoring Recorded Public Service with Archival Discipline
              </h2>
              <p className="text-sm sm:text-base text-[#F2E8D5]/88 leading-relaxed">
                The Pedro Perlas Languisan Association carries the name of <strong>Hon. Pedro Languisan</strong>, whose tenure as Municipal President of Nueva Era, Ilocos Norte from <strong>1922 to 1925</strong> is recorded in the PPLA Founding Charter as the civic and ancestral inspiration uniting descendant branches.
              </p>
              <p className="text-sm sm:text-base text-[#F2E8D5]/85 leading-relaxed">
                True reverence for an ancestor requires refusing to embellish history. Accordingly, PPLA documents what is recorded in the Charter while transparently maintaining an active primary-source verification track for municipal, provincial, and national archival corroboration.
              </p>

              <div className="p-5 bg-[#390B19]/90 border border-[#C6A15B]/45 space-y-2 text-xs">
                <div className="text-[#DFC389] font-semibold tracking-wide">
                  PRIMARY-SOURCE VERIFICATION STATUS: OUTSTANDING
                </div>
                <p className="text-[#F2E8D5]/80 leading-relaxed">
                  The 1922–1925 service period is preserved as recorded in the Founding Charter; primary-source corroboration from municipal or national historical registries remains outstanding. Descendants holding certified copies, civil records, or period manuscripts are invited to submit them for curatorial review.
                </p>
              </div>

              <div className="flex flex-wrap gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('pedro-perlas-languisan')}
                  className="px-5 py-2.5 bg-[#C6A15B] hover:bg-[#DFC389] text-[#390B19] text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
                >
                  Read Dedicated Tribute Page <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => (user ? onEnterPortal('genealogy') : onOpenAuth('login'))}
                  className="px-5 py-2.5 border border-[#C6A15B]/70 hover:bg-[#C6A15B]/15 text-[#F2E8D5] text-xs font-medium transition-colors"
                >
                  {user ? 'Contribute Archival Citation' : 'Sign In to Contribute Primary Sources'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. INTERACTIVE HISTORICAL TIMELINE & EXPANDABLE MILESTONES
         ===================================================================== */}
      <section id="founding-timeline" className="bg-[#FAF6EE] py-16 md:py-24 scroll-mt-20">
        <div className="max-w-6xl mx-auto px-6 space-y-10">
          <InstitutionalSectionHeader
            kicker="CHRONOLOGY & INSTITUTIONAL MILESTONES"
            title="Interactive Founding Timeline"
            subtitle="Select any era along the timeline bar to inspect its documented factual basis, or expand the institutional milestones below to review exact legal and archival qualifications."
          />

          {/* Clickable Timeline Era Selector */}
          <div className="space-y-6">
            <div
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5"
              role="tablist"
              aria-label="Historical Timeline Eras"
            >
              {milestones.map((m, idx) => {
                const selected = m.id === activeMilestone.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveMilestoneId(m.id)}
                    className={`p-3.5 text-left border transition-all ${
                      selected
                        ? 'bg-[#5A1026] text-[#F2E8D5] border-[#C6A15B]'
                        : 'bg-white text-[#390B19] border-[#C6A15B]/40 hover:border-[#5A1026] hover:bg-[#F2E8D5]/60'
                    }`}
                  >
                    <span
                      className={`font-display text-[10px] tracking-[0.18em] block tabular-nums ${
                        selected ? 'text-[#DFC389]' : 'text-[#79533C]'
                      }`}
                    >
                      0{idx + 1} · {m.era}
                    </span>
                    <span className="font-heading text-xs font-semibold mt-1 block leading-snug">
                      {m.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Selected Timeline Detail Stage */}
            <motion.div
              key={activeMilestone.id}
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              role="tabpanel"
              className="bg-white border border-[#C6A15B]/55 border-t-4 border-t-[#5A1026] p-6 sm:p-8 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#79533C]/15">
                <div>
                  <span className="font-display text-xs tracking-[0.2em] text-[#5A1026] font-semibold">
                    {activeMilestone.era}
                  </span>
                  <h3 className="font-heading text-xl sm:text-2xl text-[#390B19] mt-1">
                    {activeMilestone.title}
                  </h3>
                </div>
                <span className="text-xs font-medium text-[#79533C] sm:text-right shrink-0">
                  {activeMilestone.verificationStatus}
                </span>
              </div>

              <p className="text-sm sm:text-base text-[#242020]/85 leading-relaxed">
                {activeMilestone.summary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-[#FAF6EE] border border-[#C6A15B]/35 space-y-1">
                  <p className="text-[11px] tracking-[0.16em] text-[#79533C] font-semibold">
                    DOCUMENTARY &amp; IMPLEMENTATION BASIS
                  </p>
                  <p className="text-xs text-[#242020]/85 leading-relaxed">
                    {activeMilestone.factualBasis}
                  </p>
                </div>
                <div className="p-4 bg-[#F2E8D5] border border-[#C6A15B]/50 space-y-1">
                  <p className="text-[11px] tracking-[0.16em] text-[#5A1026] font-semibold">
                    FACTUAL &amp; LEGAL QUALIFICATION
                  </p>
                  <p className="text-xs text-[#242020]/85 leading-relaxed">
                    {activeMilestone.qualificationNote}
                  </p>
                </div>
              </div>

              {activeMilestone.portalTarget && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      user
                        ? onEnterPortal(activeMilestone.portalTarget!.section)
                        : onOpenAuth('login')
                    }
                    className="text-xs font-semibold text-[#5A1026] hover:underline inline-flex items-center gap-1.5"
                  >
                    {activeMilestone.portalTarget.label} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </motion.div>
          </div>

          <GoldOrnamentalDivider />

          {/* Expandable Institutional Milestones Accordion */}
          <div className="space-y-4">
            <h3 className="font-heading text-lg text-[#390B19]">
              Expandable Institutional Milestones Register
            </h3>
            <div className="space-y-3">
              {milestones.map((m, idx) => {
                const isOpen = Boolean(expandedMilestones[m.id]);
                return (
                  <div
                    key={m.id}
                    className="bg-white border border-[#C6A15B]/45 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleMilestone(m.id)}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAF6EE] transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4 min-w-0">
                        <span className="font-display text-xs text-[#C6A15B] font-semibold tabular-nums shrink-0">
                          0{idx + 1} · {m.era}
                        </span>
                        <span className="font-heading text-sm sm:text-base text-[#390B19] truncate">
                          {m.title}
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-[#5A1026] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 pt-2 border-t border-[#79533C]/15 bg-[#FAF6EE]/60 space-y-3 text-xs leading-relaxed text-[#242020]/85">
                        <p className="font-semibold text-[#5A1026]">{m.verificationStatus}</p>
                        <p>{m.summary}</p>
                        <p>
                          <strong className="text-[#390B19]">Qualification:</strong>{' '}
                          {m.qualificationNote}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. FOUNDING CHARTER, PURPOSE & INTERACTIVE ARCHIVAL DOCUMENT VIEWER
         ===================================================================== */}
      <section
        id="archival-viewer"
        className="bg-[#F2E8D5] py-16 md:py-24 border-y border-[#C6A15B]/45 scroll-mt-20"
      >
        <div className="max-w-6xl mx-auto px-6 space-y-10">
          <InstitutionalSectionHeader
            kicker="FOUNDING CHARTER & AUTHORITATIVE DOSSIER"
            title="Archival Document Viewer"
            subtitle={`Inspect PPLA's founding instruments, legal status disclosures, and verification requirements. Current Charter Upload Registry: ${charterStatusLabel}.`}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Document Selector List */}
            <div className="lg:col-span-5 space-y-2.5" role="tablist" aria-label="Founding Documents">
              {archivalDocuments.map((doc) => {
                const selected = doc.id === activeDoc.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveDocId(doc.id)}
                    className={`w-full p-4 text-left border transition-colors flex items-start gap-3 ${
                      selected
                        ? 'bg-[#390B19] text-[#F2E8D5] border-[#C6A15B]'
                        : 'bg-white text-[#242020] border-[#C6A15B]/40 hover:border-[#5A1026]'
                    }`}
                  >
                    <FileText
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        selected ? 'text-[#DFC389]' : 'text-[#5A1026]'
                      }`}
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[10px] tracking-wider ${
                            selected ? 'text-[#DFC389]' : 'text-[#79533C]'
                          }`}
                        >
                          {doc.code}
                        </span>
                        <span
                          className={`text-[10px] ${
                            selected ? 'text-[#F2E8D5]/70' : 'text-[#79533C]'
                          }`}
                        >
                          {doc.dateLabel}
                        </span>
                      </div>
                      <div className="font-heading text-sm font-semibold leading-snug">
                        {doc.title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Archival Document Folio Preview */}
            <motion.article
              key={activeDoc.id}
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              role="tabpanel"
              className="lg:col-span-7 bg-white border border-[#C6A15B]/60 overflow-hidden"
            >
              <div className="relative h-52 sm:h-60 bg-[#390B19] overflow-hidden">
                <img
                  src={activeDoc.previewImage}
                  alt={activeDoc.previewAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#390B19] via-[#390B19]/35 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#DFC389]">
                    <span className="font-mono">{activeDoc.code}</span>
                    <span>{activeDoc.classification}</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl text-[#F2E8D5]">
                    {activeDoc.title}
                  </h3>
                  <p className="text-[10px] text-[#F2E8D5]/70 italic">
                    {activeDoc.previewDisclosure}
                  </p>
                </div>
              </div>

              <div className="p-6 sm:p-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#79533C]/15 text-xs">
                  <span className="text-[#79533C]">
                    Instrument Date: <strong className="text-[#390B19]">{activeDoc.dateLabel}</strong>
                  </span>
                  <span className="font-semibold text-[#5A1026]">{activeDoc.statusLabel}</span>
                </div>

                <div className="space-y-2">
                  <h4 className="font-heading text-sm text-[#390B19] font-semibold">
                    Institutional Scope &amp; Purpose
                  </h4>
                  <p className="text-xs sm:text-sm text-[#242020]/85 leading-relaxed">
                    {activeDoc.purpose}
                  </p>
                </div>

                <div className="space-y-2">
                  <h4 className="font-heading text-sm text-[#390B19] font-semibold">
                    Key Documented Elements
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#242020]/85 list-disc pl-4 leading-relaxed">
                    {activeDoc.keyProvisions.map((prov) => (
                      <li key={prov}>{prov}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 bg-[#F2E8D5] border border-[#C6A15B]/50 text-xs text-[#390B19] leading-relaxed">
                  <strong className="text-[#5A1026]">Mandatory Legal Qualification:</strong>{' '}
                  {activeDoc.mandatoryQualification}
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      user ? onEnterPortal(activeDoc.actionPortal) : onOpenAuth('login')
                    }
                    className="px-5 py-2.5 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#DFC389]" />
                    {activeDoc.actionLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('terms')}
                    className="text-xs font-semibold text-[#5A1026] hover:underline"
                  >
                    Read Full Legal Disclosures →
                  </button>
                </div>
              </div>
            </motion.article>
          </div>
        </div>
      </section>

      {/* =====================================================================
          6. SIX INSTITUTIONAL FOUNDATIONS
         ===================================================================== */}
      <section className="bg-[#FAF6EE] py-16 md:py-24">
        <div className="max-w-6xl mx-auto px-6 space-y-12">
          <InstitutionalSectionHeader
            kicker="INSTITUTIONAL MANDATE"
            title="Six Institutional Foundations"
            subtitle="Structured across PPLA's Founding Charter and digital architecture, clearly distinguishing live operational infrastructure from planned or committee-ratified initiatives."
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                num: '01',
                icon: <ScrollText className="w-4 h-4 text-[#C6A15B]" />,
                title: 'Ancestral & Historical Preservation',
                status: `${publicStats?.publishedPublicArchiveItems ?? 0} Published Public Archive Items · Curated Workflow Operational`,
                body: 'Safeguarding historical documents, oral testimonies, civil registry citations, and verified family photographs under non-auto-publishing curatorial oversight by the Heritage & Archives Committee.',
                target: 'family-heritage' as PublicPageId,
                linkText: 'Explore Family Heritage',
              },
              {
                num: '02',
                icon: <Users className="w-4 h-4 text-[#C6A15B]" />,
                title: 'Multi-Generational Genealogy & RA 10173 Privacy',
                status: `${publicStats?.publishedPublicAncestors ?? 0} Published Public Ancestor Profiles · Living-Person Shield Active`,
                body: 'Connecting verified descendant branches across Nueva Era and the global diaspora with mandatory source evidence and strict living-person privacy shields under Republic Act No. 10173.',
                target: 'privacy' as PublicPageId,
                linkText: 'Review Privacy Protections',
              },
              {
                num: '03',
                icon: <BookOpen className="w-4 h-4 text-[#C6A15B]" />,
                title: 'Cultural & Traditional Craft Continuity',
                status: 'Planned & Ongoing Committee-Led Preservation Initiatives',
                body: 'Promoting respectful appreciation of traditional bronze gong and hardwood drum music, handloom artistry, ancestral architecture, and regional cultural identity.',
                target: 'cultural-preservation' as PublicPageId,
                linkText: 'Explore Cultural Preservation',
              },
              {
                num: '04',
                icon: <Landmark className="w-4 h-4 text-[#C6A15B]" />,
                title: 'Democratic Governance & Board Accountability',
                status: `${publicStats?.activeTrustees ?? 0} / 9 Trustee Seats Configured · ${publicStats?.activeCommittees ?? 9} Standing Committees`,
                body: 'A nine-seat staggered Board of Trustees, nine constitutional standing committees, automated General Assembly quorum calculations, and auditable Board resolutions.',
                target: 'board' as PublicPageId,
                linkText: 'View Board of Trustees',
              },
              {
                num: '05',
                icon: <Shield className="w-4 h-4 text-[#C6A15B]" />,
                title: 'Education, Scholarships & Youth Formation',
                status: 'Planned Programs · Youth Participant Category Established',
                body: 'Advancing scholarships, academic mentorship, and age-appropriate Youth Participant formation to prepare future generations of heritage stewards.',
                target: 'education-youth' as PublicPageId,
                linkText: 'Explore Education & Youth',
              },
              {
                num: '06',
                icon: <Scale className="w-4 h-4 text-[#C6A15B]" />,
                title: 'Community Development & Nueva Era Partnerships',
                status: `${publicStats?.publicPrograms ?? 0} Published Public Programs · Dual-Authorized Treasury Controls`,
                body: 'Building structured, budgeted, and transparent civic assistance, humanitarian outreach, and local partnerships rooted in Nueva Era, Ilocos Norte.',
                target: 'community-development' as PublicPageId,
                linkText: 'Explore Community Development',
              },
            ].map((item) => (
              <motion.article
                key={item.num}
                initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="p-6 bg-white border border-[#C6A15B]/45 border-t-2 border-t-[#5A1026] flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs text-[#C6A15B] font-semibold tabular-nums">
                      FOUNDATION {item.num}
                    </span>
                    {item.icon}
                  </div>
                  <h3 className="font-heading text-base text-[#390B19]">{item.title}</h3>
                  <p className="text-[11px] font-medium text-[#79533C]">{item.status}</p>
                  <p className="text-xs text-[#242020]/82 leading-relaxed">{item.body}</p>
                </div>
                <div className="pt-3 border-t border-[#79533C]/15">
                  <button
                    type="button"
                    onClick={() => onNavigate(item.target)}
                    className="text-xs font-semibold text-[#5A1026] hover:underline inline-flex items-center gap-1"
                  >
                    {item.linkText} <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          7. GOVERNANCE & FOUNDING PRINCIPLES + ANIMATED HERITAGE SYMBOLS
         ===================================================================== */}
      <section className="bg-[#F2E8D5] py-16 md:py-22 border-t border-[#C6A15B]/40">
        <div className="max-w-6xl mx-auto px-6 space-y-12">
          <InstitutionalSectionHeader
            kicker="CONSTITUTIONAL SAFEGUARDS"
            title="Governance & Founding Principles"
            subtitle="Built into both PPLA's institutional doctrine and its server-enforced software controls so no single actor can bypass accountability."
            action={
              <button
                type="button"
                onClick={() => onNavigate('committees')}
                className="text-xs font-semibold text-[#5A1026] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                View 9 Standing Committees <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                title: 'Separation of Powers',
                text: 'Technical System Administrators are explicitly barred from officer authority, Board votes, financial disbursement approval, and private member PII or ethics files.',
              },
              {
                title: 'Dual Financial Authorization',
                text: 'Every disbursement requires dual approval from distinct authorized officers, sequential Official Receipts and Check Vouchers, and immutable audit logs.',
              },
              {
                title: 'Election & Ballot Safeguard',
                text: 'Voter lists are sealed via SHA-256 snapshot; binding electronic secret ballots remain disabled unless an independently audited cryptographic voting system is authorized.',
              },
              {
                title: 'RA 10173 & RA 11232 Fidelity',
                text: 'Living-person genealogy is shielded by default, consent is audibly logged, and SEC pre-incorporation disclosures remain visible until officially verified.',
              },
            ].map((principle) => (
              <div
                key={principle.title}
                className="p-5 bg-white border border-[#C6A15B]/45 space-y-2"
              >
                <h3 className="font-heading text-sm font-semibold text-[#5A1026]">
                  {principle.title}
                </h3>
                <p className="text-xs text-[#242020]/82 leading-relaxed">{principle.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Heritage Symbols with Animated Descriptions */}
      <AncestralSymbols />

      {/* =====================================================================
          8. ANCESTRAL HERITAGE & HISTORICAL PHOTO GALLERY (WITH LIGHTBOX)
         ===================================================================== */}
      <section className="bg-[#FAF6EE] py-16 md:py-24 border-t border-[#C6A15B]/40">
        <div className="max-w-6xl mx-auto px-6 space-y-12">
          <div className="space-y-6">
            <InstitutionalSectionHeader
              kicker="VISUAL HERITAGE & ARCHIVAL GALLERY"
              title="Nueva Era Highlands, Craft & Archival Studies"
              subtitle="Every illustrative AI-generated visual below is clearly labeled so visitors can always distinguish artistic heritage visualizations from verified primary historical photographs."
            />

            {/* Authentic Photograph Contribution Notice */}
            <div className="p-5 bg-[#F2E8D5] border border-[#C6A15B]/55 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-[#5A1026]">
                  Genuine Historical Photographs &amp; Local Provenance Standard
                </p>
                <p className="text-[#242020]/82 leading-relaxed">
                  Verified archival photographs of Nueva Era, ancestral family homes, and historical gatherings will be displayed alongside their documentary citations once uploaded and authenticated by the Heritage &amp; Archives Committee. No AI-generated image is presented as an actual historical photograph.
                </p>
              </div>
              <button
                type="button"
                onClick={() => (user ? onEnterPortal('genealogy') : onOpenAuth('login'))}
                className="px-4 py-2 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                Submit Verified Photo
              </button>
            </div>

            {/* Category Filter Controls */}
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter Heritage Gallery">
              {GALLERY_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={galleryCategory === cat}
                  onClick={() => {
                    setGalleryCategory(cat);
                    setLightboxIndex(null);
                  }}
                  className={`px-3.5 py-2 text-xs font-medium border transition-colors whitespace-nowrap ${
                    galleryCategory === cat
                      ? 'bg-[#5A1026] text-[#F2E8D5] border-[#5A1026]'
                      : 'bg-white text-[#390B19] border-[#C6A15B]/45 hover:border-[#5A1026]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Responsive Photo Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredGallery.map((item, idx) => (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="group text-left bg-white border border-[#C6A15B]/45 overflow-hidden flex flex-col hover:border-[#5A1026] transition-colors"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#390B19]">
                  <img
                    src={item.src}
                    alt={item.alt}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#390B19]/80 via-transparent to-transparent" />
                  <span className="absolute bottom-2.5 left-3 right-3 text-[10px] tracking-[0.14em] text-[#DFC389] font-medium truncate">
                    {item.category.toUpperCase()}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div className="space-y-1">
                    <h3 className="font-heading text-sm text-[#390B19] group-hover:text-[#5A1026] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-[#242020]/78 leading-relaxed line-clamp-3">
                      {item.description}
                    </p>
                  </div>
                  <span className="text-[10px] italic text-[#79533C] pt-2 border-t border-[#79533C]/15">
                    {item.disclosureLabel}
                  </span>
                </div>
              </motion.button>
            ))}
          </div>

          <GoldOrnamentalDivider />

          {/* Living Cultural Motion Showcases */}
          <div className="space-y-6">
            <InstitutionalSectionHeader
              kicker="LIVING CULTURAL TRADITIONS"
              title="Ceremonial Instruments & Handloom Heritage"
              subtitle="Interactive visual animations celebrating ceremonial bronze gongs, hardwood drums, and indigenous-inspired weaving (reduced-motion safe, zero auto-played audio)."
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <GongAnimation />
              <DrumAnimation />
            </div>
            <WeavingAnimation />
          </div>
        </div>
      </section>

      {/* Accessible Lightbox Modal */}
      {lightboxIndex !== null && filteredGallery[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 bg-[#242020]/90 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={filteredGallery[lightboxIndex].title}
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="max-w-4xl w-full bg-[#390B19] text-[#F2E8D5] border border-[#C6A15B]/60 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#C6A15B]/30 flex items-center justify-between gap-4">
              <span className="text-xs tracking-[0.18em] text-[#DFC389]">
                {filteredGallery[lightboxIndex].category.toUpperCase()} · {lightboxIndex + 1} /{' '}
                {filteredGallery.length}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close gallery viewer"
                className="p-1.5 text-[#F2E8D5] hover:text-[#DFC389]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative bg-black/40 max-h-[60vh] overflow-hidden flex items-center justify-center">
              <img
                src={filteredGallery[lightboxIndex].src}
                alt={filteredGallery[lightboxIndex].alt}
                referrerPolicy="no-referrer"
                className="max-h-[60vh] w-auto object-contain"
              />
              {filteredGallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex - 1 + filteredGallery.length) % filteredGallery.length
                      )
                    }
                    aria-label="Previous image"
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-[#390B19]/85 border border-[#C6A15B]/50 text-[#F2E8D5] hover:bg-[#5A1026]"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex + 1) % filteredGallery.length)
                    }
                    aria-label="Next image"
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-[#390B19]/85 border border-[#C6A15B]/50 text-[#F2E8D5] hover:bg-[#5A1026]"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
            <div className="p-5 sm:p-6 space-y-2">
              <h3 className="font-heading text-lg text-[#F2E8D5]">
                {filteredGallery[lightboxIndex].title}
              </h3>
              <p className="text-xs sm:text-sm text-[#F2E8D5]/85 leading-relaxed">
                {filteredGallery[lightboxIndex].description}
              </p>
              <p className="text-[11px] italic text-[#DFC389]">
                {filteredGallery[lightboxIndex].disclosureLabel}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          9. GENERATIONAL LEGACY CLOSING SECTION
         ===================================================================== */}
      <GenerationalLegacySection
        onBecomeMember={() => onNavigate('membership-apply')}
        onExplorePrograms={() => onNavigate('programs')}
        onExploreYouth={() => onNavigate('education-youth')}
      />
    </div>
  );
};
