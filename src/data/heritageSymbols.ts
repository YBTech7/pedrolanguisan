import { PPLA_ASSETS } from '../lib/assets.ts';

export type HeritageSymbolId =
  | 'mount-simminublan'
  | 'sun'
  | 'stars'
  | 'hunting-spear'
  | 'hunting-net'
  | 'native-hunting-dog'
  | 'traditional-gong'
  | 'traditional-drum'
  | 'traditional-weaving'
  | 'ancestral-home'
  | 'forest-mountain-vegetation';

export type HeritageSymbolAnimationType =
  | 'mountain-mist'
  | 'sun-rays'
  | 'star-twinkle'
  | 'spear-highlight'
  | 'net-sway'
  | 'dog-breath'
  | 'gong-vibration'
  | 'drum-rhythm'
  | 'cloth-wave'
  | 'home-warmth'
  | 'leaf-breeze';

export interface HeritageSymbol {
  id: HeritageSymbolId;
  number: string;
  slug: HeritageSymbolId;
  title: string;
  shortDescription: string;
  detailedDescription: string[];
  culturalSignificance: string;
  emblemRelationship: string;
  illustrationPath: string;
  animationType: HeritageSymbolAnimationType;
  accessibilityLabel: string;
}

export const HERITAGE_SYMBOLS_INTRO = {
  sectionLabel: '03 — OUR ANCESTRAL SYMBOLS',
  heading: 'Meaning Woven Into the PPLA Emblem',
  subtitle:
    'The Ancestral Heritage, Hunting Traditions and Mountainous Way of Life of Mount Simminublan',
  paragraphs: [
    'Every element of the official emblem of the Pedro Perlas Languisan Association carries profound cultural significance, reflecting the ancestral identity, traditional practices and mountainous way of life of the tribes of Mount Simminublan.',
    'The mountain represents Mount Simminublan, while the sun and stars symbolize the daytime and nighttime hunting activities of the ancestral tribal communities. The traditional spear and wide hunting net represent their hunting practices, particularly in hunting wild boar, while the native hunting dog represents the faithful human companion that accompanied hunters throughout their expeditions.',
    'The surrounding leaves represent the forests, natural vegetation and mountainous environment that shaped the ancestral way of life. Together with the traditional gong, drum, woven cloth and ancestral home, these symbols preserve the collective memory, cultural identity and enduring heritage of the Pedro Perlas Languisan Association.',
  ],
  prompt:
    'Select each symbol to discover its cultural meaning and relationship to our ancestral heritage.',
} as const;

export const HERITAGE_SYMBOLS: readonly HeritageSymbol[] = [
  {
    id: 'mount-simminublan',
    number: '01',
    slug: 'mount-simminublan',
    title: 'Mount Simminublan',
    shortDescription: 'Ancestral homeland, mountainous lifestyle and cultural identity.',
    detailedDescription: [
      'Mount Simminublan represents the ancestral mountain homeland associated with the traditional way of life of the tribal communities.',
      'Its mountains and forests represent the natural environment where generations of ancestral hunters practiced traditional hunting, developed survival skills and maintained a close relationship with nature.',
      'Mount Simminublan symbolizes ancestral roots, cultural identity, resilience and the continuity of traditions passed from one generation to another.',
    ],
    culturalSignificance: 'Ancestral Mountain Homeland & Generational Continuity',
    emblemRelationship:
      'Rises prominently above the central PPLA shield, grounding the entire official emblem in the forested peaks and contours of Mount Simminublan.',
    illustrationPath: PPLA_ASSETS.nuevaEraMountains,
    animationType: 'mountain-mist',
    accessibilityLabel:
      'Illustration of Mount Simminublan showing misty forested mountain ranges in earthy brown and antique gold tones',
  },
  {
    id: 'sun',
    number: '02',
    slug: 'sun',
    title: 'The Sun',
    shortDescription: 'Daytime hunting activities, vitality and perseverance.',
    detailedDescription: [
      'The sun represents the daytime hunting activities of the tribes within Mount Simminublan.',
      'It symbolizes the daylight that guided ancestral hunters through the mountains and forests as they carried out traditional hunting activities using spears and hunting nets, accompanied by their faithful native hunting dogs.',
      'The sun also represents endurance, resourcefulness and the relationship between ancestral communities and the natural environment.',
    ],
    culturalSignificance: 'Daytime Hunting Expeditions & Natural Vitality',
    emblemRelationship:
      'Radiates golden rays directly behind the summit of Mount Simminublan at the upper center of the official emblem, illuminating the daytime mountain way of life.',
    illustrationPath: PPLA_ASSETS.symbolSun,
    animationType: 'sun-rays',
    accessibilityLabel:
      'Illustration of the traditional golden sun with warm radiant rays rising over Mount Simminublan',
  },
  {
    id: 'stars',
    number: '03',
    slug: 'stars',
    title: 'The Stars',
    shortDescription: 'Nighttime hunting activities and ancestral knowledge of nature.',
    detailedDescription: [
      'The stars represent the nighttime hunting activities of the tribes within Mount Simminublan.',
      'They symbolize ancestral hunters undertaking hunting expeditions during the night, accompanied by their native hunting dogs and equipped with traditional hunting spears and nets.',
      'The stars reflect ancestral knowledge, adaptability and the relationship between tribal communities, the night sky and the mountainous environment.',
    ],
    culturalSignificance: 'Nighttime Hunting Expeditions & Environmental Knowledge',
    emblemRelationship:
      'Three antique golden stars arch across the upper field of the official emblem above the sun and Mount Simminublan, marking ancestral navigation and nighttime hunting.',
    illustrationPath: PPLA_ASSETS.symbolStars,
    animationType: 'star-twinkle',
    accessibilityLabel:
      'Illustration of three antique golden stars arranged above dark silhouettes of Mount Simminublan in the night sky',
  },
  {
    id: 'hunting-spear',
    number: '04',
    slug: 'hunting-spear',
    title: 'Traditional Hunting Spear',
    shortDescription: 'Ancestral hunting practices, courage and resourcefulness.',
    detailedDescription: [
      'The traditional hunting spear represents the ancestral hunting practices of the tribes of Mount Simminublan.',
      'Used in traditional hunting activities, particularly in hunting wild boar, the spear symbolizes courage, craftsmanship, resourcefulness and the practical knowledge inherited from previous generations.',
      'It reflects the traditional mountainous lifestyle and the skills developed by ancestral communities in their natural environment.',
    ],
    culturalSignificance: 'Traditional Wild Boar Hunting Craft & Courage',
    emblemRelationship:
      'Extends diagonally across the lower composition of the official emblem, uniting the hunting net, instruments and forest motifs with unmistakable ancestral craftsmanship.',
    illustrationPath: PPLA_ASSETS.symbolHuntingSpear,
    animationType: 'spear-highlight',
    accessibilityLabel:
      'Illustration of a long traditional wooden hunting spear with woven bindings and a hand-forged metallic spearhead',
  },
  {
    id: 'hunting-net',
    number: '05',
    slug: 'hunting-net',
    title: 'Traditional Hunting Net',
    shortDescription: 'Collective hunting, cooperation and ancestral ingenuity.',
    detailedDescription: [
      'The traditional hunting net represents the collective hunting practices of the tribes of Mount Simminublan.',
      'Used alongside traditional hunting spears during hunting expeditions, particularly in hunting wild boar, the wide hunting net symbolizes cooperation, teamwork, resourcefulness and shared responsibility among ancestral hunters.',
      'It reflects the ingenuity of tribal communities in developing traditional hunting practices suited to their mountainous and forest environment.',
    ],
    culturalSignificance: 'Collective Hunting Cooperation & Mountain Ingenuity',
    emblemRelationship:
      'Spans the wide base behind the spear and beneath the hunting dog, gong and drum in the official emblem, cradling the shared tools of collective mountain life.',
    illustrationPath: PPLA_ASSETS.symbolHuntingNet,
    animationType: 'net-sway',
    accessibilityLabel:
      'Illustration of a wide traditional mountain hunting net woven from thick natural braided rope along wooden forest stakes',
  },
  {
    id: 'native-hunting-dog',
    number: '06',
    slug: 'native-hunting-dog',
    title: 'Native Hunting Dog',
    shortDescription: 'Faithful human companion, loyalty and ancestral partnership.',
    detailedDescription: [
      'The native hunting dog represents the faithful human companion of ancestral tribal hunters during their daytime and nighttime hunting expeditions within Mount Simminublan.',
      'The hunting dog symbolizes loyalty, companionship, trust and the enduring relationship between humans and animals in the traditional mountainous way of life.',
      'Its presence in the official emblem recognizes the important role of native hunting dogs in accompanying ancestral hunters throughout their hunting activities.',
    ],
    culturalSignificance: 'Faithful Hunting Companion & Ancestral Loyalty',
    emblemRelationship:
      'Stands alert and vigilant on the left side of the lower official emblem beside the hunting net, spear and gong, honoring the loyal companion of every expedition.',
    illustrationPath: PPLA_ASSETS.symbolNativeHuntingDog,
    animationType: 'dog-breath',
    accessibilityLabel:
      'Illustration of an alert, faithful native Philippine brown hunting dog without any collar or accessories standing on a mountain ridge',
  },
  {
    id: 'traditional-gong',
    number: '07',
    slug: 'traditional-gong',
    title: 'Traditional Gong and Beater',
    shortDescription: 'Community gatherings, cultural expression and ancestral traditions.',
    detailedDescription: [
      'The traditional gong and its wooden beater represent community gatherings, cultural ceremonies, musical expression and the preservation of ancestral traditions.',
      'They symbolize the collective identity of the tribal communities and the cultural practices that bring generations together.',
    ],
    culturalSignificance: 'Ceremonial Resonance & Intergenerational Gathering',
    emblemRelationship:
      'Positioned centrally in front of the shield alongside its carved wooden beater in the official emblem, sounding the call to cultural gathering and shared memory.',
    illustrationPath: PPLA_ASSETS.ceremonialGong,
    animationType: 'gong-vibration',
    accessibilityLabel:
      'Illustration of a hammered bronze traditional gong paired with its carved wooden paddle beater on heritage cloth',
  },
  {
    id: 'traditional-drum',
    number: '08',
    slug: 'traditional-drum',
    title: 'Traditional Drum',
    shortDescription: 'Rhythm, cultural expression and community unity.',
    detailedDescription: [
      'The traditional drum represents rhythm, cultural expression and collective participation within the community.',
      'It symbolizes shared traditions, cultural gatherings and the preservation of ancestral musical practices that strengthen community identity and continuity.',
    ],
    culturalSignificance: 'Shared Community Rhythm & Collective Participation',
    emblemRelationship:
      'Rests beside the bronze gong at the heart of the official emblem, completing the traditional ensemble that accompanies community celebrations.',
    illustrationPath: PPLA_ASSETS.traditionalDrum,
    animationType: 'drum-rhythm',
    accessibilityLabel:
      'Illustration of a traditional hand-carved wooden drum with tensioned natural rope bindings',
  },
  {
    id: 'traditional-weaving',
    number: '09',
    slug: 'traditional-weaving',
    title: 'Traditional Weaving and Tribal Cloth',
    shortDescription: 'Ancestral craftsmanship, cultural identity and inherited knowledge.',
    detailedDescription: [
      'Traditional weaving and tribal cloth represent the artistic expression, craftsmanship and cultural knowledge inherited from previous generations.',
      'The woven cloth symbolizes the distinctive cultural identity of the tribal communities and their commitment to preserving traditional skills, garments and ancestral heritage.',
    ],
    culturalSignificance: 'Woven Cultural Identity & Inherited Craftsmanship',
    emblemRelationship:
      'Drapes gracefully behind the central shield and encircles the entire outer border of the official emblem in distinctive maroon, ivory and gold tribal cloth patterns.',
    illustrationPath: PPLA_ASSETS.wovenTextile,
    animationType: 'cloth-wave',
    accessibilityLabel:
      'Illustration of traditional handwoven tribal cloth in heritage maroon, ivory and antique gold geometric patterns',
  },
  {
    id: 'ancestral-home',
    number: '10',
    slug: 'ancestral-home',
    title: 'Ancestral Home',
    shortDescription: 'Family, community, belonging and cultural continuity.',
    detailedDescription: [
      'The ancestral home represents family, community and the traditional mountainous way of life.',
      'It symbolizes the foundation upon which generations preserve their ancestral values, cultural identity, traditional knowledge and collective heritage.',
    ],
    culturalSignificance: 'Family Hearth, Belonging & Mountain Community Life',
    emblemRelationship:
      'Depicted directly inside the central PPLA shield above cultivated mountain slopes, anchoring the Association in family kinship and shared origin.',
    illustrationPath: PPLA_ASSETS.ancestralHomes,
    animationType: 'home-warmth',
    accessibilityLabel:
      'Illustration of traditional wooden ancestral homes surrounded by mountain forests and highland ridges',
  },
  {
    id: 'forest-mountain-vegetation',
    number: '11',
    slug: 'forest-mountain-vegetation',
    title: 'Forest and Mountain Vegetation',
    shortDescription: 'Ancestral forests, mountainous lifestyle and harmony with nature.',
    detailedDescription: [
      'The leaves surrounding the official emblem of the Pedro Perlas Languisan Association represent the forests, natural vegetation and mountainous environment of Mount Simminublan.',
      'They symbolize the ancestral way of life of the tribal communities, whose traditional hunting activities, cultural practices and daily living were closely connected to the mountains and forests.',
      'The leaves reflect the importance of the natural environment in shaping ancestral knowledge, resourcefulness, cultural identity and the continuity of traditions across generations.',
      'They also represent the enduring relationship between the tribal communities and their ancestral mountain environment.',
    ],
    culturalSignificance: 'Ancestral Forest Environment & Harmony with Nature',
    emblemRelationship:
      'The leaves framing both sides of the central shield in the official emblem represent the native forests, natural vegetation and mountainous habitat of Mount Simminublan.',
    illustrationPath: PPLA_ASSETS.symbolForestVegetation,
    animationType: 'leaf-breeze',
    accessibilityLabel:
      'Botanical illustration of native highland forest branches, leaves and mountain vegetation from Mount Simminublan',
  },
] as const;

export const DEFAULT_HERITAGE_SYMBOL_ID: HeritageSymbolId = 'mount-simminublan';
