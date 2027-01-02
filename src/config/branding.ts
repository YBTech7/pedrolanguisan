// ============================================================================
// PEDRO PERLAS LANGUISAN ASSOCIATION (PPLA) — CENTRALIZED BRANDING AUTHORITY
// Single source of truth for the official PPLA Heritage Emblem, motto, colors,
// and browser/application branding assets.
//
// PERMANENT DEVELOPMENT RULE:
// All existing and future pages, components, modules, portals, documents,
// communications and application interfaces of the Pedro Perlas Languisan
// Association must use the official PPLA Heritage Emblem through this
// centralized branding configuration. No alternative, outdated, recreated or
// AI-generated version of the official emblem may be introduced without
// explicit authorization.
// ============================================================================

const BASE_URL = import.meta.env?.BASE_URL ?? '/';

const resolveBrandPath = (relativePath: string) =>
  `${BASE_URL}${relativePath.replace(/^\/+/, '')}`;

export const PPLA_BRANDING = Object.freeze({
  organizationName: 'Pedro Perlas Languisan Association',
  abbreviation: 'PPLA',

  officialLogo: resolveBrandPath('assets/branding/ppla-official-emblem.webp'),
  officialLogoPng: resolveBrandPath('assets/branding/ppla-official-emblem.png'),

  logoAlt: 'Official Pedro Perlas Languisan Association Heritage Emblem',

  motto: Object.freeze([
    'Honoring Our Ancestors.',
    'Preserving Our Heritage.',
    'Empowering Future Generations.',
  ] as const),

  mottoFull:
    'Honoring Our Ancestors. Preserving Our Heritage. Empowering Future Generations.',

  assets: Object.freeze({
    emblemWebp: resolveBrandPath('assets/branding/ppla-official-emblem.webp'),
    emblemPng: resolveBrandPath('assets/branding/ppla-official-emblem.png'),
    faviconIco: resolveBrandPath('assets/branding/favicon.ico'),
    favicon16: resolveBrandPath('assets/branding/favicon-16x16.png'),
    favicon32: resolveBrandPath('assets/branding/favicon-32x32.png'),
    favicon48: resolveBrandPath('assets/branding/favicon-48x48.png'),
    favicon96: resolveBrandPath('assets/branding/favicon-96x96.png'),
    favicon128: resolveBrandPath('assets/branding/favicon-128x128.png'),
    appleTouchIcon: resolveBrandPath('assets/branding/apple-touch-icon.png'),
    icon192: resolveBrandPath('assets/branding/ppla-icon-192.png'),
    icon256: resolveBrandPath('assets/branding/ppla-icon-256.png'),
    icon512: resolveBrandPath('assets/branding/ppla-icon-512.png'),
    socialPreview: resolveBrandPath('assets/branding/ppla-social-preview.png'),
  }),

  colors: Object.freeze({
    primary: '#5C1025',
    deepBurgundy: '#350D19',
    metallicGold: '#D4AF37',
    antiqueGold: '#C9A45C',
    earthBrown: '#795438',
    ivory: '#F8F5EC',
    parchment: '#F0E6D3',
    forestGreen: '#354A32',
  }),

  brandingVersion: '2027.01',
  officialBranding: true,
});

export const BRAND_ASSETS = Object.freeze({
  logo: PPLA_BRANDING.officialLogo,
  logoPng: PPLA_BRANDING.officialLogoPng,
  favicon: PPLA_BRANDING.assets.faviconIco,
  favicon16: PPLA_BRANDING.assets.favicon16,
  favicon32: PPLA_BRANDING.assets.favicon32,
  favicon48: PPLA_BRANDING.assets.favicon48,
  favicon96: PPLA_BRANDING.assets.favicon96,
  favicon128: PPLA_BRANDING.assets.favicon128,
  icon192: PPLA_BRANDING.assets.icon192,
  icon256: PPLA_BRANDING.assets.icon256,
  icon512: PPLA_BRANDING.assets.icon512,
  appleTouchIcon: PPLA_BRANDING.assets.appleTouchIcon,
  socialPreview: PPLA_BRANDING.assets.socialPreview,
  name: PPLA_BRANDING.organizationName,
  acronym: PPLA_BRANDING.abbreviation,
  motto: PPLA_BRANDING.mottoFull,
});

export default PPLA_BRANDING;
