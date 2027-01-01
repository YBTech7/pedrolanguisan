import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { Pause, Play, Sparkles } from 'lucide-react';
import { PPLA_ASSETS } from '../../lib/assets.ts';

/* ============================================================================
   ANIMATION 01 — FLOATING TRIBAL GEOMETRY
   Subtle gold and maroon geometric weave bands drifting slowly across surfaces.
   ============================================================================ */
export const TribalPatternOverlay: React.FC<{
  variant?: 'gold' | 'maroon' | 'subtle';
  position?: 'top' | 'bottom' | 'both' | 'background';
  className?: string;
}> = ({ variant = 'gold', position = 'both', className = '' }) => {
  const strokeColor =
    variant === 'maroon' ? '#5A1026' : variant === 'subtle' ? '#C6A15B' : '#DFC389';
  const fillAccent = variant === 'maroon' ? '#79533C' : '#C6A15B';
  const opacityClass =
    variant === 'subtle' ? 'opacity-20' : variant === 'maroon' ? 'opacity-25' : 'opacity-35';

  const renderStrip = (reverse = false) => (
    <div className="w-full overflow-hidden select-none pointer-events-none" aria-hidden="true">
      <div
        className={`flex w-[calc(100%+320px)] ${
          reverse ? 'animate-ppla-tribal-drift-reverse' : 'animate-ppla-tribal-drift'
        }`}
      >
        {Array.from({ length: 14 }).map((_, idx) => (
          <svg
            key={idx}
            width="160"
            height="24"
            viewBox="0 0 160 24"
            fill="none"
            className={`shrink-0 ${opacityClass}`}
          >
            <line x1="0" y1="2" x2="160" y2="2" stroke={strokeColor} strokeWidth="0.7" strokeOpacity="0.5" />
            <line x1="0" y1="22" x2="160" y2="22" stroke={strokeColor} strokeWidth="0.7" strokeOpacity="0.5" />
            {/* Repeating geometric diamond weave inspired by PPLA official seal border */}
            <path d="M20 4L30 12L20 20L10 12L20 4Z" stroke={strokeColor} strokeWidth="1" />
            <path d="M20 8L25 12L20 16L15 12L20 8Z" fill={fillAccent} fillOpacity="0.28" />
            <path d="M40 12L46 6L52 12L46 18L40 12Z" stroke={strokeColor} strokeWidth="0.9" />
            <path d="M60 4L70 12L60 20L50 12L60 4Z" stroke={strokeColor} strokeWidth="1" />
            <circle cx="60" cy="12" r="2.2" fill={fillAccent} fillOpacity="0.6" />
            <path d="M80 12L90 5L100 12L90 19L80 12Z" stroke={strokeColor} strokeWidth="1" />
            <path d="M100 4L110 12L100 20L90 12L100 4Z" stroke={strokeColor} strokeWidth="0.9" strokeOpacity="0.7" />
            <path d="M120 12L126 6L132 12L126 18L120 12Z" stroke={strokeColor} strokeWidth="0.9" />
            <path d="M140 4L150 12L140 20L130 12L140 4Z" stroke={strokeColor} strokeWidth="1" />
            <circle cx="140" cy="12" r="2" fill={fillAccent} fillOpacity="0.55" />
          </svg>
        ))}
      </div>
    </div>
  );

  if (position === 'background') {
    return (
      <div
        className={`absolute inset-0 overflow-hidden pointer-events-none select-none flex flex-col justify-between py-6 ${className}`}
        aria-hidden="true"
      >
        {renderStrip(false)}
        {renderStrip(true)}
      </div>
    );
  }

  return (
    <div className={`pointer-events-none select-none ${className}`} aria-hidden="true">
      {(position === 'top' || position === 'both') && renderStrip(false)}
      {(position === 'bottom' || position === 'both') && (
        <div className="mt-1">{renderStrip(true)}</div>
      )}
    </div>
  );
};

/* ============================================================================
   ANIMATION 04 — LAYERED MOUNTAIN LANDSCAPE WITH PARALLAX & DRIFTING MIST
   ============================================================================ */
export const AnimatedMountainBackground: React.FC<{
  imageSrc?: string;
  imageAlt?: string;
  scrimTone?: 'hero' | 'closing';
  className?: string;
}> = ({
  imageSrc = PPLA_ASSETS.nuevaEraMountains,
  imageAlt = 'Misty green mountain ridges inspired by Mount Simminublan and Nueva Era, Ilocos Norte at golden sunrise',
  scrimTone = 'hero',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const [imgFailed, setImgFailed] = useState(false);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });

  const bgY = useTransform(scrollYProgress, [0, 1], prefersReduced ? ['0%', '0%'] : ['-6%', '8%']);
  const ridgeY = useTransform(scrollYProgress, [0, 1], prefersReduced ? ['0%', '0%'] : ['4%', '-5%']);

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 overflow-hidden bg-[#390B19] pointer-events-none ${className}`}
      aria-hidden="true"
    >
      {/* Parallax mountain photography layer */}
      <motion.div style={{ y: bgY }} className="absolute -inset-y-12 inset-x-0">
        {!imgFailed ? (
          <img
            src={imageSrc}
            alt={imageAlt}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center opacity-60"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#5A1026] via-[#390B19] to-[#242020]" />
        )}
      </motion.div>

      {/* Atmospheric golden dawn illumination */}
      <div
        className="absolute inset-0"
        style={{
          background:
            scrimTone === 'hero'
              ? 'radial-gradient(ellipse 75% 55% at 68% 18%, rgba(198,161,91,0.28) 0%, rgba(90,16,38,0.45) 48%, rgba(57,11,25,0.92) 100%)'
              : 'radial-gradient(ellipse 70% 55% at 50% 25%, rgba(198,161,91,0.24) 0%, rgba(90,16,38,0.68) 55%, rgba(57,11,25,0.95) 100%)',
        }}
      />

      {/* Slowly drifting mountain mist bands (compositor-only GPU motion) */}
      <div
        className="hidden sm:block absolute -left-1/4 top-1/4 w-[150%] h-52 rounded-full blur-3xl animate-ppla-mist"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(242,232,213,0.18) 30%, rgba(223,195,137,0.16) 60%, transparent 100%)',
        }}
      />
      <div
        className="hidden sm:block absolute -left-1/4 bottom-1/4 w-[150%] h-44 rounded-full blur-3xl animate-ppla-mist-slow"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(242,232,213,0.14) 40%, rgba(198,161,91,0.12) 70%, transparent 100%)',
        }}
      />

      {/* Foreground translucent mountain ridge silhouette for multi-plane depth */}
      <motion.svg
        style={{ y: ridgeY }}
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-full h-28 md:h-40 opacity-55"
      >
        <path
          d="M0 165 L140 112 L290 148 L470 76 L675 135 L865 62 L1060 124 L1255 84 L1440 132 L1440 220 L0 220 Z"
          fill="#390B19"
          fillOpacity="0.68"
        />
        <path
          d="M0 190 L210 146 L420 176 L620 122 L880 168 L1130 118 L1340 158 L1440 142 L1440 220 L0 220 Z"
          fill="#390B19"
        />
      </motion.svg>

      {/* Measured contrast scrim ensuring WCAG AA readability for foreground typography */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#390B19]/75 via-[#390B19]/45 to-[#390B19]/92" />
    </div>
  );
};

/* ============================================================================
   ANIMATION 02 — TRADITIONAL GONG (Visual Oscillation & Resonance — Silent)
   ============================================================================ */
export const GongAnimation: React.FC<{ className?: string }> = ({ className = '' }) => {
  const prefersReduced = useReducedMotion();
  const [strikeKey, setStrikeKey] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  const triggerStrike = () => setStrikeKey((k) => k + 1);

  return (
    <div
      className={`bg-[#390B19] text-[#F2E8D5] border border-[#C6A15B]/35 p-6 flex flex-col justify-between gap-5 ${className}`}
    >
      <div className="space-y-1.5">
        <p className="text-xs tracking-[0.18em] text-[#C6A15B] font-medium">
          TRADITIONAL GONG CULTURE
        </p>
        <h3 className="font-heading text-lg text-[#F2E8D5]">
          Ceremonial Resonance &amp; Gathering
        </h3>
      </div>

      {/* Interactive animated gong frame */}
      <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#C6A15B]/30 bg-[#242020] flex items-center justify-center">
        {!imgFailed ? (
          <motion.div
            key={`gong-body-${strikeKey}`}
            initial={false}
            animate={
              strikeKey > 0 && !prefersReduced
                ? {
                    rotate: [0, -2.2, 1.8, -1.1, 0.55, -0.25, 0],
                    scale: [1, 1.018, 0.996, 1.008, 1],
                  }
                : { rotate: 0, scale: 1 }
            }
            transition={{ duration: 2.2, ease: 'easeOut' }}
            className="w-full h-full relative"
          >
            <img
              src={PPLA_ASSETS.ceremonialGong}
              alt="Traditional hammered bronze ceremonial gong with carved wooden beater on maroon cloth"
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
            {/* Moving antique gold metallic sheen */}
            <div
              className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#DFC389]/35 to-transparent pointer-events-none animate-ppla-gong-sheen"
              aria-hidden="true"
            />
          </motion.div>
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#5A1026] to-[#390B19]" />
        )}

        {/* Expanding visual resonance rings triggered on simulated strike (no audio) */}
        {strikeKey > 0 && !prefersReduced && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none" aria-hidden="true">
            {[0, 0.25, 0.5].map((delay) => (
              <motion.span
                key={`ring-${strikeKey}-${delay}`}
                initial={{ scale: 0.35, opacity: 0.72 }}
                animate={{ scale: 1.55, opacity: 0 }}
                transition={{ duration: 1.9, delay, ease: [0.16, 1, 0.3, 1] }}
                className="absolute w-40 h-40 rounded-full border border-[#DFC389]"
              />
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <p className="text-xs leading-relaxed text-[#F2E8D5]/80">
          In Northern Philippine heritage, the resonant bronze gong calls community members together for remembrance, kinship gatherings, and collective celebration.
        </p>
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={triggerStrike}
            className="px-4 py-2 text-xs font-semibold bg-[#C6A15B] hover:bg-[#DFC389] text-[#390B19] transition-colors whitespace-nowrap shrink-0"
          >
            Simulate Ceremonial Strike
          </button>
          <span className="text-[11px] text-[#F2E8D5]/65">Visual motion only · Silent</span>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   ANIMATION 03 — TRADITIONAL DRUM (Rhythmic Visual Pulse — Silent)
   ============================================================================ */
export const DrumAnimation: React.FC<{ className?: string }> = ({ className = '' }) => {
  const prefersReduced = useReducedMotion();
  const [pulseActive, setPulseActive] = useState(true);
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`bg-[#390B19] text-[#F2E8D5] border border-[#C6A15B]/35 p-6 flex flex-col justify-between gap-5 ${className}`}
    >
      <div className="space-y-1.5">
        <p className="text-xs tracking-[0.18em] text-[#C6A15B] font-medium">
          TRADITIONAL DRUM CULTURE
        </p>
        <h3 className="font-heading text-lg text-[#F2E8D5]">
          Steady Rhythm &amp; Collective Unity
        </h3>
      </div>

      <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#C6A15B]/30 bg-[#242020]">
        {!imgFailed ? (
          <img
            src={PPLA_ASSETS.traditionalDrum}
            alt="Hand-carved hardwood traditional drum with natural leather head and rope bindings"
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#79533C] to-[#390B19]" />
        )}

        {/* Controlled warm antique-gold visual pulse halo around drumhead */}
        {pulseActive && !prefersReduced && (
          <div
            className="absolute inset-0 pointer-events-none flex items-center justify-center"
            aria-hidden="true"
          >
            <div
              className="w-44 h-44 rounded-full border border-[#DFC389]/60 animate-ppla-drum-pulse"
              style={{
                background:
                  'radial-gradient(circle, rgba(198,161,91,0.22) 0%, rgba(198,161,91,0.05) 55%, transparent 72%)',
              }}
            />
          </div>
        )}
      </div>

      <div className="space-y-3">
        <p className="text-xs leading-relaxed text-[#F2E8D5]/80">
          Carved hardwood, natural hide, and tensioned fiber bindings produce the steady cadence that anchors family gatherings, traditional dance, and community cooperation.
        </p>
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => setPulseActive((v) => !v)}
            className="px-4 py-2 text-xs font-medium border border-[#C6A15B]/70 hover:bg-[#C6A15B]/15 text-[#F2E8D5] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {pulseActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {pulseActive ? 'Pause Visual Cadence' : 'Resume Visual Cadence'}
          </button>
          <span className="text-[11px] text-[#F2E8D5]/65">Visual cadence · Silent</span>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   ANIMATION 05 — TRADITIONAL WEAVING (Animated Warp & Weft Sequence)
   Explicitly labeled as PPLA brand-inspired geometric weaving, without falsely
   attributing generated motifs to a specific historical indigenous weave name.
   ============================================================================ */
export const WeavingAnimation: React.FC<{ className?: string }> = ({ className = '' }) => {
  const prefersReduced = useReducedMotion();
  const [stage, setStage] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [imgFailed, setImgFailed] = useState(false);

  const stages = [
    {
      label: '01. Setting the Warp',
      detail: 'Longitudinal ivory and earth-bronze cotton fibers establish structural tension across the wooden loom.',
    },
    {
      label: '02. Interlacing the Weft',
      detail: 'Imperial maroon shuttle passes bind individual strands into unified woven fabric.',
    },
    {
      label: '03. Forming Geometric Motifs',
      detail: 'Antique gold diamond threads emerge symmetrically, symbolizing interconnected family branches.',
    },
  ];

  useEffect(() => {
    if (!autoPlay || prefersReduced) return;
    const id = window.setInterval(() => {
      setStage((s) => (s + 1) % stages.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [autoPlay, prefersReduced, stages.length]);

  return (
    <div className={`bg-[#F2E8D5] border border-[#C6A15B]/45 p-6 md:p-8 ${className}`}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left: Real Artisan Handloom Photography */}
        <div className="lg:col-span-5 space-y-2">
          <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#79533C]/30 bg-[#390B19]">
            {!imgFailed ? (
              <img
                src={PPLA_ASSETS.handloomWeaving}
                alt="Filipino artisan hands weaving maroon, gold, and ivory cotton geometric cloth on a wooden handloom"
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#5A1026] to-[#390B19]" />
            )}
          </div>
          <p className="text-xs font-heading italic text-[#79533C]">
            Contemporary illustration of Northern Philippine handloom craftsmanship in PPLA brand colors.
          </p>
        </div>

        {/* Right: Animated SVG Loom Weaving Sequence */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <p className="text-xs tracking-[0.18em] text-[#79533C] font-medium">
                TRADITIONAL WEAVING &amp; INTERGENERATIONAL CRAFT
              </p>
              <h3 className="font-heading text-xl md:text-2xl text-[#390B19] mt-1">
                Threads Interlaced Across Generations
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setAutoPlay((v) => !v)}
              className="text-xs font-medium text-[#5A1026] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {autoPlay ? 'Pause Sequence' : 'Play Sequence'}
            </button>
          </div>

          {/* Animated SVG Loom Canvas */}
          <div className="bg-[#390B19] border border-[#C6A15B]/40 p-4 overflow-hidden">
            <svg
              viewBox="0 0 480 120"
              className="w-full h-24 md:h-28"
              role="img"
              aria-label="Animated visualization of warp threads, maroon weft strands, and antique gold geometric weaving patterns"
            >
              {/* Warp threads (Stage 0+) */}
              {Array.from({ length: 19 }).map((_, i) => {
                const x = 18 + i * 24.5;
                return (
                  <motion.line
                    key={`warp-${i}`}
                    x1={x}
                    y1="8"
                    x2={x}
                    y2="112"
                    stroke={i % 2 === 0 ? '#F2E8D5' : '#79533C'}
                    strokeOpacity={i % 2 === 0 ? 0.42 : 0.55}
                    strokeWidth="1.5"
                    initial={false}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.4, delay: i * 0.02 }}
                  />
                );
              })}

              {/* Maroon Weft threads (Stage 1+) */}
              {Array.from({ length: 7 }).map((_, row) => {
                const y = 18 + row * 14;
                return (
                  <motion.line
                    key={`weft-${row}`}
                    x1="10"
                    y1={y}
                    x2="470"
                    y2={y}
                    stroke={row % 2 === 0 ? '#76243B' : '#5A1026'}
                    strokeWidth="4.5"
                    strokeDasharray="460"
                    initial={false}
                    animate={{
                      strokeDashoffset: stage >= 1 || prefersReduced ? 0 : 460,
                      opacity: stage >= 1 || prefersReduced ? 0.92 : 0.12,
                    }}
                    transition={{ duration: 0.85, delay: row * 0.07, ease: [0.16, 1, 0.3, 1] }}
                  />
                );
              })}

              {/* Antique Gold Geometric Diamond Motif (Stage 2) */}
              {[60, 150, 240, 330, 420].map((cx, idx) => (
                <motion.g
                  key={`motif-${cx}`}
                  initial={false}
                  animate={{
                    opacity: stage >= 2 || prefersReduced ? 1 : 0,
                    scale: stage >= 2 || prefersReduced ? 1 : 0.82,
                  }}
                  transition={{ duration: 0.7, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: `${cx}px 60px` }}
                >
                  <path
                    d={`M${cx} 24 L${cx + 28} 60 L${cx} 96 L${cx - 28} 60 Z`}
                    fill="#5A1026"
                    fillOpacity="0.65"
                    stroke="#C6A15B"
                    strokeWidth="2"
                  />
                  <path
                    d={`M${cx} 38 L${cx + 15} 60 L${cx} 82 L${cx - 15} 60 Z`}
                    fill="#C6A15B"
                    fillOpacity="0.28"
                    stroke="#DFC389"
                    strokeWidth="1.2"
                  />
                  <circle cx={cx} cy="60" r="3.5" fill="#DFC389" />
                </motion.g>
              ))}
            </svg>
          </div>

          {/* Interactive Stage Switcher */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {stages.map((st, idx) => (
              <button
                key={st.label}
                type="button"
                onClick={() => {
                  setStage(idx);
                  setAutoPlay(false);
                }}
                className={`text-left p-3 border transition-colors ${
                  stage === idx
                    ? 'bg-[#390B19] text-[#F2E8D5] border-[#C6A15B]'
                    : 'bg-[#FAF6EE] text-[#242020] border-[#79533C]/25 hover:border-[#5A1026]/50'
                }`}
              >
                <p
                  className={`text-xs font-semibold ${
                    stage === idx ? 'text-[#DFC389]' : 'text-[#5A1026]'
                  }`}
                >
                  {st.label}
                </p>
                <p
                  className={`text-[11px] leading-relaxed mt-1 ${
                    stage === idx ? 'text-[#F2E8D5]/80' : 'text-[#242020]/75'
                  }`}
                >
                  {st.detail}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   ANIMATION 06 — CULTURAL CELEBRATION & COMMUNITY ACTIVITIES BAND
   Subtle swaying woven banners, warm ambient lighting, respectful gathering imagery.
   ============================================================================ */
export const CulturalCelebrationShowcase: React.FC<{
  onExplorePrograms: () => void;
}> = ({ onExplorePrograms }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative overflow-hidden bg-[#5A1026] text-[#F2E8D5] border border-[#C6A15B]/40 p-6 md:p-10">
      {/* Gently swaying decorative woven banners at top */}
      <div
        className="hidden md:flex justify-between items-start absolute top-0 inset-x-10 pointer-events-none opacity-65"
        aria-hidden="true"
      >
        {[0, 1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="animate-ppla-banner-sway"
            style={{ animationDelay: `${idx * 0.65}s` }}
          >
            <svg width="26" height="44" viewBox="0 0 26 44" fill="none">
              <path d="M1 0H25V34L13 43L1 34V0Z" fill="#390B19" stroke="#C6A15B" strokeWidth="1" />
              <path d="M13 10L19 18L13 26L7 18L13 10Z" fill="#C6A15B" fillOpacity="0.4" />
            </svg>
          </div>
        ))}
      </div>

      <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-2 md:pt-6">
        <div className="lg:col-span-6 space-y-4">
          <p className="text-xs tracking-[0.18em] text-[#C6A15B] font-medium inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> LIVING COMMUNITY TRADITIONS
          </p>
          <h3 className="font-heading text-2xl md:text-3xl text-[#F2E8D5] leading-snug">
            Family Reunions, Storytelling &amp; Shared Stewardship
          </h3>
          <p className="text-sm text-[#F2E8D5]/85 leading-relaxed">
            Across Nueva Era and diaspora communities, PPLA fosters respectful multi-generational gatherings where elders share oral histories, younger generations learn cultural traditions, and members unite around scholarships and community cooperation.
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#DFC389]">
            <span>Oral Storytelling</span>
            <span aria-hidden="true">·</span>
            <span>Traditional Acoustic Music</span>
            <span aria-hidden="true">·</span>
            <span>Intergenerational Mentorship</span>
            <span aria-hidden="true">·</span>
            <span>Community Cooperation</span>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={onExplorePrograms}
              className="px-5 py-2.5 bg-[#C6A15B] hover:bg-[#DFC389] text-[#390B19] text-xs font-semibold tracking-wide transition-colors whitespace-nowrap"
            >
              Explore Community &amp; Cultural Programs
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative aspect-[4/3] overflow-hidden border border-[#C6A15B]/45 bg-[#390B19]">
            {!imgFailed ? (
              <img
                src={PPLA_ASSETS.familyGathering}
                alt="Multi-generational Northern Philippine family gathering in a mountain timber pavilion sharing stories and traditional music"
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#76243B] to-[#390B19]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#390B19]/60 via-transparent to-transparent pointer-events-none" />
            <p className="absolute bottom-3 left-4 right-4 text-xs font-heading italic text-[#F2E8D5]">
              Intergenerational storytelling and kinship gathering overlooking the Northern highlands.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
