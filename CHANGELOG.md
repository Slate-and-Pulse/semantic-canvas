# Changelog

All notable changes to **Semantic Canvas** are documented in this file.

## [0.3.0] - 2026-12-11

**Semantic Canvas Pro MVP**: zero-backend offline-capable licensing (Polar + Ed25519), One-Click Multi-Step Playbooks, Custom Stakeholder Personas ("My Personas" with automatic privacy stripping), White-Label Brand Kits & AES-GCM-256 Password-Protected Offline HTML exports, Watermarked Pro Preview ("Try Before You Buy"), and Presentation / Walkthrough Mode across Web PWA, VS Code / Open VSX, Interactive HTML Viewer, and CLI.

### Added
- **Unified Zero-Backend Pro Licensing (`src/shared/license.ts`, `scripts/mint-license.mjs`, `ProLicenseModal.tsx`):**
  - Supports both **Polar built-in license keys (`SC-...`)** (validated once and cached locally so Pro continues working 100% offline) and **offline Ed25519 signed keys (`SC1.<payload>.<sig>`)** verified via Web Crypto `crypto.subtle`.
  - Routes VS Code Polar validation through the extension host (`validateProLicense` / `proLicenseResult`) so the VS Code webview keeps its strict offline CSP, persisting licenses across sessions in `globalState` (VS Code) and `localStorage` (Web).
- **One-Click Multi-Step Playbooks (`src/shared/playbooks.ts`, `PlaybooksModal.tsx`):**
  - 4 transparent, undoable multi-step AI pipelines running 100% on the user's connected AI engine (Copilot, Gemini, OpenAI, Anthropic, OpenRouter, Ollama, or Demo mode) with live progress bar and Cancel support: **Messy Notes -> Priority Plan** (Free), **Proposal & Architecture Red-Team** (Pro), **Multi-Stakeholder Perspective Matrix** (Pro), and **Launch Readiness Check** (Pro).
- **Custom Stakeholder Personas ("My Personas" & Board Personas - `src/shared/personas.ts`, `PersonasModal.tsx`):**
  - Create custom reviewer/rewrite personas (`challenge`, `rewrite_for`, `voice`) with optional communication samples (`<writing_sample>` passive prompt tag).
  - **Personal Personas** stay strictly on-device (1 free, unlimited in Pro) and automatically strip private profile descriptions and writing samples when persisting generated lens outputs into `.semcanvas` cards. **Board Personas** (`doc.boardLenses[]`, Pro) save deterministically inside `.semcanvas` for team sharing, with 1-click JSON export/import.
- **White-Label Brand Kits & AES-GCM-256 Password-Protected Offline HTML (`src/shared/brandKits.ts`, `src/shared/htmlExport.ts`, `HtmlExportModal.tsx`, `src/web/viewerMain.tsx`):**
  - Upgraded **Export Interactive HTML** into a native `<dialog>` studio with reusable **Saved Brand Kits** (`.semcanvas-kit.json`, custom logo, custom accent color, custom footer & CTA button, white-label attribution removal), **client-side PBKDF2-SHA256 + AES-GCM-256 encryption** (zero plaintext JSON in exported `.html`; decrypts 100% offline in any browser), and a **Watermarked Pro Preview** toggle for Free users.
  - Added `--password` and `--brand-kit` flags to `semcanvas export-html` in the CLI.
- **Presentation / Walkthrough Mode (`src/shared/schema.ts`, `PresentationBar.tsx`, `src/web/viewerMain.tsx`):**
  - Added additive Schema v2 `presentationStops[]` with 1-click **Auto-Build** walkthrough generation (Overview -> Groups/Cards -> Saved 2D Views), manual `+ Stop` authoring, speaker notes, reorder/delete, smooth zoom-tier & view transitions, keyboard navigation (`ArrowLeft`/`ArrowRight`/`Space`/`Esc`), Full Screen toggle, and embedded **Play Walkthrough** playback inside exported Interactive HTML files (3 stops Free, unlimited in Pro).
- **Browser Local PWA Install Prompt & Support Contact (`src/web/pwaInstall.ts`, `src/web/InstallAppDialog.tsx`, `TopToolbar.tsx`, `AboutModal.tsx`):**
  - Added an accented **Install** pill in the browser top toolbar (collapsing to an icon on compact viewports), early `beforeinstallprompt` capture, tailored native `<dialog>` install guide for iOS Safari / desktop browsers, and a slim dismissible mobile install strip (all auto-hidden once running as an installed PWA).
  - Added `contact@semcanvas.com` in the About modal, Privacy Policy, and `security.txt`.

## [0.2.10] - 2026-12-11

Pro-readiness hardening release: enterprise web filter & crawlability trust assets for `semcanvas.com`, zero-dependency stdio MCP server (`semcanvas mcp` + `server.json`), strict agent op validation & blind-agent quality linter (`semcanvas_validate`), CLI Interactive HTML export, and automated static/visual/package QA gates wired into CI.

### Added
- **Enterprise Web Filter & Agent Discoverability Assets (`src/web/` + `esbuild.config.mjs`):**
  - Pre-rendered semantic HTML fallback inside `<div id="app">` in `src/web/index.html` (cleanly replaced via `root.replaceChildren()` on Preact mount) plus JSON-LD `SoftwareApplication` metadata and canonical link so corporate URL-categorization crawlers (Zscaler, FortiGuard, Palo Alto) see rich B2B productivity context without executing JavaScript.
  - Added static trust & discovery pages: `/privacy.html`, `/robots.txt`, `/sitemap.xml`, `/.well-known/security.txt`, `/llms.txt`, and `/schema-v2.json`.
  - Omitted `dist/web/web.js.map` (~1.5 MB) from production `--web-only` builds.
- **Zero-Dependency Stdio MCP Server & Registry Manifest (`src/mcp/mcpServer.ts`, `src/cli/semcanvas.ts`, `server.json`, `.npmignore`):**
  - Added `semcanvas mcp [--root <dir>]` exposing 5 tools (`semcanvas_read`, `semcanvas_create`, `semcanvas_edit`, `semcanvas_validate`, `semcanvas_export_markdown`), the `map_as_canvas` prompt, and `semcanvas://schema` + `semcanvas://quickstart` resources over JSON-RPC 2.0 stdio with strict workspace root confinement.
  - Added `semcanvas export-html` CLI subcommand and optional one-shot `exportHtmlPath` on MCP `semcanvas_create` / `semcanvas_edit`.
  - Added `server.json` for official MCP registries, `.npmignore` for clean npm CLI/MCP tarballs, and `"semantic-canvas"` alongside `"semcanvas"` in `package.json` `bin`.
- **Strict Agent Validation & Blind-Agent Quality Linter (`src/shared/agentOps.ts`, `src/host/agentTools.ts`, `package.json`):**
  - Added `validateAgentBatchOperations()` rejecting unknown fields with typo suggestions (e.g. `cards` -> `addCards`, `body` -> `text`, `color` -> `accent`, `source` -> `from`, `cardId` -> `id`) across VS Code LM tools, MCP, and CLI.
  - Registered native VS Code tool `semcanvas_validate` (`#semcanvasValidate`) and CLI `validate --lint` checking Schema v2 integrity plus blind-agent quality warnings (missing Canvas Goal, empty or duplicate card titles, missing Summary tier sentences, dangling view refs, unstructured boards).
  - Added `overwrite: true` guard on `semcanvas_create` (preventing accidental clobbers) and optional `returnDigest: true` on `semcanvas_create` / `semcanvas_edit`.
- **Automated QA Gates in CI (`scripts/qa-static.mjs`, `scripts/qa-visual.mjs`, `scripts/qa-package.mjs`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`):**
  - `npm run qa:static`: validates CSS custom properties across all 5 explicit themes, manifest version parity across 8 files, compiled bundle size ceilings, zero forbidden unsafe DOM sinks, zero em-dashes on public/CLI/MCP/skill surfaces, and enterprise trust assets.
  - `npm run qa:visual`: captures standardized Playwright screenshots across desktop (`1360x860`), mobile (`390x844`), all 5 themes, and `/privacy.html` with overflow and zero-pageerror checks.
  - `npm run qa:package`: validates VSIX archive entries, `npm pack --dry-run` tarball hygiene, and clean-directory CLI + stdio MCP smoke boot.

## [0.2.9] - 2026-12-03

UX, ergonomics, mental-model clarity, and comprehensive documentation polish (zero new feature bloat): 7-part Schematic Visual Guide (both in-app and in `docs/`), consistent `Card` vocabulary, slimmed **Discover & Tidy** vs. **Arrange Mode** flow, subtle clickable AI status pill, interactive `Undo` & `Connect AI` toasts, Card Editor & keyboard ergonomics fixes, and a complete 6-guide user documentation suite.

### Added
- **7-Part Schematic Visual Guide (`src/webview/components/VisualGuideModal.tsx`, `docs/visual-guide.md`, `docs/assets/guide-01-card.svg` … `guide-07-agents.svg`)**:
  - Illustrated mental-model walkthrough covering: **(1) Anatomy of a Card**, **(2) Unfolding (1 → Many)**, **(3) Merging, Grouping & Linking**, **(4) Zoomable Canvas & Optical Semantic Zoom**, **(5) Arrange Mode & Saved Spatial Views**, **(6) Imports, Exports & `.semcanvas`**, and **(7) Two-Way Collaboration with AI Agents**.
  - Accessible directly inside the app via **`?` → Visual Guide**, the empty canvas hero, or the Action Palette (`Ctrl/Cmd+K`) as a theme-adaptive, CSP-safe `<dialog>` modal, and published as standalone vector SVGs in `docs/visual-guide.md`.
- **Complete User Documentation Suite (`docs/`)**:
  - Added [docs/visual-guide.md](docs/visual-guide.md), [docs/getting-started.md](docs/getting-started.md), [docs/workflows.md](docs/workflows.md), [docs/ai-providers.md](docs/ai-providers.md), [docs/agents-and-cli.md](docs/agents-and-cli.md), and [docs/shortcuts.md](docs/shortcuts.md), spotlighted in a Quickstart & Documentation table in [README.md](README.md).
  - Updated [DEVELOPMENT.md](DEVELOPMENT.md) to cover current demos, the standalone Web App (`npm run build:web` / `test:web`), CLI harness, and reinstall workflow.
- **Toolbar AI Status Pill & Interactive Toast Actions (`src/webview/components/TopToolbar.tsx`, `src/webview/App.tsx`, `src/webview/hooks/useAiOperations.ts`)**:
  - Added a subtle clickable AI status pill (`Copilot`, `Gemini`, `OpenAI`, `Claude`, `OpenRouter`, `Ollama`, `Demo AI`, or warning-tinted `Connect AI` / `Select AI`) in the top toolbar so the active AI engine is always clear and 1 click away.
  - Upgraded the canvas toast bar (`role="status"`, `aria-live="polite"`, pause-on-hover/focus) with inline **`Undo`** buttons for destructive actions (deleting cards, clearing canvas, replacing canvas with a demo) and **`Connect AI` / `Select model`** recovery buttons on missing-model errors.

### Changed & Fixed
- **Card Editor & Reader Ergonomics (`src/webview/components/ReaderModal.tsx`)**:
  - Guaranteed title and prose edits commit cleanly on every close path (`×` button, backdrop click, `Esc`, `Ctrl/Cmd+Enter`) while preventing pointerdown blur layout shifts on `×`.
  - Added `Ctrl/Cmd+Enter` close-and-save in **Split** mode, `Ctrl/Cmd+B` (bold) and `Ctrl/Cmd+I` (italic) shortcuts, and double-click Preview to enter Write mode.
- **Modal, Keyboard & IME Polish (`src/webview/hooks/useKeyboardShortcuts.ts`, `src/webview/components/ActionPalette.tsx`, `src/webview/components/CardView.tsx`, `src/webview/components/HelpPopover.tsx`, `src/webview/canvas.css`)**:
  - Added `ImportSourceModal` and `VisualGuideModal` to the `Esc` cascade and modal paste guards, and enabled consistent backdrop light-dismiss on `ImportSheet`, `ExportSheet`, and `ClearConfirm`.
  - Added `+`/`=` and `-` keyboard zoom shortcuts, `Escape`-to-cancel on inline summary editing, IME composition guards on `ActionPalette`, `CardView` summary, and `GoalPopover`, `scrollIntoView` on Action Palette keyboard navigation, scroll containment on `#helpm` (`HelpPopover`) and native `<dialog>` elements, and crisp `:focus-visible` outlines.
- **Consistent `Card` Terminology, Clear `Edit` vs. `Arrange` Split & OS/Host-Aware Copy**:
  - Standardized UI copy, tooltips, toasts, and docs on **`Card` / `Cards`** and **`Card Editor & Reader`**.
  - Slimmed the `#org` (**Discover & Tidy**) dropdown to discovery & cleanup actions plus a clear **`Arrange layouts & 2D quadrants →`** link into Arrange Mode.
  - Added OS-aware modifier labels (`⌘` on macOS vs. `Ctrl+` elsewhere) and fixed Web vs. VS Code copy mismatches in `ClearConfirm`, `ExportSheet` (removed literal backticks, added `"Preview Markdown"` on Web), and `formatLlmError()`.

## [0.2.8] - 2026-12-02

Editorial-calm visual hierarchy (quieter groups, subtle links, clutter-free 2D grids), upgraded click-to-edit Markdown & Note Editor/Preview, mobile UI & zoom-level overlap fixes, Web Import Source picker (URL / Paste / File), Network-First PWA auto-updates, 3 universal starter demos, and `Beta` status signal.

### Added
- **Upgraded Note Editor & Markdown Preview (`src/webview/markdown.tsx`, `src/webview/components/CardView.tsx`, `src/webview/components/ReaderModal.tsx`)**:
  - Added interactive Markdown task checklists (`- [ ]` / `- [x]`), horizontal rules (`---`), and strikethrough (`~~text~~`) in the zero-dependency, XSS-safe renderer.
  - Detail-zoom cards now render formatted Markdown (with live-toggleable checkboxes) at rest and enter inline editing smoothly on click or `Enter`.
  - Upgraded the Note Editor / Reader modal with **Write | Preview | Split** mode switching, a minimal zero-dependency Markdown formatting toolbar (`H2`, `B`, `I`, `List`, `Task`, `Quote`, `Code`), comfortable `66ch` reading measure, word-count footer, and blur-safe Close/mode buttons.
- **Web Import Source Picker (`src/webview/components/ImportSourceModal.tsx`, `src/web/webHost.ts`)**:
  - Clicking **Import** (`↓`) or **Import sources…** on the Web App now opens a 3-tab picker (**From URL**, **Paste text**, and **Choose file**).
  - Supports pasting text or Markdown checklists on desktop & mobile with an optional clickable source URL attached to cards, auto-converts GitHub `blob` URLs to raw text, and safely extracts readable Markdown from HTML responses via `DOMParser`.
- **Native Local App Install & Network-First PWA Auto-Updates (`src/web/sw.js`, `src/web/webMain.tsx`, `src/web/webHost.ts`, `esbuild.config.mjs`)**:
  - Captures `beforeinstallprompt` / `appinstalled` to expose an in-app **Install local app** action in `BoardsModal`, `AboutModal`, and the Canvas Menu (`⋯`).
  - Switched `sw.js` from stale-while-revalidate to **Network-First** with instant offline fallback, version-stamped shell assets (`?v=0.2.8`), added foreground update checks + a subtle **"New version ready · Reload"** banner, and automatically clears dev Service Workers on `localhost`.
- **Active `Beta` Signal**: Added subtle `Beta` pills welcoming bug reports & ideas in `AboutModal`, the Web top-bar brand icon, Canvas Menu feedback row, Welcome/Empty canvas, and `README.md`.

### Changed & Fixed
- **Editorial Calm — Subtle Groups, Quiet Links & Clean 2D Grids (`src/webview/canvas.css`, `src/webview/components/EdgesLayer.tsx`, `src/webview/App.tsx`)**:
  - Softened group containers to whisper-quiet neutral frames with understated typographic labels and hover/focus-revealed `Distill → Card` / `Make group` actions.
  - Quieted resting edges (`0.14` opacity, `1.25px`, hidden resting port dots); on **2D Quadrants & 1D Axes**, links stay hidden at rest and illuminate only for the hovered or selected card (`L` toggles all).
  - Suppressed unfolded sibling trays and redundant group chips on 2D/1D views, replaced tinted quadrant washes with hairline neutral crosshairs, and switched card color accents to crisp surfaces with a `3px` left accent strip.
- **Mobile UI & Zoom-Level Overlap Fixes (`src/webview/layout.ts`, `src/webview/components/ArrangeBar.tsx`, `src/webview/components/AboutModal.tsx`, `src/webview/canvas.css`)**:
  - Fixed mobile `AboutModal` overflow (`100dvh`, single-column grid, collapsible touch-friendly shortcuts), restructured mobile `ArrangeBar` into a scrollable presets strip + non-overlapping action row with centered `accent-popover`, and fixed `ViewTabsBar` horizontal scrolling.
  - Eliminated group & card overlaps across zoom tiers (`0.25x`–`1.65x`) by adding `resolveCollapsedNodesLayout()` (bounded `.gn` scaling + separation from ungrouped cards), group-aware `compactAbstractVerticalGaps()`, and `resolveGroupBoxOverlaps()`.
  - Scoped card textarea border resets to `.card textarea` so modal textareas render clean 4-sided borders, and aligned `<a>` link rows identically to `<button>` rows inside `#canvas-menu`.
- **3 Universally Relatable Starter Demos (`src/webview/demos.ts`)**: Replaced starter boards with **Opening a Neighborhood Bakery** (9 interactive checklists + *Effort × Impact* 2D Matrix), **Designing an Online Store App** (software & product modules, Stress-Test tray, Order Tracking bridge, 6 Lenses, *Quick Launch ↔ Long-Term Scale* 1D Axis — zero AI), and **Launching a New Beverage in Retail Stores** (3-tier retail launch strategy, In-Store Tasting bridge, 5 Lenses, *Reach × Confidence* 2D Grid).

## [0.2.7] - 2026-12-02

Broad-audience plain-language polish, universally understandable starter demos, **Public URL Viewer (`?src=<url>`)** with 1-click **Open Editable Copy**, silky-smooth mobile touch ergonomics, and refreshed workflow demo GIFs.

### Added
- **Read-Only Public URL Viewer (`?src=<url>`) & Open from URL (`src/shared/remoteUrl.ts`, `src/web/webHost.ts`, `src/web/BoardsModal.tsx`)**:
  - Open any public `.semcanvas` URL directly at `https://semcanvas.com/?src=<url>` in clean read-only mode (full Optical Semantic Zoom, Saved Views, cached Lenses, Spotlight search, and Theme switching) without touching existing browser boards.
  - Automatically converts standard GitHub file links (`github.com/<owner>/<repo>/blob/<ref>/<path>`) into fetchable `raw.githubusercontent.com` URLs, with HTTPS validation, 5 MB limit, and graceful fallback on unreachable or invalid files.
  - Added a 1-click **Open Editable Copy** button in the top bar that saves the remote board into your browser workspace, strips `?src=`, and unlocks full editing immediately.
  - Added **Open from URL…** inside **Boards & Local Files** (with post-interaction validation and accessible ARIA error hints) and committed [examples/ai-support-assistant.semcanvas](examples/ai-support-assistant.semcanvas) for a live 1-click showcase link at the top of `README.md`.
- **Subtle Feedback & Feature-Request Links**: Added non-intrusive **Share feedback / Ideas ↗** links to GitHub Issues inside the Canvas Menu (`⋯`) and About modal across both VS Code and the Web App.
- **Mobile & Touch Ergonomics (`src/webview/hooks/usePointerInteractions.ts`, `src/webview/canvas.css`, `src/webview/App.tsx`)**:
  - Fixed two-finger pinch-zoom compounding jumps by anchoring live 60 FPS pinch-zoom and simultaneous two-finger panning directly to the imperative camera state, with guarded multi-touch pointer capture and `touch-action: none` on cards.
  - Made the top toolbar (`#bar`) fit narrow mobile screens cleanly (`<= 760px`, safe-area aware, smooth horizontal scroll with a sticky `⋯` menu button on the right, icon-compact AI buttons, compact zoom pill, and hidden desktop `Shift` hint).
  - Updated **`+ Card`** on compact mobile screens (`<= 720px`) to fit the new card cleanly in view and open the responsive full-width **Reader/Editor** sheet (`16px` touch inputs to prevent iOS Safari auto-zoom).

### Changed & Polished
- **Plain-Language Copy Across Web, VS Code & README**: Replaced developer-insider jargon (`BYOK`, `zero server proxy`, `PKCE`, `IndexedDB`, `Offline Mock`, `passive XML data tags`, `RFC`, `ICP`, `GTM`) with clear everyday language, and made zero-database / 100%-local browser & `.semcanvas` file storage explicit on the welcome screen, Boards dialog, and About modal.
- **3 Universally Understandable Starter Demos (`src/webview/demos.ts`)**: Rewrote all 3 starter boards for engineers, architects, product owners, and marketers alike — **Q3 Product Roadmap & 2D Matrix**, **Launching an AI Support Assistant**, and **New Product Launch Plan**.
- **Calm Standard Welcome Screen on `semcanvas.com`**: First visits now land directly on the standard welcome screen (`#empty` with orbiting dot grid, local-only clarity, and 1-click **Show demo**, **+ Add card**, **Import sources…**, and **Open .semcanvas…** actions) instead of an auto-popup demo modal, with single-column mobile highlight cards.
- **Refreshed Workflow Demo GIFs (`assets/demos/*.gif`)**: Re-recorded all 3 README workflow GIFs using the updated plain-language boards (with the Q3 Product Roadmap & 2D Quadrant clip recorded in the **Warm Editorial** theme).

## [0.2.6] - 2026-12-02

Standalone Web App / PWA (`https://semcanvas.com`) with first-visit demo selector, browser-direct BYOK (Google Gemini free tier, OpenAI, Anthropic, OpenRouter, Ollama) & prominent GitHub Copilot VS Code guidance, local IndexedDB boards & File System Access API disk editing, plus **Interactive Single-File HTML Export** across both VS Code and Web.

### Added
- **Standalone Web App / PWA (`src/web/`, deployed to `https://semcanvas.com`)**:
  - Built a thin browser host shell (`src/web/webHost.ts`) implementing the full `protocol.ts` contract over the exact same Preact canvas UI.
  - **First-Visit Starter Demo Picker**: Brand-new visitors are immediately prompted to choose from all 3 interactive starter demos (*Sprint Backlog & 2D Priority Grid*, *Distributed System Design & Deep Analysis*, *Product Launch & Marketing Funnel*), open a local `.semcanvas` file, or start blank.
  - **Local Multi-Board Library & Disk File Editing (`src/web/storage.ts`, `src/web/BoardsModal.tsx`)**: Auto-saves boards locally in **IndexedDB** (with `localStorage` fallback), supports browser-native Undo/Redo (`Ctrl/Cmd+Z`), drag-and-drop `.semcanvas` loading, and direct on-disk open & save-in-place via the **File System Access API** (with Upload/Download fallback for Safari/Firefox).
  - **Connect AI Modal (`src/web/ConnectAiModal.tsx`, `src/web/openrouterPkce.ts`)**: Highlights zero-key AI via **GitHub Copilot in VS Code** alongside browser-direct BYOK for **Google Gemini** (free personal key via AI Studio), **OpenAI**, **Anthropic Claude**, **OpenRouter** (with optional PKCE sign-in for existing accounts), **Local Ollama**, and **Offline Demo** — keys stay 100% in local browser storage with zero server proxy.
  - **Installable Offline PWA & Automated GitHub Pages CI**: Added `npm run build:web` (`dist/web/`), `manifest.webmanifest`, offline Service Worker (`sw.js`), root custom domain `CNAME` (`semcanvas.com`), and `.github/workflows/pages.yml`.
- **Interactive Single-File HTML Export (`src/shared/htmlExport.ts`, `src/web/viewerMain.tsx`)**:
  - Available in **both** VS Code and the Standalone Web App via the Canvas Menu (`⋯` → **Export Interactive HTML…**) and Action Palette (`Ctrl/Cmd+K`).
  - Bundles the canvas JSON (strictly XSS-escaped inside `<script type="application/json">`), selected theme, and a minified zero-network read-only viewer into a single offline `.html` file supporting **Optical Semantic Zoom** (Abstract ↔ Summary ↔ Detail Markdown prose), **Saved View switching**, **cached In-Place Lens tabs & Comfortable Reader**, **Spotlight search (`/`)**, **Minimap (`M`)**, **Links toggle (`L`)**, and **offline Theme switching**, with an understated `Made with Semantic Canvas · Try at semcanvas.com` badge.
- **Automated Web & HTML Export E2E Suite (`test/web.test.mjs`)**: Added end-to-end Playwright verification of the Standalone Web App, IndexedDB persistence, native `<dialog>` modals, and offline-mode verification of exported Interactive HTML files, plus unit and VS Code host tests.

### Fixed
- **Canvas Menu Dismissal**: Clicking **Select model…** or **API keys / Ollama…** / **Connect AI / OpenRouter…** inside the `⋯` Canvas Menu now cleanly closes the menu immediately before opening the picker/modal.

## [0.2.5] - 2026-12-01

Multi-provider BYOK & local Ollama AI support, customizable canvas themes, Open VSX publishing for Cursor / Windsurf / Antigravity / VSCodium, and a host-agnostic webview adapter preparing for the Standalone Web App.

### Added
- **BYOK & Local Ollama AI Providers (`src/shared/llmProviders.ts`)**:
  - Added direct, zero-dependency support for **OpenRouter**, **Google Gemini**, **OpenAI**, **Anthropic Claude**, and **local Ollama / LM Studio / OpenAI-compatible** HTTP endpoints alongside native VS Code `vscode.lm` (GitHub Copilot) and offline Demo mode.
  - Added the **`Semantic Canvas: Configure AI Provider / API Key / Ollama`** command (`semanticCanvas.configureProvider`) and **API keys / Ollama…** button inside the unified Canvas Menu (`⋯`), storing optional API keys strictly in VS Code `SecretStorage` (OS keychain) — never in `settings.json` or `.semcanvas`.
  - In `auto` provider mode, Semantic Canvas automatically falls back to any saved BYOK provider when `vscode.lm` has no active models (unlocking full AI workflows on Cursor, Windsurf, Antigravity, VSCodium, and non-Copilot VS Code installs).
- **Canvas Theme System (`src/shared/themes.ts`)**:
  - Added 6 curated theme presets (`Auto / Match Host`, `Midnight Slate`, `Paper Light`, `Warm Editorial`, `Nord`, and `High Contrast`) switchable instantly inside the Canvas Menu (`⋯`) or via `semanticCanvas.theme`.
  - Syncs `:root[data-theme]`, `<meta name="color-scheme">`, `light-dark()` fallbacks, deeper light-mode semantic card accents for legibility, and Forced Colors Mode outlines.
- **Host-Agnostic Webview Adapter (`src/webview/bridge.ts`)**:
  - Extracted a pluggable `HostAdapter` interface (`createVsCodeHostAdapter`, `setHostAdapter`, `getHostKind`) decoupling the Preact canvas app from VS Code so Phase 2 (Standalone Web App / PWA) and Phase 3 (Interactive Single-File HTML Export) reuse the exact same UI bundle.
- **Open VSX Registry Publishing**:
  - Extended `.github/workflows/release.yml` and `PUBLISHING.md` with automated Open VSX publishing (`ovsx publish`, enabled via `OVSX_PAT` secret) alongside the VS Code Marketplace.

### Changed & Polished
- **3 Visually Distinct Interactive Starter Demos (`src/webview/demos.ts`)**: Replaced the initial 2 demos with 3 rich, layout-distinct workspaces — **Sprint Backlog & 2D Priority Grid** (8 wide stacked task cards in 2 backlog columns + *Effort × Impact* 2D Quadrant), **Distributed System Design & Deep Analysis** (multi-paragraph RFC prose, unfolded Stress-Test tray, Saga bridge, 6 engineering Lenses + *Tactical ↔ Structural* 1D Axis), and **Product Launch & Marketing Funnel** (3-tier GTM funnel across 3 groups, 5 marketing/FAQ Lenses + *Reach × Confidence* 2D Quadrant).
- **Decluttered Top Toolbar (`⋯` Unified Canvas Menu)**: Merged the separate Export (`↥`) and Settings (`⚙`) buttons into a single three-dots Canvas Menu (`⋯`) with clearly separated **Export**, **AI Engine**, **Theme**, and **Canvas** (About & Clear) sections.
- **Zoom-Adaptive Abstract Spacing (`compactAbstractVerticalGaps`)**: Zooming out to the Abstract tier now non-destructively compacts oversized vertical gaps between stacked cards into a tight, scannable outline (without mutating persisted `.semcanvas` coordinates or disturbing 2D Quadrants / 1D Axes), while zooming into Detail continues to expand cleanly with zero overlaps.
- **Clean 2D Quadrant & 1D Axis Views**: Suppressed overlapping group bounding boxes, floating `Distill → Card` bars, and zoomed-out group-collapse blobs while viewing 2D Quadrants or 1D Axes (cards keep their group badges and color accents cleanly), and lowered `.group-bar` stacking below cards so group headers can never obscure another card's actions even if groups cross in freeform mode.
- **About Modal & README Positioning**: Refreshed the About modal copy to describe Semantic Canvas as a spatial thinking canvas built to sharpen understanding and AI collaboration, and updated `README.md` to highlight AI-generated optical semantic zoom and human + AI agent Git-versioned co-editing.

## [0.2.4] - 2026-12-01

Everyday spatial canvas ergonomics, manual links & color accents, drag-into-group, XSS-safe Markdown rendering, power shortcuts, modern auto-model ranking, and a modularized webview architecture.

### Added
- **Effortless Canvas Capture & Creation**:
  - **Double-click empty canvas** to drop a new note directly at the clicked world coordinates and start typing immediately.
  - **Clean blank notes**: New notes start truly empty with a real `placeholder="Write your idea…"` (instead of literal dummy text) and skip AI abstraction until you type.
  - **Direct `Ctrl/Cmd+V` smart paste** on the canvas: pasted URLs fetch and open the Import Sheet, Markdown lists and long documents open the Import Sheet with `List Items` auto-detected, and short snippets drop directly onto the board as a new note.
  - **Drag-and-drop `.md` / `.txt` files** onto the canvas to open them directly in the Import Sheet.
- **Manual Spatial Control (Zero-LLM)**:
  - **Manual Link between 2 notes**: Connect any pair of notes via `SelectionBar` or `MergeSheet` with an editable-label curved Bézier edge — no LLM call required.
  - **Manual 6-color Accent Picker**: Color-code individual notes (`More` menu) or multi-selections (`SelectionBar`) with one click (`Blue`, `Teal`, `Amber`, `Rose`, `Purple`, or clear).
  - **Drag-into-Group**: Drag an ungrouped note over any existing group box to highlight it and drop the note straight into that group.
- **Power Keyboard Shortcuts**:
  - Added `Ctrl/Cmd+A` (select all visible notes), `Ctrl/Cmd+D` (duplicate selected notes neatly offset), and explicit host-bridged `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` (`Ctrl+Y`) undo/redo outside text inputs.
- **XSS-Safe Lightweight Markdown Rendering**:
  - Added a zero-dependency, CSP-safe Markdown renderer (`src/webview/markdown.tsx`) for read-only Summary views, Reader lens tabs, and Ask & Debate bubbles (headings, bold/italic, inline code, fenced code blocks, bullets, and safe links), switching cleanly to raw text on edit.
- **Agent-Native VS Code Tooling, CLI Harness & Bundled Skill**:
  - Contributed 4 native VS Code Language Model Tools (`semcanvas_read`, `semcanvas_create`, `semcanvas_edit`, `semcanvas_export_markdown`) via `vscode.lm.registerTool` and `contributes.languageModelTools`, enabling Copilot Agent Mode and VS Code Chat agents to inspect token-efficient digests, build overlap-free boards (cards, groups, links, 2D Quadrant views) in one batch call with local `ref` aliases, and live-sync edits directly into open canvases.
  - Added a zero-dependency CLI harness (`src/cli/semcanvas.ts` → `dist/cli.js`, `bin.semcanvas`) with `inspect`, `create`, `edit`, `import-md`, `export-md`, and `validate --fix` sharing the pure `src/shared/agentOps.ts` engine.
  - Bundled `skills/semantic-canvas/SKILL.md` and added the `Semantic Canvas: Install Agent Skill & Instructions` command to install it into `.github/skills/` or `.agents/skills/` with one click.

### Changed & Polished
- **Modern Auto-Model Ranking**: Expanded `scoreModelForTier` in `src/host/lm.ts` to recognize newer flagship and fast model families (`claude-opus-4`, `claude-sonnet-4.5/4.6`, `gpt-5`, `gpt-5-mini/nano`, `claude-haiku-4`, `gemini-2.5` / `gemini-3`).
- **Modularized Webview Architecture**: Refactored `src/webview/App.tsx` (from 6,556 lines to 3,768 lines) by extracting `<TopToolbar />` (`role="toolbar"` & accessible ARIA menus), `canvasHelpers.ts`, `useKeyboardShortcuts`, `usePointerInteractions`, and `useAiOperations`.
- **Modern Web Guidance & IME Safety**: Adopted native `field-sizing: content` auto-growing textareas and IME-safe `Enter` guards (`isComposing` / `keyCode === 229`) across webview inputs.
- **Visual Overlap Polish & Refreshed Docs**: Fixed card/popover visual overlaps, refreshed the README and empty-canvas welcome intro copy, and re-recorded the 3 workflow demo GIFs.

## [0.2.3] - 2026-11-30

Cleaner, calmer canvas UX, richer in-place descriptions, Markdown bullet/checklist list import, draggable unfolded trays, multi-card selection dragging with live `Shift` modifier feedback, and animated workflow GIFs.

### Added
- **Welcome-Screen Orbiting Dot Grid**: Subtle GPU-composited circularly drifting dot-grid animation behind the empty-canvas opener text (active only when the canvas has 0 notes, respects `prefers-reduced-motion`, and hands off seamlessly to the static camera grid when the first note is added).
- **Markdown Bullet, Numbered & Checklist List Import**:
  - New **List Items** strategy in the Import Sheet (automatically selected when importing list-heavy Markdown) turns each bullet (`-`, `*`, `+`), numbered item (`1.`, `1)`), or task checklist (`- [ ]` / `- [x]`) into its own note card, preserving nested sub-bullets in note prose, auto-grouping items by preceding headings, and tagging checklists with `To Do` / `Done` accents.
- **Draggable Unfolded Sibling Trays & 1-Click Promotion**:
  - Unfolded and Stress-Test sibling trays now display a draggable header pill (`Unfolded: <parent>` / `Stress-Test: <parent>`) so you can move an entire unfolded cluster in one drag, plus a **Make group** button to promote siblings into a renameable, distillable group.
- **Multi-Card Selection Dragging & Visible `Shift` Modifier HUD**:
  - Selecting 2+ notes (`Shift + Drag` or `Shift + Click`) lets you drag **any** selected note to move the whole selection together without permanently grouping them.
  - Added a live bottom-left **`Shift` modifier pill** that stays subtly visible for discovery and lights up with an accent glow, `crosshair` canvas cursor, and dashed card hover outline while holding `Shift`.
- **Clickable Optical Zoom Tiers**: Upgraded the bottom-right zoom pill with 1-click **Abstract · Summary · Detail** tier buttons.
- **Animated Workflow GIFs & Merge-to-Main Auto-Release CI/CD**:
  - Replaced static README screenshots with 3 recorded animated workflow GIFs (`assets/demos/`) and refreshed `README.md` with up-to-date lenses, shortcuts, and capabilities.
  - Upgraded `.github/workflows/release.yml` to automatically detect newly bumped versions merged into `main`, verify tests/VSIX, publish to the VS Code Marketplace, and create the matching GitHub Release & tag.

### Changed & Polished
- **Decluttered Top Toolbar & Card Actions**:
  - Calm empty-canvas toolbar hides canvas-only tools and tips when no notes exist; standardized `+ Text` → **`+ Note`**, replaced the chain-link import icon with a proper `import` tray icon, compacted the link toggle to an icon button, moved **Clear entire canvas…** into the Export/Canvas menu, and grouped Organize into **Discover & Tidy** vs **Quick Layouts**.
  - Streamlined resting card actions to 4 primary controls (`Lenses`, `Unfold`, `Ask`, `More`) with contextual `Undo …` preserved, moving secondary actions (`Stress-Test`, `Continue writing`, `Generate visual`, `Split into originals`, `Detach as plain note`, `Unlink connections`) into descriptive inset menus and removing mutating action chips from passive metadata tags.
- **Clearer Descriptions & Shared Shortcuts**:
  - Added live hover/focus angle hints inside `LensPicker`, 1-line micro-descriptions across `Unfold` & `More` menus, plain-English copy in `GoalPopover`, `MergeSheet`, `ArrangeBar`, and `ViewTabsBar`, card drag-handle tooltips teaching drag-to-merge/group, improved `Fit` top toolbar clearance, and a single shared `CANVAS_SHORTCUTS` registry for `HelpPopover` and `AboutModal`.

## [0.2.2] - 2026-11-29

Fluid scale, persistent Saved Spatial Views (including editing inside 2D Quadrants), Persona-Based Lenses, and faster canvas controls.

### Added
- **Saved Spatial Views (Perspectives) & Non-Destructive Arrange → Edit**:
  - Added additive `views[]` + `activeViewId` support in `.semcanvas` v2 to store multiple spatial layouts (freeform Concept Map, 2D Quadrants, 1D Axes, Theme groups) with persisted crosshair/axis overlays and smooth ~250ms view transitions.
  - Upgraded **Arrange Mode** with **Save as New View** and **Apply Layout**, plus an inline confirmation prompt whenever clicking **Edit** (or pressing `Esc`) with unsaved arrangement changes so layouts are never silently destroyed.
  - Added compact **View Tabs** with inline rename, duplicate, delete, `+ View`, and a **Show/Hide Axes** toggle so users can edit, drag, and add cards directly inside a 2D Quadrant view.
- **Hide / Show Links & Bridges (`L`)**: Added a non-destructive top-bar toggle button and `L` shortcut (persisted per view) to hide all curved links and bridge connectors without deleting underlying edges.
- **Toolbar Discoverability & Comprehensive `?` Guide**:
  - Elevated **Ask / Debate** (working on selected cards *or* the entire canvas) and **Synthesize** (`.md`) directly into the top toolbar.
  - Expanded the **`?` Guide & Shortcuts** popover into a two-tab reference covering all capabilities (with where to find them) and every keyboard shortcut.
- **Persona-Based In-Place Lenses**: Replaced abstract lens names with 9 domain-agnostic human personas (**Curious 9-Year-Old**, **Skeptical Reviewer**, **Thoughtful Contrarian**, **Outside Reader**, plus **Patient Teacher**, **Strict Editor**, **Seasoned Practitioner**, **Systems Thinker**, and **Future Historian**) with anti-roleplay prompts, legacy lens ID compatibility, and offline Demo fixtures.
- **P0 Engine Scale & Reliability**:
  - Imperative `requestAnimationFrame` camera (`translate3d`/`scale`) with `±0.04` optical zoom and group-collapse hysteresis deadbands.
  - 2D spatial grid viewport culling (250px overscan) and SVG edge virtualization for 150+ card boards.
  - Deterministic `buildContextDigest` token budgeter (never truncating Canvas Goal), XML boundary-tag injection escaping, single-pass structured JSON repair fallback, content-addressed caching (FNV-1a hashes), and resilient `.semcanvas` loader warnings for dangling references.
- **Speed-of-Thought Navigation & Orientation**:
  - Instant local BM25/prefix/fuzzy **Spotlight** (`/` in `< 10 ms`) with explicit `Shift+Enter` / **Ask AI** semantic second gear.
  - Directional keyboard focus (`Arrow` / `hjkl`), `Tab` / `Shift+Tab` lens cycling, `Enter` / `Shift+Enter` inline edit & Reader entry, and context-aware **Canvas Action Palette (`Ctrl+K` / `Cmd+K`)**.
  - Collapsible **Semantic Minimap (`M`)**, Detail-tier **Focus Breadcrumb**, and top-bar **Active Job Queue Pill** with per-job and bulk cancellation.
- **Polish & Collision Avoidance**:
  - Widened **Ask & Debate** drawer (`500px` default) with a left-edge drag resize handle, **Expand** width toggle, and **A− / A+ font-size stepper** (`15px` default, `13–22px`).
  - Replaced misaligned inline axis arrows with crisp **Abstract vs Concrete** and **Short-term vs Long-term** presets (moving *Cause vs Effect* to Custom Axis) and SVG axis icons in dialogs.
  - Upgraded layout collision avoidance to reserve full Detail-zoom card heights (`getLayoutCardRect`) and cap inline Detail textarea growth with internal scrolling so cards arranged while zoomed out no longer overlap when zooming in.

## [0.2.1] - 2026-11-28

Public VS Code Marketplace launch release.

### Added
- **Marketplace Visuals & Packaging**: Added high-DPI canvas, Ask & Debate, and 2D Quadrant screenshots to `README.md`, bumped launch version to `0.2.1`, and removed internal `source_materials/` from version control.

## [0.2.0] - 2026-11-28

First VS Code Marketplace-ready release implementing the v2.1 optical canvas architecture.

### Added
- **License & Marketplace Readiness**: Licensed under **PolyForm Shield License 1.0.0** (`LICENSE`) with Marketplace metadata (`publisher: "micstn"`, gallery banner, repository links).
- **Schema v2 (`.semcanvas`)**: Git-diffable canonical JSON (`schemaVersion: 2`), optional persisted canvas `goal`, integer coordinates, sorted card IDs, persisted `branchCollapsed`, and non-destructive `history[]` snapshots.
- **Preact + TypeScript Modular Webview & Tier-Ranked Host Queue**: Dual `esbuild` bundles, central `vscode.lm` request queue with smart/fast tier model ranking, cancellation, and built-in **Demo / Offline Mock** mode (`modelFamily: "demo"`).
- **Canvas Goal & Grounded AI Prompts**: Top-bar **Goal** pill + popover with starter templates and opt-in **Re-abstract unlocked cards**, automatic `<canvas_context>` neighborhood digest across all AI operations, and grounded anti-filler writing craft rules matching input language.
- **Ask & Debate Thread + Continue Writing**:
  - Docked multi-turn **Ask & Debate** drawer anchored to any card or multi-selection with starter prompts, clickable follow-ups, **Spawn card**, and **Append**.
  - In-card & Reader **Continue** writing action to extend drafts in place with **Append / Replace / Dismiss**.
- **Optical Canvas Hygiene & Onboarding**:
  - Radial dot-grid background, quiet edge-to-edge cuttable cubic Bézier connectors, guaranteed non-overlapping placement for newly spawned cards, draggable & renameable expanded groups, manual **Group** action inside drag-combine & selection bar, inline title editing at Abstract/Summary/Detail zoom & Reader, explicit **Done** editing controls, right-edge card resizing, and **Clean note** flattening.
  - Interactive **Starter Demos** (*Conceptual Problem* & *Task Backlog*), rotating top-bar tip pill, `?` Shortcuts & Tips popover, transparent optical-blue PNG emblem, and **About** modal.
- **Optical Import, Lenses, Unfold, Synthesis & Discovery**:
  - **Import Sheet** (Distill Concepts / Outline Sections / Single Card), in-place **Lens Carousel** (`Why?`, `Reverse`, `Skeptical Reviewer`, `Non-Technical Reader`, `+ More`, custom prompts), **Preview & Pick** Unfold & Stress-Test, **Bridge**, **Distill Group -> Card**, **Semantic Spotlight (`/`)**, **Contradiction Scan**, and **Synthesize to Markdown** (editor tab or `.md` file).
- **Lean Arrange Mode**:
  - **Group by Theme**, **1D Semantic Axes**, **2D Quadrants** with crosshair labels, and **Theme-Aware Semantic Color Accents** with zero-diff **Cancel** and undoable **Apply Layout**.

## [0.1.0] - Historical Baseline

- Initial VS Code custom editor prototype for `.semcanvas` v1 files (preserved in `source_materials/`).
