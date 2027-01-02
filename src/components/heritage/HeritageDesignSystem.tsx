import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { PPLA_ASSETS, PPLA_MOTTO } from '../../lib/assets.ts';
import type { AuthUser, InstitutionalSettings } from '../../shared/types.ts';
import { PplaEmblem, TribalDivider } from '../BrandElements.tsx';
import { BRAND_ASSETS, PPLA_BRANDING } from '../../config/branding.ts';
import { PPLALogo } from '../branding/PPLALogo.tsx';
import {
  AnimatedMountainBackground,
  CulturalCelebrationShowcase,
  DrumAnimation,
  GongAnimation,
  TribalPatternOverlay,
  WeavingAnimation,
} from './HeritageMotionPrimitives.tsx';

// Re-export core motion & brand primitives under unified PPLA Ancestral Heritage Design System names
export {
  BRAND_ASSETS,
  PPLA_BRANDING,
  PPLALogo,
  AnimatedMountainBackground,
  TribalPatternOverlay as TribalPatternBackground,
  GongAnimation,
  DrumAnimation,
  WeavingAnimation,
  CulturalCelebrationShowcase,
};

/* ============================================================================
   1. TRIBAL WEAVE BORDER — Animated Gold & Bronze Horizontal Accent Band
   ============================================================================ */
export const TribalWeaveBorder: React.FC<{
  variant?: 'gold' | 'maroon';
  className?: string;
}> = ({ variant = 'gold', className = '' }) => (
  <div
    className={`w-full overflow-hidden border-y ${
      variant === 'gold'
        ? 'border-[#C6A15B]/35 bg-[#390B19]'
        : 'border-[#79533C]/25 bg-[#F2E8D5]'
    } py-1 ${className}`}
    aria-hidden="true"
  >
    <TribalPatternOverlay variant={variant === 'gold' ? 'gold' : 'maroon'} position="top" />
  </div>
);

/* ============================================================================
   2. GOLD ORNAMENTAL DIVIDER — Scroll-Revealed Heritage Separator
   ============================================================================ */
export const GoldOrnamentalDivider: React.FC<{
  variant?: 'light' | 'dark';
  className?: string;
}> = ({ variant = 'light', className = '' }) => {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, scaleX: 0.94 }}
      whileInView={{ opacity: 1, scaleX: 1 }}
      viewport={{ once: true, amount: 0.5 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      <TribalDivider variant={variant} />
    </motion.div>
  );
};

/* ============================================================================
   3. INSTITUTIONAL SECTION HEADER — Consistent Editorial Heading Rhythm
   ============================================================================ */
export const InstitutionalSectionHeader: React.FC<{
  kicker: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  tone?: 'light' | 'dark';
  action?: React.ReactNode;
  className?: string;
}> = ({
  kicker,
  title,
  subtitle,
  align = 'left',
  tone = 'light',
  action,
  className = '',
}) => {
  const prefersReduced = useReducedMotion();
  const isDark = tone === 'dark';

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className={`flex flex-col ${
        align === 'center'
          ? 'items-center text-center'
          : 'md:flex-row md:items-end justify-between gap-4'
      } ${className}`}
    >
      <div className={align === 'center' ? 'max-w-2xl space-y-2' : 'max-w-2xl space-y-2'}>
        <p
          className={`text-xs tracking-[0.2em] font-medium ${
            isDark ? 'text-[#C6A15B]' : 'text-[#79533C]'
          }`}
        >
          {kicker}
        </p>
        <h2
          className={`font-display text-2xl sm:text-3xl leading-snug ${
            isDark ? 'text-[#F2E8D5]' : 'text-[#390B19]'
          }`}
        >
          {title}
        </h2>
        {subtitle && (
          <p
            className={`text-sm leading-relaxed ${
              isDark ? 'text-[#F2E8D5]/80' : 'text-[#242020]/80'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </motion.div>
  );
};

/* ============================================================================
   4. HERITAGE PAGE BANNER — Replaces Plain Maroon Banners Across ALL Pages
   Uses distinct per-page ancestral photography, mountain mist, and floating
   gold tribal geometry while maintaining WCAG AA contrast.
   ============================================================================ */
export const HeritagePageBanner: React.FC<{
  kicker: string;
  title: string;
  subtitle: string;
  backgroundImage?: string;
  backgroundAlt?: string;
  incorporationStatus?: string;
  metaItems?: string[];
  compact?: boolean;
}> = ({
  kicker,
  title,
  subtitle,
  backgroundImage = PPLA_ASSETS.nuevaEraMountains,
  backgroundAlt = 'Ancestral mountain ridges of Nueva Era, Ilocos Norte',
  incorporationStatus,
  metaItems,
  compact = false,
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <section className="relative bg-[#390B19] text-[#F2E8D5] overflow-hidden border-b border-[#C6A15B]/40">
      <AnimatedMountainBackground
        imageSrc={backgroundImage}
        imageAlt={backgroundAlt}
        scrimTone="hero"
      />
      <TribalPatternOverlay variant="gold" position="background" />

      <div
        className={`relative max-w-6xl mx-auto px-6 ${
          compact ? 'py-10 md:py-14' : 'py-14 md:py-20'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-4"
          >
            <p className="text-xs tracking-[0.22em] text-[#DFC389] font-medium">{kicker}</p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] text-[#F2E8D5] leading-[1.15]">
              {title}
            </h1>
            <p className="text-sm sm:text-base text-[#F2E8D5]/90 leading-relaxed max-w-2xl">
              {subtitle}
            </p>
            {metaItems && metaItems.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1 text-xs text-[#DFC389]/90">
                {metaItems.map((item, idx) => (
                  <React.Fragment key={`${item}-${idx}`}>
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span>{item}</span>
                  </React.Fragment>
                ))}
              </div>
            )}
          </motion.div>

          <div className="flex items-center lg:flex-col lg:items-end gap-4 shrink-0">
            <div className="hidden sm:flex items-center justify-center">
              <PPLALogo priority surface="dark" className="w-20 h-20 md:w-24 md:h-24" />
            </div>
            {incorporationStatus && (
              <div className="text-xs text-[#F2E8D5]/80 lg:text-right">
                <span className="text-[#DFC389] block font-medium">
                  Institutional Registration Status
                </span>
                <span>
                  {incorporationStatus === 'INCORPORATED_VERIFIED'
                    ? 'SEC Certificate of Incorporation Verified'
                    : 'Pre-Incorporation — Pending SEC Certificate Verification'}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
   5. CULTURAL IMAGE CARD — Scroll-Revealed Documentary Card with Fallback
   ============================================================================ */
export const CulturalImageCard: React.FC<{
  src: string;
  alt: string;
  kicker?: string;
  title: string;
  description: string;
  attribution?: string;
  actionLabel?: string;
  onAction?: () => void;
  aspectClass?: string;
  className?: string;
}> = ({
  src,
  alt,
  kicker,
  title,
  description,
  attribution,
  actionLabel,
  onAction,
  aspectClass = 'aspect-[4/3]',
  className = '',
}) => {
  const prefersReduced = useReducedMotion();
  const [failed, setFailed] = useState(false);

  return (
    <motion.article
      initial={prefersReduced ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className={`group bg-white border border-[#C6A15B]/40 overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 ${className}`}
    >
      <div className={`relative w-full ${aspectClass} overflow-hidden bg-[#390B19]`}>
        {!failed ? (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#5A1026] to-[#390B19] text-[#F2E8D5]">
            <PplaEmblem size="md" surface="dark" className="mb-3" />
            <span className="font-heading text-xs">{title}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#390B19]/75 via-transparent to-transparent pointer-events-none" />
        {kicker && (
          <span className="absolute bottom-3 left-4 text-[11px] tracking-[0.16em] text-[#DFC389] font-medium">
            {kicker}
          </span>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <h3 className="font-heading text-base text-[#390B19] group-hover:text-[#5A1026] transition-colors">
            {title}
          </h3>
          <p className="text-xs leading-relaxed text-[#242020]/80">{description}</p>
        </div>
        {(attribution || actionLabel) && (
          <div className="pt-3 border-t border-[#79533C]/15 flex items-center justify-between gap-3">
            {attribution ? (
              <span className="text-[11px] font-heading italic text-[#79533C] truncate">
                {attribution}
              </span>
            ) : (
              <span />
            )}
            {actionLabel && onAction && (
              <button
                type="button"
                onClick={onAction}
                className="text-xs font-semibold text-[#5A1026] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                {actionLabel} <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>
    </motion.article>
  );
};

/* ============================================================================
   6. HERITAGE SYMBOL CARD — Reusable Core Value / Symbol Visual Card
   ============================================================================ */
export const HeritageSymbolCard: React.FC<{
  index: string;
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  visualTag: string;
}> = ({ index, title, description, imageSrc, imageAlt, visualTag }) => {
  const prefersReduced = useReducedMotion();
  const [failed, setFailed] = useState(false);

  return (
    <motion.article
      initial={prefersReduced ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
      className="group bg-white border border-[#C6A15B]/45 overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-1 hover:border-[#5A1026]"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#390B19]">
        {!failed ? (
          <img
            src={imageSrc}
            alt={imageAlt}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#5A1026] to-[#390B19]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#390B19]/85 via-[#390B19]/25 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 flex items-baseline justify-between gap-2">
          <span className="text-[11px] tracking-[0.16em] text-[#DFC389] font-medium">
            {visualTag}
          </span>
          <span className="font-display text-xs text-[#C6A15B] tabular-nums">{index}</span>
        </div>
      </div>

      <div className="p-5 space-y-2 flex-1">
        <h3 className="font-heading text-base text-[#5A1026]">{title}</h3>
        <p className="text-xs leading-relaxed text-[#242020]/85">{description}</p>
      </div>
    </motion.article>
  );
};

/* ============================================================================
   7. HERITAGE TIMELINE — Animated Archival Milestones
   ============================================================================ */
export interface TimelineMilestone {
  era: string;
  title: string;
  summary: string;
  sourceNote: string;
}

export const HeritageTimeline: React.FC<{
  milestones: TimelineMilestone[];
  className?: string;
}> = ({ milestones, className = '' }) => {
  const prefersReduced = useReducedMotion();

  return (
    <div className={`relative space-y-6 ${className}`}>
      <div
        className="hidden sm:block absolute left-5 top-3 bottom-3 w-px bg-[#C6A15B]/55"
        aria-hidden="true"
      />
      {milestones.map((m, idx) => (
        <motion.div
          key={`${m.era}-${idx}`}
          initial={prefersReduced ? false : { opacity: 0, x: -12 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.48, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="relative sm:pl-14"
        >
          <div
            className="hidden sm:flex absolute left-2.5 top-5 w-5 h-5 items-center justify-center bg-[#390B19] border border-[#C6A15B] rotate-45"
            aria-hidden="true"
          >
            <span className="w-1.5 h-1.5 bg-[#DFC389]" />
          </div>
          <div className="p-6 bg-white border border-[#C6A15B]/40 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-xs tracking-[0.2em] text-[#5A1026] font-semibold tabular-nums">
                {m.era}
              </span>
              <span className="text-[11px] font-heading italic text-[#79533C]">
                {m.sourceNote}
              </span>
            </div>
            <h3 className="font-heading text-lg text-[#390B19]">{m.title}</h3>
            <p className="text-sm text-[#242020]/85 leading-relaxed">{m.summary}</p>
          </div>
        </motion.div>
      ))}
    </div>
  );
};

/* ============================================================================
   8. ANCESTRAL HOME GALLERY & CULTURAL ACTIVITY GALLERY (Reusable Strips)
   ============================================================================ */
export const AncestralHomeGallery: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`grid grid-cols-1 md:grid-cols-3 gap-6 ${className}`}>
    <CulturalImageCard
      src={PPLA_ASSETS.ancestralHomes}
      alt="Traditional Northern Philippine elevated hardwood ancestral homes in green terraced foothills"
      kicker="ANCESTRAL HOMES"
      title="Traditional Timber Homesteads"
      description="Elevated rural wooden homes surrounded by terraced valleys—symbols of shelter, hospitality, and enduring kinship."
      attribution="Northern Philippine Architectural Study"
    />
    <CulturalImageCard
      src={PPLA_ASSETS.valleyTerraceSunrise}
      alt="Morning sunlight over green agricultural terraces and mountain village homesteads in Ilocos Norte"
      kicker="MOUNTAIN VALLEYS"
      title="Nueva Era Agricultural Landscapes"
      description="Misty ridges and cultivated valleys that sustained generations of families and shaped community resilience."
      attribution="Nueva Era Highlands Visualization"
    />
    <CulturalImageCard
      src={PPLA_ASSETS.familyGathering}
      alt="Multi-generational family sharing ancestral stories inside a highland timber pavilion"
      kicker="FAMILY CONTINUITY"
      title="Kinship & Oral Memory"
      description="Elders, parents, and youth gathering under one timber roof to pass forward verified family narratives."
      attribution="Intergenerational Heritage Study"
    />
  </div>
);

export const CulturalActivityGallery: React.FC<{
  onNavigateCultural?: () => void;
  onNavigateEducation?: () => void;
  onNavigateGovernance?: () => void;
  className?: string;
}> = ({ onNavigateCultural, onNavigateEducation, onNavigateGovernance, className = '' }) => (
  <div className={`grid grid-cols-1 md:grid-cols-3 gap-6 ${className}`}>
    <CulturalImageCard
      src={PPLA_ASSETS.gongAndDrum}
      alt="Traditional hammered bronze gong and hardwood drum resting on woven maroon textile"
      kicker="MUSIC & ORAL TRADITION"
      title="Cultural Preservation"
      description="Curated preservation of traditional gong and drum heritage, handwoven craftsmanship, manuscripts, and oral histories."
      actionLabel={onNavigateCultural ? 'Cultural Preservation' : undefined}
      onAction={onNavigateCultural}
    />
    <CulturalImageCard
      src={PPLA_ASSETS.youthEldersEducation}
      alt="Filipino elders and youth reading heritage albums and study books in a mountain library"
      kicker="INTERGENERATIONAL LEARNING"
      title="Education & Youth Formation"
      description="Scholarships, mentorship, and age-appropriate Youth Participant programs equipping future stewards of PPLA."
      actionLabel={onNavigateEducation ? 'Education & Youth' : undefined}
      onAction={onNavigateEducation}
    />
    <CulturalImageCard
      src={PPLA_ASSETS.governancePavilion}
      alt="Dignified hardwood council pavilion draped with maroon and gold runner overlooking green mountains"
      kicker="ACCOUNTABLE STEWARDSHIP"
      title="Democratic Governance"
      description="Nine-member Board of Trustees, nine standing committees, transparent General Assemblies, and dual-authorized treasury."
      actionLabel={onNavigateGovernance ? 'Governance Structure' : undefined}
      onAction={onNavigateGovernance}
    />
  </div>
);

/* ============================================================================
   9. GLOBAL PPLA HEADER & FOOTER (3-Zone Top Bar Contract + Rich Heritage Footer)
   ============================================================================ */
export interface NavSubItem<T extends string = string> {
  id: T;
  label: string;
}

export function PPLAHeader<T extends string>({
  page,
  activeGroup,
  sectionSubnavs,
  user,
  mobileMenuOpen,
  setMobileMenuOpen,
  onNavigate,
  onOpenAuth,
  onEnterPortal,
}: {
  page: T;
  activeGroup: string | null;
  sectionSubnavs: Record<string, Array<NavSubItem<T>>>;
  user: AuthUser | null;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onNavigate: (target: T) => void;
  onOpenAuth: (mode?: 'login' | 'register' | 'bootstrap') => void;
  onEnterPortal: (section?: string) => void;
}) {
  return (
    <>
      <header className="sticky top-0 z-40 bg-[#5A1026] text-[#F2E8D5] border-b border-[#C6A15B]/45">
        <div className="h-[3px] w-full ppla-weave-border opacity-75" aria-hidden="true" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-20 md:h-[92px] flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Official Unaltered Emblem + Single-line Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home' as T)}
            className="ppla-brand-container text-left shrink-0 group min-w-0"
          >
            <PPLALogo
              priority
              surface="dark"
              className="w-12 h-12 sm:w-16 sm:h-16 md:w-[74px] md:h-[74px]"
            />
            <span className="ppla-brand-text font-display text-sm md:text-base tracking-wider text-[#F2E8D5] group-hover:text-[#DFC389] transition-colors whitespace-nowrap">
              <span className="hidden sm:inline">PEDRO PERLAS LANGUISAN ASSOCIATION</span>
              <span className="sm:hidden">PPLA</span>
            </span>
          </button>

          {/* Zone 2: 5 concise single-line text links */}
          <nav
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#F2E8D5]/90"
            aria-label="Primary Institutional Navigation"
          >
            {(
              [
                ['heritage', 'about', 'Heritage'],
                ['governance', 'board', 'Governance'],
                ['programs', 'programs', 'Programs'],
                ['updates', 'events', 'Updates'],
                ['membership', 'membership-info', 'Membership'],
              ] as const
            ).map(([groupKey, targetPage, label]) => (
              <button
                key={groupKey}
                type="button"
                onClick={() => onNavigate(targetPage as T)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeGroup === groupKey
                    ? 'border-[#C6A15B] text-[#DFC389]'
                    : 'border-transparent hover:text-[#DFC389]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary CTA + Mobile Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => onEnterPortal()}
                className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#C6A15B] text-[#390B19] hover:bg-[#DFC389] transition-colors whitespace-nowrap shrink-0"
              >
                Open Portal
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#C6A15B] text-[#390B19] hover:bg-[#DFC389] transition-colors whitespace-nowrap shrink-0"
              >
                Member Sign In
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 text-[#F2E8D5] hover:text-[#DFC389]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Responsive Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#390B19] border-t border-[#C6A15B]/35 px-6 py-5 space-y-4">
            {Object.entries(sectionSubnavs).map(([groupKey, items]) => (
              <div key={groupKey}>
                <p className="text-[11px] uppercase tracking-widest text-[#C6A15B] mb-2">
                  {groupKey}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      className={`text-left py-1.5 text-sm ${
                        page === item.id ? 'text-[#DFC389] font-semibold' : 'text-[#F2E8D5]/85'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </header>

      {/* Secondary Contextual Sub-Navigation Bar */}
      {activeGroup && sectionSubnavs[activeGroup] && (
        <div className="bg-[#F2E8D5] border-b border-[#C6A15B]/35">
          <div className="max-w-6xl mx-auto px-6 py-2.5 flex items-center gap-6 overflow-x-auto text-xs font-medium">
            {sectionSubnavs[activeGroup].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  page === item.id
                    ? 'border-[#5A1026] text-[#5A1026] font-semibold'
                    : 'border-transparent text-[#79533C] hover:text-[#242020]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

export function PPLAFooter<T extends string>({
  settings,
  isIncorporated,
  onNavigate,
}: {
  settings: Partial<InstitutionalSettings>;
  isIncorporated: boolean;
  onNavigate: (target: T) => void;
}) {
  return (
    <footer className="relative bg-[#390B19] text-[#F2E8D5] border-t border-[#C6A15B]/40 overflow-hidden">
      <TribalPatternOverlay variant="subtle" position="top" className="pt-2" />

      <div className="relative max-w-7xl mx-auto px-6 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-4 space-y-4">
          <div className="ppla-brand-container">
            <PPLALogo surface="dark" className="w-24 h-24 sm:w-28 sm:h-28" />
            <div className="ppla-brand-text">
              <div className="font-display text-sm tracking-wider text-[#F2E8D5]">
                PEDRO PERLAS LANGUISAN
              </div>
              <div className="font-display text-xs tracking-[0.2em] text-[#C6A15B]">
                ASSOCIATION (PPLA)
              </div>
            </div>
          </div>
          <p className="font-formal italic text-sm text-[#DFC389]">
            &ldquo;{PPLA_MOTTO.full}&rdquo;
          </p>
          <p className="text-xs text-[#F2E8D5]/75 leading-relaxed">
            {settings.official_address || 'Nueva Era, Ilocos Norte, Philippines'}
          </p>
        </div>

        <div className="lg:col-span-2 space-y-2.5 text-xs">
          <h3 className="font-display text-[#C6A15B] tracking-widest">HERITAGE</h3>
          <div className="flex flex-col gap-1.5 text-[#F2E8D5]/80">
            <button type="button" onClick={() => onNavigate('about' as T)} className="text-left hover:text-[#DFC389]">About PPLA</button>
            <button type="button" onClick={() => onNavigate('vision-mission' as T)} className="text-left hover:text-[#DFC389]">Vision &amp; Mission</button>
            <button type="button" onClick={() => onNavigate('founding-history' as T)} className="text-left hover:text-[#DFC389]">Founding History</button>
            <button type="button" onClick={() => onNavigate('pedro-perlas-languisan' as T)} className="text-left hover:text-[#DFC389]">Hon. Pedro Perlas Languisan</button>
            <button type="button" onClick={() => onNavigate('family-heritage' as T)} className="text-left hover:text-[#DFC389]">Family Heritage</button>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-2.5 text-xs">
          <h3 className="font-display text-[#C6A15B] tracking-widest">GOVERNANCE &amp; PROGRAMS</h3>
          <div className="flex flex-col gap-1.5 text-[#F2E8D5]/80">
            <button type="button" onClick={() => onNavigate('leadership' as T)} className="text-left hover:text-[#DFC389]">Institutional Leadership</button>
            <button type="button" onClick={() => onNavigate('board' as T)} className="text-left hover:text-[#DFC389]">Board of Trustees</button>
            <button type="button" onClick={() => onNavigate('committees' as T)} className="text-left hover:text-[#DFC389]">Standing Committees</button>
            <button type="button" onClick={() => onNavigate('programs' as T)} className="text-left hover:text-[#DFC389]">Programs &amp; Initiatives</button>
            <button type="button" onClick={() => onNavigate('partnerships' as T)} className="text-left hover:text-[#DFC389]">Partnerships</button>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-2.5 text-xs">
          <h3 className="font-display text-[#C6A15B] tracking-widest">MEMBERSHIP &amp; LEGAL</h3>
          <div className="flex flex-col gap-1.5 text-[#F2E8D5]/80">
            <button type="button" onClick={() => onNavigate('membership-info' as T)} className="text-left hover:text-[#DFC389]">Membership Information</button>
            <button type="button" onClick={() => onNavigate('membership-apply' as T)} className="text-left hover:text-[#DFC389]">Apply for Membership</button>
            <button type="button" onClick={() => onNavigate('contact' as T)} className="text-left hover:text-[#DFC389]">Contact Secretariat</button>
            <button type="button" onClick={() => onNavigate('privacy' as T)} className="text-left hover:text-[#DFC389]">Privacy Policy (RA 10173)</button>
            <button type="button" onClick={() => onNavigate('terms' as T)} className="text-left hover:text-[#DFC389]">Terms of Use &amp; Legal Notice</button>
          </div>
        </div>
      </div>

      <div className="border-t border-[#C6A15B]/25">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#F2E8D5]/70">
          <span>
            © {new Date().getFullYear()} Pedro Perlas Languisan Association (PPLA). All rights reserved.
          </span>
          <span>
            {isIncorporated
              ? `SEC Reg. ${settings.sec_registration_number}`
              : 'Pre-Incorporation Digital Institution · Pending SEC Certificate Verification'}
          </span>
        </div>
      </div>
    </footer>
  );
}
