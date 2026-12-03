# Visual Guide to Semantic Canvas

> Understand how Semantic Canvas works in ~60 seconds. You can also open this guide anytime inside the app via **`?` → Visual Guide** or from the empty canvas.

**Jump to:** [1. Anatomy of a Card](#1-anatomy-of-a-card) · [2. Unfolding](#2-unfolding-one-card-into-many) · [3. Merging, Grouping & Linking](#3-merging-grouping--linking) · [4. Zoomable Canvas](#4-the-zoomable-canvas--optical-semantic-zoom) · [5. Arrange Mode & Saved Views](#5-arrange-mode-ai-scoring--saved-spatial-views) · [6. Import, Export & `.semcanvas`](#6-imports-exports--the-semcanvas-format) · [7. AI Agents](#7-two-way-collaboration-with-ai-agents)

---

## 1. Anatomy of a Card

A **card** is your flexible unit of thought - it can hold a one-line checklist task or a multi-paragraph document. As you write, AI automatically keeps a crisp **Abstract title** and one-sentence **Summary** synced to your full Markdown prose.

![Schematic anatomy of a Semantic Canvas card showing color accent bar, drag handle, title, Card Editor button, in-place AI actions, lens carousel, AI summary, and full Markdown body with interactive checkboxes](assets/guide-01-card.svg)

- **Write & edit cleanly:** At **Detail** zoom, cards render formatted Markdown with clickable `- [ ]` / `- [x]` checkboxes. Click any prose to edit inline, or open the **Card Editor & Reader** (`Shift+Enter` or `↗`) for **Write | Preview | Split** modes and formatting shortcuts (`Ctrl/Cmd+B`, `Ctrl/Cmd+I`).
- **In-Place Lenses (`Tab` / `Shift+Tab`):** Reframe a card through 9 grounded lenses (*Curious 9-Year-Old*, *Skeptical Reviewer*, *Thoughtful Contrarian*, *Outside Reader*, and 5 more) without duplicating cards.
- **Ask & Debate (`Ask`):** Open a resizable, font-scaled thread grounded in this card (or multi-selection / whole board) and spawn sharp replies straight onto the canvas.
- **Resize & color:** Drag a card's right edge to widen/narrow it (`220–720px`) or color-tag it via **`More`** (zero AI calls).

---

## 2. Unfolding: One Card into Many

When a card hides too much complexity, **Unfold** breaks it open along a deliberate angle - **Parts**, **Logic**, **Concepts**, **Examples**, or **Stress-Test** - without flooding your board.

![Schematic of unfolding one card through the Preview and Pick drawer into linked sibling cards inside a draggable cluster tray](assets/guide-02-unfold.svg)

- **Preview & Pick (unchecked by default):** Review generated candidates first and place only the cards worth keeping.
- **Draggable cluster trays:** Placed siblings stay neatly grouped in a tray you can move together by its header, fold back up, or promote into a permanent named group with **Make group**.

---

## 3. Merging, Grouping & Linking

Drag one card directly onto another - or **`Shift+Drag`** to multi-select several cards - to combine ideas semantically, organize clusters, or draw clean connections.

![Schematic of dragging one card onto another to Synthesize, Compare, Resolve, Bridge, Group, or Link - with non-destructive Unmerge](assets/guide-03-merge.svg)

- **Semantic Merge (`Synthesize`, `Compare`, `Resolve`, `Bridge`):** Combine two cards into a unified synthesis (with sentence-level source attribution), compare shared ground and tensions, reconcile a trade-off, or generate a **Bridge** card explaining the missing link.
- **Groups & Distill Group:** Keep related cards separate inside a calm, draggable container (drag any ungrouped card straight into a group box to join it; double-click the title to rename). Click **Distill → Card** on hover to collapse a whole group into one attributed synthesis card.
- **Zero-LLM Manual Links:** Connect any two cards with an optional edge label and zero AI calls; hover any link to cut it.
- **Non-destructive by design:** Every merge, unfold, and distillation is recorded in `.semcanvas` history - reverse anytime via **Unmerge**, **Expand group**, **Fold**, or **Undo** (`Ctrl/Cmd+Z`).

---

## 4. The Zoomable Canvas & Optical Semantic Zoom

Move cards freely in 2D space while zooming automatically transitions across **three AI-generated abstraction levels** - not just bigger or smaller text.

![Schematic showing optical semantic zoom across Abstract concept titles and collapsed groups, Summary one-sentence cards, and Detail editable Markdown - with Canvas Goal and Spotlight callouts](assets/guide-04-canvas-zoom.svg)

- **Abstract (`< 0.7×`):** Scan punchy concept titles and collapsed group nodes to see the shape of an entire project at a glance.
- **Summary (`0.7× – 1.5×`):** Read one-sentence takeaways, compare connections, and flip through in-place Lenses.
- **Detail (`≥ 1.5×`):** Read and edit full Markdown prose and interactive checklists directly on the canvas.
- **Canvas Goal (`Goal…`):** Set an optional goal statement so every Lens, Unfold, Merge, and Ask thread stays grounded in what you are trying to decide.
- **Spotlight (`/`):** Filter cards locally in `< 10 ms`, or press `Shift+Enter` for AI semantic search across concepts.

---

## 5. Arrange Mode, AI Scoring & Saved Spatial Views

Switch from **`Edit`** to **`Arrange`** in the top bar to explore layouts safely without modifying a single word of your card prose.

![Schematic of Arrange Mode scoring cards onto a 2D Effort by Impact Quadrant and persisting it as a Saved View tab alongside the Concept Map](assets/guide-05-arrange.svg)

- **AI-scored layouts:** Cluster by **Theme**, align along **1D Axes** (*Abstract ↔ Concrete*, *Short-term ↔ Long-term*, or custom endpoints), plot on **2D Quadrants** (*Effort × Impact*, *Certainty × Risk*, *Urgency × Importance*, or custom X/Y), and overlay semantic **Color Accents**.
- **Risk-free preview:** **Discard** reverts with zero file diff; **Apply Layout** updates the current view (reversible via **Undo arrangement**); **Save as New View** creates a persistent View tab.
- **Saved Views share card prose:** Switch between your **Concept Map** and **Effort × Impact** tabs anytime - positions and axes live per view while card text stays shared. Links stay whisper-quiet on 2D/1D grids until you hover or select a card (press **`L`** to show/hide all).

---

## 6. Imports, Exports & the `.semcanvas` Format

Bring messy drafts, checklists, and articles in - keep everything locally in clean plain files you own - and share or synthesize polished outputs.

![Pipeline diagram showing Markdown checklists, articles, URLs, and VS Code selections flowing into a 100% local .semcanvas v2 JSON board and exporting to Synthesized Markdown, Interactive Single-File HTML, and public URL links](assets/guide-06-io-format.svg)

- **What comes in:** Markdown task checklists & bullet lists (one card per item, auto-grouped by heading), long articles/docs (**Distill Concepts**, **Outline Sections**, or **Single Card**), pasted URLs/text (`Ctrl/Cmd+V`), dropped `.md`/`.txt`/`.html` files, and VS Code editor selections.
- **The `.semcanvas` v2 format:** Deterministic, 2-space-indented JSON with sorted card IDs, integer `(x, y)` coordinates, and zero viewport noise - designed for clean Git diffs and 100% local storage (in your workspace or browser/PWA).
- **What comes out:** **Synthesized Markdown** (*Structured Document*, *Software Specification*, *Executive Brief*, or custom), **Interactive Single-File HTML** (an offline zoomable webpage with saved views, lenses, search, and themes), or **Public `?src=` Share Links** on [semcanvas.com](https://semcanvas.com).

---

## 7. Two-Way Collaboration with AI Agents

Semantic Canvas is built as a shared visual thinking surface for both **you** and **your AI agents** - editing the exact same Git-versioned `.semcanvas` file in both directions.

![Schematic of humans editing visually in VS Code or the browser while Copilot, Claude Code, Antigravity, or Codex inspect and update the same .semcanvas file via native tools or CLI with live sync](assets/guide-07-agents.svg)

- **Native VS Code Language Model Tools:** GitHub Copilot Agent Mode and VS Code Chat agents automatically discover `#semcanvasRead`, `#semcanvasCreate`, `#semcanvasEdit`, and `#semcanvasExport` - reading compact token-efficient digests and applying overlap-free batch edits that live-sync into open canvases with full undo/redo.
- **Zero-dependency CLI & Skill:** Terminal and IDE agents (Antigravity, Claude Code, Cursor, Codex) use the bundled `semcanvas` CLI (`inspect`, `create`, `edit`, `import-md`, `export-md`, `validate --fix`) and `SKILL.md` (installable via **`Semantic Canvas: Install Agent Skill & Instructions`**).

---

## Next Steps

- [Getting Started (2-Minute Quickstart)](getting-started.md)
- [Core Workflows & Recipes](workflows.md)
- [AI Providers & Privacy Setup](ai-providers.md)
- [Keyboard Shortcuts & Gestures](shortcuts.md)
- [AI Agents & CLI Guide](agents-and-cli.md)
