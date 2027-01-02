# Pedro Perlas Languisan Association (PPLA) — Institutional Digital Platform

> *"Honoring Our Ancestors. Preserving Our Heritage. Empowering Future Generations."*

## Overview

This repository contains the official full-stack institutional web platform for the **Pedro Perlas Languisan Association (PPLA)**, uniting six connected operational systems under the official PPLA visual identity and governance constitution:

1. **Public Institutional Website (21 Pages)** — Mission, History, Heritage & Ancestors, Leadership, 9 Standing Committees, Bylaws & Governance, Incorporation & Transparency Status, Membership Overview & Application Entry, Cultural Preservation, Community Programs, Education & Scholarships, News & Events, Gallery, Genealogy Overview, Partnerships & Support, Privacy Notice (RA 10173), Terms & Policies, Contact, and Portal Entry.
2. **Membership Management Portal** — 8-stage constitutional verification workflow, supporting document tracking, Board decisions, formal appeals, sequential Membership ID (`PPLA-YYYY-NNNN`) & digital card issuance, RA 10173 consent-filtered member directory, voluntary resignation/reinstatement, and dues ledger with Official Receipts (`PPLA-OR-YYYY-NNNN`).
3. **Democratic Governance & Elections Portal** — 9-member Board of Trustees seat registry, Board terms & staggered classes, resolutions, General Assembly scheduling with automatic quorum calculation, motions, minutes, 9 Standing Committee workspaces, candidate nominations/verification, immutable SHA-256 voter eligibility snapshots, election protests, and strict Part 8 cryptographic secret-ballot safeguard.
4. **Genealogy & Heritage Archive** — Multi-generational family tree, source citations, curatorial verification (`DOCUMENTED`, `FAMILY TESTIMONY`, `UNVERIFIED`, `DISPUTED`), RA 10173 living-person privacy shields with consent registry, and versioned archival preservation (documents, photographs, oral histories, maps, artifacts) that never auto-publishes unverified uploads.
5. **Financial Management Portal** — Fund accounts, donations, contributions, budgets, Official Receipts, expense workflow enforcing **strict Dual Authorization** (no self-approval; two distinct authorized officers required), Check Voucher issuance (`PPLA-CV-YYYY-NNNN`), bank reconciliations, and locked live automated payments until authorized banking arrangements are configured.
6. **Executive Administration & Community Development** — Live SQL-computed dashboard KPIs, 17-role RBAC with strict System Administrator separation, configurable Bylaws settings, SEC (RA 11232) & Data Privacy (RA 10173) compliance tracker, immutable audit logs, security event telemetry, and verified database backup export.

---

## Official Visual Identity

- **Emblem**: `public/assets/branding/ppla-official-emblem.webp` (PNG fallback: `public/assets/branding/ppla-official-emblem.png`, managed via `src/config/branding.ts` and `src/components/branding/PPLALogo.tsx`)
- **Governance Guide**: See [`BRANDING.md`](./BRANDING.md) for full visual identity standards, cultural symbol interpretations, and responsive guidelines.
- **Color Palette**: Heritage Burgundy `#5C1025` / `#5A1026`, Deep Burgundy `#350D19` / `#390B19`, Metallic Gold `#D4AF37`, Antique Gold `#C9A45C` / `#C6A15B`, Earth Brown `#795438`, Forest Green `#354A32`, Heritage Ivory `#F8F5EC`, Warm Parchment `#F0E6D3`
- **Typography**: `Cinzel` (titles/identity), `Libre Baskerville` (editorial headings), `Montserrat` (UI/body), `Cormorant Garamond` (certificates & formal charters)
- **Permanent Development Rule**: All existing and future pages, components, modules, portals, documents, communications and application interfaces of the Pedro Perlas Languisan Association must use the official PPLA Heritage Emblem through the centralized branding configuration. No alternative, outdated, recreated or AI-generated version of the official emblem may be introduced without explicit authorization.

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy environment configuration template
cp .env.example .env

# 3. Start full-stack institutional server (Express API + Vite SPA on port 3000)
npm run dev

# 4. Run comprehensive automated verification suite
npm test

# 5. Build production bundle & run TypeScript verification
npm run build
npm run lint
```

On first launch, open **Portal Access -> Institutional Commissioning** to claim the initial officer account. Bootstrap locks automatically once claimed unless `PPLA_ADMIN_PASSCODE` is explicitly provisioned in server environment variables.

---

## Documentation Index

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — System architecture, six-platform topology, and technology stack
- [`DATABASE_SCHEMA.md`](./DATABASE_SCHEMA.md) — Normalized 9-domain relational schema, ERD, and PostgreSQL RLS migrations
- [`API_DOCUMENTATION.md`](./API_DOCUMENTATION.md) — REST API reference, authentication, permissions, and status codes
- [`SECURITY.md`](./SECURITY.md) — RBAC matrix, RA 10173 & RA 11232 compliance, dual authorization, and secret-ballot safeguard
- [`DEVELOPMENT_STATUS.md`](./DEVELOPMENT_STATUS.md) — Phase-by-phase completion record, test results, and open Board/legal items
- [`DEPLOYMENT_GUIDE.md`](./DEPLOYMENT_GUIDE.md) — Production deployment (PostgreSQL/Supabase, Resend email, secrets, backups)
- [`ADMINISTRATOR_GUIDE.md`](./ADMINISTRATOR_GUIDE.md) — Initial commissioning, role management, settings, and compliance administration
- [`USER_GUIDE.md`](./USER_GUIDE.md) — Guide for visitors, membership applicants, members, curators, and committee officers
