# Semantic Canvas

**A zoomable optical canvas for prose and Markdown in VS Code, where language models abstract, merge, reframe, arrange, and crystallize your ideas.**

Semantic Canvas turns `.semcanvas` files into a spatial thinking workspace directly inside Visual Studio Code. Zoom out to scan concepts, zoom in to read and edit full prose, combine ideas non-destructively, test them from opposing perspectives, arrange them along semantic axes or 2D quadrants, and synthesize your canvas back into a clean Markdown document.

---

## Core Ideas

- **Optical Semantic Zoom** — Move smoothly between three levels of detail:
  - **Abstract** (`< 0.7×`): concept titles, optional minimal SVG thumbnails, and color-coded semantic heatmaps; groups collapse into high-level overview nodes below `0.5×`.
  - **Summary** (`0.7× – 1.5×`): crisp one-sentence abstractions, theme/agreement/divergence chips, in-place Lens Carousel, and clickable sentence provenance.
  - **Detail** (`≥ 1.5×`): full editable prose, text **Pull out** into linked cards, and explicit **Done** editing controls.
- **Comfortable Reader** — Click the book icon on any card to read or edit long prose and lens outputs in a distraction-free modal with an adjustable font-size stepper (`A−` / `A+`).
- **Non-Destructive Lineage** — Merges, unfolds, stress-tests, bridges, group distillations, and spatial arrangements are recorded in `history[]` inside `.semcanvas`. Every operation can be reversed contextually (**Unmerge**, **Undo unfold**, **Expand group**, **Originals**, **Undo arrangement**), or flattened into a standalone **Clean note** whenever you want a fresh card without history.
- **Git-Diffable `.semcanvas` v2 Files** — Pretty 2-space JSON with integer `(x, y)` coordinates, sorted card IDs, zero viewport noise, and zero git diff when you cancel Arrange Mode.

---

## Features

### Capture & Optical Import
- **New Note (`N`)** — Drop a blank card on the canvas, write prose, and click **Done** (or `Ctrl+Enter`) to abstract it automatically.
- **Add Selection to Canvas** — Right-click selected prose in any VS Code editor to send it straight to the active canvas with a clickable source link.
- **Optical Import** — Import Markdown, plain text, HTML files, web URLs, the active editor, or clipboard via the **Import Sheet**:
  - **Distill Concepts** (recommended for long articles): summarizes the whole document into 4–8 high-signal concept cards inside an import group.
  - **Outline Sections**: consolidates long multi-heading articles into a tidy, selectable reading-order grid with lazy on-demand abstraction.
  - **Single Card**: imports the entire document into one card so you can explore it with Lenses and Unfold.

### Semantic Operations
- **Merge (Synthesize / Compare / Resolve)** — Drag one card onto another (or select 2 cards) to synthesize a new insight, compare agreements vs. divergences, or resolve a conflict—with sentence-level attribution back to source parts and an optional steer prompt.
- **In-Place Lens Carousel** — Reframe a single card or multi-selection through universal presets (**Why?**, **Reverse**, **Skeptical Reviewer**, **Non-Technical Reader**, plus **+ More** presets and custom prompts) without cluttering the canvas. Copy lens text directly or **Pull out** a lens view into a standalone linked card.
- **Unfold & Stress-Test** — Dissect a card by **Parts**, **Logic**, **Concepts**, **Examples**, or **Stress-Test** via an unchecked-by-default **Preview & Pick** drawer. Placed siblings align cleanly in a vertical column with a subtle sibling tray, collapsible branches, and **Dismiss all**.
- **Bridge (2 Selected Cards)** — Discover the missing prerequisite, causal link, or shared assumption between two cards and place it at their midpoint with labeled dashed Bézier connectors.
- **Distill Group → Card** — Collapse a theme or import group into a single attributed concept card (reversible via **Expand group**).
- **Semantic Spotlight (`/`)** — Instant local text filtering as you type; press `Enter` to run an LLM semantic search across the canvas, dimming non-matches and showing match rationales.
- **Contradiction Scan** — Scan the canvas for substantive tensions between cards and jump straight into a pre-filled **Resolve** merge sheet.
- **Cuttable Bézier Links & Card Resizing** — Hover any curved link to cut it (or click **Unlink** on a card), remove cards from groups with one click, and drag the right edge of any card to resize its width (`220–640px`).

### Arrange Mode (Preview-First Spatial Layouts)
Toggle **Edit | Arrange** in the top bar to explore spatial layouts without mutating your prose or dirtying your `.semcanvas` file:
- **Group by Theme** — Cluster related cards into theme groups.
- **1D Semantic Axes** — `Abstract ↔ Concrete`, `Cause ↔ Effect`, or any **Custom axis…**
- **2D Quadrants** — Map cards across two independent axes (`Effort × Impact`, `Urgency × Importance`, `Certainty × Risk`, `Horizon × Leverage`, or custom X/Y axes) with crisp crosshair dividers and axis labels.
- **Theme-Aware Semantic Color Accents** — Overlay color-coded semantic tags (`Risk level`, `Confidence`, `Semantic Role`, or any custom criterion) on top of any layout. Harmonized for both dark and light VS Code themes.
- **Zero-Diff Cancel & Undoable Apply** — Experiment freely: **Cancel** restores prior positions, groups, and color accents with zero file edits. Click **Apply Layout** to commit and persist to `.semcanvas` (reversible via **Undo arrangement**).

### Export & Synthesis
- **Synthesize to Markdown** — Crystallize the whole canvas or a multi-card selection into a Structured Document, Executive Brief, Technical RFC / Spec, or Essay—opening in a new VS Code Markdown tab or saving directly to a `.md` file.
- **Copy as Markdown** & **Export `.semcanvas` copy** — Quick deterministic export and backup.

---

## Commands

| Command | Description |
| --- | --- |
| `Semantic Canvas: New Canvas` | Create and open a new `.semcanvas` file |
| `Semantic Canvas: Add Selection to Canvas` | Send selected editor text to the active canvas |
| `Semantic Canvas: Import File as Sections` | Import a Markdown, HTML, or text file |
| `Semantic Canvas: Import Web Page or Article from URL` | Fetch and import an article from an HTTP(S) URL |
| `Semantic Canvas: Synthesize Canvas to Markdown` | Open the Markdown synthesis dialog |
| `Semantic Canvas: Select Language Model` | Choose a VS Code Language Model or built-in **Demo** mode |

---

## Configuration

| Setting | Default | Description |
| --- | --- | --- |
| `semanticCanvas.modelFamily` | `""` | Primary reasoning model family (e.g., `gpt-4o`, `claude-sonnet`, or `demo` for built-in offline mode). Empty auto-picks the first available model (preferring GitHub Copilot). |
| `semanticCanvas.fastModelFamily` | `""` | Optional lighter model family for quick abstractions, clustering, scoring, accents, and spotlight. Falls back to `modelFamily`. |
| `semanticCanvas.maxImportBytes` | `3000000` | Maximum byte size for imported files or web pages. |
| `semanticCanvas.maxConcurrentRequests` | `2` | Maximum concurrent language model requests (`1–8`). |
| `semanticCanvas.lensPresets` | 9 presets | Customizable list of `{ id, label, prompt, bestFor }` analytical lenses. |

### Offline / Demo Mode
No Copilot subscription? Run **Semantic Canvas: Select Language Model** and pick **Demo / Offline Mock** (or set `"semanticCanvas.modelFamily": "demo"`). Every feature works deterministically offline for walkthroughs, testing, and exploration.

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `N` | New note card |
| `F` or `0` | Fit all visible cards in view |
| `/` | Open Semantic Spotlight search |
| `Shift + Drag` | Marquee multi-select cards |
| `Ctrl+S` / `Cmd+S` | Save `.semcanvas` file |
| `Ctrl+Enter` / `Cmd+Enter` | Finish editing note or summary |
| `Delete` / `Backspace` | Delete selected cards (in Edit Mode) |
| `Esc` | Close active modal/drawer, clear selection, or exit Arrange Mode |

---

## Privacy & Security

- All LLM requests go strictly through VS Code's official `vscode.lm` API (or the local in-process Demo provider). Semantic Canvas never stores API keys or transmits data to third-party servers.
- Webview HTML enforces a strict Content Security Policy (`default-src 'none'`, nonce-gated scripts, no `eval`).
- Generated SVG thumbnails are strictly sanitized before rendering.
- All user content passed to models is wrapped in XML data boundaries to mitigate prompt injection.

---

## Development & Testing

See `DEVELOPMENT.md` in the repository root for the full local build, `F5` debug, and `.vsix` reinstall workflow.

```bash
npm install
npm run build        # Bundle extension host + Preact webview via esbuild
npm run typecheck    # Strict TypeScript check (tsc --noEmit)
npm test             # Build + typecheck + unit + host + Playwright webview suite
npm run package      # Build a distributable .vsix package
```
