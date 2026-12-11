# Semantic Canvas *(Beta)*

> **Active Beta:** Semantic Canvas is in active development and may have rough edges - bug reports, UX notes, and feature ideas are very welcome! [Share feedback / Ideas ↗](https://github.com/micstn/semantic-canvas/issues)

**An AI-powered spatial thinking canvas for VS Code, Cursor, Windsurf, Antigravity, VSCodium & the Web ([semcanvas.com](https://semcanvas.com)) - where zooming automatically generates the right level of abstraction, and humans & AI agents co-edit the same Git-versioned board.**

> **Try it right now in your browser (no signup required):**
> [Launch Semantic Canvas at **semcanvas.com** ↗](https://semcanvas.com) · [Open a live read-only showcase board ↗](https://semcanvas.com/?src=https://github.com/micstn/semantic-canvas/blob/main/examples/ai-support-assistant.semcanvas) · [Visual Guide (7 schematic diagrams)](docs/visual-guide.md) · [Share feedback / ideas ↗](https://github.com/micstn/semantic-canvas/issues)

Linear documents force a bad trade-off: write in prose and you lose sight of the overall structure; outline in bullets and you lose nuance. Traditional whiteboards give you space, but force you to rewrite summaries by hand and trap your thinking outside your editor, your Markdown, and Git.

**Semantic Canvas** turns `.semcanvas` files into a zoomable workspace inside your editor - or directly in your browser at **[semcanvas.com](https://semcanvas.com)** as an installable local-first web app. As you write or import messy Markdown checklists and articles, **AI models automatically generate each card's concept title and summary tier**, so zooming out reveals the shape of an argument and zooming in opens full editable Markdown - with zero manual double-entry. Challenge ideas in place with grounded lenses, arrange the same cards on 2D quadrants and Saved Views, pick calm writing themes, share boards as self-contained **Interactive Single-File HTML** or public URL links (`?src=`), let **humans and AI agents co-edit and Git-version the exact same board**, and synthesize clean Markdown docs.

Works out of the box with **GitHub Copilot**, **your own AI API key** (**Google Gemini free tier**, **OpenAI**, **Anthropic**, **OpenRouter**), **local Ollama / LM Studio**, or the built-in offline **Demo** mode.

---

## Quickstart & Documentation

| Guide | What You'll Learn |
| --- | --- |
| **[Visual Guide](docs/visual-guide.md)** | 7 schematic drawings explaining cards, unfolding, merging, optical zoom, 2D arrangements, `.semcanvas` I/O, and AI agents *(also viewable in-app via `?` → Visual Guide)* |
| **[Getting Started](docs/getting-started.md)** | 2-minute quickstart comparing the Web App (`semcanvas.com` / PWA) and VS Code / Open VSX |
| **[Core Workflows & Recipes](docs/workflows.md)** | Practical guides for Markdown cards, Lenses, Unfold trays, Arrange Mode & Saved Views, Ask & Debate, and Sharing |
| **[AI Providers & Privacy](docs/ai-providers.md)** | Setup & troubleshooting for GitHub Copilot, free Google Gemini, OpenRouter, OpenAI, Anthropic, local Ollama (`OLLAMA_ORIGINS`), and Demo AI |
| **[AI Agents & CLI](docs/agents-and-cli.md)** | Two-way co-editing via native VS Code LM tools (`#semcanvasRead`/`Create`/`Edit`/`Export`), the `semcanvas` CLI, and `SKILL.md` |
| **[Shortcuts & Gestures](docs/shortcuts.md)** | Complete macOS, Windows/Linux, mouse, trackpad, and touch cheat sheet |

---

## See It in Action

### 1. Optical Semantic Zoom & In-Place Lenses
![Optical semantic zoom transitioning between Abstract, Summary, and Detail tiers, followed by cycling through grounded In-Place Lenses directly on a note card](assets/demos/optical-zoom-and-lenses.gif)
*Zoom seamlessly between **Abstract** titles, one-sentence **Summary** cards, and full editable **Detail** prose - then flip through 9 grounded **In-Place Lenses** (`Curious 9-Year-Old`, `Skeptical Reviewer`, `Thoughtful Contrarian`, `Outside Reader`, and more) right on the card to pressure-test an idea without leaving your canvas.*

### 2. Markdown Lists to 2D Quadrants & Saved Views (Warm Editorial Theme)
![Importing a Markdown task checklist into grouped spatial cards, plotting them on an Effort by Impact 2D Quadrant with color accents in Arrange Mode, and saving a persistent Saved View in the Warm Editorial theme](assets/demos/list-import-and-quadrants.gif)
*Drop in any Markdown checklist or bullet list to turn items into heading-grouped cards, plot an **Effort × Impact** **2D Quadrant** with **Color Accents** in **Arrange Mode** without touching your prose, and **Save as New View** to switch between your Concept Map and Quadrant anytime - shown here in the **Warm Editorial** theme.*

### 3. Unfold Clusters, Manual Links & Ask / Debate
![Unfolding a note into selectable Logic cards, moving the unfolded cluster together via its tray header, linking two notes manually, and debating assumptions with rich Markdown replies in Ask & Debate](assets/demos/unfold-tray-and-debate.gif)
*Break an idea open with **Unfold** (`Preview & Pick`) to keep only the sharpest threads, move the whole unfolded cluster together via its tray header, connect any two notes with a zero-LLM **Link** or color accent, and challenge assumptions in **Ask & Debate** (with safe Markdown rendering) - spawning the best counterpoints straight onto the canvas as linked cards.*

---

## Why Semantic Canvas?

- **AI-generated semantic zoom (not just font scaling)** - As you capture notes or import docs, AI models automatically synthesize crisp **Abstract** concept titles (`< 0.7x`) and one-sentence **Summary** cards (`0.7x–1.5x`) directly from your full editable **Detail** prose (`>= 1.5x`). Zoom smoothly between big-picture structure and detailed writing without maintaining two separate outlines.
- **Humans and AI agents co-edit & Git-version the same spatial board** - `.semcanvas` v2 files are clean, deterministic 2-space JSON with integer `(x, y)` coordinates, sorted card IDs, and zero viewport noise. Humans zoom, group, and debate visually while Copilot, Claude Code, Cursor, Codex, or Antigravity read and update the exact same board via native Language Model Tools or the zero-dependency CLI - with live editor sync, full undo/redo, and clean Git diffs.
- **Spatial layouts stay separate from your writing** - Toggle **Arrange Mode** to test theme clusters, 1D axes, or 2D quadrants (`Effort × Impact`, `Certainty × Risk`, or custom axes) with semantic color accents. Save any arrangement as a live **Saved View** alongside your Concept Map - card positions and axes change per view while your note text stays shared, and discarding leaves zero file diff.
- **Challenge ideas in context, not in a detached chat sidebar** - Set an optional **Canvas Goal**, and every lens, unfold, merge, or **Ask & Debate** thread automatically sees your goal, group, and linked neighbors. Keep useful outputs directly on the board as linked cards instead of losing them in scrollback.
- **Every transformation is non-destructive** - Merges, unfolds, bridges, group distillations, and layout changes are recorded in `history[]` inside `.semcanvas`. Reverse any move contextually (**Unmerge**, **Undo unfold**, **Expand group**, **Undo arrangement**) or flatten a finished card into a standalone plain note.
- **Works everywhere with your choice of AI & Themes** - Available on both the **VS Code Marketplace** and **Open VSX** (Cursor, Windsurf, Antigravity, VSCodium), plus the standalone web app at **[semcanvas.com](https://semcanvas.com)**. Run on **GitHub Copilot**, **your own API key** (**OpenRouter**, **Google Gemini**, **OpenAI**, **Anthropic**), **local Ollama**, or built-in offline **Demo** mode - and switch instantly between **Auto**, **Midnight Slate**, **Paper Light**, **Warm Editorial**, **Nord**, and **High Contrast** canvas themes.

---

## Features

### Capture, Starter Demos & Optical Import
- **Interactive Starter Demos & In-App Visual Guide (`Show demo...`, `? → Visual Guide`)** - Load any of 3 visually distinct built-in workspaces right from the empty canvas or the `?` Guide menu: **Opening a Neighborhood Bakery** (9 practical pre-opening tasks with interactive Markdown checklists + *Effort × Impact* 2D Matrix), **Designing an Online Store App** (software & product modules covering catalog, checkout, payments, accounts, unfolded Stress-Test tray, Order Tracking bridge, 6 Lenses, and *Quick Launch ↔ Long-Term Scale* 1D Axis), or **Launching a New Beverage in Retail Stores** (3-tier retail strategy across 3 groups, In-Store Tasting bridge, 5 Lenses, and *Reach × Confidence* 2D Quadrant) - or open the 7-part **Visual Guide** directly inside the app.
- **Clean Markdown Card Editor, Preview & Interactive Checklists (`Double-click` or `N`)** - Detail-zoom cards render formatted Markdown with clickable `- [ ]` / `- [x]` checkboxes at rest (click prose or press `Enter` to edit inline). Open the **Card Editor & Reader** (`Shift+Enter`) for **Write | Preview | Split** modes, `Ctrl/Cmd+B` / `Ctrl/Cmd+I` shortcuts, and a lightweight Markdown formatting bar.
- **Smart `Ctrl/Cmd+V` Paste, Web Import Picker & File Drop** - Paste a URL, Markdown checklist, or snippet straight onto the canvas, use the Web **Import Sources** picker (**From URL**, **Paste text** with optional clickable source URL, or **Choose file**), or drag-and-drop `.md` / `.txt` files directly onto the board.
- **Installable Local Web App (PWA)** - Install [semcanvas.com](https://semcanvas.com) directly from your browser as an offline-capable local app on Windows, macOS, Linux, Android, or iOS - everything stays stored locally on your device with automatic background updates.
- **Add Selection to Canvas** - Right-click selected prose in any VS Code editor to send it straight to the active canvas with a clickable source link.
- **Markdown List & Optical Import** - Import Markdown bullet lists, numbered lists, or task checklists (`- [ ]` / `- [x]`) as **one card per item** (auto-grouped by heading with Done / To Do tags), or import long articles, files, URLs, and clipboard text via **Distill Concepts**, **Outline Sections**, or **Single Card**.

### Semantic Operations
- **Group, Merge, Link & Bridge** - Drag one card onto another (or `Shift+Drag` to multi-select) to **Synthesize**, **Compare**, **Resolve** a conflict, generate a **Bridge** card, **Group** cards together, or create a zero-LLM manual **Link** with an editable edge label. Drag any ungrouped card into a group box to join it effortlessly.
- **Manual 6-Color Accents** - Color-tag individual cards (via `More`) or multi-selections (`SelectionBar`) instantly with zero LLM calls, or let Arrange Mode color-code your whole board by any criterion.
- **In-Place Lens Carousel & Safe Markdown** - Reframe a single card or multi-selection through 9 domain-agnostic lenses (**Curious 9-Year-Old**, **Skeptical Reviewer**, **Thoughtful Contrarian**, **Outside Reader**, plus **Patient Teacher**, **Strict Editor**, **Seasoned Practitioner**, **Systems Thinker**, **Future Historian**, and custom prompts) rendered with clean, XSS-safe Markdown across summaries, Card Editor tabs, and Ask & Debate replies.
- **Ask & Debate Thread + Continue Writing** - Run a resizable, font-scaled multi-turn debate anchored to selected cards or the entire canvas, spawn replies onto the board as linked cards, or open `More -> Continue writing` to finish an in-progress draft in place (**Append / Replace / Dismiss**).
- **Unfold, Stress-Test & Draggable Cluster Trays** - Dissect a card by **Parts**, **Logic**, **Concepts**, **Examples**, or **Stress-Test** via an unchecked-by-default **Preview & Pick** drawer. Move all unfolded siblings together via their **draggable tray header**, promote them into a named group with **Make group**, or fold/expand the branch anytime.
- **Distill Group, Spotlight (`/`) & Contradiction Scan** - Collapse groups into attributed synthesis cards, filter cards locally in `< 10 ms` with `/` (`Shift+Enter` for AI semantic search), and scan for conflicting claims across the board via **Discover & Tidy**.
- **Draggable & Renameable Groups, Cuttable Links, Quiet 2D Grids (`L`) & Resizing** - Drag understated group headers to move clusters together, double-click to rename, hover curved links to cut them, keep 2D quadrants & 1D axes distraction-free with focus-only links (illuminating connections on card hover/selection, or press `L` to toggle all), and drag card right edges to resize (`220-720px`).

### Arrange Mode & Saved Spatial Views
Toggle **Edit | Arrange** in the top bar to explore layouts safely without mutating prose or dirtying `.semcanvas`:
- **Group by Theme**, **1D Semantic Axes** (`Abstract vs Concrete`, `Short-term vs Long-term`, or **Custom axis...**), and **2D Quadrants** (`Effort x Impact`, `Urgency x Importance`, `Certainty x Risk`, `Horizon x Leverage`, or custom X/Y axes).
- **Theme-Aware Semantic Color Accents** - Overlay color-coded semantic tags (`Risk level`, `Confidence`, `Semantic Role`, or custom criteria) harmonized for both dark and light themes.
- **Saved Spatial Views** - Click **Save as New View** to persist a 2D Quadrant, 1D Axis, or Theme layout alongside your Concept Map and edit cards directly inside it (views store positions, groups & axes while card prose stays shared across views). **Discard** reverts with zero file diff; **Apply Layout** commits and is reversible via **Undo arrangement**.

### Export, Sharing & Synthesis
- **Interactive Single-File HTML Export (`⋯ → Export Interactive HTML…`)** - Share any board as a single offline `.html` webpage (from both VS Code and [semcanvas.com](https://semcanvas.com)). Recipients open it in any browser with full **Optical Semantic Zoom**, **Saved View tabs**, **cached In-Place Lenses & Comfortable Reader**, **Spotlight search (`/`)**, **Minimap (`M`)**, and **offline Theme switching**.
- **Public URL Viewer (`semcanvas.com/?src=<url>`)** - Open any public `.semcanvas` file (including GitHub links) directly in read-only mode, with 1-click **Open Editable Copy** to save it into your browser workspace - or paste any link inside **Boards & Local Files → Open from URL…**.
- **Synthesize to Markdown** - Turn the whole canvas or a selection into a **Structured Document**, **Software Specification**, **Executive Brief**, or **Custom** Markdown doc - opening in a new editor tab or saving directly to a `.md` file.

### Agent-Native VS Code Tools, CLI Harness & Skill
Semantic Canvas is built to be driven by AI agents as effortlessly as by humans inside VS Code:
- **Native VS Code Language Model Tools (`vscode.lm.registerTool`)** - GitHub Copilot Agent Mode and any VS Code Chat agent automatically discover **`semcanvas_read`** (`#semcanvasRead`), **`semcanvas_create`** (`#semcanvasCreate`), **`semcanvas_edit`** (`#semcanvasEdit`), and **`semcanvas_export_markdown`** (`#semcanvasExport`). Agents read compact token-efficient digests (no `history[]` or SVG bloat), apply atomic overlap-free batch mutations using local `ref` aliases, create 2D Quadrant Saved Views, and watch changes live-sync into open canvases with full VS Code undo/redo.
- **Zero-Dependency CLI Harness (`dist/cli.js` / `semcanvas`)** - Terminal-based agents (Antigravity, Claude Code, Codex, Cursor, CI) can run `inspect`, `create`, `edit`, `import-md`, `export-md`, and `validate --fix` over the exact same deterministic Schema v2 engine.
- **1-Click Agent Skill Installer** - Run **`Semantic Canvas: Install Agent Skill & Instructions`** in VS Code to drop the bundled `SKILL.md` straight into `.github/skills/semantic-canvas/` (VS Code / Copilot) or `.agents/skills/semantic-canvas/` (Antigravity & multi-agent workflows), or copy the CLI harness command.

---

## Commands

| Command | Description |
| --- | --- |
| `Semantic Canvas: New Canvas` | Create and open a new `.semcanvas` file |
| `Semantic Canvas: Add Selection to Canvas` | Send selected editor text to the active canvas |
| `Semantic Canvas: Import File as Sections` | Import a Markdown, HTML, or text file |
| `Semantic Canvas: Import Web Page or Article from URL` | Fetch and import an article from an HTTP(S) URL |
| `Semantic Canvas: Synthesize Canvas to Markdown` | Open the Markdown synthesis dialog |
| `Semantic Canvas: Select Language Model` | Choose GitHub Copilot, a saved API key / Ollama model, or built-in **Demo** mode |
| `Semantic Canvas: Configure AI Provider / API Key / Ollama` | Save your own API key (OpenRouter, Gemini, OpenAI, Anthropic) in VS Code secure storage or point to local Ollama |
| `Semantic Canvas: Install Agent Skill & Instructions` | Install the Semantic Canvas `SKILL.md` into `.github/skills/` or `.agents/skills/`, or copy the CLI harness command |

---

## Configuration

| Setting | Default | Description |
| --- | --- | --- |
| `semanticCanvas.provider` | `"auto"` | AI provider: `auto` (prefers GitHub Copilot, falls back to any saved API key), `vscode-lm`, `openrouter`, `gemini`, `openai`, `anthropic`, `openai-compatible` (Ollama / LM Studio), or `demo`. |
| `semanticCanvas.apiBaseUrl` | `"http://localhost:11434/v1"` | Local or custom server URL for Ollama, LM Studio, or compatible endpoints. |
| `semanticCanvas.theme` | `"auto"` | Canvas theme preset: `auto` (match VS Code), `midnight-slate`, `paper-light`, `warm-editorial`, `nord`, or `high-contrast`. Also switchable directly in the Canvas Menu (`⋯`). |
| `semanticCanvas.modelFamily` | `""` | Main AI model family or ID (e.g., `claude-sonnet`, `gpt-4o`, `anthropic/claude-sonnet-4`, `llama3.2`, or `demo`). Empty automatically picks the best model for the active provider. |
| `semanticCanvas.fastModelFamily` | `""` | Optional lighter model family/ID for quick abstractions, clustering, scoring, accents, and spotlight. Falls back to `modelFamily` or the provider's fast default. |
| `semanticCanvas.maxImportBytes` | `3000000` | Maximum byte size for imported files or web pages. |
| `semanticCanvas.maxConcurrentRequests` | `2` | Maximum concurrent language model requests (`1-8`). |
| `semanticCanvas.lensPresets` | 9 presets | Customizable list of `{ id, label, prompt, bestFor }` analytical lenses. |

### Using Your Own API Key, Local Ollama, or Offline Demo Mode
No GitHub Copilot subscription - or using Cursor, Windsurf, Antigravity, VSCodium, or the Web App?
- **Your Own API Key / Local Ollama:** Open the Canvas Menu (`⋯`) → **API keys / Ollama…** (in VS Code) or **Connect AI / API keys…** (on [semcanvas.com](https://semcanvas.com)) to connect **Google Gemini** (free personal tier available), **OpenAI**, **Anthropic**, **OpenRouter**, or **local Ollama** (`http://localhost:11434/v1`). Keys stay private on your device (VS Code secure storage or local browser storage) - never written to `settings.json` or `.semcanvas`.
- **Offline Demo Mode:** Run **Semantic Canvas: Select Language Model** and pick **Demo Mode (Offline)** (or set `"semanticCanvas.provider": "demo"`). Every feature works offline with built-in sample responses.

---

## Keyboard Shortcuts

See the full macOS, Windows/Linux, mouse, trackpad, and touch reference in [docs/shortcuts.md](docs/shortcuts.md).

| Key | Action |
| --- | --- |
| `Ctrl+K` / `Cmd+K` | Open context-aware Canvas Action Palette |
| `Double-click canvas` | Create a new blank card right at the cursor |
| `Ctrl+V` / `Cmd+V` | Smart paste URL, Markdown list, or text onto canvas |
| `Drag onto card` | Combine two cards: Synthesize, Compare, Resolve, Group, or Link |
| `Shift + Drag` | Marquee multi-select cards (drag any selected card to move all) |
| `Ctrl+A` / `Ctrl+D` | Select all visible cards / duplicate selected cards |
| `N` | Create a new card |
| `/` | Open Spotlight (instant local filter; `Shift+Enter` for AI semantic search) |
| `Arrow` / `hjkl` | Move spatial focus to the nearest card |
| `Tab` / `Shift+Tab` | Cycle in-place Lenses on the selected card |
| `Enter` / `Shift+Enter` | Edit selected card inline / open **Card Editor & Reader** |
| `+` / `-` | Zoom in / zoom out across Abstract, Summary, and Detail tiers |
| `L` | Hide or show all links & bridges in the current view |
| `M` | Toggle collapsible Semantic Minimap |
| `F` or `0` | Fit all visible cards in view |
| `Double-click label` | Edit card title, summary, group label, or view tab inline |
| `?` | Open Guide, Visual Guide & Shortcuts popover |
| `Ctrl+S` / `Ctrl+Z` | Save `.semcanvas` file / undo & redo changes |
| `Delete` / `Esc` | Delete selected cards / close dialog or exit editing |

---

## Privacy & Security

- Zero tracking and zero Semantic Canvas backend servers. AI requests go directly to the provider you choose: GitHub Copilot in VS Code, your own API key, local Ollama, or the built-in offline Demo mode.
- Optional API keys stay private on your device (VS Code secure storage or local browser storage) - never written to `settings.json` or `.semcanvas` files.
- Strict Content Security Policy and XSS-safe Markdown & SVG rendering protect your workspace from untrusted imported content.
- User notes are strictly separated from system instructions to guard against prompt injection.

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
npm run package      # Build a distributable .vsix package in dist/vsix/
```
