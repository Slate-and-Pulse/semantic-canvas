# Semantic Canvas `v0.2.9` — UX Ergonomics, Clarity & Documentation Polish

> **Context:** `v0.2.8` shipped visual calm (subtle groups, quiet links, clutter-free 2D grids), the click-to-edit Markdown & Split-view Card Editor, mobile layout & multi-zoom overlap fixes, PWA updates, and the honest `Beta` signal. `v0.2.9` intentionally adds **zero new features** — focusing exclusively on **UX polish, interaction ergonomics, mental-model clarity, consistent terminology, and comprehensive user/developer documentation**.

---

## 1. Locked-In Design Decisions

1. **Standardize Terminology on `Card` Everywhere:** Use **`Card` / `Cards`** consistently across every button, tooltip, modal, toast, shortcut label, and doc (`+ Card`, `New card`, `Delete card`, `Save as card`, `Spawn card`, `3 cards`, `Card Editor & Reader` instead of mixing `note`/`card` and legacy `"Comfortable Reader"`).
2. **Crisp `Edit` vs. `Arrange` Separation:** Slim the `#org` (**Discover & Tidy**) dropdown in `Edit` mode down to discovery & cleanup actions (**Suggest merges**, **Contradiction scan**, **Resolve overlaps**, **Undo arrangement**) plus a clean **Arrange layouts & 2D quadrants →** entry that enters **Arrange Mode**. Layouts, axes, 2D quadrants, and color accents live unambiguously in **Arrange Mode** (safe preview → Save as New View / Apply / Discard).
3. **Visible AI Status & Effortless Undo Recovery:**
   - Add a **subtle clickable AI engine pill** in the top toolbar (showing concise status such as `Demo`, `Gemini`, `Copilot`, `Ollama`, or `Connect AI` when unconfigured; clicking opens *Connect AI* on Web or *Select Language Model* in VS Code; compact icon/short pill on narrow screens).
   - Upgrade the canvas toast bar to support an optional inline action button — surfacing **1-click `Undo`** on destructive actions (deleting cards, clearing canvas, replacing canvas with a demo) and **1-click `Connect AI` / `Select Model`** when an AI action fails due to missing provider/key.
4. **7-Part Schematic Visual Guide (In-App + `docs/visual-guide.md`):**
   - Author 7 clean, editorial schematic diagrams covering the full Semantic Canvas mental model — rendered theme-adaptively inside the app (opened from the `?` Guide popover and empty canvas, zero `innerHTML`, 100% CSP-safe) and published as crisp standalone SVGs in `docs/assets/guide-01-card.svg` … `guide-07-agents.svg` inside `docs/visual-guide.md` (linked prominently from `README.md`).
5. **Modern Web Guidance Policy (`AGENTS.md`):** Consult `modern-web-guidance` before updating webview modals, popovers, forms, focus management, or CSS. Keep zero new runtime dependencies (Preact-only, CSP-safe, IME-safe `Enter` handlers).
6. **Demo GIF Policy (`AGENTS.md`):** Do **not** regenerate `assets/demos/*.gif` unless major visual layout changes warrant it; keep the crisp `v0.2.8` GIFs intact.

---

## 2. Workstream 1 — Daily-Use Ergonomics & Friction Fixes

### 2.1 Card Editor & Reader (`ReaderModal.tsx`) Reliability & Flow
- **Zero Lost Edits on Any Close Path ([ReaderModal.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/ReaderModal.tsx), [App.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/App.tsx), [useKeyboardShortcuts.ts](file:///home/micstn/workspace/semantic_canvas/src/webview/hooks/useKeyboardShortcuts.ts)):**
  - Fix `reader-close` (`×`) button where `onPointerDown={e => e.preventDefault()}` prevents blurring `reader-title-input` and can drop unsaved title edits.
  - Ensure **every** close path (`×` button, backdrop click, `Esc`, `Ctrl/Cmd+Enter`) commits any dirty `titleDraft` and triggers `onPartTextBlur(card.id)` cleanly when prose changed.
- **Editor Keyboard Ergonomics:**
  - Add missing `Ctrl/Cmd+Enter` save-and-close handler to the **Split** mode `<textarea>` (matching Write mode).
  - Add standard `Ctrl/Cmd+B` (Bold) and `Ctrl/Cmd+I` (Italic) keyboard shortcuts inside the editor `<textarea>` (wired directly to the existing `handleFormat` helper).
  - Allow double-clicking the **Preview** prose area (when editable) to jump straight into **Write** mode, with a subtle `Edit` hint mirroring click-to-edit on the canvas.

### 2.2 Consistent Modal, Popover & Keyboard Behavior
- **`Esc` Cascade & Light-Dismiss Parity:**
  - Add `importSourceOpen` to the `Esc` close cascade in [useKeyboardShortcuts.ts](file:///home/micstn/workspace/semantic_canvas/src/webview/hooks/useKeyboardShortcuts.ts) and add modal-open guards (`importSourceOpen`, `aboutOpen`, `demoSheetOpen`, `quadrantSheetOpen`, `customAxisOpen`) to the global `onPaste` handler.
  - Enable consistent backdrop click-to-dismiss on [ImportSheet.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/ImportSheet.tsx), [ExportSheet.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/ExportSheet.tsx), and the `ClearConfirm` dialog in [App.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/App.tsx) (matching `AboutModal`, `DemoSheet`, `QuadrantSheet`, `CustomAxisSheet`, `ReaderModal`, and `ImportSourceModal`).
- **IME & Inline Editing Safety:**
  - [ActionPalette.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/ActionPalette.tsx): add IME composition guard (`if (e.isComposing || e.keyCode === 229) return;`) on `Enter`, and scroll the active option into view (`scrollIntoView({ block: 'nearest' })`) when navigating with `ArrowUp`/`ArrowDown`.
  - [CardView.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/CardView.tsx): add IME guard on summary `Ctrl/Cmd+Enter` and make `Escape` cancel summary editing cleanly (mirroring `titleCancelledRef`) instead of committing via blur.
  - [GoalPopover.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/GoalPopover.tsx): add IME guard on `Ctrl/Cmd+Enter` and auto-focus the textarea on open.
- **Zoom Shortcuts & Initial Focus:**
  - Add `+`/`=` (zoom in) and `-` (zoom out) keyboard shortcuts in [useKeyboardShortcuts.ts](file:///home/micstn/workspace/semantic_canvas/src/webview/hooks/useKeyboardShortcuts.ts) alongside `F`/`0` (Fit all).
  - Ensure dialogs (`MergeSheet`, `QuadrantSheet`, `CustomAxisSheet`, `ExportSheet`, `ClearConfirm`, `GoalPopover`) place initial focus sensibly when opened.

### 2.3 Platform-Aware Shortcuts & Host-Aware Copy
- **OS-Aware Shortcut Labels ([shortcuts.ts](file:///home/micstn/workspace/semantic_canvas/src/webview/shortcuts.ts)):**
  - Add a tiny platform helper (`IS_MAC`, `MOD_KEY` = `'⌘'` on macOS / `'Ctrl'` elsewhere, `fmtMod('K')` → `⌘K` or `Ctrl+K`) and use it consistently across `CANVAS_SHORTCUTS`, toolbar tooltips, `ReaderModal`, `CardView`, `DemoSheet`, `ActionPalette`, and toasts.
- **Fix Web vs. VS Code Copy Mismatches:**
  - `ClearConfirm` ([App.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/App.tsx)): replace hardcoded *"VS Code undo (Ctrl+Z)"* with host-aware wording (*"You can still restore everything with Undo (`⌘Z` / `Ctrl+Z`)."*).
  - [ExportSheet.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/ExportSheet.tsx): fix literal backticks (`` `.md` `` → `<code>.md</code>`) and adapt the primary button/subtitle for Web (*"Preview Markdown"* / *"open in a preview or save directly to a `.md` file"*) vs. VS Code (*"Open in Editor Tab"*).
  - `formatLlmError()` ([canvasHelpers.ts](file:///home/micstn/workspace/semantic_canvas/src/webview/canvasHelpers.ts)): accept `hostKind` so Web users get Web-relevant guidance (*"Connect a free Google Gemini key, another API key, local Ollama, or switch to Demo mode."*) instead of VS Code command names or GitHub Copilot sign-in prompts.
  - Fix hardcoded `% 5` tip modulo in [App.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/App.tsx) to use `EDIT_TIPS.length`, and update `EDIT_TIPS` to reflect `Card` terminology, click-to-edit Markdown, and double-clicking empty canvas.

---

## 3. Workstream 2 — Clearer Mental Model, Terminology & Onboarding

### 3.1 Consistent `Card` Vocabulary Audit
Sweep all webview, web shell, and host UI strings so `Card` / `Cards` is used uniformly:
- **Files to align:** `TopToolbar.tsx`, `CardView.tsx`, `ReaderModal.tsx`, `SelectionBar.tsx`, `MergeSheet.tsx`, `PreviewDrawer.tsx`, `ThreadDrawer.tsx`, `ImportSheet.tsx`, `ImportSourceModal.tsx`, `ExportSheet.tsx`, `GoalPopover.tsx`, `ArrangeBar.tsx`, `ViewTabsBar.tsx`, `HelpPopover.tsx`, `AboutModal.tsx`, `DemoSheet.tsx`, `BoardsModal.tsx`, `App.tsx`, `useKeyboardShortcuts.ts`, `canvasHelpers.ts`, `shortcuts.ts`, `demos.ts` (trySteps), and `package.json`.
- Replace `"Comfortable Reader"` with **`Card Editor & Reader`** (or **`Open Card Editor`** in compact actions/tooltips) so users immediately discover they can write, format, and preview Markdown there.

### 3.2 Slim `#org` Menu → Clear `Edit` vs. `Arrange` Split
- In [TopToolbar.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/TopToolbar.tsx):
  - Rename `#org` tooltip/label to **Discover & Tidy**.
  - Keep discovery & cleanup items: **Suggest merges**, **Contradiction scan**, **Resolve overlaps**, and conditional **Undo arrangement**.
  - Replace the 5 duplicated layout buttons with a single clear footer item: **Arrange layouts, axes & 2D quadrants →** (calls `onEnterArrange()`), making the mental model unmistakable.
  - Keep all quick layouts accessible via `ActionPalette` (`Ctrl/Cmd+K`) as well, routing into Arrange Mode or applying cleanly.

### 3.3 Subtle Toolbar AI Engine Pill & Interactive Toasts
- **Clickable AI Engine Pill ([TopToolbar.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/TopToolbar.tsx), [canvas.css](file:///home/micstn/workspace/semantic_canvas/src/webview/canvas.css)):**
  - Display a compact, understated status button in the top bar (editable sessions only):
    - When configured with a live model: subtle dot + concise provider/mode label (e.g., `Copilot`, `Gemini`, `OpenAI`, `Claude`, `OpenRouter`, `Ollama`) with full model name in `title` tooltip.
    - When in Demo mode: calm muted pill `Demo AI` (tooltip: *"Using offline Demo AI — click to connect a live model"*).
    - When no model is available: subtle amber warning pill `Connect AI` (replacing/complementing the tiny `!` dot hidden on `⋯`).
  - Clicking opens *Connect AI* on Web (`onConfigureProvider`) or *Select Language Model* in VS Code (`onPickModel`).
  - On narrow/mobile viewports (`<= 760px`), condense gracefully so the toolbar stays single-row and overlap-free.
- **Interactive Toast Actions ([App.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/App.tsx), [canvas.css](file:///home/micstn/workspace/semantic_canvas/src/webview/canvas.css)):**
  - Extend `toast(message, action?)` to accept an optional `{ label: string; onClick: () => void }` action button (with slightly longer linger time when actionable).
  - Attach **`Undo`** action to destructive toasts: card deletion, clearing the entire canvas, and replacing an existing canvas with a starter demo.
  - Attach **`Connect AI`** (Web) / **`Select model`** (VS Code) action when an LLM request fails with `no_model`, `NotFound`, or `NoPermissions`.

### 3.4 In-App `?` Guide, Visual Guide Modal & Empty State Sync
- Update [HelpPopover.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/components/HelpPopover.tsx):
  - Fix stale capability descriptions (remove *"Top-right AI bar"*, *"Command Palette"*, mixed `note`/`card` wording).
  - Default to the **Capabilities** tab on coarse touch devices (`(pointer: coarse)`) while keeping **Shortcuts** default on desktop.
  - Add a compact **Mouse / Trackpad / Touch Gestures** sub-section so panning, pinch-to-zoom, drag-to-merge, and `Shift+Drag` are crystal clear.
  - Add a prominent **`Visual Guide`** button in the `?` Guide footer (and a subtle **`How it works (Visual Guide)`** link on the empty canvas hero) that opens the interactive in-app **Visual Guide** modal (`VisualGuideModal.tsx`) so users in VS Code and on `semcanvas.com` can scan all 7 schematic diagrams without leaving their board.
  - Link cleanly to the full online docs (`docs/visual-guide.md` / `docs/getting-started.md`).
- **In-App Visual Guide (`VisualGuideModal.tsx`):**
  - Clean, scrollable/stepped modal (`role="dialog"`, `aria-modal="true"`, `Esc` + backdrop close, responsive on mobile `390×844`) displaying all 7 theme-aware Preact `<svg>` schematic diagrams (styled with live canvas CSS tokens `--card`, `--ink`, `--mute`, `--line`, `--acc` so they harmonize with all 6 themes) alongside crisp 2–3 sentence explanations and quick try-it hints.
- Polish empty-canvas hero copy in [App.tsx](file:///home/micstn/workspace/semantic_canvas/src/webview/App.tsx) so Web and VS Code share consistent `Card` vocabulary and calm scannability.

---

## 4. Workstream 3 — Visual Guide & Comprehensive Documentation

### 4.1 7-Part Schematic Visual Guide (`docs/visual-guide.md` + `docs/assets/guide-*.svg`)
Handcrafted, crisp editorial schematic diagrams (light-editorial backdrop so they stay clear on both GitHub Light and GitHub Dark modes) covering every core concept in ~60 seconds:
1. **`01 — Anatomy of a Card`** (`guide-01-card.svg`): What a card can hold (from a single-line checklist task up to a long document with AI summary), annotated schematic of every region — left color accent bar, drag handle & title, action bar (`Lenses`, `Unfold`, `Ask`, `More`), Card Editor & Reader button, summary, click-to-edit Markdown body with interactive checkboxes, and In-Place Lens carousel.
2. **`02 — Unfolding: One Card into Many`** (`guide-02-unfold.svg`): Schematic of 1 card opening **Unfold** (`Parts`, `Logic`, `Concepts`, `Examples`, `Stress-Test`) → unchecked-by-default **Preview & Pick** drawer → linked sibling cards in a **draggable cluster tray** (with `Make group` & `Fold`).
3. **`03 — Merging, Linking & Grouping: Many into One (or Connected)`** (`guide-03-merge.svg`): Schematic of dragging one card onto another (or `Shift+Drag`) into semantic merge (`Synthesize`, `Compare`, `Resolve`, `Bridge`), **Groups** (drag into group + `Distill Group`), and zero-LLM **Manual Links** — highlighting that every step is **non-destructive & reversible** (`Unmerge`, `Expand group`, `Undo`).
4. **`04 — The Zoomable Canvas & Optical Semantic Zoom`** (`guide-04-canvas-zoom.svg`): Schematic showing free spatial card movement and the 3 automatic AI-generated zoom tiers (**Abstract** titles & collapsed group nodes `< 0.7x` ↔ **Summary** sentences `0.7x–1.5x` ↔ **Detail** full editable Markdown `>= 1.5x`), plus compact callouts for **Canvas Goal (`Goal…`)** grounding context and **Spotlight (`/`)** instant/AI search.
5. **`05 — Arrange Mode, AI Scoring & Saved Spatial Views`** (`guide-05-arrange.svg`): Schematic of **Arrange Mode** scoring cards automatically onto a clean **2D Quadrant grid** (`Effort × Impact`), 1D axes, themes, and semantic color accents — plus **Saved View tabs** (`Concept Map` | `Effort × Impact`) illustrating that positions & axes change per view while card text stays shared.
6. **`06 — Imports, Exports & `.semcanvas` Format`** (`guide-06-io-format.svg`): Input → Board → Output pipeline showing everything coming in (Markdown checklists/lists, articles, `.md`/`.txt`/`.html` files, URLs, clipboard paste, VS Code selection) → **100% local `.semcanvas` v2 JSON** (human- & Git-friendly, browser PWA or workspace file) → everything coming out (Synthesized Markdown specs/briefs, Interactive Single-File HTML, `?src=` share links).
7. **`07 — Two-Way Collaboration with AI Agents`** (`guide-07-agents.svg`): Schematic of the human ↔ AI co-editing loop on the *exact same* Git-versioned `.semcanvas` file: human zooms, groups, and debates visually while Copilot, Claude Code, Cursor, or Antigravity inspect, create, edit, and validate via native VS Code LM tools or the `semcanvas` CLI with live sync and undo.

### 4.2 User Documentation Suite under `docs/`
Create 5 companion task-oriented, plain-language guides alongside `docs/visual-guide.md`:
1. **`docs/getting-started.md`** — 2-minute quickstart comparing **Web (`semcanvas.com` / installable PWA)** vs. **VS Code / Cursor / Open VSX**, optical semantic zoom tiers, creating/importing cards, and choosing an AI engine.
2. **`docs/workflows.md`** — Task-oriented recipes & deeper walkthroughs for Lenses, Unfold & Trays, Arrange Mode & Saved Views, Ask & Debate, and Sharing (Interactive HTML & `?src=`).
3. **`docs/ai-providers.md`** — Clear setup & troubleshooting for:
   - VS Code + GitHub Copilot (zero API keys)
   - Google Gemini free tier (Google AI Studio)
   - OpenAI, Anthropic, OpenRouter (including PKCE sign-in & `openrouter/free`)
   - Local Ollama & LM Studio (including `OLLAMA_ORIGINS=https://semcanvas.com` CORS setup)
   - Offline Demo Mode & privacy/key storage guarantees
4. **`docs/agents-and-cli.md`** — Human + AI agent co-editing guide:
   - Native VS Code Language Model Tools (`#semcanvasRead`, `#semcanvasCreate`, `#semcanvasEdit`, `#semcanvasExport`)
   - Zero-dependency `semcanvas` CLI harness reference & examples
   - Installing `SKILL.md` for Copilot / Antigravity / Claude Code / Cursor / Codex
   - Schema v2 overview & Git hygiene
5. **`docs/shortcuts.md`** — Complete keyboard (macOS & Windows/Linux), mouse, trackpad, and touch gesture reference, synced 1:1 with `shortcuts.ts` and the in-app `?` Guide.

### 4.3 Refresh Root Docs, CLI Help & Extension Metadata
- **[README.md](file:///home/micstn/workspace/semantic_canvas/README.md):**
  - Add a clean **"Quickstart & Documentation"** navigation block near the top spotlighting **`Visual Guide`** first alongside the 5 companion `docs/*.md` guides.
  - Align terminology to `Card` / `Cards` and `Card Editor & Reader`, and keep the 3 GIFs and feature sections crisp without wall-of-text duplication.
- **[DEVELOPMENT.md](file:///home/micstn/workspace/semantic_canvas/DEVELOPMENT.md):**
  - Bring fully up to date: remove `0.2.2` version hardcoding, replace outdated gear icon `⚙` and 2-demo references, document `npm run build:web`, `npm run test:web`, CLI harness usage, local PWA testing, and the `v0.2.9` reinstall command.
- **[src/cli/semcanvas.ts](file:///home/micstn/workspace/semantic_canvas/src/cli/semcanvas.ts), [skills/semantic-canvas/SKILL.md](file:///home/micstn/workspace/semantic_canvas/skills/semantic-canvas/SKILL.md), & [package.json](file:///home/micstn/workspace/semantic_canvas/package.json):**
  - Update CLI fallback version (`0.2.4` → `0.2.9`) and polish `--help` output to match `docs/agents-and-cli.md`.
  - Audit `package.json` command titles, setting descriptions, and `languageModelTools` descriptions for consistent `Card` terminology and plain-language clarity.

---

## 5. Workstream 4 — Accessibility, Regression Tests & Release Checklist

1. **Accessibility & Visual Polish:**
   - Ensure every modal dialog has `role="dialog"`, `aria-modal="true"`, and a clear `aria-label` / `aria-labelledby`.
   - Verify `:focus-visible` outlines and mobile toolbar fit (`390×844`) with the new AI engine pill and interactive toast actions (Ubuntu DejaVu font tolerance per `AGENTS.md`).
2. **Test Updates & New Regressions (`npm test`):**
   - Unit tests: platform shortcut formatting helper, `formatLlmError` host-aware messages, and any updated parser/helper utilities.
   - Playwright Webview & Web E2E tests:
     - `ReaderModal`: title edits saved when clicking `×`, backdrop, or pressing `Esc`; `Ctrl/Cmd+Enter` works in Split mode; `Ctrl/Cmd+B`/`I` formats selection; double-click Preview enters Write mode.
     - `Esc` closes `ImportSourceModal`; backdrop click dismisses `ImportSheet`, `ExportSheet`, and `ClearConfirm`.
     - `CardView`: `Esc` cancels inline summary editing without saving.
     - `#org` menu shows Discover & Tidy + Arrange Mode entry (updating existing tests that previously clicked layouts inside `#orgm`).
     - Toolbar AI status pill displays current provider/Demo mode and opens the right picker on click; destructive toast renders clickable `Undo` button and restores deleted cards.
     - In-app **Visual Guide** modal opens from `?` Guide and empty canvas, renders all 7 schematic SVG diagrams with zero console errors, fits mobile `390×844` without horizontal overflow, and closes via `Esc`, `×`, or backdrop click.
     - `+`/`-` keyboard shortcuts zoom in/out.
     - Mobile `390×844` toolbar & toast fit with zero horizontal overflow or button overlap.
3. **Version Finish (`AGENTS.md` Checklist):**
   - Bump `package.json` and `package-lock.json` to `0.2.9`, update `CHANGELOG.md`.
   - Run full `npm test` (esbuild + `tsc --noEmit` + unit + host + Playwright webview + Playwright web).
   - Run `npm run package`, uninstall existing local extension (`code --uninstall-extension micstn.semantic-canvas`), and install `semantic-canvas-0.2.9.vsix --force`.
