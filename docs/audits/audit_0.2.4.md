# Semantic Canvas v0.2.4 — Deep Product & Usability Audit

> [!NOTE]
> Local branch `release/v0.2.4` is created at commit `f889a07` (with the visual overlap fixes, Copywriter intro/README refresh, and updated workflow GIFs committed locally, not pushed). This audit looks deeper at **how the app actually feels to use day-to-day** and ranks the highest-impact upgrades for v0.2.4.

---

## Tier 1 — High-Impact Everyday Ergonomics (Biggest "Feels Effortless" Wins)

| # | Current Gap | Real User Friction | Proposed v0.2.4 Fix |
| --- | --- | --- | --- |
| **1** | **Double-click empty canvas does nothing** | Every spatial canvas user instinctively double-clicks blank space to drop a note right there. Currently `#view` ignores double-clicks. | Double-clicking empty canvas creates a new note **at the clicked world coordinates** and focuses it immediately for typing. |
| **2** | **Direct `Ctrl/Cmd+V` paste on canvas does nothing** | Pasting a URL, Markdown checklist, or snippet currently takes 3 clicks (`Import` → QuickPick → `Clipboard`). | Handle `paste` on the canvas: **URL** → fetch & open Import Sheet; **Markdown list / multi-paragraph doc** → open Import Sheet (`List Items` auto-selected); **short text** → drop a new note at viewport center and abstract it. |
| **3** | **No manual Link between two notes** | Users can cut links, and AI creates links on Unfold/Bridge, but you can't manually connect Note A ↔ Note B (`depends on`, `supports`, `leads to`). | Add a **Link** button in `SelectionBar` (when 2 notes are selected) and/or inside `MergeSheet` — creates a clean editable-label Bézier edge between the two notes with zero LLM call. |
| **4** | **New notes insert literal `"New idea. Write here."` text** | `addBlankNote` sets real prose (`parts[0].text = 'New idea. Write here.'`) instead of an empty string with a `<textarea placeholder>`. Blurring or running AI sends dummy text to the model. | Start blank notes with empty `""`, real `placeholder="Write your idea…"`, auto-focus immediately, and skip AI abstraction until the user actually types something. |
| **5** | **No manual Color Accent picker** | Card colors (`blue`, `teal`, `amber`, `rose`, `purple`) can only be applied by AI in Arrange Mode — users can't manually color-tag a note or selection. | Add a tiny 6-dot color swatch row inside the card `More` menu and `SelectionBar` (optional custom tag label) for instant manual color-coding. |

---

## Tier 2 — Richer Spatial & Reading Experience

| # | Current Gap | Real User Friction | Proposed v0.2.4 Fix |
| --- | --- | --- | --- |
| **6** | **Raw Markdown syntax in Reader, Lenses & Ask/Debate** | Imported notes and AI debate replies show raw `**bold**`, `` `code` ``, and `- bullets` as plain text. | Add a lightweight, zero-dependency, XSS-safe Markdown renderer (bold, italic, inline code, fenced code blocks, headings, bullets, links) for read-only views (Summary, Reader lens tabs, Ask & Debate bubbles), switching cleanly to raw Markdown textarea on edit. |
| **7** | **Can't drag a note into a Group box** | Dropping a note inside an existing group's dashed box doesn't add it to that group; you must drop it onto another card and pick `Group` in `MergeSheet`. | Highlight a group box when dragging an ungrouped note over its bounds (or drop onto its header pill) to join the group effortlessly. |
| **8** | **Missing power shortcuts (`Ctrl+A`, `Ctrl+D`, reliable `Ctrl+Z`)** | Can't `Ctrl/Cmd+A` to select all notes, `Ctrl/Cmd+D` to duplicate selected notes, and webview `Ctrl+Z` can sometimes be swallowed before reaching VS Code's host undo stack. | Add `Ctrl/Cmd+A` (select all visible notes), `Ctrl/Cmd+D` (duplicate selected notes cleanly offset), and explicitly bridge `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` to VS Code host `undo` / `redo` when not editing a text input. |
| **9** | **Drag-and-drop `.md` / `.txt` files onto the canvas** | Users expect dragging a Markdown file from Explorer or desktop onto the canvas to import it. | Listen for `dragover` / `drop` on `#view` to parse dropped text/files directly into `ImportSheet`. |

---

## Tier 3 — Under-the-Hood Quality & Maintainability

- **Update Auto Model Ranking (`src/host/lm.ts`)**: Expand `scoreModelForTier` beyond `gpt-4o`/`4.1` and `claude-sonnet 3.7/4` to cleanly recognize newer flagship/fast model families (`claude-opus`, `claude-sonnet-4.5`, `gpt-5`, `gemini-2.5` / `gemini-3`) so Automatic selection stays optimal.
- **Modularize `src/webview/App.tsx` (6,225 lines)**: Extract focused hooks (`useKeyboardShortcuts`, `usePointerInteractions`, `useAiOperations`) and `<TopToolbar />` so future iterations stay fast, readable, and easy to test.

---

## Suggested v0.2.4 Scope (If We Pick the Highest-Leverage Slice)

If we want **v0.2.4** to feel like a massive leap in everyday craft without over-scoping:
1. **Canvas Fundamentals**: Double-click canvas to create note + empty placeholder (no `"New idea. Write here."`) + direct `Ctrl/Cmd+V` smart paste (URL / Markdown list / text).
2. **Manual Control**: Manual **Link** between 2 notes + manual 6-color accent dots (card `More` menu & `SelectionBar`) + `Ctrl/Cmd+A`, `Ctrl/Cmd+D`, and reliable host-bridged `Ctrl/Cmd+Z` / `Redo`.
3. **Readable Markdown**: Safe lightweight Markdown rendering in Ask & Debate bubbles, Lens views, and Reader.
4. **Auto-Model Ranking Refresh** in `src/host/lm.ts`.
