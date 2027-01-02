# GLOBAL DESIGN AUDIT — PEDRO PERLAS LANGUISAN ASSOCIATION (PPLA)
**Design System:** PPLA Ancestral Heritage Design System  
**Scope:** Complete Global Visual Redesign across all 21 Public Routes, Shared Navigation/Footer/Auth Shell, and all 6 Authenticated Enterprise Portals

---

## 1. Official Brand Compliance Verification

| Brand Element | Standard | Verification |
|---|---|---|
| Official Name | Pedro Perlas Languisan Association (PPLA) | Preserved consistently across header, footer, heroes, and portals |
| Official Emblem | `public/assets/branding/ppla-official-emblem.webp` & `.png` (`src/config/branding.ts`) | Preserved completely unaltered, circular, transparent background, never stretched or recolored |
| Official Motto | *"Honoring Our Ancestors. Preserving Our Heritage. Empowering Future Generations."* | Featured across heroes, Vision & Mission centerpiece, footer, and portal shell |
| Imperial Maroon | `#5A1026` | Applied to primary header, buttons, and top structural borders |
| Deep Burgundy | `#390B19` (zero `#300B19` typos) | Verified across all dark surfaces, banners, sidebars, and footer |
| Royal Wine | `#76243B` | Secondary dark hover and cultural highlights |
| Antique Gold | `#C6A15B` / high-contrast light gold `#DFC389` | Borders, dividers, weave accents, kickers, and ornamental frames |
| Heritage Ivory | `#F2E8D5` / warm canvas `#FAF6EE` | Primary editorial surfaces and panel backgrounds |
| Earth Bronze | `#79533C` | Metadata labels, kickers, subtle borders, and archival captions |
| Charcoal | `#242020` | High-contrast body copy on light ivory surfaces |
| Muted Rose | `#A66B76` | Restrained secondary accent |
| Typography | `Cinzel`, `Libre Baskerville`, `Montserrat`, `Cormorant Garamond` | Loaded via Google Fonts and mapped via Tailwind utility classes |
| Pre-Incorporation Disclosure | *"PPLA is not represented as an incorporated entity until the official Philippine SEC Certificate of Incorporation is verified and recorded by authorized officers."* | Preserved accurately across About PPLA, Founding History, Terms of Use, and banners |

---

## 2. Complete Route-by-Route Redesign Inventory

### A. Public Institutional Website (21 / 21 Routes Upgraded)

| # | Route ID | Page Title | Redesign Summary & Unique Banner Artwork |
|---|---|---|---|
| 1 | `home` | Homepage | `AnimatedMountainBackground` (`nuevaEraMountains`), `TribalPatternBackground`, `TribalWeaveBorder`, `GoldOrnamentalDivider`, `CulturalActivityGallery`, live SQL stats, news/events, and 6-stage `GenerationalLegacySection` |
| 2 | `about` | About PPLA | 7-section animated heritage showcase (`HeritageHero`, `AncestralIdentitySection`, interactive 8-category `HeritageGallery` with lightbox, 11-symbol `AncestralSymbolsExhibition` & Day/Night `AncestralHuntingShowcase`, `PedroLanguisanBiography`, `InstitutionalPlatforms`, 6-stage `GenerationalLegacySection`) |
| 3 | `vision-mission` | Vision, Mission & Core Values | **Flagship Transformation (`VisionMissionPage`)**: `HeritagePageBanner` (`valleyTerraceSunrise`), architectural Vision & Mission cards, Motto Seal plaque, 6 visual `HeritageSymbolCard` Core Values, interactive `GongAnimation`, `DrumAnimation`, `WeavingAnimation`, `AncestralSymbols`, and 6-stage `GenerationalLegacySection` |
| 4 | `founding-history` | Founding History | **Complete 9-Section Institutional Historical Narrative (`FoundingHistoryPage`)**: parallax Nueva Era forested highland hero (`nuevaEraForestHighlands`), founding narrative & mandatory factual/legal qualifications, Hon. Pedro Languisan 1922–1925 legacy (primary-source verification outstanding), clickable interactive timeline & expandable milestones, Archival Document Viewer (6 founding instruments wired to live DB settings), Six Institutional Foundations, Governance & Founding Principles + `AncestralSymbols`, explicitly labeled Historical & Cultural Gallery with lightbox + Gong/Drum/Weaving animations, and 6-stage `GenerationalLegacySection` |
| 5 | `pedro-perlas-languisan` | Hon. Pedro Perlas Languisan | `HeritagePageBanner` (`nuevaEraMountains`), commemorative dark burgundy emblem plaque (Hon. Pedro Languisan · Municipal President of Nueva Era, Ilocos Norte, 1922–1925 — zero fabricated portraits or facts), `HeritageTimeline`, and Genealogy Archive link |
| 6 | `family-heritage` | Family Heritage | `HeritagePageBanner` (`valleyTerraceSunrise`), RA 10173 archival genealogy standard, `wovenTextile` visual, live SQL branches, `WeavingAnimation`, and `AncestralHomeGallery` |
| 7 | `leadership` | Institutional Leadership | `HeritagePageBanner` (`governancePavilion`), numbered officer roster cards with maroon/gold framing, separation-of-duties notice |
| 8 | `board` | Board of Trustees | `HeritagePageBanner` (`archivalManuscripts`), 9-seat staggered constitutional roster with gold accents and live status |
| 9 | `committees` | Standing Committees | `HeritagePageBanner` (`communityHall`), 9 constitutional standing committee cards with numbered gold headers |
| 10 | `programs` | All Programs | `HeritagePageBanner` (`communityHall`), `CulturalActivityGallery`, and live SQL active programs |
| 11 | `education-youth` | Education & Youth | `HeritagePageBanner` (`youthEldersEducation`), intergenerational mentorship visual cards (`youthEldersEducation`, `intergenerationalVista`), and live scholarship/youth programs |
| 12 | `cultural-preservation` | Cultural Preservation | `HeritagePageBanner` (`ceremonialGong`), interactive `GongAnimation`, `DrumAnimation`, `WeavingAnimation`, and live cultural programs |
| 13 | `community-development` | Community Development | `HeritagePageBanner` (`valleyTerraceSunrise`), `CulturalCelebrationShowcase`, and live Nueva Era development initiatives |
| 14 | `news` | News & Publications | `HeritagePageBanner` (`archivalManuscripts`), editorial publication cards with antique gold top borders |
| 15 | `events` | Events & Announcements | `HeritagePageBanner` (`familyGathering`), heritage event cards + `CulturalCelebrationShowcase` |
| 16 | `partnerships` | Partnerships & Grants | `HeritagePageBanner` (`communityHall`), institutional partnership cards + Secretariat collaboration link |
| 17 | `membership-info` | Membership Information | `HeritagePageBanner` (`wovenTextile`), 3 Membership Category cards + 8-stage visual verification workflow grid + Bylaws deadlines |
| 18 | `membership-apply` | Membership Application | `HeritagePageBanner` (`familyGathering`), official emblem registry form header, gold-framed maroon/ivory application form |
| 19 | `contact` | Contact Secretariat | `HeritagePageBanner` (`wovenStillLife`), official Secretariat registry card + RA 10173 contact form |
| 20 | `privacy` | Privacy Policy (RA 10173) | `HeritagePageBanner` (`governancePavilion`), structured numbered archival sections |
| 21 | `terms` | Terms of Use & Legal Notice | `HeritagePageBanner` (`archivalManuscripts`), prominent RA 11232 pre-incorporation status disclosure & archival integrity clauses |

### B. Authenticated Workspace & Six Enterprise Portals (6 / 6 Upgraded)

| Portal | Workspace & Design System Integration |
|---|---|
| Global Portal Shell (`App.tsx`) & `AuthModal.tsx` | Maroon/burgundy sidebar with animated `ppla-weave-border`, gold active highlight, motto footer, `AuthModal` weave header, and restrained per-portal heritage banner strip (using unique context artwork per portal) |
| Platform B — `MembershipPortal` | Antique gold tab & header framing, enhanced Official Digital Membership Card with dual top/bottom woven gold borders |
| Platform D — `GenealogyHeritagePortal` | Antique gold header/tab framing paired with ancestral homestead workspace strip |
| Platform C — `GovernanceElectionsPortal` | Antique gold header/tab framing paired with hardwood council pavilion workspace strip |
| Platform E — `FinancePortal` | Antique gold header & KPI card top accents paired with archival ledger workspace strip; tabular numerals preserved |
| Community Development — `CommunityPortal` | Antique gold header framing paired with elders & youth education workspace strip |
| Platform F — `ExecutiveAdminPortal` | Antique gold header/tab framing paired with Nueva Era mountain workspace strip; all RBAC/audit controls untouched |

---

## 3. Centralized Original Heritage Asset Library (16 Generated Assets + 2 Official Brand Assets)

All assets are registered in `/src/lib/assets.ts` with collection tags, usage mapping, and honest cultural attribution notes (explicitly noting that handwoven motifs are contemporary PPLA indigenous-inspired geometric designs rather than falsely attributed historical patterns):
- **Ancestral Mountains (3):** `nuevaEraMountains`, `heroMountains`, `valleyTerraceSunrise`
- **Traditional Gong & Drum (3):** `ceremonialGong`, `traditionalDrum`, `gongAndDrum`
- **Traditional Weaving (3):** `handloomWeaving`, `wovenTextile`, `wovenStillLife`
- **Ancestral Homes, Community & Governance (5):** `ancestralHomes`, `familyGathering`, `communityHall`, `governancePavilion`, `archivalManuscripts`
- **Family, Education & Generational Heritage (2):** `youthEldersEducation`, `intergenerationalVista`
- **Official Brand Assets (2):** `emblem` (preserved unaltered), `brandGuide`

---

## 4. Reusable Components & Motion Architecture

- **Design System Components (`/src/components/heritage/`):** `PPLAHeader`, `PPLAFooter`, `PPLALogo`, `HeritageHero`, `HeritagePageBanner`, `AnimatedMountainBackground`, `TribalPatternBackground`, `TribalWeaveBorder`, `GoldOrnamentalDivider`, `InstitutionalSectionHeader`, `CulturalImageCard`, `HeritageSymbolCard`, `HeritageTimeline`, `AncestralHomeGallery`, `CulturalActivityGallery`, `CulturalCelebrationShowcase`, `GongAnimation`, `DrumAnimation`, `WeavingAnimation`, `AncestralSymbols`, `HeritageGallery`, `PedroLanguisanBiography`, `InstitutionalPlatforms`, `GenerationalLegacySection` (full 6-stage sequence: `Ancestral Mountains → Ancestral Homes → Family → Culture → Education → Future Generations`), `VisionMissionPage`.
- **Animation & Accessibility Discipline:**
  - GPU-composited (`transform` and `opacity`) animations only via CSS keyframes and `motion/react`.
  - Full `@media (prefers-reduced-motion: reduce)` and `useReducedMotion()` support across every motion primitive.
  - Zero auto-playing audio on gong/drum interactive animations.
  - Dark burgundy/maroon gradient scrims behind all overlaid hero/banner typography for WCAG AA contrast.
  - Lazy image loading (`loading="lazy"`) and graceful image error fallbacks across gallery and editorial cards.
  - Responsive layout grids designed cleanly across desktop (`1440px`), laptop (`1024px`), tablet (`768px`), and mobile (`390px`), with single-line 3-zone header contract and collapsible mobile drawer.
