import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Moon, Sun } from 'lucide-react';
import {
  DEFAULT_HERITAGE_SYMBOL_ID,
  HERITAGE_SYMBOLS,
  HERITAGE_SYMBOLS_INTRO,
  type HeritageSymbol,
  type HeritageSymbolAnimationType,
  type HeritageSymbolId,
} from '../../data/heritageSymbols.ts';
import { PPLA_ASSETS } from '../../lib/assets.ts';
import { PPLALogo } from '../branding/PPLALogo.tsx';
import { GoldOrnamentalDivider, TribalWeaveBorder } from './HeritageDesignSystem.tsx';

/* ============================================================================
   BESPOKE CULTURAL ILLUSTRATION FRAME WITH PER-SYMBOL SUBTLE MOTION
   Zero broken images (guaranteed fallback), GPU-only animations, reduced-motion safe
   ============================================================================ */
const SymbolIllustrationFrame: React.FC<{
  symbol: HeritageSymbol;
  featured?: boolean;
  isSelected?: boolean;
}> = ({ symbol, featured = false, isSelected = false }) => {
  const prefersReduced = useReducedMotion();
  const [imgFailed, setImgFailed] = useState(false);

  const imageMotionClass = (() => {
    if (prefersReduced) return '';
    switch (symbol.animationType) {
      case 'dog-breath':
        return 'animate-ppla-dog-breath';
      case 'net-sway':
        return 'animate-ppla-net-sway';
      case 'cloth-wave':
        return 'animate-ppla-cloth-wave';
      case 'leaf-breeze':
        return 'animate-ppla-leaf-breeze';
      default:
        return '';
    }
  })();

  const renderAtmosphericOverlay = (type: HeritageSymbolAnimationType) => {
    if (prefersReduced) return null;

    switch (type) {
      case 'mountain-mist':
        return (
          <div
            aria-hidden="true"
            className="animate-ppla-mist pointer-events-none absolute inset-x-[-10%] bottom-0 h-1/2"
            style={{
              background:
                'radial-gradient(ellipse 75% 60% at 50% 95%, rgba(248, 245, 236, 0.32) 0%, rgba(201, 164, 92, 0.14) 55%, transparent 100%)',
            }}
          />
        );
      case 'sun-rays':
        return (
          <div
            aria-hidden="true"
            className="animate-ppla-sun-radiate pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 54%, rgba(243, 211, 115, 0.38) 0%, rgba(212, 175, 55, 0.12) 42%, transparent 72%)',
            }}
          />
        );
      case 'star-twinkle':
        return (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <span className="animate-ppla-star-twinkle absolute top-[21%] left-[49%] w-2.5 h-2.5 rounded-full bg-[#F3D373] blur-[2px]" />
            <span
              className="animate-ppla-star-twinkle absolute top-[31%] left-[30%] w-2 h-2 rounded-full bg-[#F3D373] blur-[2px]"
              style={{ animationDelay: '1.1s' }}
            />
            <span
              className="animate-ppla-star-twinkle absolute top-[31%] right-[30%] w-2 h-2 rounded-full bg-[#F3D373] blur-[2px]"
              style={{ animationDelay: '2.2s' }}
            />
          </div>
        );
      case 'spear-highlight':
        return (
          <div
            aria-hidden="true"
            className="animate-ppla-spear-highlight pointer-events-none absolute inset-y-0 left-0 w-1/3"
            style={{
              background:
                'linear-gradient(105deg, transparent 0%, rgba(243, 211, 115, 0.42) 50%, transparent 100%)',
            }}
          />
        );
      case 'gong-vibration':
        return (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="animate-ppla-gong-vibrate w-24 h-24 rounded-full border border-[#D4AF37]/65" />
            <span
              className="animate-ppla-gong-vibrate absolute w-36 h-36 rounded-full border border-[#C9A45C]/45"
              style={{ animationDelay: '1.4s' }}
            />
          </div>
        );
      case 'drum-rhythm':
        return (
          <div
            aria-hidden="true"
            className="animate-ppla-drum-pulse pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(201, 164, 92, 0.28) 0%, transparent 64%)',
            }}
          />
        );
      case 'home-warmth':
        return (
          <div
            aria-hidden="true"
            className="animate-ppla-mist-slow pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 65% 45% at 50% 72%, rgba(212, 175, 55, 0.22) 0%, transparent 72%)',
            }}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div
      className={`relative w-full aspect-[4/3] overflow-hidden bg-[#350D19] ${
        featured ? 'border border-[#C9A45C]/55' : 'border-b border-[#C9A45C]/30'
      }`}
    >
      {!imgFailed ? (
        <img
          src={symbol.illustrationPath}
          alt={symbol.accessibilityLabel}
          loading={featured ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover transition-transform duration-500 ease-out ${
            !featured ? 'group-hover:scale-[1.04]' : ''
          } ${imageMotionClass}`}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#5C1025] to-[#350D19] text-[#F8F5EC]">
          <PPLALogo size={featured ? 88 : 56} surface="dark" />
          <span className="mt-3 font-heading text-xs text-[#C9A45C]">{symbol.title}</span>
        </div>
      )}

      {renderAtmosphericOverlay(symbol.animationType)}

      {/* Subtle archival depth scrim at bottom */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-gradient-to-t ${
          isSelected
            ? 'from-[#350D19]/75 via-transparent to-transparent'
            : 'from-[#350D19]/55 via-transparent to-transparent'
        }`}
      />

      {/* Quiet museum accession index number */}
      <span
        aria-hidden="true"
        className={`absolute top-3 left-3 px-2 py-0.5 text-[11px] font-display tracking-[0.16em] tabular-nums border ${
          isSelected || featured
            ? 'bg-[#350D19]/90 text-[#F3D373] border-[#D4AF37]/70'
            : 'bg-[#350D19]/80 text-[#F8F5EC] border-[#C9A45C]/45'
        }`}
      >
        {symbol.number}
      </span>
    </div>
  );
};

/* ============================================================================
   INTERACTIVE ANCESTRAL HUNTING HERITAGE PRESENTATION (DAY & NIGHT TOGGLE)
   ============================================================================ */
interface HuntingSceneMeta {
  id: 'day' | 'night';
  label: string;
  timeDescriptor: string;
  headline: string;
  summary: string;
  imageSrc: string;
  imageAlt: string;
  highlights: Array<{ title: string; detail: string }>;
}

const HUNTING_SCENES: Record<'day' | 'night', HuntingSceneMeta> = {
  day: {
    id: 'day',
    label: 'Daytime Presentation',
    timeDescriptor: 'Guided by the Sun Across Mount Simminublan',
    headline: 'Daytime Hunting Expeditions in the Forested Highlands',
    summary:
      'Under warm golden sunlight filtering through the mountain canopy of Mount Simminublan, ancestral hunters in traditional woven garments carried long wooden hunting spears and wide woven hunting nets, accompanied faithfully by native hunting dogs moving along forest trails where wild boar inhabited the woodland undergrowth.',
    imageSrc: PPLA_ASSETS.huntingTraditionsDay,
    imageAlt:
      'Respectful cultural heritage illustration of ancestral daytime hunting traditions on Mount Simminublan showing traditional hunters in woven garments with long wooden spears, a wide hunting net, faithful native brown hunting dogs, and a wild boar in distant forest vegetation under golden morning sunlight',
    highlights: [
      {
        title: 'The Sun & Mountain Ridges',
        detail: 'Natural daylight guided movement through the slopes, forests, and ridges of Mount Simminublan.',
      },
      {
        title: 'Spears & Wide Hunting Nets',
        detail: 'Used cooperatively during wild boar hunting expeditions, reflecting courage and shared responsibility.',
      },
      {
        title: 'Faithful Native Hunting Dogs',
        detail: 'Alert, loyal companions walking beside ancestral hunters across highland terrain.',
      },
    ],
  },
  night: {
    id: 'night',
    label: 'Nighttime Presentation',
    timeDescriptor: 'Guided by the Stars Above Dark Mountain Silhouettes',
    headline: 'Nighttime Expeditions Beneath the Starlit Sky',
    summary:
      'Beneath the antique golden stars shining above the dark silhouettes of Mount Simminublan, ancestral hunters undertook nighttime hunting expeditions equipped with traditional spears and wide hunting nets, relying on deep environmental knowledge and the watchful partnership of their native hunting dogs.',
    imageSrc: PPLA_ASSETS.huntingTraditionsNight,
    imageAlt:
      'Respectful cultural heritage illustration of ancestral nighttime hunting traditions on Mount Simminublan showing dark mountain silhouettes under golden stars, traditional hunters in woven garments with long wooden spears and hunting nets, faithful native brown hunting dogs, and a wild boar in distant woodland shadows',
    highlights: [
      {
        title: 'The Stars & Night Sky',
        detail: 'Symbolize nighttime hunting expeditions, adaptability, and ancestral knowledge of nature.',
      },
      {
        title: 'Forest Environment & Wildlife',
        detail: 'Deep mountain vegetation shaped traditional living and respectful coexistence with the natural habitat.',
      },
      {
        title: 'Loyal Companion Partnership',
        detail: 'Native hunting dogs remained vigilant companions alongside hunters through both day and night.',
      },
    ],
  },
};

export const AncestralHuntingShowcase: React.FC = () => {
  const prefersReduced = useReducedMotion();
  const [mode, setMode] = useState<'day' | 'night'>('day');
  const [imgFailed, setImgFailed] = useState<Record<'day' | 'night', boolean>>({
    day: false,
    night: false,
  });

  const scene = HUNTING_SCENES[mode];
  const isNight = mode === 'night';

  return (
    <section
      id="hunting-traditions"
      aria-labelledby="hunting-traditions-heading"
      className="scroll-mt-28 pt-10"
    >
      <div
        className={`border transition-colors duration-500 overflow-hidden ${
          isNight
            ? 'bg-[#210A14] text-[#F8F5EC] border-[#C9A45C]/55'
            : 'bg-[#F0E6D3] text-[#30221D] border-[#C9A45C]/60'
        }`}
      >
        {/* Top Exhibition Header & Day/Night Segmented Toggle */}
        <div
          className={`px-6 sm:px-8 lg:px-10 py-8 border-b transition-colors duration-500 flex flex-col lg:flex-row lg:items-end justify-between gap-6 ${
            isNight
              ? 'border-[#C9A45C]/30 bg-[#350D19]/80'
              : 'border-[#795438]/20 bg-[#F8F5EC]'
          }`}
        >
          <div className="max-w-3xl space-y-2.5">
            <p
              className={`text-xs tracking-[0.2em] font-semibold ${
                isNight ? 'text-[#F3D373]' : 'text-[#795438]'
              }`}
            >
              CULTURAL HERITAGE EXHIBITION · MOUNT SIMMINUBLAN
            </p>
            <h3
              id="hunting-traditions-heading"
              className={`font-display text-2xl sm:text-3xl leading-snug ${
                isNight ? 'text-[#F8F5EC]' : 'text-[#350D19]'
              }`}
            >
              The Ancestral Hunting Traditions of Mount Simminublan
            </h3>
            <p
              className={`font-formal italic text-lg sm:text-xl leading-relaxed ${
                isNight ? 'text-[#F3D373]/90' : 'text-[#5C1025]'
              }`}
            >
              A Mountainous Way of Life, Guided by Nature and Preserved Through Generations
            </p>
          </div>

          {/* Interactive Day & Night Toggle */}
          <div
            role="group"
            aria-label="Select Daytime or Nighttime Presentation"
            className={`inline-flex items-center p-1 border self-start lg:self-end shrink-0 ${
              isNight
                ? 'bg-[#17060D] border-[#C9A45C]/45'
                : 'bg-[#F0E6D3] border-[#795438]/35'
            }`}
          >
            <button
              type="button"
              onClick={() => setMode('day')}
              aria-pressed={mode === 'day'}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                mode === 'day'
                  ? 'bg-[#5C1025] text-[#F8F5EC]'
                  : isNight
                    ? 'text-[#F8F5EC]/80 hover:text-[#F3D373]'
                    : 'text-[#30221D]/80 hover:text-[#350D19]'
              }`}
            >
              <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Daytime</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('night')}
              aria-pressed={mode === 'night'}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                mode === 'night'
                  ? 'bg-[#C9A45C] text-[#350D19]'
                  : 'text-[#30221D]/80 hover:text-[#350D19]'
              }`}
            >
              <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Nighttime</span>
            </button>
          </div>
        </div>

        {/* Full-Width Cultural Illustration Stage */}
        <div className="relative w-full aspect-[16/9] max-h-[540px] bg-[#1D0810] overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={scene.id}
              initial={prefersReduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={prefersReduced ? undefined : { opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full h-full"
            >
              {!imgFailed[scene.id] ? (
                <img
                  src={scene.imageSrc}
                  alt={scene.imageAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed((prev) => ({ ...prev, [scene.id]: true }))}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#5C1025] to-[#210A14] text-[#F8F5EC]">
                  <PPLALogo size={96} surface="dark" />
                  <p className="mt-4 font-display text-lg text-[#F3D373]">{scene.headline}</p>
                </div>
              )}

              {/* Subtle environmental animation layer */}
              {!prefersReduced && mode === 'day' && (
                <>
                  <div
                    aria-hidden="true"
                    className="animate-ppla-mist pointer-events-none absolute inset-x-[-10%] top-0 h-1/2"
                    style={{
                      background:
                        'radial-gradient(ellipse 65% 55% at 24% 18%, rgba(243, 211, 115, 0.24) 0%, rgba(248, 245, 236, 0.08) 55%, transparent 100%)',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="animate-ppla-mist-slow pointer-events-none absolute inset-x-[-8%] bottom-0 h-1/3"
                    style={{
                      background:
                        'linear-gradient(to top, rgba(53, 74, 50, 0.28), transparent)',
                    }}
                  />
                </>
              )}

              {!prefersReduced && mode === 'night' && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                  <span className="animate-ppla-star-twinkle absolute top-[10%] left-[49%] w-3 h-3 rounded-full bg-[#F3D373]/80 blur-[3px]" />
                  <span
                    className="animate-ppla-star-twinkle absolute top-[15%] left-[43%] w-2.5 h-2.5 rounded-full bg-[#F3D373]/75 blur-[2px]"
                    style={{ animationDelay: '1.2s' }}
                  />
                  <span
                    className="animate-ppla-star-twinkle absolute top-[15%] left-[55%] w-2.5 h-2.5 rounded-full bg-[#F3D373]/75 blur-[2px]"
                    style={{ animationDelay: '2.1s' }}
                  />
                  <span
                    className="animate-ppla-star-twinkle absolute top-[12%] left-[25%] w-1.5 h-1.5 rounded-full bg-[#F8F5EC]/75 blur-[1px]"
                    style={{ animationDelay: '0.7s' }}
                  />
                  <span
                    className="animate-ppla-star-twinkle absolute top-[14%] right-[22%] w-1.5 h-1.5 rounded-full bg-[#F8F5EC]/75 blur-[1px]"
                    style={{ animationDelay: '1.9s' }}
                  />
                </div>
              )}

              {/* Bottom legibility scrim for scene caption */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#1D0810]/90 via-[#1D0810]/45 to-transparent"
              />
              <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#F8F5EC]">
                <span className="font-display tracking-[0.16em] text-[#F3D373]">
                  {scene.label.toUpperCase()}
                </span>
                <span className="text-[#F8F5EC]/85">{scene.timeDescriptor}</span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Educational Cultural Narrative & Key Elements */}
        <div className="px-6 sm:px-8 lg:px-10 py-8 space-y-6">
          <div className="max-w-4xl space-y-2">
            <h4
              className={`font-heading text-xl ${
                isNight ? 'text-[#F3D373]' : 'text-[#350D19]'
              }`}
            >
              {scene.headline}
            </h4>
            <p
              className={`text-sm sm:text-base leading-relaxed ${
                isNight ? 'text-[#F8F5EC]/88' : 'text-[#30221D]/90'
              }`}
            >
              {scene.summary}
            </p>
          </div>

          <div
            className={`grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 border-t ${
              isNight ? 'border-[#C9A45C]/25' : 'border-[#795438]/20'
            }`}
          >
            {scene.highlights.map((item) => (
              <div key={item.title} className="space-y-1.5">
                <h5
                  className={`font-heading text-sm font-semibold ${
                    isNight ? 'text-[#F3D373]' : 'text-[#5C1025]'
                  }`}
                >
                  {item.title}
                </h5>
                <p
                  className={`text-xs leading-relaxed ${
                    isNight ? 'text-[#F8F5EC]/80' : 'text-[#30221D]/80'
                  }`}
                >
                  {item.detail}
                </p>
              </div>
            ))}
          </div>

          <p
            className={`text-xs font-heading italic pt-4 border-t ${
              isNight
                ? 'border-[#C9A45C]/20 text-[#C9A45C]/85'
                : 'border-[#795438]/15 text-[#795438]'
            }`}
          >
            Illustrative educational heritage artwork honoring the daytime and nighttime hunting traditions, native hunting dogs, woven garments, and forested environment of Mount Simminublan.
          </p>
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
   MAIN SECTION 03 — OUR ANCESTRAL SYMBOLS (11-CARD MUSEUM EXHIBITION)
   ============================================================================ */
export const AncestralSymbolsExhibition: React.FC<{
  includeHuntingShowcase?: boolean;
}> = ({ includeHuntingShowcase = true }) => {
  const prefersReduced = useReducedMotion();
  const [selectedId, setSelectedId] = useState<HeritageSymbolId>(DEFAULT_HERITAGE_SYMBOL_ID);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeIndex = Math.max(
    0,
    HERITAGE_SYMBOLS.findIndex((s) => s.id === selectedId)
  );
  const activeSymbol = HERITAGE_SYMBOLS[activeIndex] ?? HERITAGE_SYMBOLS[0];

  const selectByIndex = (nextIndex: number) => {
    const wrapped = (nextIndex + HERITAGE_SYMBOLS.length) % HERITAGE_SYMBOLS.length;
    setSelectedId(HERITAGE_SYMBOLS[wrapped].id);
    tabRefs.current[wrapped]?.focus();
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      selectByIndex(idx + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      selectByIndex(idx - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectByIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectByIndex(HERITAGE_SYMBOLS.length - 1);
    }
  };

  return (
    <section
      id="ancestral-symbols"
      aria-labelledby="ancestral-symbols-heading"
      className="scroll-mt-28 bg-[#F8F5EC] text-[#30221D]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 space-y-12">
        {/* Curatorial Exhibition Header & Authoritative Narrative */}
        <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start border-b border-[#C9A45C]/40 pb-10">
          <div className="lg:col-span-8 space-y-4">
            <p className="text-xs tracking-[0.22em] text-[#795438] font-semibold">
              {HERITAGE_SYMBOLS_INTRO.sectionLabel}
            </p>
            <h2
              id="ancestral-symbols-heading"
              className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] text-[#350D19] leading-tight"
            >
              {HERITAGE_SYMBOLS_INTRO.heading}
            </h2>
            <p className="font-formal italic text-xl sm:text-2xl text-[#5C1025] leading-snug max-w-3xl">
              {HERITAGE_SYMBOLS_INTRO.subtitle}
            </p>

            <div className="space-y-3.5 pt-2 max-w-3xl text-sm sm:text-base text-[#30221D]/90 leading-relaxed">
              {HERITAGE_SYMBOLS_INTRO.paragraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
            <p className="text-xs sm:text-sm font-medium text-[#5C1025] pt-1">
              {HERITAGE_SYMBOLS_INTRO.prompt}
            </p>
          </div>

          {/* Authoritative Emblem Visual Reference */}
          <div className="lg:col-span-4 flex flex-col items-center lg:items-end justify-center pt-2">
            <PPLALogo
              surface="light"
              variant="hero"
              className="w-56 h-56 sm:w-64 sm:h-64 lg:w-80 lg:h-80"
            />
            <p className="mt-4 text-xs font-display tracking-[0.18em] text-[#5C1025] text-center lg:text-right">
              OFFICIAL PPLA EMBLEM · 11 ANCESTRAL SYMBOLS
            </p>
            <p className="mt-1 text-xs text-[#795438] text-center lg:text-right max-w-xs leading-relaxed">
              Preserved unaltered across all institutional communications, archives, and heritage records.
            </p>
          </div>
        </header>

        {/* Responsive 11-Symbol Interactive Registry Grid (4 / 3 / 2 / 1 columns) */}
        <div
          role="tablist"
          aria-label="Eleven Ancestral Heritage Symbols of the PPLA Emblem"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 lg:gap-6"
        >
          {HERITAGE_SYMBOLS.map((sym, idx) => {
            const isSelected = sym.id === selectedId;
            return (
              <motion.button
                key={sym.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`symbol-tab-${sym.slug}`}
                role="tab"
                type="button"
                aria-selected={isSelected}
                aria-controls="selected-symbol-panel"
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setSelectedId(sym.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{
                  duration: 0.4,
                  delay: Math.min(idx * 0.035, 0.25),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`group h-full text-left border transition-all duration-200 flex flex-col overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                  isSelected
                    ? 'bg-[#350D19] text-[#F8F5EC] border-[#D4AF37] shadow-[0_10px_28px_rgba(53,13,25,0.22)] -translate-y-0.5'
                    : 'bg-white text-[#30221D] border-[#C9A45C]/45 hover:border-[#5C1025] hover:-translate-y-0.5'
                }`}
              >
                <SymbolIllustrationFrame symbol={sym} isSelected={isSelected} />

                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <h3
                      className={`font-heading text-base leading-snug ${
                        isSelected
                          ? 'text-[#F3D373]'
                          : 'text-[#350D19] group-hover:text-[#5C1025]'
                      }`}
                    >
                      {sym.title}
                    </h3>
                    <p
                      className={`text-xs leading-relaxed ${
                        isSelected ? 'text-[#F8F5EC]/85' : 'text-[#30221D]/80'
                      }`}
                    >
                      {sym.shortDescription}
                    </p>
                  </div>

                  <div
                    className={`pt-3 border-t flex items-center justify-between text-[11px] font-medium tracking-wide ${
                      isSelected
                        ? 'border-[#C9A45C]/30 text-[#F3D373]'
                        : 'border-[#795438]/15 text-[#795438] group-hover:text-[#5C1025]'
                    }`}
                  >
                    <span>{isSelected ? 'Selected Symbol' : 'View Cultural Meaning'}</span>
                    <span className="font-display tabular-nums">{sym.number} / 11</span>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Expanded Selected Symbol Cultural Interpretation Panel */}
        <div
          id="selected-symbol-panel"
          role="tabpanel"
          aria-labelledby={`symbol-tab-${activeSymbol.slug}`}
          aria-live="polite"
          className="bg-[#350D19] text-[#F8F5EC] border border-[#D4AF37]/70 overflow-hidden"
        >
          <TribalWeaveBorder variant="gold" />

          <AnimatePresence mode="wait">
            <motion.div
              key={activeSymbol.id}
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start"
            >
              {/* Large Museum-Framed Cultural Illustration */}
              <div className="lg:col-span-5 space-y-4">
                <SymbolIllustrationFrame symbol={activeSymbol} featured isSelected />

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => selectByIndex(activeIndex - 1)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#C9A45C]/50 text-[#F8F5EC] hover:bg-[#5C1025] hover:border-[#D4AF37] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Previous Symbol</span>
                  </button>
                  <span className="text-xs font-display tracking-[0.16em] text-[#C9A45C] tabular-nums">
                    {activeSymbol.number} / 11
                  </span>
                  <button
                    type="button"
                    onClick={() => selectByIndex(activeIndex + 1)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#C9A45C]/50 text-[#F8F5EC] hover:bg-[#5C1025] hover:border-[#D4AF37] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                  >
                    <span>Next Symbol</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Detailed Curatorial Interpretation */}
              <div className="lg:col-span-7 space-y-5">
                <div className="space-y-2 border-b border-[#C9A45C]/30 pb-5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tracking-[0.18em] text-[#F3D373] font-medium">
                    <span className="tabular-nums">SYMBOL {activeSymbol.number}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeSymbol.culturalSignificance}</span>
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl text-[#F8F5EC] leading-snug">
                    {activeSymbol.title}
                  </h3>
                  <p className="font-formal italic text-lg text-[#F3D373]">
                    {activeSymbol.shortDescription}
                  </p>
                </div>

                <div className="space-y-3.5 text-sm sm:text-base text-[#F8F5EC]/90 leading-relaxed max-w-prose">
                  {activeSymbol.detailedDescription.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>

                <div className="pt-5 border-t border-[#C9A45C]/30 flex flex-col sm:flex-row sm:items-center gap-4">
                  <PPLALogo size={64} surface="dark" />
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs tracking-[0.18em] text-[#C9A45C] font-semibold">
                      RELATIONSHIP TO THE OFFICIAL PPLA EMBLEM
                    </p>
                    <p className="text-xs sm:text-sm text-[#F8F5EC]/85 leading-relaxed">
                      {activeSymbol.emblemRelationship}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Interactive Ancestral Hunting Traditions of Mount Simminublan Subsection */}
        {includeHuntingShowcase && (
          <>
            <GoldOrnamentalDivider />
            <AncestralHuntingShowcase />
          </>
        )}
      </div>
    </section>
  );
};
