import React from 'react';
import { PPLA_BRANDING } from '../../config/branding.ts';

export interface PPLALogoProps {
  size?: number;
  className?: string;
  priority?: boolean;
  variant?: 'default' | 'hero';
  surface?: 'dark' | 'light';
  alt?: string;
}

export const PPLALogo: React.FC<PPLALogoProps> = ({
  size,
  className = '',
  priority = false,
  variant = 'default',
  surface = 'dark',
  alt = PPLA_BRANDING.logoAlt,
}) => {
  const shadowClass =
    surface === 'dark'
      ? 'drop-shadow-[0_8px_22px_rgba(0,0,0,0.52)]'
      : 'drop-shadow-[0_4px_14px_rgba(53,13,25,0.22)]';

  const variantClass = variant === 'hero' ? 'ppla-logo-hero' : '';
  const intrinsicSize = size ?? 120;

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 ${
        variant === 'hero' ? 'ppla-emblem-aura' : ''
      }`}
    >
      <picture className="relative z-10 inline-flex items-center justify-center shrink-0">
        <source srcSet={PPLA_BRANDING.officialLogo} type="image/webp" />
        <img
          src={PPLA_BRANDING.officialLogoPng}
          alt={alt}
          width={intrinsicSize}
          height={intrinsicSize}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : 'auto'}
          draggable={false}
          referrerPolicy="no-referrer"
          className={`ppla-official-logo shrink-0 select-none ${shadowClass} ${variantClass} ${className}`.trim()}
          style={{
            objectFit: 'contain',
            aspectRatio: '1 / 1',
            flexShrink: 0,
            maxWidth: '100%',
            ...(size !== undefined ? { width: `${size}px`, height: `${size}px` } : {}),
          }}
        />
      </picture>
    </span>
  );
};

export default PPLALogo;
