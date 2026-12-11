# Semantic Canvas `v0.3.0` - Pro MVP Architecture & Engineering Plan

> **Baseline:** `v0.2.10` (enterprise trust assets, stdio MCP server, strict agent validation, automated static/visual/package QA gates).
> **Operating Constraints:** Zero backend database, zero AI inference hosting cost (`\$0`), zero new runtime dependencies (Preact + Web Crypto `crypto.subtle`), 100% CSP-safe, zero em dashes, full Web PWA + VS Code / Open VSX + Interactive HTML Viewer parity.

---

## 1. Free vs. Pro Value Split ("Keep Craft Free, Charge for Deliverables & Multipliers")

- **Free Forever:** Full spatial editing, Optical Semantic Zoom, manual links/colors/groups, Markdown & URL import, Markdown synthesis, all 6 canvas themes, 9 built-in Lenses, Ask & Debate, Unfold, Arrange Mode & Saved Views, standard Interactive Single-File HTML export (with subtle attribution), local PWA, VS Code / Open VSX extension, CLI & stdio MCP server, plus:
  - 1 free Personal Stakeholder Persona
  - 1 free One-Click Playbook (*Messy Notes -> Priority Plan*)
  - Up to 3 free Presentation Mode walkthrough stops
  - Watermarked Pro Preview toggle on Branded / Encrypted Interactive HTML exports ("Try Before You Buy")
- **Semantic Canvas Pro (One-Time License via Polar `SC-...` or Offline Ed25519 `SC1....`):**
  1. **One-Click Multi-Step Playbooks:** Full library of 4 automated, transparent, undoable multi-step AI workflows running on the user's own AI model (*Priority Plan*, *Proposal & Architecture Red-Team*, *Multi-Stakeholder Perspective Matrix*, *Launch Readiness Check*).
  2. **Unlimited Custom Stakeholder Personas ("My Personas" & Board Personas):** Private on-device personas with optional communication samples (`<writing_sample>` tag + automatic prompt/sample stripping when persisting card outputs), JSON export/import, and optional Board-shared personas (`doc.boardLenses[]`).
  3. **White-Label Brand Kits & AES-GCM-256 Password-Protected Offline HTML:** Reusable Brand Kits (custom logo, accent color, custom footer, end-of-board CTA, `hideAttribution`, `.semcanvas-kit.json` portability) and client-side `PBKDF2-SHA256` + `AES-GCM-256` encrypted standalone `.html` deliverables.
  4. **Unlimited Presentation / Walkthrough Mode:** Guided camera stops across zoom tiers and Saved Spatial Views, playable live in meetings and embedded directly inside exported Interactive HTML files.

---

## 2. Workstreams

1. **Core Pure-TS Modules (`src/shared/`):**
   - `src/shared/license.ts`: Dual-mode Polar (`SC-...`) + offline Ed25519 (`SC1.<payload>.<sig>`) verification via Web Crypto, local storage caching, and `scripts/mint-license.mjs`.
   - `src/shared/brandKits.ts`: Saved Brand Kits CRUD, logo data URI validation, and `.semcanvas-kit.json` serialization/parsing.
   - `src/shared/personas.ts`: Custom Stakeholder Personas (`personal` private default + `board` opt-in), prompt builder (`buildPersonaLensPrompt`), privacy stripping helper, and JSON backup import/export.
   - `src/shared/playbooks.ts`: 4 structured multi-step playbook definitions and step progress types.
   - `src/shared/schema.ts`: Additive Schema v2 fields (`boardLenses?: CustomPersona[]`, `presentationStops?: PresentationStop[]`), deterministically normalized & omitted when empty.
   - `src/shared/htmlExport.ts`: Brand Kit styling/white-label/CTA metadata, `watermarkPreview`, and `PBKDF2-SHA256` + `AES-GCM-256` `encryptCanvasPayload` / `decryptCanvasPayload` / `buildEncryptedInteractiveHtml`.
   - `src/shared/prompts.ts`: Support optional passive `<writing_sample>` tag inside `customLensPrompt`.
2. **Protocol & Host Parity (`src/shared/protocol.ts`, `src/host/`, `src/web/`):**
   - Extend `HostConfigState` with `proLicense`, `personalPersonas`, and `brandKits`.
   - Add host messages for `validateProLicense` / `proLicenseResult` (VS Code host proxies the single Polar validation call so webview CSP stays offline!), `saveProLicense`, `clearProLicense`, `savePersonalPersonas`, `saveBrandKits`, and rich `exportHtml` options (`brand`, `password`, `watermarkPreview`).
   - Persist license, personal personas, and brand kits in `localStorage` on Web and `context.globalState` in VS Code.
   - Upgrade `src/web/viewerMain.tsx` with offline AES-GCM password unlock screen, Brand Kit header/footer/CTA + white-label rendering, Preview watermark banner, and embedded Presentation Walkthrough playback!
3. **Native `<dialog>` UI Components (`src/webview/components/`):**
   - Follow Google **Modern Web Guidance** (`<dialog>` + `showModal()`, `closedby="any"` + Safari pointer fallback, `aria-labelledby` pointing to `<h1>`, `overscroll-behavior: contain`, IME-safe `Enter` guards, zero `role="dialog"` / `aria-modal` redundancy).
   - `ProLicenseModal.tsx`: Calm one-time Pro unlock dialog (Polar checkout link + key activation + active license card).
   - `PlaybooksModal.tsx`: One-Click Multi-Step Playbooks launcher + live stage progress & cancel overlay.
   - `PersonasModal.tsx`: Custom Stakeholder Personas manager (My Personas private vs. Board Personas shared, mode picker, optional writing sample, JSON export/import).
   - `HtmlExportModal.tsx`: Interactive HTML Export Studio (Brand Kits, white-label toggle, AES-GCM password lock, Watermarked Pro Preview toggle).
   - `PresentationBar.tsx`: Guided Walkthrough playback & authoring bar (Auto-generate path, `+ Add Stop`, reorder, `Prev`/`Next`, zoom-tier & view switching, fullscreen).
   - Wire cleanly into `TopToolbar.tsx`, `LensPicker.tsx`, `ActionPalette.tsx`, `AboutModal.tsx`, `App.tsx`, and `cli/semcanvas.ts`.
4. **Verification, QA Gates & Local Reinstall:**
   - Unit tests for Ed25519 + Polar license activation, Brand Kits, Custom Personas privacy stripping, AES-GCM encrypt/decrypt round-trip, Schema v2 `boardLenses`/`presentationStops` determinism, and Playbooks.
   - Host tests for VS Code Polar validation proxy, `globalState` persistence, and encrypted HTML export.
   - Playwright Webview + Web E2E tests for Pro modal, Playbooks execution, Custom Personas creation & LensPicker integration, HTML Export Modal (watermarked preview + encrypted HTML unlock offline!), and Presentation Mode playback.
   - `npm test`, `npm run qa:static`, `npm run qa:visual`, `npm run package`, `npm run qa:package -- --require-vsix`, and local VS Code reinstall.
