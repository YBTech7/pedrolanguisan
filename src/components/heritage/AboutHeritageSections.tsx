import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Expand,
  Globe,
  HeartHandshake,
  Landmark,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { PPLA_ASSETS, PPLA_MOTTO } from '../../lib/assets.ts';
import type { AuthUser, InstitutionalSettings } from '../../shared/types.ts';
import { PplaEmblem, TribalDivider } from '../BrandElements.tsx';
import {
  AnimatedMountainBackground,
  CulturalCelebrationShowcase,
  DrumAnimation,
  GongAnimation,
  TribalPatternOverlay,
  WeavingAnimation,
} from './HeritageMotionPrimitives.tsx';

export type AboutNavTarget =
  | 'home'
  | 'about'
  | 'vision-mission'
  | 'founding-history'
  | 'pedro-perlas-languisan'
  | 'family-heritage'
  | 'board'
  | 'committees'
  | 'programs'
  | 'education-youth'
  | 'cultural-preservation'
  | 'community-development'
  | 'membership-info'
  | 'membership-apply';

/* ============================================================================
   SECTION 1 — IMMERSIVE HERITAGE HERO
   ============================================================================ */
export const HeritageHero: React.FC<{
  incorporationStatus?: string;
  onExploreHeritage: () => void;
  onDiscoverHistory: () => void;
  onBecomeMember: () => void;
}> = ({ incorporationStatus, onExploreHeritage, onDiscoverHistory, onBecomeMember }) => {
  const prefersReduced = useReducedMotion();
  const isIncorporated = incorporationStatus === 'INCORPORATED_VERIFIED';

  return (
    <section className="relative bg-[#390B19] text-[#F2E8D5] overflow-hidden border-b border-[#C6A15B]/35">
      {/* Layered Nueva Era mountain landscape with parallax & mist */}
      <AnimatedMountainBackground
        imageSrc={PPLA_ASSETS.nuevaEraMountains}
        imageAlt="Misty mountain ridges of Nueva Era, Ilocos Norte inspired by Mount Simminublan at sunrise"
        scrimTone="hero"
      />

      {/* Moving antique gold tribal-inspired geometry across top & bottom */}
      <TribalPatternOverlay variant="gold" position="background" />

      <div className="relative max-w-6xl mx-auto px-6 pt-16 pb-14 md:pt-24 md:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Primary Identity & Narrative */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-8 space-y-6"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tracking-[0.2em] text-[#C6A15B] font-medium">
              <span>ABOUT THE ASSOCIATION</span>
              <span aria-hidden="true">·</span>
              <span>NUEVA ERA, ILOCOS NORTE &amp; GLOBAL DESCENDANTS</span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.35rem] leading-[1.12] tracking-wide text-[#F2E8D5]">
              OUR ANCESTRY.
              <br />
              OUR IDENTITY.
              <br />
              <span className="text-[#DFC389]">OUR ENDURING LEGACY.</span>
            </h1>

            <p className="text-sm sm:text-base text-[#F2E8D5]/90 leading-relaxed max-w-2xl">
              The Pedro Perlas Languisan Association is dedicated to honoring our ancestors, preserving our family heritage, strengthening unity, and empowering future generations through democratic governance and meaningful community service.
            </p>

            {/* Primary & Secondary CTAs (Single-line controls) */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={onExploreHeritage}
                className="px-6 py-3 bg-[#C6A15B] hover:bg-[#DFC389] text-[#390B19] text-sm font-semibold tracking-wide transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                Explore Our Heritage
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onDiscoverHistory}
                className="px-5 py-3 border border-[#C6A15B]/75 hover:bg-[#C6A15B]/15 text-[#F2E8D5] text-sm font-medium tracking-wide transition-colors whitespace-nowrap shrink-0"
              >
                Discover Our History
              </button>
              <button
                type="button"
                onClick={onBecomeMember}
                className="px-5 py-3 border border-[#F2E8D5]/35 hover:border-[#C6A15B] hover:text-[#DFC389] text-[#F2E8D5] text-sm font-medium tracking-wide transition-colors whitespace-nowrap shrink-0"
              >
                Become a Member
              </button>
            </div>
          </motion.div>

          {/* Prominent Unaltered Official Circular Emblem */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.75, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-4 flex flex-col items-center lg:items-end"
          >
            <div className="relative p-4 sm:p-5 rounded-full border border-[#C6A15B]/45 bg-[#390B19]/65 backdrop-blur-xs">
              <PplaEmblem size="xl" surface="dark" />
            </div>
            <p className="mt-4 font-display text-xs tracking-[0.2em] text-[#DFC389] text-center lg:text-right">
              OFFICIAL EMBLEM OF PPLA
            </p>
            <p className="mt-1 font-formal italic text-sm text-[#F2E8D5]/80 text-center lg:text-right max-w-xs">
              &ldquo;{PPLA_MOTTO.full}&rdquo;
            </p>
          </motion.div>
        </div>

        {/* Authoritative Pre-Incorporation Status Ribbon (Preserved transparently) */}
        <div className="mt-12 pt-5 border-t border-[#C6A15B]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#F2E8D5]/80">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-[#C6A15B] font-semibold tracking-wider uppercase">
              Institutional Registration Status:
            </span>
            <span>
              {isIncorporated
                ? 'Philippine SEC Certificate of Incorporation Verified'
                : 'Pre-Incorporation — Pending Official Philippine SEC Certificate Verification'}
            </span>
          </div>
          <span className="text-[#DFC389]/85 whitespace-nowrap">
            Mount Simminublan &amp; Nueva Era Heritage
          </span>
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
   SECTION 2 — OUR ANCESTRAL IDENTITY (+ Preserved Legal Disclosures)
   ============================================================================ */
export const AncestralIdentitySection: React.FC<{
  settings: Partial<InstitutionalSettings>;
  onNavigate: (page: AboutNavTarget) => void;
}> = ({ settings, onNavigate }) => {
  const isIncorporated = settings.incorporation_status === 'INCORPORATED_VERIFIED';
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section className="max-w-6xl mx-auto px-6 py-16 md:py-24 space-y-16">
      {/* Editorial Intro + Large Ancestral Mountain Imagery */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <p className="text-xs tracking-[0.2em] text-[#79533C] font-medium">
              01 · OUR ANCESTRAL IDENTITY
            </p>
            <h2 className="font-display text-2xl sm:text-3xl md:text-4xl text-[#390B19] leading-snug">
              Born in the Highlands of Nueva Era, Built to Endure for Generations
            </h2>
            <p className="text-sm md:text-base leading-relaxed text-[#242020]/90 first-letter:text-5xl first-letter:font-display first-letter:text-[#5A1026] first-letter:float-left first-letter:mr-3 first-letter:leading-none">
              The Pedro Perlas Languisan Association (PPLA) exists to honor our ancestors, preserve verifiable family and cultural heritage, and empower future generations through transparent democratic governance and structured community service.
            </p>
            <p className="text-sm leading-relaxed text-[#242020]/80">
              Rooted in the historic mountain communities of Nueva Era, Ilocos Norte, our institution brings together branches of the Languisan family and community partners in a shared commitment to genealogical rigor, living cultural expression, education, and accountable stewardship.
            </p>
          </div>

          <div className="flex flex-wrap gap-5 pt-2 text-xs sm:text-sm font-semibold text-[#5A1026]">
            <button
              type="button"
              onClick={() => onNavigate('vision-mission')}
              className="hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Vision &amp; Mission <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('founding-history')}
              className="hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Founding History <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('family-heritage')}
              className="hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Family Heritage <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col">
          <div className="relative flex-1 min-h-[280px] overflow-hidden border border-[#C6A15B]/45 bg-[#390B19]">
            {!imgFailed ? (
              <img
                src={PPLA_ASSETS.heroMountains}
                alt="Sunlit Northern Philippine mountain ranges and ancestral valleys symbolizing PPLA roots"
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#5A1026] to-[#390B19]" />
            )}
            <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-[#390B19]/90 via-[#390B19]/50 to-transparent text-[#F2E8D5]">
              <p className="text-[11px] tracking-[0.18em] text-[#DFC389]">
                ANCESTRAL HOMELAND · NUEVA ERA, ILOCOS NORTE
              </p>
              <p className="font-heading text-sm mt-1">
                Mountain ridges, fertile valleys, and ancestral settlements that shaped our lineage.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Preserved Authoritative Institutional Records & Official Brand Heritage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 bg-[#F2E8D5] border border-[#C6A15B]/50 space-y-3 text-sm">
          <p className="text-xs tracking-[0.18em] text-[#79533C] font-medium">
            TRANSPARENCY &amp; STATUTORY DISCLOSURE
          </p>
          <h3 className="font-heading text-lg text-[#5A1026]">
            Authoritative Institutional Records
          </h3>
          <p className="text-[#242020]/90">
            <strong>Founding Charter &amp; Bylaws Status:</strong>{' '}
            {settings.founding_charter_status?.replaceAll('_', ' ') || 'Pending authorized upload'}
          </p>
          <p className="text-[#242020]/90 leading-relaxed">
            <strong>SEC Registration &amp; Incorporation Status:</strong>{' '}
            {isIncorporated
              ? `Verified SEC Registration No. ${settings.sec_registration_number} (${settings.sec_certificate_date})`
              : 'Pre-Incorporation — PPLA is not represented as an incorporated entity until the official Philippine SEC Certificate of Incorporation is verified and recorded by authorized officers.'}
          </p>
        </div>

        <div className="lg:col-span-5 p-6 sm:p-8 bg-[#390B19] text-[#F2E8D5] border border-[#C6A15B]/45 space-y-3 text-sm">
          <p className="text-xs tracking-[0.18em] text-[#C6A15B] font-medium">
            HERALDIC STEWARDSHIP
          </p>
          <h3 className="font-heading text-lg text-[#F2E8D5]">Official Brand Heritage</h3>
          <p className="text-[#F2E8D5]/85 leading-relaxed">
            Our circular institutional emblem carries the PPLA central shield, ancestral mountain sunrise, traditional homes, ceremonial gong and drum, laurel branches, and tribal-inspired geometric weave—preserved without alteration across all official communications and certificates.
          </p>
        </div>
      </div>

      {/* Animated Traditional Gong & Drum Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <GongAnimation />
        <DrumAnimation />
      </div>

      {/* Animated Traditional Weaving Sequence */}
      <WeavingAnimation />

      {/* Animated Cultural Celebration & Community Activities */}
      <CulturalCelebrationShowcase onExplorePrograms={() => onNavigate('cultural-preservation')} />
    </section>
  );
};

/* ============================================================================
   SECTION 3 — INTERACTIVE CULTURAL HERITAGE GALLERY (8 Categories + Lightbox)
   ============================================================================ */
interface GalleryItem {
  id: string;
  category:
    | 'Ancestral Mountains'
    | 'Traditional Gong and Drum'
    | 'Indigenous-Inspired Weaving'
    | 'Ancestral Homes'
    | 'Family Gatherings'
    | 'Cultural Traditions'
    | 'Community Celebrations'
    | 'Intergenerational Heritage';
  title: string;
  description: string;
  src: string;
  alt: string;
  attribution: string;
}

const GALLERY_CATEGORIES = [
  'All',
  'Ancestral Mountains',
  'Traditional Gong and Drum',
  'Indigenous-Inspired Weaving',
  'Ancestral Homes',
  'Family Gatherings',
  'Cultural Traditions',
  'Community Celebrations',
  'Intergenerational Heritage',
] as const;

const HERITAGE_GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-mountains',
    category: 'Ancestral Mountains',
    title: 'Highlands Inspired by Mount Simminublan',
    description:
      'Morning mist rolling across green mountain ridges and terraced foothills of Nueva Era, Ilocos Norte—a timeless symbol of ancestral endurance and grounding.',
    src: PPLA_ASSETS.nuevaEraMountains,
    alt: 'Panoramic green mountain ridges with drifting morning mist and valley settlements inspired by Mount Simminublan and Nueva Era, Ilocos Norte',
    attribution: 'Original PPLA Heritage Visualization · Nueva Era Highlands',
  },
  {
    id: 'gal-gong',
    category: 'Traditional Gong and Drum',
    title: 'Ceremonial Bronze Gong & Wooden Beater',
    description:
      'Hammered bronze resonant gong accompanied by a hand-carved wooden beater and braided cord, symbolizing communal gathering and ancestral remembrance.',
    src: PPLA_ASSETS.ceremonialGong,
    alt: 'Traditional hammered bronze ceremonial gong resting beside a carved wooden beater and braided cord on imperial maroon cloth',
    attribution: 'Original PPLA Cultural Instrument Study',
  },
  {
    id: 'gal-drum',
    category: 'Traditional Gong and Drum',
    title: 'Hand-Carved Wooden Drum & Fiber Bindings',
    description:
      'Carved hardwood vessel with natural stretched hide and tensioned fiber cords, providing steady rhythmic cadence for traditional gatherings.',
    src: PPLA_ASSETS.traditionalDrum,
    alt: 'Hand-carved hardwood drum with natural leather head and rope bindings resting beside woven earth-toned textiles',
    attribution: 'Original PPLA Cultural Instrument Study',
  },
  {
    id: 'gal-weaving',
    category: 'Indigenous-Inspired Weaving',
    title: 'Handloom Craftsmanship in Maroon & Gold',
    description:
      'Artisan hands guiding natural warp and weft threads across a traditional wooden handloom in contemporary PPLA-inspired maroon, bronze, ivory, and antique gold geometry.',
    src: PPLA_ASSETS.handloomWeaving,
    alt: 'Filipino artisan hands weaving maroon, gold, and ivory geometric fabric on a wooden handloom',
    attribution: 'Contemporary PPLA-Inspired Textile Study (Not an attributed historical motif)',
  },
  {
    id: 'gal-homes',
    category: 'Ancestral Homes',
    title: 'Traditional Northern Philippine Timber Homes',
    description:
      'Elevated wooden rural homes surrounded by terraced agricultural land and mountain ridges, representing kinship, shelter, and family continuity.',
    src: PPLA_ASSETS.ancestralHomes,
    alt: 'Traditional Northern Philippine wooden ancestral homes set amidst green terraced mountain foothills',
    attribution: 'Original PPLA Architectural Heritage Visualization',
  },
  {
    id: 'gal-family',
    category: 'Family Gatherings',
    title: 'Multi-Generational Kinship & Storytelling',
    description:
      'Elders, parents, and children gathered inside a highland hardwood pavilion sharing oral family histories, hospitality, and acoustic music.',
    src: PPLA_ASSETS.familyGathering,
    alt: 'Multi-generational Filipino family sharing stories around a table in an open timber highland pavilion overlooking mountains',
    attribution: 'Original PPLA Community & Kinship Visualization',
  },
  {
    id: 'gal-traditions',
    category: 'Cultural Traditions',
    title: 'Ceremonial Instruments & Woven Regalia',
    description:
      'Traditional gong, drum, and geometric handwoven textiles preserved as tactile bridges connecting ancestral artistry with contemporary stewardship.',
    src: PPLA_ASSETS.gongAndDrum,
    alt: 'Traditional ceremonial brass gong and wooden drum arranged with maroon and antique gold woven textile',
    attribution: 'Original PPLA Cultural Preservation Study',
  },
  {
    id: 'gal-celebrations',
    category: 'Community Celebrations',
    title: 'Community Learning & Heritage Fellowship',
    description:
      'Shared institutional spaces bringing together descendants, scholars, and community partners for educational workshops and cultural milestones.',
    src: PPLA_ASSETS.communityHall,
    alt: 'Warm timber community study hall and heritage gathering center overlooking misty green mountain ridges',
    attribution: 'Original PPLA Community Development Visualization',
  },
  {
    id: 'gal-intergenerational',
    category: 'Intergenerational Heritage',
    title: 'Facing the Sunrise Together Across Generations',
    description:
      'Elders, adults, and young descendants standing united along a mountain overlook at dawn—carrying ancestral memory forward to future generations.',
    src: PPLA_ASSETS.intergenerationalVista,
    alt: 'Filipino elders, parents, and youth standing together overlooking misty Northern Philippine mountain ridges at sunrise',
    attribution: 'Original PPLA Generational Continuity Visualization',
  },
];

export const HeritageGallery: React.FC = () => {
  const prefersReduced = useReducedMotion();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [failedMap, setFailedMap] = useState<Record<string, boolean>>({});

  const filteredItems =
    selectedCategory === 'All'
      ? HERITAGE_GALLERY_ITEMS
      : HERITAGE_GALLERY_ITEMS.filter((item) => item.category === selectedCategory);

  const activeIndex = lightboxId ? filteredItems.findIndex((i) => i.id === lightboxId) : -1;
  const activeItem = activeIndex >= 0 ? filteredItems[activeIndex] : null;

  useEffect(() => {
    if (!activeItem) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxId(null);
      if (e.key === 'ArrowRight') {
        const next = filteredItems[(activeIndex + 1) % filteredItems.length];
        if (next) setLightboxId(next.id);
      }
      if (e.key === 'ArrowLeft') {
        const prev = filteredItems[(activeIndex - 1 + filteredItems.length) % filteredItems.length];
        if (prev) setLightboxId(prev.id);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeItem, activeIndex, filteredItems]);

  return (
    <section
      id="cultural-heritage-gallery"
      className="bg-[#F2E8D5] border-y border-[#79533C]/25 py-16 md:py-24"
    >
      <div className="max-w-6xl mx-auto px-6 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs tracking-[0.2em] text-[#79533C] font-medium">
              02 · CULTURAL HERITAGE GALLERY
            </p>
            <h2 className="font-display text-2xl sm:text-3xl md:text-4xl text-[#390B19]">
              Visual Chronicle of Land, Craft &amp; Community
            </h2>
            <p className="text-sm text-[#242020]/80 leading-relaxed">
              Explore original cultural themes representing our ancestral mountains, ceremonial instruments, weaving traditions, rural homes, and intergenerational kinship. Select any frame for full-screen inspection.
            </p>
          </div>
          <p className="text-xs text-[#79533C] tabular-nums shrink-0">
            Showing {filteredItems.length} of {HERITAGE_GALLERY_ITEMS.length} curated plates
          </p>
        </div>

        {/* Category Filter Tabs (Functional Segmented Buttons) */}
        <div
          className="flex items-center gap-2 overflow-x-auto pb-2"
          role="tablist"
          aria-label="Filter Cultural Heritage Gallery by category"
        >
          {GALLERY_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#5A1026] text-[#F2E8D5] border-[#5A1026]'
                    : 'bg-[#FAF6EE] text-[#390B19] border-[#79533C]/25 hover:border-[#C6A15B]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Responsive Curated Gallery Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filteredItems.map((item, idx) => (
            <motion.article
              key={item.id}
              layout={!prefersReduced}
              initial={prefersReduced ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45, delay: Math.min(idx * 0.05, 0.25), ease: [0.16, 1, 0.3, 1] }}
              className="group bg-[#FAF6EE] border border-[#C6A15B]/40 flex flex-col overflow-hidden transition-transform duration-200 hover:-translate-y-1"
            >
              <button
                type="button"
                onClick={() => setLightboxId(item.id)}
                className="relative aspect-[4/3] w-full overflow-hidden bg-[#390B19] text-left focus-visible:outline-2 focus-visible:outline-[#C6A15B]"
                aria-label={`Open full-screen viewer for ${item.title}`}
              >
                {!failedMap[item.id] ? (
                  <img
                    src={item.src}
                    alt={item.alt}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    onError={() => setFailedMap((prev) => ({ ...prev, [item.id]: true }))}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#5A1026] to-[#390B19] text-[#F2E8D5]">
                    <PplaEmblem size="md" surface="dark" className="mb-3" />
                    <span className="font-heading text-xs">{item.title}</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#390B19]/75 via-transparent to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />
                <span className="absolute top-3 right-3 p-2 bg-[#390B19]/75 text-[#DFC389] border border-[#C6A15B]/40 opacity-85 group-hover:opacity-100 transition-opacity">
                  <Expand className="w-3.5 h-3.5" />
                </span>
                <span className="absolute bottom-3 left-3.5 text-[11px] tracking-[0.14em] text-[#DFC389] font-medium">
                  {item.category}
                </span>
              </button>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <h3 className="font-heading text-base text-[#390B19] group-hover:text-[#5A1026] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#242020]/80">{item.description}</p>
                </div>
                <p className="text-[11px] font-heading italic text-[#79533C] pt-2 border-t border-[#79533C]/15">
                  {item.attribution}
                </p>
              </div>
            </motion.article>
          ))}
        </div>
      </div>

      {/* Full-Screen Accessible Lightbox Viewer */}
      <AnimatePresence>
        {activeItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-label={activeItem.title}
            className="fixed inset-0 z-50 bg-[#1B050B]/95 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
            onClick={() => setLightboxId(null)}
          >
            <div
              className="relative max-w-5xl w-full bg-[#390B19] border border-[#C6A15B]/50 text-[#F2E8D5] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#C6A15B]/30">
                <div className="flex items-center gap-2 text-xs text-[#DFC389] truncate">
                  <span>{activeItem.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {activeIndex + 1} / {filteredItems.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxId(null)}
                  aria-label="Close full-screen viewer"
                  className="p-1.5 text-[#F2E8D5] hover:text-[#DFC389] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="relative bg-[#242020] max-h-[65vh] flex items-center justify-center overflow-hidden">
                <img
                  src={activeItem.src}
                  alt={activeItem.alt}
                  referrerPolicy="no-referrer"
                  className="max-h-[65vh] w-auto object-contain"
                />
                {filteredItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const prev =
                          filteredItems[(activeIndex - 1 + filteredItems.length) % filteredItems.length];
                        if (prev) setLightboxId(prev.id);
                      }}
                      aria-label="Previous image"
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 bg-[#390B19]/85 hover:bg-[#5A1026] text-[#DFC389] border border-[#C6A15B]/45 transition-colors"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = filteredItems[(activeIndex + 1) % filteredItems.length];
                        if (next) setLightboxId(next.id);
                      }}
                      aria-label="Next image"
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 bg-[#390B19]/85 hover:bg-[#5A1026] text-[#DFC389] border border-[#C6A15B]/45 transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              <div className="p-5 sm:p-6 space-y-2">
                <h3 className="font-heading text-lg sm:text-xl text-[#F2E8D5]">{activeItem.title}</h3>
                <p className="text-xs sm:text-sm text-[#F2E8D5]/85 leading-relaxed">
                  {activeItem.description}
                </p>
                <p className="text-xs font-heading italic text-[#DFC389]/80 pt-1">
                  {activeItem.attribution}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

/* ============================================================================
   SECTION 4 — OUR ANCESTRAL SYMBOLS (6 Interactive Viewport-Animated Symbols)
   ============================================================================ */
interface SymbolItem {
  id: string;
  name: string;
  meaning: string;
  detail: string;
  svg: React.ReactNode;
}

const ANCESTRAL_SYMBOLS: SymbolItem[] = [
  {
    id: 'mountain',
    name: 'Mountain',
    meaning: 'Ancestral roots, strength, identity and continuity.',
    detail:
      'Inspired by the highlands surrounding Nueva Era, Ilocos Norte, the mountain peaks at the crown of the PPLA shield stand for steadfast character and generational permanence.',
    svg: (
      <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" aria-hidden="true">
        <path d="M8 48L26 18L37 35L45 24L56 48H8Z" stroke="#C6A15B" strokeWidth="2" fill="#C6A15B" fillOpacity="0.14" />
        <path d="M21 26L26 18L31 26L26 23L21 26Z" fill="#DFC389" />
        <circle cx="48" cy="14" r="4" stroke="#DFC389" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    id: 'gong',
    name: 'Gong',
    meaning: 'Community gathering, remembrance and cultural expression.',
    detail:
      'The hammered bronze gong calls scattered kin back into circle—bridging solemn remembrance of elders with celebratory kinship.',
    svg: (
      <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" aria-hidden="true">
        <circle cx="32" cy="34" r="19" stroke="#C6A15B" strokeWidth="2" fill="#C6A15B" fillOpacity="0.14" />
        <circle cx="32" cy="34" r="11" stroke="#DFC389" strokeWidth="1.2" strokeDasharray="3 3" />
        <circle cx="32" cy="34" r="4.5" fill="#C6A15B" />
        <path d="M20 13H44" stroke="#DFC389" strokeWidth="2" />
        <path d="M25 13V17M39 13V17" stroke="#DFC389" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    id: 'drum',
    name: 'Drum',
    meaning: 'Rhythm, unity and collective participation.',
    detail:
      'Hand-carved wood and tensioned bindings symbolize collective discipline and harmony—every member contributing to the shared pulse of the Association.',
    svg: (
      <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" aria-hidden="true">
        <ellipse cx="32" cy="18" rx="16" ry="6" stroke="#DFC389" strokeWidth="1.8" fill="#C6A15B" fillOpacity="0.18" />
        <path d="M16 18V45C16 48.3 23.2 51 32 51C40.8 51 48 48.3 48 45V18" stroke="#C6A15B" strokeWidth="2" />
        <path d="M18 22L28 48M28 24L38 49M38 24L46 46M46 22L36 49M36 24L26 49M26 24L18 46" stroke="#DFC389" strokeWidth="1" strokeOpacity="0.7" />
      </svg>
    ),
  },
  {
    id: 'weaving',
    name: 'Traditional Weaving',
    meaning: 'Heritage, craftsmanship and intergenerational knowledge.',
    detail:
      'Interlaced geometric motifs evoke patient craftsmanship passed hand-to-hand, illustrating how individual family lines gain strength when woven together.',
    svg: (
      <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" aria-hidden="true">
        <path d="M32 10L52 32L32 54L12 32L32 10Z" stroke="#C6A15B" strokeWidth="2" fill="#C6A15B" fillOpacity="0.12" />
        <path d="M32 20L43 32L32 44L21 32L32 20Z" stroke="#DFC389" strokeWidth="1.5" />
        <circle cx="32" cy="32" r="3.5" fill="#DFC389" />
      </svg>
    ),
  },
  {
    id: 'home',
    name: 'Ancestral Home',
    meaning: 'Family, belonging and continuity.',
    detail:
      'Representing traditional Northern Philippine rural timber homes, the hearth reminds every descendant worldwide of a shared origin and welcome.',
    svg: (
      <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" aria-hidden="true">
        <path d="M10 31L32 14L54 31H10Z" stroke="#DFC389" strokeWidth="2" fill="#C6A15B" fillOpacity="0.18" />
        <rect x="17" y="31" width="30" height="17" stroke="#C6A15B" strokeWidth="1.8" />
        <rect x="28" y="38" width="8" height="10" stroke="#DFC389" strokeWidth="1.4" />
        <path d="M19 48V54M45 48V54" stroke="#C6A15B" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'laurel',
    name: 'Laurel',
    meaning: 'Honor, dignity and unity.',
    detail:
      'Framing the PPLA shield on both sides, the golden laurel wreath honors civic leadership, ethical governance, and enduring respect for our forebears.',
    svg: (
      <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" aria-hidden="true">
        <path d="M22 50C13 42 12 26 22 14" stroke="#C6A15B" strokeWidth="2" strokeLinecap="round" />
        <path d="M42 50C51 42 52 26 42 14" stroke="#C6A15B" strokeWidth="2" strokeLinecap="round" />
        <path d="M17 24L24 27M15 33L23 35M17 42L24 42" stroke="#DFC389" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M47 24L40 27M49 33L41 35M47 42L40 42" stroke="#DFC389" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="32" cy="51" r="2.5" fill="#DFC389" />
      </svg>
    ),
  },
];

export const AncestralSymbols: React.FC = () => {
  const prefersReduced = useReducedMotion();
  const [selectedId, setSelectedId] = useState<string>('mountain');
  const activeSymbol = ANCESTRAL_SYMBOLS.find((s) => s.id === selectedId) || ANCESTRAL_SYMBOLS[0];

  return (
    <section className="max-w-6xl mx-auto px-6 py-16 md:py-24 space-y-12">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs tracking-[0.2em] text-[#79533C] font-medium">
          03 · OUR ANCESTRAL SYMBOLS
        </p>
        <h2 className="font-display text-2xl sm:text-3xl md:text-4xl text-[#390B19]">
          Meaning Woven Into the PPLA Emblem
        </h2>
        <p className="text-sm text-[#242020]/80 leading-relaxed">
          Every element inside the official seal of the Pedro Perlas Languisan Association carries living cultural significance. Select a symbol to examine its heritage meaning.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {ANCESTRAL_SYMBOLS.map((sym, idx) => {
          const isSelected = sym.id === selectedId;
          return (
            <motion.button
              key={sym.id}
              type="button"
              onClick={() => setSelectedId(sym.id)}
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
              className={`text-left p-6 border transition-all duration-200 flex flex-col justify-between gap-4 ${
                isSelected
                  ? 'bg-[#390B19] text-[#F2E8D5] border-[#C6A15B] -translate-y-0.5'
                  : 'bg-white text-[#242020] border-[#C6A15B]/35 hover:border-[#5A1026]/55 hover:-translate-y-0.5'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div
                  className={`p-2.5 border ${
                    isSelected
                      ? 'bg-[#5A1026] border-[#C6A15B]/50'
                      : 'bg-[#390B19] border-[#C6A15B]/40'
                  }`}
                >
                  {sym.svg}
                </div>
                <span
                  className={`font-display text-xs tabular-nums ${
                    isSelected ? 'text-[#DFC389]' : 'text-[#79533C]'
                  }`}
                >
                  0{idx + 1}
                </span>
              </div>

              <div className="space-y-1.5">
                <h3
                  className={`font-heading text-lg ${
                    isSelected ? 'text-[#DFC389]' : 'text-[#390B19]'
                  }`}
                >
                  {sym.name}
                </h3>
                <p
                  className={`text-xs leading-relaxed ${
                    isSelected ? 'text-[#F2E8D5]/85' : 'text-[#242020]/80'
                  }`}
                >
                  {sym.meaning}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Contextual Curatorial Reflection Panel */}
      <div className="p-6 sm:p-8 bg-[#F2E8D5] border border-[#C6A15B]/50 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs tracking-[0.18em] text-[#79533C] font-medium">
            SELECTED SYMBOL · {activeSymbol.name.toUpperCase()}
          </p>
          <p className="font-heading text-lg text-[#390B19]">{activeSymbol.meaning}</p>
          <p className="text-sm text-[#242020]/85 leading-relaxed">{activeSymbol.detail}</p>
        </div>
        <div className="shrink-0 self-start md:self-center p-4 bg-[#390B19] border border-[#C6A15B]/50">
          {activeSymbol.svg}
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
   SECTION 5 — HON. PEDRO LANGUISAN HISTORICAL COMMEMORATION
   Strictly verified facts only — NO fabricated portraits or invented claims.
   ============================================================================ */
export const PedroLanguisanBiography: React.FC<{
  onOpenDetailedBio: () => void;
}> = ({ onOpenDetailedBio }) => {
  const prefersReduced = useReducedMotion();

  return (
    <section className="relative bg-[#390B19] text-[#F2E8D5] border-y border-[#C6A15B]/40 overflow-hidden">
      <TribalPatternOverlay variant="subtle" position="background" />

      <div className="relative max-w-6xl mx-auto px-6 py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Commemorative Heraldic Plaque (Honors without fabricating a portrait) */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5"
          >
            <div className="relative p-8 sm:p-10 bg-[#5A1026]/85 border border-[#C6A15B]/55 text-center space-y-5">
              <div className="flex justify-center">
                <PplaEmblem size="lg" surface="dark" />
              </div>
              <TribalDivider variant="dark" />
              <div className="space-y-1.5">
                <p className="text-[11px] tracking-[0.22em] text-[#DFC389] font-medium">
                  HISTORICAL COMMEMORATION
                </p>
                <h3 className="font-display text-2xl text-[#F2E8D5]">Hon. Pedro Languisan</h3>
                <p className="font-formal italic text-lg text-[#DFC389]">
                  Municipal President of Nueva Era, Ilocos Norte
                </p>
                <p className="font-display text-sm tracking-[0.25em] text-[#C6A15B] tabular-nums pt-1">
                  1922–1925
                </p>
              </div>
              <p className="text-[11px] text-[#F2E8D5]/70 leading-relaxed pt-2 border-t border-[#C6A15B]/25">
                Archival Integrity Notice: No invented portrait is displayed; verified historical photographs and civil records are curated exclusively through the Heritage &amp; Archives Committee.
              </p>
            </div>
          </motion.div>

          {/* Commemorative Narrative */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 space-y-6"
          >
            <p className="text-xs tracking-[0.2em] text-[#C6A15B] font-medium">
              04 · ANCESTRAL PROGENITOR &amp; PUBLIC SERVICE
            </p>
            <h2 className="font-display text-2xl sm:text-3xl md:text-4xl text-[#F2E8D5] leading-snug">
              REMEMBERING OUR ANCESTORS. HONORING THEIR LEGACY.
            </h2>
            <p className="font-formal italic text-xl text-[#DFC389]">
              Hon. Pedro Languisan · Municipal President of Nueva Era, Ilocos Norte (1922–1925)
            </p>
            <p className="text-sm sm:text-base text-[#F2E8D5]/85 leading-relaxed">
              The Association bears the name of Hon. Pedro Perlas Languisan in enduring tribute to ancestral roots and civic leadership in Nueva Era, Ilocos Norte, where his service period as Municipal President (1922–1925) is recorded in the Founding Charter (dated January 1, 2027), with primary-source archival verification remaining outstanding.
            </p>
            <p className="text-sm text-[#F2E8D5]/80 leading-relaxed">
              In faithful adherence to archival truth, PPLA documents biographical details, public records, and generational lineage strictly from verified municipal archives, civil registries, and curated family manuscripts—never from invented narratives.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenDetailedBio}
                className="px-6 py-3 bg-[#C6A15B] hover:bg-[#DFC389] text-[#390B19] text-sm font-semibold tracking-wide transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                Read Detailed Historical Biography
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
   SECTION 6 — SIX CONNECTED INSTITUTIONAL PLATFORMS
   ============================================================================ */
export const InstitutionalPlatforms: React.FC<{
  user: AuthUser | null;
  onNavigate: (page: AboutNavTarget) => void;
  onEnterPortal: (section?: string) => void;
  onOpenAuth: (mode?: 'login' | 'register' | 'bootstrap') => void;
}> = ({ user, onNavigate, onEnterPortal, onOpenAuth }) => {
  const prefersReduced = useReducedMotion();

  const platforms = [
    {
      title: 'Public Institutional Website',
      subtitle: 'Transparency & Official Publications',
      description:
        'Twenty-one authoritative public pages communicating PPLA mission, ancestral history, leadership rosters, legal disclosures, announcements, and inquiries.',
      icon: Globe,
      actionLabel: 'Explore Public Portal',
      onClick: () => onNavigate('home'),
    },
    {
      title: 'Membership Management',
      subtitle: '8-Stage Verified Registry & Digital ID',
      description:
        'Constitutional application review, supporting document verification, Board decisions, appeals, consent-protected member directory, and digital membership cards.',
      icon: Users,
      actionLabel: user ? 'Open Membership Portal' : 'View Membership Info',
      onClick: () => (user ? onEnterPortal('membership') : onNavigate('membership-info')),
    },
    {
      title: 'Genealogy and Heritage Archive',
      subtitle: 'Source-Verified Lineage & Privacy',
      description:
        'Multi-generational family tree, formal source citations, curatorial verification, RA 10173 living-person privacy shields, and versioned archival preservation.',
      icon: BookOpen,
      actionLabel: user ? 'Open Genealogy Archive' : 'Explore Family Heritage',
      onClick: () => (user ? onEnterPortal('genealogy') : onNavigate('family-heritage')),
    },
    {
      title: 'Democratic Governance',
      subtitle: 'Board of Trustees, Committees & Elections',
      description:
        'Nine-member Board seat tracking, nine standing committees, General Assembly automatic quorum calculation, resolutions, and safeguarded election governance.',
      icon: Landmark,
      actionLabel: user ? 'Open Governance Portal' : 'View Board & Committees',
      onClick: () => (user ? onEnterPortal('governance') : onNavigate('board')),
    },
    {
      title: 'Financial Administration',
      subtitle: 'Dual-Authorized Treasury Controls',
      description:
        'Dedicated fund accounts, sequential Official Receipts, strict two-officer disbursement authorization with zero self-approval, and bank reconciliation records.',
      icon: Wallet,
      actionLabel: user ? 'Open Treasury Portal' : 'Sign In for Treasury Access',
      onClick: () => (user ? onEnterPortal('finance') : onOpenAuth('login')),
    },
    {
      title: 'Community Development',
      subtitle: 'Scholarships, Youth & Partnerships',
      description:
        'Structured programs advancing educational scholarships, cultural preservation, youth leadership formation, humanitarian support, and Nueva Era partnerships.',
      icon: HeartHandshake,
      actionLabel: user ? 'Open Community Portal' : 'Explore Programs',
      onClick: () => (user ? onEnterPortal('community') : onNavigate('programs')),
    },
  ];

  return (
    <section className="max-w-6xl mx-auto px-6 py-16 md:py-24 space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs tracking-[0.2em] text-[#79533C] font-medium">
            05 · INTEGRATED DIGITAL INFRASTRUCTURE
          </p>
          <h2 className="font-display text-2xl sm:text-3xl md:text-4xl text-[#390B19]">
            Six Connected Institutional Platforms
          </h2>
          <p className="text-sm text-[#242020]/80 leading-relaxed">
            Traditional heritage stewardship supported by modern enterprise architecture—each operational domain linked through role-based security, auditability, and Philippine statutory compliance.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 text-xs text-[#79533C] shrink-0">
          <ShieldCheck className="w-4 h-4 text-[#5A1026]" />
          <span>RA 10173 &amp; RA 11232 Governance Controls</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {platforms.map((plat, idx) => {
          const Icon = plat.icon;
          return (
            <motion.div
              key={plat.title}
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="group bg-white border border-[#C6A15B]/55 p-6 flex flex-col justify-between gap-5 transition-all duration-200 hover:-translate-y-1 hover:border-[#5A1026] hover:bg-[#FAF6EE]"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="p-2.5 bg-[#390B19] text-[#DFC389] border border-[#C6A15B]/45">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="font-display text-xs text-[#79533C] tabular-nums">
                    0{idx + 1}
                  </span>
                </div>
                <div className="space-y-1">
                  <p className="text-[11px] tracking-wider text-[#79533C]">{plat.subtitle}</p>
                  <h3 className="font-heading text-lg text-[#390B19] group-hover:text-[#5A1026] transition-colors">
                    {plat.title}
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-[#242020]/80">{plat.description}</p>
              </div>

              <button
                type="button"
                onClick={plat.onClick}
                className="pt-3 border-t border-[#79533C]/15 text-xs font-semibold text-[#5A1026] hover:text-[#390B19] inline-flex items-center justify-between w-full transition-colors whitespace-nowrap"
              >
                <span>{plat.actionLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};

/* ============================================================================
   SECTION 7 — CULTURE AND FUTURE GENERATIONS + ANIMATION 07 (ANCESTRAL LEGACY)
   MOUNTAINS -> ANCESTRAL HOMES -> FAMILY -> CULTURE -> FUTURE GENERATIONS
   ============================================================================ */
const LEGACY_STAGES = [
  {
    key: 'mountains',
    label: 'Ancestral Mountains',
    caption: 'Mount Simminublan & the ridges of Nueva Era — where our roots hold firm.',
  },
  {
    key: 'homes',
    label: 'Ancestral Homes',
    caption: 'Timber hearths and valley communities where generations were nurtured.',
  },
  {
    key: 'family',
    label: 'Family',
    caption: 'Interwoven kinship branches united across the Philippines and diaspora.',
  },
  {
    key: 'culture',
    label: 'Culture',
    caption: 'Ceremonial gongs, drums, handwoven craft, and oral histories preserved with care.',
  },
  {
    key: 'education',
    label: 'Education',
    caption: 'Scholarships, heritage literacy, and mentorship bridging elders and youth.',
  },
  {
    key: 'future',
    label: 'Future Generations',
    caption: 'Youth leadership, community development, and democratic stewardship built to endure.',
  },
] as const;

export const GenerationalLegacySection: React.FC<{
  onBecomeMember: () => void;
  onExplorePrograms: () => void;
  onExploreYouth: () => void;
}> = ({ onBecomeMember, onExplorePrograms, onExploreYouth }) => {
  const prefersReduced = useReducedMotion();
  const [activeStage, setActiveStage] = useState(0);

  useEffect(() => {
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      setActiveStage((s) => (s + 1) % LEGACY_STAGES.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [prefersReduced]);

  return (
    <section className="relative bg-[#390B19] text-[#F2E8D5] overflow-hidden border-t border-[#C6A15B]/45">
      <AnimatedMountainBackground
        imageSrc={PPLA_ASSETS.intergenerationalVista}
        imageAlt="Filipino elders, parents, and children standing together on a highland terrace facing misty Northern Philippine mountains at sunrise"
        scrimTone="closing"
      />
      <TribalPatternOverlay variant="gold" position="background" />

      <div className="relative max-w-6xl mx-auto px-6 py-20 md:py-28 space-y-12">
        {/* Animated 6-Stage Continuity Sequence */}
        <div className="bg-[#390B19]/80 backdrop-blur-xs border border-[#C6A15B]/40 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs tracking-[0.2em] text-[#C6A15B] font-medium">
              CONTINUITY OF ANCESTRAL LEGACY
            </p>
            <span className="text-xs text-[#F2E8D5]/70 tabular-nums">
              Stage {activeStage + 1} of {LEGACY_STAGES.length}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {LEGACY_STAGES.map((stage, idx) => {
              const isCurrent = idx === activeStage;
              const isPast = idx < activeStage;
              return (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() => setActiveStage(idx)}
                  className={`relative text-left p-3.5 border transition-all duration-200 ${
                    isCurrent
                      ? 'bg-[#5A1026] border-[#DFC389] text-[#F2E8D5]'
                      : isPast
                        ? 'bg-[#390B19]/85 border-[#C6A15B]/50 text-[#F2E8D5]/90'
                        : 'bg-[#390B19]/55 border-[#C6A15B]/25 text-[#F2E8D5]/70 hover:border-[#C6A15B]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] text-[#C6A15B] font-display tabular-nums">
                    <span>0{idx + 1}</span>
                    {idx < LEGACY_STAGES.length - 1 && (
                      <span className="hidden sm:inline text-[#C6A15B]/60" aria-hidden="true">
                        →
                      </span>
                    )}
                  </div>
                  <div className="font-heading text-xs sm:text-sm mt-1 text-[#F2E8D5]">
                    {stage.label}
                  </div>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.p
              key={LEGACY_STAGES[activeStage].key}
              initial={prefersReduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.28 }}
              className="font-formal italic text-lg sm:text-xl text-[#DFC389]"
            >
              {LEGACY_STAGES[activeStage].label}: &ldquo;{LEGACY_STAGES[activeStage].caption}&rdquo;
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Closing Motto & Membership Invitation */}
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <div className="flex justify-center">
            <PplaEmblem size="md" surface="dark" />
          </div>
          <h2 className="font-display text-2xl sm:text-4xl lg:text-[2.65rem] leading-tight text-[#F2E8D5]">
            HONORING OUR ANCESTORS.
            <br />
            PRESERVING OUR HERITAGE.
            <br />
            <span className="text-[#DFC389]">EMPOWERING FUTURE GENERATIONS.</span>
          </h2>
          <p className="text-sm sm:text-base text-[#F2E8D5]/85 max-w-2xl mx-auto leading-relaxed">
            Stand with descendants, elders, and community partners in building an enduring institution dedicated to historical fidelity, living culture, youth scholarships, and transparent democratic governance.
          </p>
          <div className="flex flex-wrap justify-center items-center gap-4 pt-2">
            <button
              type="button"
              onClick={onBecomeMember}
              className="px-6 py-3 bg-[#C6A15B] hover:bg-[#DFC389] text-[#390B19] text-sm font-semibold tracking-wide transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              Apply for Membership
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onExplorePrograms}
              className="px-5 py-3 border border-[#C6A15B]/75 hover:bg-[#C6A15B]/15 text-[#F2E8D5] text-sm font-medium transition-colors whitespace-nowrap"
            >
              Institutional Programs
            </button>
            <button
              type="button"
              onClick={onExploreYouth}
              className="px-5 py-3 border border-[#F2E8D5]/35 hover:border-[#C6A15B] text-[#F2E8D5] text-sm font-medium transition-colors whitespace-nowrap"
            >
              Education &amp; Scholarships
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
