# Changelog

All notable changes to **Semantic Canvas** are documented in this file.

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
