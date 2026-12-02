# Semantic Canvas `v0.2.8` — Visual Calm, Clean Note Editor, Mobile Polish & Vision Alignment

> **Context:** `v0.2.7` shipped plain-language copy, universal starter demos, the `?src=<url>` public read-only viewer, and initial mobile touch ergonomics. `v0.2.8` focuses on **visual restraint & clarity** (quieter groups, subtle links, clutter-free 2D grids), a **cleaner Markdown note editor & preview**, **mobile layout & zoom-level overlap fixes**, a **clearer local-first two-way AI vision & onboarding** (installable local web app, free Gemini, free Copilot in VS Code), and an honest **`Beta` badge** welcoming feedback during active development.

---

## 1. Locked-In Design Decisions

1. **Links on 2D Quadrants & 1D Axes (Whisper-Quiet):** Hide concept-map links by default on 2D Quadrant and 1D Axis views, revealing connected edges only when hovering or selecting a card (with `L` / toolbar eye button still able to explicitly show/hide all links).
2. **Editorial Calm for Cards & Groups:** Crisp card surfaces with a thin left color accent strip (no heavy full-card background color wash), ultra-light neutral group frames, understated typographic group headers, and group actions (`Distill → Card`) revealed gently on hover/focus.
3. **Click-to-Edit Markdown & Upgraded Note Studio:** Render formatted Markdown (including styled/interactive checkboxes) on canvas cards at `Detail` zoom with click-to-edit inline, **plus** an upgraded Note Editor/Reader modal featuring **Write | Preview | Split** modes and a minimal zero-dependency Markdown formatting bar.
4. **Visible, Welcoming `Beta` Signal:** Show a subtle `Beta` pill in **About**, **Welcome / Empty screen**, **Canvas Menu**, **`README.md`**, and a tiny `Beta` tag next to the top-bar brand icon on Web — clearly signaling active development and inviting bug reports & ideas via GitHub Issues.
5. **Modern Web Guidance Policy (`AGENTS.md`):** Consult `modern-web-guidance` before implementing modal, responsive layout, popover, and form/editor updates; keep zero new runtime dependencies (Preact-only, CSP-safe, IME-safe `Enter` handlers).
6. **Demo GIF Policy (`AGENTS.md`):** Re-record `assets/demos/*.gif` **only at the end of `v0.2.8`** once all visual calm, 2D grid, and note editor changes are confirmed.

---

## 2. Workstream 1 — Editorial Calm: Subtle Groups, Quiet Links & Clean 2D Grids

### Problem Diagnosis (Observed in `v0.2.7`)
- **2D/1D View Clutter Leaks:** `EdgesLayer.tsx` and `App.tsx` suppress named group boxes on 2D/1D views (`showGroupContainers = !quadrant && !axis`), yet **Unfolded Sibling Trays** (`rect.sib-tray` + `.sib-tray-bar`) and **Card Group Chips** (`CardView.tsx`) still render across scattered quadrant cards.
- **Spaghetti Links on Grids:** Concept-map curves and permanent port dots crisscross directly over 2D quadrant crosshairs.
- **Loud Resting Chrome:** Group boxes use accent-tinted fills (`0.26`), thick dashed accent borders (`1.75px`, `0.38`), shadowed pill handles, and permanent high-contrast `Distill → Card` buttons; colored cards combine a 4px bar + colored border + 7% full-card wash + colored chip on top of a tinted `quad-frame`.

### Implementation Plan
1. **Suppress Group & Tray Artifacts on 2D Quadrants / 1D Axes:**
   - Gate `sib-tray` rendering in [EdgesLayer.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/EdgesLayer.tsx) and `.sib-tray-bar` headers in [App.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/App.tsx) on `showGroupBoxes` / `showGroupContainers`.
   - Hide the redundant card group chip in [CardView.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/CardView.tsx) when an axis or quadrant view is active (`isSpatialGridView`).
2. **Whisper-Quiet Links (Concept Map & 2D/1D Grids):**
   - In [canvas.css](file:///home/micstn/workspace/semantic_canvas/src/webview/canvas.css): reduce resting `.edge-curve` to `stroke-width: 1.25; stroke-opacity: 0.14;`, hide `.edge-port` at rest (`opacity: 0`), and illuminate connected edges, ports, and labels crisply when hovered or selected (`.edge-active`).
   - In [EdgesLayer.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/EdgesLayer.tsx) & [App.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/App.tsx): when `quadrant` or `axis` is active (and the user hasn't explicitly forced links on via `L`), use **focus-only link mode** — render edges only if either endpoint is hovered or selected (or edge itself is hovered), keeping the 2D grid completely clear at rest.
3. **Calm, Airy 2D Quadrant Frame & Hairline Axes:**
   - Remove the accent-tinted background fill on `rect.quad-frame` (`fill: transparent` with hairline `stroke: var(--line); stroke-opacity: 0.32`).
   - Soften `line.quad-axis` to a fine neutral crosshair (`stroke: var(--line); stroke-opacity: 0.72; stroke-width: 1.25; stroke-dasharray: 4 4`), and style `text.quad-label` in calm muted uppercase/semibold typography (`fill: var(--mute); opacity: 0.85`).
4. **Editorial Calm Groups & Card Color Accents:**
   - **Groups (`.gb`, `.group-bar`, `.group-drag-handle`, `.group-distill-btn`):**
     - Replace heavy accent dashed boxes with ultra-subtle neutral translucent containers (`fill: color-mix(in srgb, var(--ink) 2.5%, transparent); stroke: var(--line); stroke-opacity: 0.42; stroke-width: 1.1; stroke-dasharray: none;`). Keep strong accent highlight only on `.gb-drop-target` when dragging a card into a group.
     - Restyle `.group-drag-handle` as an understated, borderless/hairline typographic header label with subtle count badge (hovering reveals subtle pill affordance + drag grip).
     - Reveal `.group-distill-btn` smoothly on `.group-bar:hover` / `:focus-within` (and on touch devices when a group member is selected), cutting visual noise across multi-group boards.
   - **Card Accents (`.card[data-accent]`):**
     - Remove the full-card tinted background wash (`background: var(--card)` stays crisp and clean across all themes).
     - Use a refined `3px` left accent bar (`box-shadow: inset 3px 0 0 var(--card-acc)`), keep card border calm (`var(--line)`), and retain clean legible `.acc-tag` chips.

---

## 3. Workstream 2 — Cleaner Note Editor & Markdown Preview

### Problem Diagnosis (Observed in `v0.2.7`)
- At `Detail` zoom (`>= 1.5x`), editable cards always display raw `<textarea>` elements showing unrendered Markdown syntax (`- [ ]`, `**bold**`, `###`).
- `ReaderModal.tsx` offers only a raw `<textarea>` in edit mode (no Preview / Split toggle, no Markdown formatting toolbar).
- `MarkdownView` (`src/webview/markdown.tsx`) renders task checklists (`- [ ]` / `- [x]`) as plain bullet characters instead of styled/interactive checkboxes.

### Implementation Plan
1. **Enhanced XSS-Safe Markdown Renderer ([markdown.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/markdown.tsx)):**
   - Add native task list support (`- [ ]` and `- [x]` / `- [X]`) with styled checkboxes and optional `onToggleTask(lineIndex: number)` callback so users can check/uncheck tasks directly in Preview (both on canvas cards and in the Note Editor!).
   - Add support for horizontal rules (`---`) and inline strikethrough (`~~text~~`), while preserving pure Preact VNode rendering (zero `innerHTML`, strict CSP safety).
2. **Click-to-Edit Markdown on Canvas Cards ([CardView.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/CardView.tsx)):**
   - At `level === 2` (Detail), display clean formatted `MarkdownView` at rest for every card part (with interactive checkboxes that update card prose directly without entering raw text mode).
   - Clicking a part's prose (or pressing `Enter` on a selected card, or creating a new blank card) activates the clean inline editor for that part (`field-sizing: content`, subtle borderless surface, `Done` pill + `Ctrl+Enter` / blur to commit and trigger abstraction).
   - Double-clicking empty canvas / pressing `N` / clicking `+ Card` drops the new card cleanly with focused editor and helpful calm placeholder (`"Write a note… Markdown supported (e.g. **bold**, - [ ] checklist)"`).
3. **Upgraded Note Editor & Preview Modal ([ReaderModal.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/ReaderModal.tsx)):**
   - Add a clean segmented **Write | Preview** mode switch in the header (plus **Split** side-by-side view on viewports `>= 860px`), while keeping Read-Only mode cleanly in Preview.
   - Add a compact, zero-dependency Markdown formatting bar in Write/Split mode (`Heading`, `Bold`, `Italic`, `Bullet list`, `Checklist`, `Quote`, `Code`) that inserts or wraps the active textarea selection cleanly and maintains cursor position.
   - Refine editorial spacing & typography: generous padding, comfortable `65ch` reading measure in Preview, clean borderless title input, muted summary callout, and a subtle footer showing word count + keyboard hint (`Ctrl+Enter` / `Esc` to close).

---

## 4. Workstream 3 — Mobile Visual Fixes & Zoom-Level Overlap Elimination

### Root Causes & Fixes
1. **`AboutModal` Mobile Fit ([AboutModal.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/AboutModal.tsx) + [canvas.css](file:///home/micstn/workspace/semantic_canvas/src/webview/canvas.css)):**
   - Add responsive `@media (max-width: 760px)` rules:
     - `.about-sheet`: `width: calc(100vw - 16px); max-height: calc(100dvh - 16px); padding: 14px; gap: 12px;`
     - `.about-hero`: compact logo (`44px`), clean wrapping header row.
     - `.about-grid` & `.about-shortcuts`: collapse cleanly to single-column `1fr`.
     - Wrap Keyboard Shortcuts in a collapsible `<details>` (open by default on desktop/fine pointers, collapsed by default on coarse touch screens) so mobile users immediately see Vision, Privacy, AI setup, and Feedback without scrolling past 15 desktop shortcuts.
     - Wrap `.import-sheet-footer` cleanly so the Feedback link and Close button never overflow horizontally on `360px` screens.

2. **`ArrangeBar` & `ViewTabsBar` Mobile Layout ([ArrangeBar.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/ArrangeBar.tsx), [ViewTabsBar.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/ViewTabsBar.tsx), [canvas.css](file:///home/micstn/workspace/semantic_canvas/src/webview/canvas.css)):**
   - **`ArrangeBar` on mobile (`<= 760px`):**
     - Split `.arrange-bar` semantically into two clean groups (`arrange-presets` + `arrange-actions`).
     - On desktop: renders as the existing unified top floating bar.
     - On mobile: `.arrange-presets` sits neatly below `#bar` as a **single-row horizontally scrollable pill strip** (zero multi-row wrapping, dividers hidden), while `.arrange-actions` (`Discard`, `Save View`, `Apply`) docks cleanly as a compact bottom action bar above `env(safe-area-inset-bottom)` (or sits cleanly separated below with zero overlap).
     - Position `.accent-popover` as a centered floating sheet (`position: fixed; left: 12px; right: 12px; width: auto;`) on mobile so it never clips off-screen or collides with buttons.
   - **`ViewTabsBar` on mobile (`<= 760px`):**
     - Remove the hardcoded desktop `max-width: calc(100vw - 220px)` on `.view-tabs-list`; use `flex: 1 1 auto; min-width: 0; max-width: none;` with horizontal scroll, and keep `.view-overlay-toggle` compact (`flex-shrink: 0`, concise label on small screens) so tabs and overlay toggle sit cleanly side-by-side without overlapping.
   - Also verify `QuadrantSheet`, `CustomAxisSheet`, and `FocusBreadcrumb` fit cleanly at `375×667` and `390×844` with zero horizontal scroll or overlap.

3. **Eliminate Group & Card Overlaps Across All Zoom Levels ([layout.ts](file:///home/micstn/workspace/semantic_canvas/src/webview/layout.ts) + [App.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/App.tsx)):**
   - **Fix A — Collapsed Group Nodes (`scale < 0.50`, common on mobile `Fit` at `0.22–0.45x`):**
     - Bound `.gn` visual scaling reasonably (e.g., `clamp(0.75 / view.S, 1, 2.35)` with compact readable typography) instead of letting `.gn` balloon to `4x` (`880px` wide) in world space.
     - Add a pure helper `resolveCollapsedNodesLayout()` in [layout.ts](file:///home/micstn/workspace/semantic_canvas/src/webview/layout.ts) that computes world-space rects for all visible collapsed `.gn` group nodes **and** all visible ungrouped cards, and gently pushes overlapping `.gn` nodes apart non-destructively (never mutating saved `.semcanvas` coordinates).
   - **Fix B — Group-Aware Abstract Compaction (`level === 0`, `0.50–0.69x`):**
     - Update `compactAbstractVerticalGaps()` in [layout.ts](file:///home/micstn/workspace/semantic_canvas/src/webview/layout.ts) so that when `cur` and `prev` belong to **different groups** (or one is grouped and the other isn't), it enforces a larger inter-group vertical clearance (`groupGap = 22 + 22 + Math.ceil(42 * pillScale)`) instead of compacting to `28px` — preventing Group B's border and `.group-bar` header from colliding into Group A's cards.
   - **Fix C — Group-Aware Visual De-Overlap (`scale >= 0.50` across Abstract, Summary & Detail):**
     - Enhance `resolveVisualOverlaps()` (or add a companion `resolveGroupAndCardOverlaps()` pass in [layout.ts](file:///home/micstn/workspace/semantic_canvas/src/webview/layout.ts)) so after intra-group card collisions are resolved, any overlapping **group bounding boxes** (including their top `.group-bar` header clearance) and **ungrouped cards** are separated cleanly as whole clusters — keeping groups visually intact and 100% overlap-free at every zoom level!

---

## 5. Workstream 4 — Vision, Privacy, Local Webapp / Free AI Onboarding & `Beta` Signal

### Core Communication Pillars (Unified Across App & README)
1. **100% Local & Private by Default:**
   - *"Everything is stored locally on your device — nothing is shared with anyone unless you decide to share a `.semcanvas` file (or exported interactive HTML)."*
2. **Two-Way Human ↔ AI Interface for Ideas:**
   - *"An AI interface built for working with ideas in both directions: you think, arrange, and challenge visually — and your AI agents can also organize, map, and write back to you on the board to explain ideas, processes, systems, and topics."*
3. **Automatic Visual Spatial Thinking Through Your AI Model:**
   - *"Inspect visually, zoom between big-picture concepts and fine detail, group by theme, color-code, and align across any arbitrary axis or 2D grid — all automatically powered by your AI model."*
4. **Zero-Friction Ways to Start (Local Webapp / Free Gemini / Free Copilot in VS Code):**
   - **Install Locally as a Web App (PWA):**
     - Capture the browser `beforeinstallprompt` event in [webMain.tsx](file:///home/micstn/workspace/semantic_canvas/src/web/webMain.tsx) / [webHost.ts](file:///home/micstn/workspace/semantic_canvas/src/web/webHost.ts) and expose an **"Install local app"** button in `BoardsModal`, `AboutModal`, and the Canvas Menu (`⋯`) on web (with a crisp 1-line browser tip for Safari/Firefox where the prompt is menu-driven). Emphasize: runs like a native desktop/mobile app directly from your browser with everything stored locally.
   - **Start Free with AI (2 Easiest Paths):**
     - Spotlight **Google Gemini free tier** (browser-direct, free personal key via Google AI Studio, no credit card) **and** **VS Code + GitHub Copilot Free** (zero API keys + native two-way AI agent collaboration on local `.semcanvas` files) side-by-side in `ConnectAiModal.tsx`, `AboutModal.tsx`, and `README.md` (alongside local Ollama / LM Studio & offline Demo mode).

### `Beta` Badge & Feedback Invitation
- Add a clean, understated **`Beta`** pill signaling active development and welcoming feedback (`https://github.com/micstn/semantic-canvas/issues`):
  - **Top toolbar (Web):** Tiny `Beta` pill next to the brand icon (tooltip: *"Semantic Canvas Beta — active development; feedback & bug reports welcome"*, opens About modal).
  - **`AboutModal.tsx`:** `v0.2.8` + `Beta` pill in hero header + clear concise note: *"Active Beta — things are evolving quickly and you may hit rough edges. Bug reports and ideas are very welcome!"* alongside the prominent feedback link.
  - **Empty Canvas (`App.tsx`) & Welcome (`DemoSheet.tsx`):** Subtle `Beta` badge next to title + short vision/local-first copy.
  - **Canvas Menu (`TopToolbar.tsx`):** Subtle `Beta` tag next to `"Share feedback / Ideas ↗"`.
  - **`README.md`:** Clear `Beta` status badge + updated opening narrative highlighting the 4 core pillars above.

---

## 6. Verification Plan & Release Checklist

1. **Unit Tests (`npm run test:unit`):**
   - `markdown.tsx`: task checkboxes (`- [ ]` / `- [x]`), toggling task lines, horizontal rules, strikethrough, XSS safety.
   - `layout.ts`: `resolveCollapsedNodesLayout()` (zero overlaps at `0.22x–0.45x`), group-aware `compactAbstractVerticalGaps()` (reserves group box + header clearance), and group-aware `resolveGroupAndCardOverlaps()` across Abstract / Summary / Detail heights.
2. **Playwright Webview & Web E2E Tests (`npm run test:webview` & `npm run test:web`):**
   - **2D Grid Calmness:** Switching to Effort × Impact / Reach × Confidence hides sibling trays & group chips, hides edges at rest, and reveals connected edges on card hover/selection.
   - **Note Editor & Preview:** Detail cards render Markdown + interactive checkboxes at rest, click-to-edit opens inline textarea, and Note Editor modal switches cleanly between Write / Preview / Split with formatting buttons.
   - **Mobile Viewport (`390×844`):**
     - `AboutModal` fits strictly within viewport bounds (zero horizontal overflow, footer reachable).
     - `ArrangeBar` and `ViewTabsBar` fit strictly within viewport bounds with zero overlapping interactive buttons/sections.
   - **Multi-Zoom Overlap Sweep:** Test all 3 starter demos across desktop (`1280×800`) and mobile (`390×844`) at zoom levels `0.25x`, `0.42x`, `0.55x`, `0.68x`, `1.0x`, and `1.65x`, asserting **zero bounding-box overlaps** between visible `.card`, `.gn`, `.group-bar`, and group `.gb` containers.
   - **Beta Badge & PWA Install Hook:** Verify `Beta` pill renders cleanly and links to feedback; verify web app loads with zero console errors.
3. **Full Suite & Final Polish:**
   - Run `npm test` (esbuild + `tsc --noEmit` + unit + host + webview + web).
   - Once visually confirmed by user: re-record the 3 README GIFs (`assets/demos/*.gif`) showcasing the editorial-calm 2D grids, subtle groups/links, and new Markdown note editor/preview.
   - Bump version to `0.2.8`, update `CHANGELOG.md`, run `npm run package`, and reinstall locally (`code --uninstall-extension micstn.semantic-canvas` → `code --install-extension semantic-canvas-0.2.8.vsix --force`).
