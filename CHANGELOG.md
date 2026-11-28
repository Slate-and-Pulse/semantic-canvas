# Changelog

All notable changes to **Semantic Canvas** are documented in this file.

## [0.2.0] - 2026-11-28

Complete v2.1 architecture rewrite and optical UX upgrade.

### Added
- **Schema v2 (`.semcanvas`)**: Git-diffable canonical JSON (`schemaVersion: 2`), integer coordinates, sorted card IDs, persisted `branchCollapsed`, and non-destructive `history[]` snapshots with automatic dangling-edge cleanup.
- **Preact + TypeScript Modular Webview**: Replaced the monolithic inline-script prototype with typed Preact components bundled via `esbuild`, plus a central host-side `vscode.lm` request queue with concurrency limiting, cancellation, and built-in **Demo / Offline Mock** mode (`modelFamily: "demo"`).
- **Optical Canvas Hygiene**:
  - Subtle radial dot-grid background and quiet edge-to-edge cubic Bézier connectors (hover & click to cut, or **Unlink** per card).
  - Prominent **Edit | Arrange** top-bar mode switch, standalone **Clear** button with confirmation, **Save** (`Ctrl+S`), **Export** menu, compact bottom-right zoom pill, transparent optical-blue logo, and **About Semantic Canvas** modal.
  - Explicit **Done** button while editing notes/summaries, right-edge card width resizing (`220–640px`), and **Clean note** action to flatten derived/merged cards without history or links.
  - **Comfortable Reader** modal with `A−` / `A+` font-size stepper and one-click copy.
- **Optical Import Sheet**: Choose between **Distill Concepts** (4–8 conceptual cards), **Outline Sections** (consolidated reading-order grid with zero spiderweb lines), or **Single Card** when importing long articles or Markdown files.
- **In-Place Lens Carousel & Multi-Card Lenses**: Reframe single or multi-selected cards through configurable presets (**Why?**, **Reverse**, **Skeptical Reviewer**, **Non-Technical Reader**, plus **+ More** and custom prompts), with selectable prose, copy button, and **Pull out** to standalone cards.
- **Preview & Pick Unfold / Stress-Test**: Unchecked-by-default preview drawer, aligned vertical sibling columns with subtle sibling trays, collapsible branches, and **Dismiss all**.
- **Semantic Discovery & Synthesis**:
  - **Bridge** (2 selected cards → midpoint bridge card + labeled dashed curves).
  - **Distill Group → Card** (reversible via **Expand group**).
  - **Semantic Spotlight (`/`)** (hybrid instant local filter + `Enter` semantic search).
  - **Contradiction Scan** (detect conflicting claims across cards and jump directly to a pre-filled **Resolve** merge sheet).
  - **Synthesize to Markdown** (open in a new editor tab or save directly to a `.md` file).
- **Lean Arrange Mode (Phase 4)**:
  - **2D Quadrants** (`Effort × Impact`, `Urgency × Importance`, `Certainty × Risk`, `Horizon × Leverage`, or custom X/Y axes) with SVG crosshair frame and axis labels.
  - **Theme-Aware Semantic Color Accents** (`Risk level`, `Confidence`, `Semantic Role`, or custom criteria) overlayable on top of any layout, harmonized for dark and light VS Code themes.
  - Session-cached on-demand scoring with **zero-diff Cancel** and **undoable Apply Layout** (reverting positions, groups, and `card.attributes`).
- **Performance & Test Coverage**:
  - Eliminated pan/zoom DOM layout thrashing in `CardView` and memoized per-card group/link/history lookups for smooth 60+ card canvases.
  - Automated unit tests, host integration tests, and headless Chromium Playwright webview tests.

## [0.1.0] - Historical Baseline

- Initial VS Code custom editor prototype for `.semcanvas` v1 canvases with zoomable cards, basic merge/unfold/organize, and single-file inline webview script (preserved in `source_materials/`).
