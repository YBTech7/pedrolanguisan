import React from 'react';

const basePath = (relativePath: string) =>
  `${import.meta.env?.BASE_URL ?? '/'}${relativePath.replace(/^\/+/, '')}`;

export const BRAND_ASSETS = {
  logo: basePath('assets/branding/ppla-official-logo.webp'),
  logoPng: basePath('assets/branding/ppla-official-logo.png'),
  favicon: basePath('assets/branding/favicon.ico'),
  favicon32: basePath('assets/branding/favicon-32x32.png'),
  favicon192: basePath('assets/branding/favicon-192x192.png'),
  icon512: basePath('assets/branding/ppla-icon-512x512.png'),
  appleTouchIcon: basePath('assets/branding/apple-touch-icon.png'),
  socialCard: basePath('assets/branding/ppla-social-card.png'),
  name: 'Pedro Perlas Languisan Association',
  acronym: 'PPLA',
  motto: 'Honoring Our Ancestors. Preserving Our Heritage. Empowering Future Generations.',
} as const;

export interface PPLALogoProps {
  className?: string;
  size?: number;
  priority?: boolean;
  variant?: 'default' | 'hero';
  surface?: 'dark' | 'light';
  alt?: string;
}

export const PPLALogo: React.FC<PPLALogoProps> = ({
  className = '',
  size,
  priority = false,
  variant = 'default',
  surface = 'dark',
  alt = 'Pedro Perlas Languisan Association Official Logo',
}) => {
  const shadowClass =
    surface === 'dark'
      ? 'drop-shadow-[0_6px_18px_rgba(0,0,0,0.48)]'
      : 'drop-shadow-[0_4px_12px_rgba(57,11,25,0.22)]';

  const variantClass = variant === 'hero' ? 'ppla-logo-hero' : '';
  const intrinsicSize = size ?? 120;

  return (
    <picture className="inline-flex items-center justify-center shrink-0">
      <source srcSet={BRAND_ASSETS.logo} type="image/webp" />
      <img
        src={BRAND_ASSETS.logoPng}
        alt={alt}
        width={intrinsicSize}
        height={intrinsicSize}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        referrerPolicy="no-referrer"
        className={`ppla-official-logo shrink-0 select-none ${shadowClass} ${variantClass} ${className}`.trim()}
        style={{
          objectFit: 'contain',
          aspectRatio: '1 / 1',
          ...(size !== undefined ? { width: `${size}px`, height: `${size}px` } : {}),
        }}
      />
    </picture>
  );
};
