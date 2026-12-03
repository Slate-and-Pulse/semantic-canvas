# Core Workflows & Recipes

Practical guides for getting the most out of Semantic Canvas once you know the basics. For a visual overview, see the [Visual Guide](visual-guide.md).

---

## 1. Writing & Editing Markdown Cards

- **Inline editing at Detail zoom:** Zoom to **Detail** (`≥ 1.5×`) or press **`Enter`** on a selected card. Cards render formatted Markdown at rest - check/uncheck `- [ ]` checkboxes directly, or click any prose block to open the inline editor (`Ctrl/Cmd+Enter` or **Done** commits and refreshes the AI title/summary).
- **Card Editor & Reader (`Shift+Enter` or `↗`):** Opens a distraction-free modal with:
  - **Write | Preview | Split** view modes (double-click Preview prose to switch straight to Write).
  - Lightweight Markdown formatting bar + **`Ctrl/Cmd+B`** (bold) and **`Ctrl/Cmd+I`** (italic).
  - Adjustable reading font size (`A−` / `A+`), live word count, lens tabs, and quick **Continue** / **Ask** buttons.
- **Manual title or summary edits:** Double-click any card title or summary to edit it directly (`Esc` cancels without saving). Manually edited summaries are marked `edited` and preserved unless you explicitly click **Refresh** (`↻`).
- **Pull out a fragment:** Highlight a sentence or paragraph inside a card's inline editor and click **Pull out** to split that exact passage into its own linked card.

---

## 2. Pressure-Testing Ideas with Lenses & Ask / Debate

### In-Place Lenses (`Lenses` or `Tab` / `Shift+Tab`)
Reframe a single card - or a multi-selection (`Shift+Drag`) - through 9 domain-agnostic analytical perspectives without duplicating cards:
- **Core presets:** *Curious 9-Year-Old*, *Skeptical Reviewer*, *Thoughtful Contrarian*, *Outside Reader*
- **More presets:** *Patient Teacher*, *Strict Editor*, *Seasoned Practitioner*, *Systems Thinker*, *Future Historian* - plus any custom lens prompt (e.g. *"Summarize risks for a CFO"*).
- Press **`Tab` / `Shift+Tab`** on a focused card to flip between `Original` and generated lenses. Click **Save as card** to detach a great lens insight onto the board.

### Ask & Debate (`Ask`)
- Click **`Ask`** on a card, inside the multi-selection bar, or in the top toolbar (for the entire canvas) to open a resizable, font-scaled debate drawer.
- Every reply is grounded in the selected cards, their group/linked neighbors, and your **Canvas Goal**.
- Click **Spawn card** to drop any useful reply onto the canvas as a linked card, or **Append** to fold it directly into the card's prose.

### Continue Writing (`More → Continue writing`)
- Stuck mid-draft? Open **`More → Continue writing`** on any card (or click **Continue** in the Card Editor) to preview an AI continuation right on the card, then **Append**, **Replace**, or **Dismiss**.

---

## 3. Unfolding, Merging, Grouping & Linking

### Unfold (`Unfold`)
Break a dense card into linked child cards along 5 structured angles:
- **Parts** (2–4 atomic sub-cards), **Logic** (claims, assumptions, implications), **Concepts** (key terms & open questions), **Examples** (concrete real-world cases), or **Stress-Test** (failure modes & counter-examples).
- Candidates appear in an unchecked-by-default **Preview & Pick** drawer so you keep only the sharp ones.
- Placed siblings live inside a **draggable cluster tray** - drag its header to move them together, click **Make group** to promote them into a named group, or click **Hide / Fold** to collapse the branch cleanly.

### Combine Cards (`Drag onto card` or `Shift+Drag`)
Drop one card onto another (or select 2 cards) to choose:
- **Synthesize** - blend into one attributed insight card (click sentences in the summary to highlight which source part contributed each claim).
- **Compare** - map shared ground and divergences.
- **Resolve** - reconcile a trade-off or tension.
- **Bridge** - keep both cards and generate a connecting card between them.
- **Group** - keep separate inside a calm container (drag any card into a group box to add it; click **Distill → Card** on group hover to summarize the whole group into 1 card).
- **Link** - connect two cards visually with an optional label and **zero AI calls** (hover any link to cut it).

> **Reversibility:** Merges, unfolds, and group distillations record full snapshots in `history[]`. Reverse anytime with **Unmerge**, **Undo unfold**, **Expand group**, or **Undo** (`Ctrl/Cmd+Z`). Use **More → Detach as plain card** when you want to freeze a finished card cleanly.

---

## 4. Arrange Mode, 2D Quadrants & Saved Spatial Views

Toggle **`Edit | Arrange`** in the top bar whenever you want to reorganize or prioritize cards without touching a single word of prose:

1. **Test layouts safely:**
   - **Group by theme** - cluster related cards into labeled theme groups.
   - **1D Axes** - *Abstract vs Concrete*, *Short-term vs Long-term*, or **Custom axis…** (any two endpoints).
   - **2D Quadrants** - *Effort × Impact*, *Urgency × Importance*, *Certainty × Risk*, *Horizon × Leverage*, or custom X/Y axes.
   - **Color Accent** - overlay semantic colors by *Risk level*, *Confidence*, *Semantic Role*, or any custom criterion.
2. **Choose what to keep:**
   - **Save as New View** - persists the quadrant/axis/theme layout as a live tab next to your **Concept Map**. Positions and axes live per view while card prose stays shared across all views.
   - **Apply Layout** - commits the arrangement to the current view (reversible via **Discover & Tidy → Undo arrangement**).
   - **Discard** - cancels cleanly with zero file diff.
3. **Calm grids:** On 2D Quadrant and 1D Axis views, concept-map links stay hidden at rest and illuminate when you hover or select a card (press **`L`** to toggle all links anytime).

---

## 5. Grounding & Navigating Larger Boards

- **Canvas Goal (`Goal…`):** Click **`Goal…`** in the top bar to state what you are working toward (or pick a starter template). Every upcoming Lens, Unfold, Merge, Arrange, and Ask operation inherits this goal; click **Refresh AI summaries** to update auto-summarized cards in one step.
- **Spotlight Search (`/`):** Instant local filter across titles, summaries, prose, and groups in `< 10 ms`. Press **`Enter`** to focus matching cards, or **`Shift+Enter`** (**Ask AI**) for conceptual semantic search.
- **Discover & Tidy (`#org` icon):** Run **Suggest merges**, **Contradiction scan** (surfaces conflicting claims across cards), or **Resolve overlaps** (zero-LLM spatial cleanup).
- **Minimap (`M`) & Fit (`F` or `0`):** Toggle the bottom-left Minimap to pan large boards, or press `F` to frame all visible cards.

---

## 6. Sharing & Exporting

Open the **Canvas Menu (`⋯`)** or click **`Synthesize`** in the top bar:
- **Synthesize to Markdown:** Turn the whole board or selected cards into a *Structured Document*, *Software Specification*, *Executive Brief*, or *Custom* Markdown doc.
- **Export Interactive HTML (`⋯ → Export Interactive HTML…`):** Saves a single self-contained `.html` file anyone can open offline in any browser with full Optical Semantic Zoom, Saved View tabs, cached Lenses, Card Reader, Spotlight (`/`), Minimap (`M`), and Theme switching.
- **Public `?src=` URL Viewer:** Share any public `.semcanvas` URL (including GitHub `blob` links) via `https://semcanvas.com/?src=<url>`. Recipients inspect it in read-only mode and can click **Open Editable Copy** to save it into their own local workspace.
- **Copy as Markdown / Export `.semcanvas` copy:** Grab clean grouped Markdown on your clipboard or save a portable `.semcanvas` file anywhere.
