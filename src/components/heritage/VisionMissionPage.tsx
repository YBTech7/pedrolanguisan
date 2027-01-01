import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { PPLA_ASSETS, PPLA_MOTTO } from '../../lib/assets.ts';
import type { PublicPageId } from '../../pages/PublicSite.tsx';
import { PplaEmblem } from '../BrandElements.tsx';
import { AncestralSymbols, GenerationalLegacySection } from './AboutHeritageSections.tsx';
import {
  DrumAnimation,
  GoldOrnamentalDivider,
  GongAnimation,
  HeritagePageBanner,
  HeritageSymbolCard,
  InstitutionalSectionHeader,
  TribalPatternBackground,
  TribalWeaveBorder,
  WeavingAnimation,
} from './HeritageDesignSystem.tsx';

interface VisionMissionPageProps {
  incorporationStatus?: string;
  onNavigate: (page: PublicPageId) => void;
}

const CORE_VALUES = [
  {
    index: '01',
    title: 'Reverence for Ancestors',
    visualTag: 'ANCESTRAL ROOTS',
    imageSrc: PPLA_ASSETS.nuevaEraMountains,
    imageAlt: 'Misty mountain ridges of Nueva Era, Ilocos Norte at golden dawn',
    description:
      'Every historical and genealogical entry is anchored on documented sources and respectful family testimony.',
  },
  {
    index: '02',
    title: 'Democratic Integrity',
    visualTag: 'BOARD STEWARDSHIP',
    imageSrc: PPLA_ASSETS.governancePavilion,
    imageAlt: 'Hardwood council pavilion overlooking Northern Philippine mountains',
    description:
      'Nine-member Board stewardship, fair General Assembly quorum rules, and protected voting rights.',
  },
  {
    index: '03',
    title: 'Financial Stewardship',
    visualTag: 'AUDITED TREASURY',
    imageSrc: PPLA_ASSETS.archivalManuscripts,
    imageAlt: 'Archival linen ledger books and official brass seal resting on woven cloth',
    description:
      'Dual authorization, separation of duties, official receipts, and immutable audit trails.',
  },
  {
    index: '04',
    title: 'Privacy & Dignity',
    visualTag: 'RA 10173 PROTECTION',
    imageSrc: PPLA_ASSETS.wovenStillLife,
    imageAlt: 'Neatly folded handwoven textiles and carved wooden heritage vessels',
    description:
      'Strict compliance with Republic Act No. 10173, shielding living individuals and private records.',
  },
  {
    index: '05',
    title: 'Cultural Continuity',
    visualTag: 'TRADITIONAL HERITAGE',
    imageSrc: PPLA_ASSETS.gongAndDrum,
    imageAlt: 'Hammered bronze gong and carved hardwood drum on maroon and gold woven cloth',
    description:
      'Preserving traditional music, woven artistry, oral histories, and ancestral landmarks.',
  },
  {
    index: '06',
    title: 'Generational Empowerment',
    visualTag: 'YOUTH & SCHOLARS',
    imageSrc: PPLA_ASSETS.youthEldersEducation,
    imageAlt: 'Elders and youth reviewing family heritage albums and books in a sunlit study hall',
    description:
      'Investing in youth leadership, scholarships, and community development in Nueva Era and beyond.',
  },
] as const;

export const VisionMissionPage: React.FC<VisionMissionPageProps> = ({
  incorporationStatus,
  onNavigate,
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <div>
      {/* 1. IMMERSIVE ANCESTRAL MOUNTAIN HEADER */}
      <HeritagePageBanner
        kicker="INSTITUTIONAL PURPOSE & CHARTER"
        title="Vision, Mission, and Core Values"
        subtitle={PPLA_MOTTO.full}
        backgroundImage={PPLA_ASSETS.valleyTerraceSunrise}
        backgroundAlt="Sunrise illuminating emerald mountain valley terraces and ancestral homesteads"
        incorporationStatus={incorporationStatus}
        metaItems={[
          'Pedro Perlas Languisan Association',
          'Nueva Era, Ilocos Norte',
          'Six Institutional Core Values',
        ]}
      />

      {/* 2. VISION & MISSION ARCHITECTURAL PANEL */}
      <section className="relative bg-[#FAF6EE] py-16 md:py-22 overflow-hidden">
        <div className="max-w-6xl mx-auto px-6 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Institutional Vision Card */}
            <motion.article
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 relative min-w-0 bg-[#F2E8D5] border border-[#C6A15B]/55 p-8 md:p-10 flex flex-col gap-8 overflow-hidden"
            >
              <TribalPatternBackground variant="maroon" position="top" className="opacity-35" />
              <div className="relative space-y-4">
                <p className="text-xs tracking-[0.22em] text-[#79533C] font-semibold">
                  INSTITUTIONAL VISION
                </p>
                <h2 className="font-display text-2xl sm:text-3xl text-[#390B19] leading-snug">
                  Enduring Heritage &amp; Generational Unity
                </h2>
                <p className="text-sm sm:text-base leading-relaxed text-[#242020]/85">
                  To stand as a permanent, united, and democratically governed family heritage institution that faithfully safeguards the ancestral legacy of Pedro Perlas Languisan while uplifting education, cultural pride, and community well-being for generations to come.
                </p>
              </div>
              <div className="relative mt-auto pt-6 border-t border-[#79533C]/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
                <span className="font-formal italic text-sm leading-relaxed text-[#5A1026] min-w-0">
                  Rooted in Nueva Era, Ilocos Norte
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('founding-history')}
                  className="shrink-0 self-start sm:self-auto text-xs font-semibold text-[#5A1026] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Founding History <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.article>

            {/* Institutional Mission Card */}
            <motion.article
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.52, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 relative min-w-0 bg-[#390B19] text-[#F2E8D5] border border-[#C6A15B]/55 p-8 md:p-10 flex flex-col gap-8 overflow-hidden"
            >
              <TribalPatternBackground variant="gold" position="top" className="opacity-80" />
              <div className="relative space-y-4">
                <p className="text-xs tracking-[0.22em] text-[#C6A15B] font-semibold">
                  INSTITUTIONAL MISSION
                </p>
                <h2 className="font-display text-2xl sm:text-3xl text-[#F2E8D5] leading-snug">
                  Honor, Preserve, Empower
                </h2>
                <p className="text-sm sm:text-base leading-relaxed text-[#F2E8D5]/90">
                  To maintain verified genealogical and cultural archives, practice accountable and transparent governance under approved Bylaws, steward institutional resources with strict financial integrity, and cultivate scholarships and civic development initiatives.
                </p>
              </div>
              <div className="relative mt-auto pt-6 border-t border-[#C6A15B]/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
                <span className="font-formal italic text-sm leading-relaxed text-[#DFC389] min-w-0">
                  Guided by Approved Bylaws &amp; Audit Integrity
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('board')}
                  className="shrink-0 self-start sm:self-auto text-xs font-semibold text-[#DFC389] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Governance Structure <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.article>
          </div>

          {/* Commemorative Official Motto Seal Banner */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-[#C6A15B]/50 p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6"
          >
            <div className="flex items-center gap-5">
              <PplaEmblem size="md" surface="light" />
              <div className="space-y-1">
                <p className="text-[11px] tracking-[0.2em] text-[#79533C] font-semibold">
                  OFFICIAL INSTITUTIONAL MOTTO
                </p>
                <p className="font-formal italic text-lg sm:text-xl text-[#390B19]">
                  &ldquo;{PPLA_MOTTO.line1} {PPLA_MOTTO.line2} {PPLA_MOTTO.line3}&rdquo;
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('pedro-perlas-languisan')}
                className="px-4 py-2 text-xs font-semibold bg-[#5A1026] text-[#F2E8D5] hover:bg-[#390B19] transition-colors whitespace-nowrap"
              >
                Hon. Pedro Languisan
              </button>
              <button
                type="button"
                onClick={() => onNavigate('family-heritage')}
                className="px-4 py-2 text-xs font-semibold border border-[#5A1026] text-[#5A1026] hover:bg-[#F2E8D5] transition-colors whitespace-nowrap"
              >
                Family Heritage
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      <TribalWeaveBorder variant="gold" />

      {/* 3. SIX CORE INSTITUTIONAL VALUES — VISUAL HERITAGE CARDS */}
      <section className="bg-[#F2E8D5] py-16 md:py-24">
        <div className="max-w-6xl mx-auto px-6 space-y-12">
          <InstitutionalSectionHeader
            kicker="SIX PILLARS OF CHARACTER & STEWARDSHIP"
            title="Core Institutional Values"
            subtitle="Every governance decision, archival citation, financial ledger entry, and community scholarship is anchored on these six enduring commitments."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {CORE_VALUES.map((val) => (
              <HeritageSymbolCard
                key={val.title}
                index={val.index}
                title={val.title}
                description={val.description}
                imageSrc={val.imageSrc}
                imageAlt={val.imageAlt}
                visualTag={val.visualTag}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 4. LIVING CULTURAL CONTINUITY — INTERACTIVE GONG, DRUM & WEAVING SHOWCASE */}
      <section className="bg-[#FAF6EE] py-16 md:py-24 border-t border-[#C6A15B]/35">
        <div className="max-w-6xl mx-auto px-6 space-y-12">
          <InstitutionalSectionHeader
            kicker="CULTURAL CONTINUITY IN MOTION"
            title="Traditions That Bind Generations"
            subtitle="Explore visual interpretations of the ceremonial bronze gong, carved hardwood drum, and indigenous-inspired handloom craft that anchor PPLA's cultural identity."
            action={
              <button
                type="button"
                onClick={() => onNavigate('cultural-preservation')}
                className="text-xs font-semibold text-[#5A1026] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                Explore Cultural Preservation <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <GongAnimation />
            <DrumAnimation />
          </div>

          <GoldOrnamentalDivider />

          <WeavingAnimation />
        </div>
      </section>

      {/* 5. SIX HERITAGE EMBLEM SYMBOLS */}
      <AncestralSymbols />

      {/* 6. SIX-STAGE GENERATIONAL LEGACY CLOSING */}
      <GenerationalLegacySection
        onBecomeMember={() => onNavigate('membership-apply')}
        onExplorePrograms={() => onNavigate('programs')}
        onExploreYouth={() => onNavigate('education-youth')}
      />
    </div>
  );
};
