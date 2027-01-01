import React, { useState } from 'react';
import { PPLA_ASSETS } from '../lib/assets.ts';

interface EmblemProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  surface?: 'dark' | 'light';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-10 h-10',
  md: 'w-14 h-14',
  lg: 'w-28 h-28 md:w-36 md:h-36',
  xl: 'w-36 h-36 md:w-44 md:h-44',
};

export const PplaEmblem: React.FC<EmblemProps> = ({ size = 'md', surface = 'dark', className = '' }) => {
  const ring =
    surface === 'dark'
      ? 'ring-1 ring-[#C6A15B]/60 shadow-[0_6px_28px_rgba(0,0,0,0.45)]'
      : 'ring-1 ring-[#C6A15B]/70 shadow-[0_4px_16px_rgba(57,11,25,0.14)]';

  return (
    <img
      src={PPLA_ASSETS.emblem}
      alt="Official Circular Emblem of the Pedro Perlas Languisan Association (PPLA)"
      referrerPolicy="no-referrer"
      className={`${SIZE_MAP[size]} aspect-square rounded-full object-contain shrink-0 bg-[#390B19] ${ring} ${className}`}
    />
  );
};

export const TribalDivider: React.FC<{ variant?: 'light' | 'dark'; className?: string }> = ({
  variant = 'light',
  className = '',
}) => {
  const lineColor = variant === 'dark' ? 'border-[#C6A15B]/35' : 'border-[#79533C]/30';
  const accentFill = variant === 'dark' ? '#C6A15B' : '#79533C';
  return (
    <div className={`flex items-center gap-3 w-full ${className}`} aria-hidden="true">
      <div className={`h-px flex-1 border-t ${lineColor}`} />
      <svg width="52" height="14" viewBox="0 0 52 14" fill="none" className="shrink-0">
        <path d="M2 7L7 2L12 7L7 12L2 7Z" stroke={accentFill} strokeWidth="1.2" />
        <path d="M19 7L26 1.5L33 7L26 12.5L19 7Z" fill={accentFill} fillOpacity="0.18" stroke={accentFill} strokeWidth="1.3" />
        <circle cx="26" cy="7" r="2" fill={accentFill} />
        <path d="M40 7L45 2L50 7L45 12L40 7Z" stroke={accentFill} strokeWidth="1.2" />
      </svg>
      <div className={`h-px flex-1 border-t ${lineColor}`} />
    </div>
  );
};

export const HeritageImage: React.FC<{
  src: string;
  alt: string;
  caption?: string;
  className?: string;
  aspectClass?: string;
}> = ({ src, alt, caption, className = '', aspectClass = 'aspect-[4/3]' }) => {
  const [failed, setFailed] = useState(false);

  return (
    <figure className={`overflow-hidden ${className}`}>
      <div className={`relative w-full ${aspectClass} bg-[#390B19] overflow-hidden border border-[#C6A15B]/25`}>
        {!failed ? (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#5A1026] to-[#390B19] text-[#F2E8D5]">
            <PplaEmblem size="md" surface="dark" className="mb-3" />
            <p className="font-heading text-sm">{alt}</p>
          </div>
        )}
      </div>
      {caption && (
        <figcaption className="mt-2 text-xs font-heading italic text-[#79533C]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

export const InlineMeta: React.FC<{ items: Array<string | null | undefined>; light?: boolean; className?: string }> = ({
  items,
  light = false,
  className = '',
}) => {
  const clean = items.filter((i): i is string => Boolean(i && i.trim()));
  return (
    <div
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${
        light ? 'text-[#F2E8D5]/75' : 'text-[#79533C]'
      } ${className}`}
    >
      {clean.map((item, idx) => (
        <React.Fragment key={`${item}-${idx}`}>
          {idx > 0 && <span aria-hidden="true">·</span>}
          <span>{item}</span>
        </React.Fragment>
      ))}
    </div>
  );
};

export const StatusLabel: React.FC<{ status: string; className?: string }> = ({ status, className = '' }) => {
  const norm = status.toUpperCase();
  let tone = 'text-[#79533C]';
  if (['ACTIVE', 'APPROVED', 'DOCUMENTED', 'COMPLIANT', 'ADOPTED', 'PAID', 'VERIFIED', 'DISBURSED', 'UPHELD', 'COMPLETED', 'CARRIED'].includes(norm)) {
    tone = 'text-[#166534]';
  } else if (['REJECTED', 'DISPUTED', 'OVERDUE', 'DENIED', 'DISQUALIFIED', 'REVOKED', 'HIGH', 'CRITICAL'].includes(norm)) {
    tone = 'text-[#991B1B]';
  } else if (['PENDING', 'SUBMITTED', 'UNVERIFIED', 'IN_PROGRESS', 'PENDING_FIRST_APPROVAL', 'PENDING_SECOND_APPROVAL', 'APPEAL_SUBMITTED'].includes(norm)) {
    tone = 'text-[#92400E]';
  }
  return (
    <span className={`text-xs font-semibold tracking-wide ${tone} ${className}`}>
      {status.replaceAll('_', ' ')}
    </span>
  );
};

export const PageBanner: React.FC<{
  kicker: string;
  title: string;
  subtitle: string;
  incorporationStatus?: string;
}> = ({ kicker, title, subtitle, incorporationStatus }) => (
  <section className="bg-[#390B19] text-[#F2E8D5] border-b border-[#C6A15B]/30">
    <div className="max-w-6xl mx-auto px-6 py-12 md:py-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-3xl">
          <p className="text-xs tracking-[0.18em] text-[#C6A15B] font-medium mb-3">{kicker}</p>
          <h1 className="font-display text-3xl md:text-4xl text-[#F2E8D5] leading-tight">{title}</h1>
          <p className="mt-4 text-sm md:text-base text-[#F2E8D5]/85 leading-relaxed max-w-2xl">
            {subtitle}
          </p>
        </div>
        {incorporationStatus && (
          <div className="text-xs text-[#F2E8D5]/70 md:text-right shrink-0">
            <span className="text-[#C6A15B] block font-medium">Institutional Registration Status</span>
            <span>
              {incorporationStatus === 'INCORPORATED_VERIFIED'
                ? 'SEC Certificate of Incorporation Verified'
                : 'Pre-Incorporation — Pending SEC Certificate Verification'}
            </span>
          </div>
        )}
      </div>
    </div>
  </section>
);
