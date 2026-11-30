# Semantic Canvas

**A spatial thinking canvas inside VS Code — where notes zoom cleanly between high-level concepts and full prose.**

Linear documents force a bad trade-off: write in prose and you lose sight of the overall structure; outline in bullets and you lose nuance. Whiteboards give you space, but trap your thinking in sticky notes cut off from your editor, your Markdown, and Git.

**Semantic Canvas** turns `.semcanvas` files into a zoomable workspace inside VS Code. Zoom out to scan the shape of an argument as crisp concepts; zoom in to write and edit full prose. Import messy Markdown lists or articles, challenge ideas in place with grounded lenses, unfold and debate assumptions, organize the same notes on 2D quadrants and Saved Views, and synthesize the canvas back into a clean Markdown doc — all saved as plain, git-diffable JSON.

---

## See It in Action

### 1. Optical Semantic Zoom & In-Place Lenses
![Optical semantic zoom transitioning between Abstract, Summary, and Detail tiers, followed by cycling through grounded In-Place Lenses directly on a note card](assets/demos/optical-zoom-and-lenses.gif)
*Zoom seamlessly between **Abstract** titles, one-sentence **Summary** cards, and full editable **Detail** prose — then flip through 9 grounded **In-Place Lenses** (`Curious 9-Year-Old`, `Skeptical Reviewer`, `Thoughtful Contrarian`, `Outside Reader`, and more) right on the card to pressure-test an idea without leaving your canvas.*

### 2. Markdown Lists to 2D Quadrants & Saved Views
![Importing a Markdown task checklist into grouped spatial cards, plotting them on an Effort by Impact 2D Quadrant with color accents in Arrange Mode, and saving a persistent Saved View](assets/demos/list-import-and-quadrants.gif)
*Drop in any Markdown checklist or bullet list to turn items into heading-grouped cards, plot an **Effort × Impact** **2D Quadrant** with **Color Accents** in **Arrange Mode** without touching your prose, and **Save as New View** to switch between your Concept Map and Quadrant anytime.*

### 3. Unfold Clusters, Multi-Select Move & Ask / Debate
![Unfolding a note into selectable Logic cards, moving the unfolded cluster together via its tray header, multi-selecting with Shift to move notes together, and debating assumptions in Ask & Debate](assets/demos/unfold-tray-and-debate.gif)
*Break an idea open with **Unfold** (`Preview & Pick`) to keep only the sharpest threads, move the whole unfolded cluster together via its tray header (or hold **Shift** to multi-select and drag any notes together), and challenge assumptions in **Ask & Debate** — spawning the best counterpoints straight onto the canvas as linked cards.*

---

## Why Semantic Canvas?

- **Zoom changes fidelity, not just font size** — Move smoothly across three semantic levels on the same board: **Abstract** (`< 0.7x`) for concept titles and overview clusters, **Summary** (`0.7x–1.5x`) for one-sentence takeaways and in-place lenses, and **Detail** (`>= 1.5x`) for full editable prose. You never have to leave your outline to write, or leave your prose to see the whole map.
- **Spatial layouts stay separate from your writing** — Toggle **Arrange Mode** to test theme clusters, 1D axes, or 2D quadrants (`Effort × Impact`, `Certainty × Risk`, or custom axes) with semantic color accents. Save any arrangement as a live **Saved View** alongside your Concept Map — card positions and axes change per view while your note text stays shared, and discarding leaves zero file diff.
- **Challenge ideas in context, not in a detached chat sidebar** — Set an optional **Canvas Goal**, and every lens, unfold, merge, or **Ask & Debate** thread automatically sees your goal, group, and linked neighbors. Keep useful outputs directly on the board as linked cards instead of losing them in scrollback.
- **Every transformation is non-destructive** — Merges, unfolds, bridges, group distillations, and layout changes are recorded in `history[]` inside `.semcanvas`. Reverse any move contextually (**Unmerge**, **Undo unfold**, **Expand group**, **Undo arrangement**) or flatten a finished card into a standalone plain note.
- **Plain, git-diffable files in your repo** — `.semcanvas` v2 files are clean 2-space JSON with integer `(x, y)` coordinates, sorted card IDs, and zero viewport noise. Model calls run strictly through VS Code's `vscode.lm` API (or the built-in offline **Demo** mode) — no API keys, no external sync service, no lock-in.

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
