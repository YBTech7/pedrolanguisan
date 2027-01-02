# Official Branding & Visual Identity Standards
## Pedro Perlas Languisan Association (PPLA)

**Branding Version:** `2027.01`  
**Status:** Authoritative & Mandatory  
**Production Website:** https://ybtech7.github.io/pedrolanguisan/  
**Repository:** https://github.com/YBTech7/pedrolanguisan

---

## 1. Permanent Development Rule

> All existing and future pages, components, modules, portals, documents, communications and application interfaces of the Pedro Perlas Languisan Association must use the official PPLA Heritage Emblem through the centralized branding configuration. No alternative, outdated, recreated or AI-generated version of the official emblem may be introduced without explicit authorization.

---

## 2. Official Identity

- **Official Organization Name:** Pedro Perlas Languisan Association
- **Official Abbreviation:** PPLA
- **Official Motto (Exact Wording):**
  > **Honoring Our Ancestors.**  
  > **Preserving Our Heritage.**  
  > **Empowering Future Generations.**

---

## 3. Authoritative Emblem & Asset Architecture

All branding assets are generated strictly from the supplied master asset (`Pedro Perlas Heritage Emblem`) and stored under a single centralized directory:

```text
public/
  assets/
    branding/
      ppla-official-emblem.webp   # Authoritative primary web emblem (1024×1024, transparent)
      ppla-official-emblem.png    # Lossless PNG fallback & email/document asset (1024×1024, transparent)
      favicon.ico                 # Multi-resolution ICO (16×16, 32×32, 48×48)
      favicon-16x16.png           # 16×16 browser icon
      favicon-32x32.png           # 32×32 browser icon
      favicon-48x48.png           # 48×48 browser/manifest icon
      favicon-96x96.png           # 96×96 browser/manifest icon
      favicon-128x128.png         # 128×128 manifest icon
      apple-touch-icon.png        # 180×180 Apple Touch Icon on Deep Burgundy (#350D19)
      ppla-icon-192.png           # 192×192 PWA / Android icon
      ppla-icon-256.png           # 256×256 PWA icon
      ppla-icon-512.png           # 512×512 PWA / splash icon
      ppla-social-preview.png     # 1200×630 OpenGraph & Twitter/X preview card
```

### Centralized Configuration & Component

- **Configuration Module:** `src/config/branding.ts` (`PPLA_BRANDING`, `BRAND_ASSETS`)
  - Resolves all paths via `import.meta.env.BASE_URL` so local development and GitHub Pages (`/pedrolanguisan/`) load cleanly without hardcoded absolute paths.
- **Reusable Component:** `src/components/branding/PPLALogo.tsx` (`PPLALogo`)
  - Renders `<picture>` with `ppla-official-emblem.webp` and `ppla-official-emblem.png` fallback.
  - Enforces `object-fit: contain`, `aspect-ratio: 1 / 1`, `flex-shrink: 0`, `draggable={false}`, explicit dimensions to prevent layout shift (CLS), and `priority` eager loading for above-the-fold surfaces.
- **Wrapper Alias:** `src/components/BrandElements.tsx` (`PplaEmblem`) delegates directly to `src/components/branding/PPLALogo.tsx`.

---

## 4. Approved Color Palette

| Token | Hex | Intended Usage |
|---|---|---|
| Heritage Burgundy (Primary) | `#5C1025` / `#5A1026` | Primary header, action buttons, top structural borders |
| Deep Burgundy | `#350D19` / `#390B19` | Hero surfaces, dark panels, sidebar, footer, theme color |
| Metallic Gold | `#D4AF37` | High-emphasis borders, highlights, focal rules |
| Antique Gold | `#C9A45C` / `#C6A15B` | Dividers, weave patterns, kickers, framing |
| Earth Brown | `#795438` / `#79533C` | Metadata, captions, archival rules |
| Forest Green | `#354A32` | Mount Simminublan natural environment accents |
| Heritage Ivory | `#F8F5EC` / `#FAF6EE` | Primary light canvas & reading backgrounds |
| Warm Parchment | `#F0E6D3` / `#F2E8D5` | Editorial callouts, secondary light surfaces |
| Dark Text | `#30221D` / `#242020` | High-contrast body copy on light surfaces |

---

## 5. Cultural Symbol Interpretations (Authoritative)

Every component, page, metadata record, and document explaining the official PPLA Heritage Emblem must adhere strictly to these approved cultural meanings:

1. **Mount Simminublan** — Represents the ancestral mountain homeland, cultural identity, and traditional mountainous lifestyle of the tribes.
2. **The Sun** — Represents the daytime hunting activities of the tribes within Mount Simminublan.
3. **The Three Stars** — Represent nighttime hunting activities and the ancestral relationship with the natural environment.
4. **Traditional Hunting Spear** — Represents ancestral hunting practices, courage, resourcefulness, and traditional hunting skills.
5. **Traditional Hunting Net** — Represents traditional collective hunting activities, cooperation, and ancestral ingenuity.
6. **Native Hunting Dog** — Represents the faithful human companion that accompanied ancestral hunters during their daytime and nighttime hunting expeditions.
7. **Traditional Gong and Wooden Beater** — Represent cultural gatherings, ancestral traditions, and musical expression.
8. **Traditional Drum** — Represents rhythm, cultural expression, and collective participation.
9. **Traditional Weaving and Tribal Cloth** — Represent ancestral craftsmanship, cultural identity, and intergenerational knowledge.
10. **Ancestral Homes** — Represent family, community, belonging, and cultural continuity.
11. **Forest and Mountain Vegetation** — The golden leaves surrounding the central emblem represent the forests, natural vegetation, and mountainous lifestyle of the tribes of Mount Simminublan.

**Mandatory Restriction:** The leaves surrounding the emblem must **never** be described as a laurel wreath or interpreted as symbols of victory, civic leadership, or ceremonial achievement. The leaves must remain visually intact inside the official emblem.

---

## 6. Responsive Logo Presentation Guidelines

| Surface | Recommended Display Size |
|---|---|
| Desktop Navigation | `72–88px` |
| Mobile Navigation | `44–56px` |
| Administrative Sidebar | `48–72px` |
| Footer | `96–140px` |
| Authentication & Loading Screens | `120–180px` |
| Homepage Hero | `280–420px` |
| Heritage Emblem Exhibition | `360–600px` (responsive to viewport) |
| Digital Certificates, Cards & Emails | Proportional to document layout |

---

## 7. Prohibited Modifications

- **Never** redraw, regenerate, recolor, crop, stretch, skew, or approximate the official emblem with AI or hand-coded SVG substitutes.
- **Never** add collars, accessories, or alterations to the native hunting dog or remove any visual motif from the emblem.
- **Never** place opaque white rectangular boxes behind the transparent circular emblem.
- **Never** deform or animate individual interior elements of the official emblem (subtle ambient illumination or entrance transitions may only be applied to the surrounding container and must respect `prefers-reduced-motion`).
- **Never** hardcode duplicate logo file paths inside individual components; always import from `src/config/branding.ts` or render `<PPLALogo />`.

---

## 8. Accessibility & Quality Assurance

- Always render the official `alt` text (`Official Pedro Perlas Languisan Association Heritage Emblem`) or contextually accurate institutional description.
- Preserve WCAG AA contrast on all surrounding text and interactive controls.
- Maintain automated regression coverage in `tests/ppla.test.ts` validating master assets, favicons, manifest icons, zero retired logo references, and zero obsolete laurel terminology.
