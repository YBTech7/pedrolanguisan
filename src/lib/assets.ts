// ============================================================================
// PPLA ANCESTRAL HERITAGE DESIGN SYSTEM — CENTRALIZED ASSET LIBRARY & MANIFEST
// Never alter, recolor, stretch, or replace the official circular PPLA emblem.
// ============================================================================

import { BRAND_ASSETS, PPLA_BRANDING } from '../config/branding.ts';

const asset = (path: string) => `${import.meta.env?.BASE_URL ?? '/'}${path.replace(/^\/+/, '')}`;

export { BRAND_ASSETS, PPLA_BRANDING };

export const PPLA_ASSETS = {
  // Official Master Brand Assets (Preserved Unaltered)
  emblem: PPLA_BRANDING.officialLogo,
  emblemPng: PPLA_BRANDING.officialLogoPng,
  brandGuide: asset('/assets/aistudio/Branding-details_1592752a.png'),

  // Collection A: Ancestral Mountains (Nueva Era & Mount Simminublan-inspired)
  nuevaEraMountains: asset('/src/assets/images/nueva_era_simminublan_mountains_1798813207540.jpg'),
  nuevaEraForestHighlands: asset('/src/assets/images/nueva_era_forest_highlands_1798814778792.jpg'),
  heroMountains: asset('/src/assets/images/hero_ancestral_mountains_1798811313416.jpg'),
  valleyTerraceSunrise: asset('/src/assets/images/valley_terrace_sunrise_1798813974158.jpg'),

  // Collection B: Traditional Gong and Drum
  ceremonialGong: asset('/src/assets/images/ceremonial_bronze_gong_1798813208689.jpg'),
  traditionalDrum: asset('/src/assets/images/traditional_wooden_drum_1798813209865.jpg'),
  gongAndDrum: asset('/src/assets/images/cultural_gong_drum_1798811313491.jpg'),

  // Collection C: Traditional Weaving & Indigenous-Inspired Textiles
  handloomWeaving: asset('/src/assets/images/artisan_handloom_weaving_1798813209410.jpg'),
  wovenTextile: asset('/src/assets/images/heritage_woven_textile_1798811313242.jpg'),
  wovenStillLife: asset('/src/assets/images/woven_heritage_stilllife_1798813972848.jpg'),

  // Collection D & E: Ancestral Homes, Governance & Community Activities
  ancestralHomes: asset('/src/assets/images/heritage_ancestral_homes_1798811312983.jpg'),
  familyGathering: asset('/src/assets/images/family_gathering_heritage_1798813210483.jpg'),
  communityHall: asset('/src/assets/images/community_education_heritage_1798811313825.jpg'),
  governancePavilion: asset('/src/assets/images/governance_council_pavilion_1798813971148.jpg'),
  archivalManuscripts: asset('/src/assets/images/archival_heritage_manuscripts_1798813971206.jpg'),
  foundingCharterScroll: asset('/src/assets/images/founding_charter_scroll_1798814782268.jpg'),

  // Collection F: Family, Education & Generational Heritage
  youthEldersEducation: asset('/src/assets/images/youth_elders_education_1798813973561.jpg'),
  intergenerationalVista: asset('/src/assets/images/intergenerational_legacy_vista_1798813213646.jpg'),

  // Collection G: Revised Ancestral Symbols & Mount Simminublan Hunting Heritage
  symbolSun: asset('/assets/heritage/symbol-sun.svg'),
  symbolStars: asset('/assets/heritage/symbol-stars.svg'),
  symbolHuntingSpear: asset('/src/assets/images/symbol_hunting_spear_1798855054803.jpg'),
  symbolHuntingNet: asset('/src/assets/images/symbol_hunting_net_1798855057035.jpg'),
  symbolNativeHuntingDog: asset('/src/assets/images/symbol_native_hunting_dog_1798855057321.jpg'),
  symbolForestVegetation: asset('/src/assets/images/symbol_forest_vegetation_1798855056737.jpg'),
  huntingTraditionsDay: asset('/src/assets/images/hunting_traditions_day_1798855052706.jpg'),
  huntingTraditionsNight: asset('/src/assets/images/hunting_traditions_night_1798855053693.jpg'),
} as const;

export const PPLA_MOTTO = {
  line1: 'Honoring Our Ancestors.',
  line2: 'Preserving Our Heritage.',
  line3: 'Empowering Future Generations.',
  full: 'Honoring Our Ancestors. Preserving Our Heritage. Empowering Future Generations.',
} as const;

export interface AssetManifestEntry {
  key: keyof typeof PPLA_ASSETS;
  collection:
    | 'Brand Seal'
    | 'Ancestral Mountains'
    | 'Traditional Gong & Drum'
    | 'Traditional Weaving'
    | 'Ancestral Homes'
    | 'Community & Governance'
    | 'Family & Generational Heritage';
  title: string;
  usage: string[];
  attributionNote: string;
}

export const PPLA_ASSET_MANIFEST: AssetManifestEntry[] = [
  {
    key: 'emblem',
    collection: 'Brand Seal',
    title: 'Official PPLA Circular Emblem',
    usage: ['Global Header', 'Global Footer', 'All Heroes', 'Member ID Cards', 'Portal Sidebar', 'Certificates'],
    attributionNote: 'Official uploaded PPLA emblem — preserved unaltered across all surfaces.',
  },
  {
    key: 'nuevaEraMountains',
    collection: 'Ancestral Mountains',
    title: 'Mount Simminublan & Nueva Era Misty Highlands',
    usage: ['Home Hero', 'About PPLA Hero', 'Cultural Heritage Gallery'],
    attributionNote: 'Illustrative AI-generated artwork inspired by Mount Simminublan and Nueva Era, Ilocos Norte.',
  },
  {
    key: 'nuevaEraForestHighlands',
    collection: 'Ancestral Mountains',
    title: 'Forested Mountain Ridges & Winding River Valley at Sunrise',
    usage: ['Founding History Hero', 'Founding History Gallery'],
    attributionNote: 'Illustrative AI-generated artwork inspired by the forested highlands of Nueva Era, Ilocos Norte (not an archival photograph).',
  },
  {
    key: 'heroMountains',
    collection: 'Ancestral Mountains',
    title: 'Northern Philippine Sunlit Ridges',
    usage: ['About Ancestral Identity', 'Hon. Pedro Languisan Banner'],
    attributionNote: 'Illustrative AI-generated atmospheric mountain landscape.',
  },
  {
    key: 'valleyTerraceSunrise',
    collection: 'Ancestral Mountains',
    title: 'Emerald Valley Terraces & Mountain Homesteads at Dawn',
    usage: ['Vision & Mission Hero', 'Family Heritage Banner', 'Community Development Banner'],
    attributionNote: 'Illustrative AI-generated dawn landscape honoring Northern Philippine mountain communities.',
  },
  {
    key: 'ceremonialGong',
    collection: 'Traditional Gong & Drum',
    title: 'Hammered Bronze Ceremonial Gong & Carved Beater',
    usage: ['GongAnimation', 'Cultural Heritage Gallery', 'Cultural Preservation', 'Founding History Gallery'],
    attributionNote: 'Illustrative AI-generated artwork depicting ceremonial bronze gong traditions.',
  },
  {
    key: 'traditionalDrum',
    collection: 'Traditional Gong & Drum',
    title: 'Hand-Carved Hardwood Drum & Rope Bindings',
    usage: ['DrumAnimation', 'Cultural Heritage Gallery', 'Cultural Preservation', 'Founding History Gallery'],
    attributionNote: 'Illustrative AI-generated artwork depicting wooden drum craftsmanship.',
  },
  {
    key: 'gongAndDrum',
    collection: 'Traditional Gong & Drum',
    title: 'Ceremonial Gong, Drum & Woven Cloth Composition',
    usage: ['Home Stewardship Showcase', 'Vision & Mission Core Values', 'Cultural Preservation Banner'],
    attributionNote: 'Illustrative AI-generated PPLA cultural heritage still-life artwork.',
  },
  {
    key: 'handloomWeaving',
    collection: 'Traditional Weaving',
    title: 'Artisan Handloom Weaving in Maroon & Antique Gold',
    usage: ['WeavingAnimation', 'Cultural Heritage Gallery', 'Cultural Preservation', 'Founding History Gallery'],
    attributionNote: 'Illustrative AI-generated indigenous-inspired PPLA textile illustration (not attributed to a specific historical motif).',
  },
  {
    key: 'wovenTextile',
    collection: 'Traditional Weaving',
    title: 'Maroon, Gold & Ivory Geometric Textile Motif',
    usage: ['Home Governance Card', 'Family Heritage Showcase', 'Membership Info Banner'],
    attributionNote: 'Illustrative AI-generated PPLA brand-inspired geometric textile design.',
  },
  {
    key: 'wovenStillLife',
    collection: 'Traditional Weaving',
    title: 'Folded Handwoven Textiles & Carved Hardwood Vessels',
    usage: ['Privacy & Terms Banners', 'Vision Core Value (Privacy & Dignity)', 'Contact Banner'],
    attributionNote: 'Illustrative AI-generated archival still-life artwork symbolizing care, protection, and craft.',
  },
  {
    key: 'ancestralHomes',
    collection: 'Ancestral Homes',
    title: 'Traditional Northern Philippine Rural Timber Homes',
    usage: ['Home Ancestral Roots', 'Founding History', 'Family Heritage', 'AncestralHomeGallery'],
    attributionNote: 'Illustrative AI-generated architectural heritage visualization inspired by traditional Northern Philippine homes.',
  },
  {
    key: 'familyGathering',
    collection: 'Community & Governance',
    title: 'Multi-Generational Highland Pavilion Gathering',
    usage: ['CulturalCelebrationShowcase', 'Events Banner', 'Membership Apply Banner', 'Founding History Gallery'],
    attributionNote: 'Illustrative AI-generated depiction of intergenerational storytelling and community gathering.',
  },
  {
    key: 'governancePavilion',
    collection: 'Community & Governance',
    title: 'Highland Hardwood Council Pavilion',
    usage: ['Leadership Banner', 'Board of Trustees Banner', 'Committees Banner', 'Vision Core Value (Democratic Integrity)'],
    attributionNote: 'Illustrative AI-generated architectural artwork representing open, dignified democratic deliberation.',
  },
  {
    key: 'archivalManuscripts',
    collection: 'Community & Governance',
    title: 'Archival Linen Ledger Books & Brass Seal',
    usage: ['Founding History', 'Hon. Pedro Languisan Archive', 'News Banner', 'Vision Core Value (Financial Stewardship)'],
    attributionNote: 'Illustrative AI-generated documentary still-life representing verifiable archival records and transparent accounting.',
  },
  {
    key: 'foundingCharterScroll',
    collection: 'Community & Governance',
    title: 'Linen-Bound Founding Charter Ledger, Brass Seal & Archival Gloves',
    usage: ['Founding History Charter Section', 'Founding History Archival Viewer', 'Founding History Gallery'],
    attributionNote: 'Illustrative AI-generated still-life representing archival preservation of the PPLA Founding Charter (not an actual scanned charter).',
  },
  {
    key: 'communityHall',
    collection: 'Community & Governance',
    title: 'Heritage Learning & Community Center',
    usage: ['Home Education Card', 'Programs Banner', 'Partnerships Banner'],
    attributionNote: 'Illustrative AI-generated community development and educational sanctuary illustration.',
  },
  {
    key: 'youthEldersEducation',
    collection: 'Family & Generational Heritage',
    title: 'Elders & Youth Reading Family Heritage Albums',
    usage: ['Education & Youth Banner', 'Vision Core Value (Generational Empowerment)', 'Family Heritage'],
    attributionNote: 'Illustrative AI-generated artwork illustrating intergenerational knowledge transfer and academic mentorship.',
  },
  {
    key: 'intergenerationalVista',
    collection: 'Family & Generational Heritage',
    title: 'Elders, Parents & Youth Facing the Mountain Sunrise',
    usage: ['GenerationalLegacySection', 'Vision & Mission Closing', 'Cultural Heritage Gallery'],
    attributionNote: 'Illustrative AI-generated artwork symbolizing continuity from ancestors to future generations.',
  },
  {
    key: 'symbolSun',
    collection: 'Ancestral Mountains',
    title: 'Traditional Golden Sun Over Mount Simminublan',
    usage: ['AncestralSymbolsExhibition (02 — The Sun)'],
    attributionNote: 'Original heritage vector illustration modeled on the official PPLA emblem symbolizing daytime hunting activities.',
  },
  {
    key: 'symbolStars',
    collection: 'Ancestral Mountains',
    title: 'Three Antique Golden Stars Above Mount Simminublan',
    usage: ['AncestralSymbolsExhibition (03 — The Stars)'],
    attributionNote: 'Original heritage vector illustration modeled on the official PPLA emblem symbolizing nighttime hunting activities.',
  },
  {
    key: 'symbolHuntingSpear',
    collection: 'Community & Governance',
    title: 'Traditional Wooden Hunting Spear & Forged Spearhead',
    usage: ['AncestralSymbolsExhibition (04 — Traditional Hunting Spear)'],
    attributionNote: 'Illustrative cultural artwork honoring traditional wild boar hunting practices of Mount Simminublan.',
  },
  {
    key: 'symbolHuntingNet',
    collection: 'Community & Governance',
    title: 'Wide Woven Natural-Fiber Mountain Hunting Net',
    usage: ['AncestralSymbolsExhibition (05 — Traditional Hunting Net)'],
    attributionNote: 'Illustrative cultural artwork depicting collective mountain wild-boar hunting nets woven from natural fiber.',
  },
  {
    key: 'symbolNativeHuntingDog',
    collection: 'Family & Generational Heritage',
    title: 'Faithful Native Philippine Hunting Dog',
    usage: ['AncestralSymbolsExhibition (06 — Native Hunting Dog)'],
    attributionNote: 'Illustrative cultural portrait honoring the loyal native hunting dog companion of Mount Simminublan.',
  },
  {
    key: 'symbolForestVegetation',
    collection: 'Ancestral Mountains',
    title: 'Mount Simminublan Forest & Mountain Vegetation',
    usage: ['AncestralSymbolsExhibition (11 — Forest and Mountain Vegetation)'],
    attributionNote: 'Illustrative botanical artwork representing native forest leaves and mountain vegetation surrounding the official PPLA emblem.',
  },
  {
    key: 'huntingTraditionsDay',
    collection: 'Community & Governance',
    title: 'Ancestral Hunting Traditions of Mount Simminublan (Daytime)',
    usage: ['AncestralHuntingShowcase (Daytime Presentation)'],
    attributionNote: 'Respectful illustrative educational painting depicting traditional daytime hunting expeditions on Mount Simminublan.',
  },
  {
    key: 'huntingTraditionsNight',
    collection: 'Community & Governance',
    title: 'Ancestral Hunting Traditions of Mount Simminublan (Nighttime)',
    usage: ['AncestralHuntingShowcase (Nighttime Presentation)'],
    attributionNote: 'Respectful illustrative educational painting depicting traditional nighttime hunting expeditions beneath the stars of Mount Simminublan.',
  },
];
