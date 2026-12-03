# Getting Started with Semantic Canvas

> New to Semantic Canvas? Pair this 2-minute quickstart with the [Visual Guide](visual-guide.md) (7 schematic diagrams explaining how everything fits together).

---

## 1. Choose How You Want to Run It

Semantic Canvas runs **100% locally** in two ways - and both open the exact same `.semcanvas` files:

| Environment | Best For | AI Setup | Storage |
| --- | --- | --- | --- |
| **Web App ([semcanvas.com](https://semcanvas.com))** *(installable PWA)* | Trying immediately in any browser, mobile/tablet use, or standalone local app | Offline **Demo AI** out of the box; connect a free **Google Gemini** key, OpenAI, Anthropic, OpenRouter, or local Ollama | Local browser storage or direct `.semcanvas` files on disk |
| **VS Code / Cursor / Windsurf / Antigravity / VSCodium** | Git-versioned boards alongside code & docs, zero-key Copilot, and two-way AI agent co-editing | **GitHub Copilot** (zero API keys), your own API key, local Ollama, or offline Demo mode | `.semcanvas` files right inside your repository |

- **Try on the Web:** Visit [semcanvas.com](https://semcanvas.com) - no signup, no account, no cloud database. Click **Install local app** (in Boards, About, or `⋯`) to run it offline as a standalone desktop or mobile app.
- **Install in VS Code / Open VSX:** Search for **Semantic Canvas** (`micstn.semantic-canvas`) in the Extensions view (`Ctrl+Shift+X` / `⌘⇧X`), or run **`Semantic Canvas: New Canvas`** from the Command Palette (`Ctrl+Shift+P` / `⌘⇧P`).

---

## 2. Your First 2 Minutes on the Canvas

### Step 1 - Load a Starter Demo (or Drop Your First Card)
- On an empty canvas, click **`Show demo…`** (or press **`?` → Demos…** anytime) to explore 3 ready-made boards:
  1. **Opening a Neighborhood Bakery** - 9 practical tasks with interactive checkboxes and an *Effort × Impact* 2D Matrix.
  2. **Designing an Online Store App** - software/product modules with an unfolded Stress-Test tray, Bridge card, 6 Lenses, and a 1D scale axis.
  3. **Launching a New Beverage in Retail Stores** - 3-tier retail plan with 5 Lenses and a *Reach × Confidence* 2D Quadrant.
- To start from scratch, **double-click empty canvas** (or press **`N`** / click **`+ Card`**) to drop a blank card and start typing.

### Step 2 - Try Optical Semantic Zoom
- Scroll, pinch, press **`+` / `-`**, or click **`Abstract` · `Summary` · `Detail`** in the bottom-right zoom pill:
  - **Abstract (`< 0.7×`):** Short concept titles & collapsed groups.
  - **Summary (`0.7×–1.5×`):** One-sentence AI summaries & In-Place Lenses.
  - **Detail (`≥ 1.5×`):** Full formatted Markdown with clickable `- [ ]` checkboxes - click any prose to edit inline, or press **`Shift+Enter`** to open the **Card Editor & Reader** (`Write | Preview | Split`).

### Step 3 - Connect Your Preferred AI Engine
Click the **AI status pill** in the top toolbar (`Demo AI`, `Copilot`, `Gemini`, or `Connect AI`) anytime to switch engines:
- **In VS Code:** Pick any GitHub Copilot model (no API keys needed), save a personal API key / Ollama URL, or stay in offline **Demo AI**.
- **On the Web:** Start free with a personal **Google Gemini** key from Google AI Studio (no credit card required), sign in with **OpenRouter**, point to local **Ollama**, or explore with **Demo AI**.
- See [AI Providers & Privacy Setup](ai-providers.md) for step-by-step instructions.

### Step 4 - Import Existing Notes or Checklists
- **Paste directly (`Ctrl/Cmd+V`)** onto the canvas: paste a URL to fetch an article, a Markdown checklist to create one card per task (grouped by heading), or a short snippet to create a card instantly.
- **Drag & drop** `.md`, `.txt`, or `.html` files straight onto the board - or click the **Import** button in the top toolbar.

---

## Where to Go Next

- [Visual Guide](visual-guide.md) - 7 schematic drawings of cards, unfolding, merging, zooming, arranging, I/O, and AI agents.
- [Core Workflows & Recipes](workflows.md) - Practical guides for Lenses, Arrange Mode & Saved Views, Ask & Debate, and Sharing.
- [Keyboard Shortcuts & Gestures](shortcuts.md) - Full macOS, Windows/Linux, mouse, trackpad, and touch reference.
- [AI Agents & CLI Guide](agents-and-cli.md) - Co-edit `.semcanvas` boards with Copilot Agent Mode, Claude Code, Cursor, or Antigravity.
