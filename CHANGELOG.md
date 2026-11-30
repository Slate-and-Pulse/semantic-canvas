# Changelog

All notable changes to **Semantic Canvas** are documented in this file.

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
