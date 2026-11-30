# Semantic Canvas

**A zoomable optical canvas for prose, tasks, and Markdown in VS Code - where AI helps you abstract, merge, reframe, debate, arrange, and synthesize your ideas.**

Semantic Canvas turns `.semcanvas` files into a spatial thinking workspace directly inside Visual Studio Code. Zoom out to scan concepts, zoom in to read and edit full prose, combine or debate ideas non-destructively, prioritize tasks on 2D quadrants with color accents, and synthesize your canvas back into a clean Markdown document.

---

## See It in Action

### 1. Welcome Orbit, Optical Semantic Zoom & In-Place Lenses
![Semantic Canvas welcome orbit, optical zoom between Abstract, Summary, and Detail tiers, and In-Place Lenses](assets/demos/optical-zoom-and-lenses.gif)
*Start on a calm, gently orbiting dot grid, jump cleanly between **Abstract**, **Summary**, and **Detail** tiers, and flip through grounded **In-Place Lenses** (`Curious 9-Year-Old`, `Skeptical Reviewer`, `Thoughtful Contrarian`, `Outside Reader`, plus 5 more) right on the card.*

### 2. Markdown List Import → 2D Quadrant & Saved Views
![Importing a Markdown task checklist as separate grouped cards, plotting on an Effort by Impact 2D Quadrant with semantic color accents, and saving as a persistent spatial view](assets/demos/list-import-and-quadrants.gif)
*Import any Markdown bullet list, numbered list, or task checklist as one note per item (auto-grouped by heading), preview a **2D Quadrant** (`Effort × Impact`) + **Color Accents** safely in **Arrange Mode**, and **Save as New View** so you can switch between your Concept Map and Quadrant anytime.*

### 3. Unfold, Draggable Cluster Trays & Ask / Debate
![Unfolding a note into Logic cards, dragging the entire unfolded cluster via its tray header, promoting it into a group, and debating in the Ask & Debate drawer to spawn a linked card](assets/demos/unfold-tray-and-debate.gif)
*Dissect an idea via **Unfold** (`Preview & Pick`), drag the whole unfolded cluster at once using its **tray header** (or click **Make group**), and challenge assumptions in **Ask & Debate** to spawn new insights straight onto the canvas.*

---

## Core Ideas

- **Optical Semantic Zoom** - Move smoothly between three levels of detail:
  - **Abstract** (`< 0.7x`): concept titles (double-click to edit inline), optional minimal SVG thumbnails, and color-coded semantic heatmaps; groups collapse into high-level overview nodes below `0.5x`.
  - **Summary** (`0.7x - 1.5x`): crisp one-sentence abstractions, theme/agreement/divergence chips, in-place Lens Carousel, and clickable sentence provenance.
  - **Detail** (`>= 1.5x`): full editable prose, text **Pull out** into linked cards, **Continue** writing assistance, and explicit **Done** editing controls.
- **Canvas Goal & Contextual AI** - Set an optional **Goal** in the top bar (persisted in `.semcanvas`) and let every AI operation automatically see a compact digest of your goal, current group, linked neighbors, and surrounding titles.
- **Ask, Debate & Continue** - Open an ephemeral **Ask & Debate** thread from any card (or multi-selection) to challenge assumptions, ask probing follow-ups, and spawn insights directly onto the canvas as linked cards - or click **Continue** on a half-finished note to extend your draft in place.
- **Comfortable Reader** - Click the book icon on any card to read or edit long prose, titles, and lens outputs in a distraction-free modal with an adjustable font-size stepper (`A-` / `A+`).
- **Non-Destructive Lineage** - Merges, unfolds, stress-tests, bridges, group distillations, and spatial arrangements are recorded in `history[]` inside `.semcanvas`. Reverse any step contextually (**Unmerge**, **Undo unfold**, **Expand group**, **Originals**, **Undo arrangement**), or flatten any card into a standalone **Clean note**.
- **Git-Diffable `.semcanvas` v2 Files** - Pretty 2-space JSON with integer `(x, y)` coordinates, sorted card IDs, zero viewport noise, and zero git diff when you cancel Arrange Mode.

---

## Features

### Capture, Starter Demos & Optical Import
- **Interactive Starter Demos (`Show demo...`)** - Load a built-in *Conceptual Problem* or *Task Backlog* workspace right from the empty canvas or the `?` Guide menu.
- **New Note (`N`)** - Drop a blank note on the canvas, write prose, and click **Done** (or `Ctrl+Enter`) to abstract it automatically.
- **Add Selection to Canvas** - Right-click selected prose in any VS Code editor to send it straight to the active canvas with a clickable source link.
- **Markdown List & Optical Import** - Import Markdown bullet lists, numbered lists, or task checklists (`- [ ]` / `- [x]`) as **one note per item** (auto-grouped by heading with Done / To Do tags), or import long articles, files, URLs, and clipboard text via **Distill Concepts**, **Outline Sections**, or **Single Note**.

### Semantic Operations
- **Group, Merge & Bridge** - Drag one note onto another (or `Shift+Drag` to multi-select) to **Synthesize**, **Compare**, **Resolve** a conflict, generate a **Bridge** note, or **Group** notes together.
- **In-Place Lens Carousel** - Reframe a single note or multi-selection through 9 domain-agnostic lenses (**Curious 9-Year-Old**, **Skeptical Reviewer**, **Thoughtful Contrarian**, **Outside Reader**, plus **Patient Teacher**, **Strict Editor**, **Seasoned Practitioner**, **Systems Thinker**, **Future Historian**, and custom prompts). Hover any lens to preview what it is best for, copy lens text directly, or **Save as note** into a linked card.
- **Ask & Debate Thread + Continue Writing** - Run a resizable, font-scaled multi-turn debate anchored to selected notes or the entire canvas, spawn replies onto the board as linked notes, or open `More -> Continue writing` to finish an in-progress draft in place (**Append / Replace / Dismiss**).
- **Unfold, Stress-Test & Draggable Cluster Trays** - Dissect a note by **Parts**, **Logic**, **Concepts**, **Examples**, or **Stress-Test** via an unchecked-by-default **Preview & Pick** drawer. Move all unfolded siblings together via their **draggable tray header**, promote them into a named group with **Make group**, or fold/expand the branch anytime.
- **Distill Group, Spotlight (`/`) & Contradiction Scan** - Collapse groups into attributed synthesis notes, filter notes locally in `< 10 ms` with `/` (`Shift+Enter` for AI semantic search), and scan for conflicting claims across the board.
- **Draggable & Renameable Groups, Cuttable Links, Hide Links (`L`) & Resizing** - Drag expanded group headers to move clusters together, double-click to rename, hover curved links to cut them, press `L` to hide/show links per view without deleting edges, and drag card right edges to resize (`220-640px`).

### Arrange Mode & Saved Spatial Views
Toggle **Edit | Arrange** in the top bar to explore layouts safely without mutating prose or dirtying `.semcanvas`:
- **Group by Theme**, **1D Semantic Axes** (`Abstract vs Concrete`, `Short-term vs Long-term`, or **Custom axis...**), and **2D Quadrants** (`Effort x Impact`, `Urgency x Importance`, `Certainty x Risk`, `Horizon x Leverage`, or custom X/Y axes).
- **Theme-Aware Semantic Color Accents** - Overlay color-coded semantic tags (`Risk level`, `Confidence`, `Semantic Role`, or custom criteria) harmonized for both dark and light VS Code themes.
- **Saved Spatial Views** - Click **Save as New View** to persist a 2D Quadrant, 1D Axis, or Theme layout alongside your Concept Map and edit notes directly inside it (views store positions, groups & axes while note text stays shared across views). **Discard** reverts with zero file diff; **Apply Layout** commits and is reversible via **Undo arrangement**.

### Export & Synthesis
- **Synthesize to Markdown** - Turn the whole canvas or a selection into a **Structured Document**, **Software Specification**, **Executive Brief**, or **Custom** Markdown doc - opening in a new editor tab or saving directly to a `.md` file.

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
| `semanticCanvas.modelFamily` | `""` | Primary reasoning model family (e.g., `claude-sonnet`, `gpt-4o`, or `demo` for built-in offline mode). Empty automatically picks the strongest available model per tier (preferring GitHub Copilot). |
| `semanticCanvas.fastModelFamily` | `""` | Optional lighter model family for quick abstractions, clustering, scoring, accents, and spotlight. Falls back to `modelFamily`. |
| `semanticCanvas.maxImportBytes` | `3000000` | Maximum byte size for imported files or web pages. |
| `semanticCanvas.maxConcurrentRequests` | `2` | Maximum concurrent language model requests (`1-8`). |
| `semanticCanvas.lensPresets` | 9 presets | Customizable list of `{ id, label, prompt, bestFor }` analytical lenses. |

### Offline / Demo Mode
No Copilot subscription? Run **Semantic Canvas: Select Language Model** and pick **Demo / Offline Mock** (or set `"semanticCanvas.modelFamily": "demo"`). Every feature works deterministically offline.

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Ctrl+K` / `Cmd+K` | Open context-aware Canvas Action Palette |
| `Drag onto note` | Combine two notes: Synthesize, Compare, Resolve, or Group |
| `Shift + Drag` | Marquee multi-select notes (Group, Ask, Lenses, Bridge, Synthesize) |
| `N` | Create a new note |
| `/` | Open Spotlight (instant local filter; `Shift+Enter` for AI semantic search) |
| `Arrow` / `hjkl` | Move spatial focus to the nearest note |
| `Tab` / `Shift+Tab` | Cycle in-place Lenses on the selected note |
| `Enter` / `Shift+Enter` | Edit selected note inline / open Comfortable Reader |
| `L` | Hide or show all links & bridges in the current view |
| `M` | Toggle collapsible Semantic Minimap |
| `F` or `0` | Fit all visible notes in view |
| `Double-click` | Edit note title, summary, group label, or view tab inline |
| `?` | Open Guide & Shortcuts popover |
| `Ctrl+S` / `Cmd+S` | Save `.semcanvas` file |
| `Delete` / `Esc` | Delete selected notes / close dialog or exit editing |

---

## Privacy & Security

- All LLM requests go strictly through VS Code's official `vscode.lm` API (or the local in-process Demo provider). Semantic Canvas never stores API keys or sends data to third-party servers.
- Webview HTML enforces a strict Content Security Policy (`default-src 'none'`, nonce-gated scripts, no `eval`).
- Generated SVG thumbnails are strictly sanitized before rendering.
- All user notes and canvas context are wrapped in passive XML data tags to mitigate prompt injection.

---

## License

Licensed under the **PolyForm Shield License 1.0.0** (see `LICENSE`). Semantic Canvas is free and source-available for personal, academic, and workplace use, while prohibiting reuse of the code to build a competing commercial product or service.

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
