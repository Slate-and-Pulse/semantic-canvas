# Semantic Canvas — Phased Multi-Version Roadmap (`v0.2.5` → `v0.3.0+`)

> **Strategy Context:** See [strategy_0.2.5.md](file:///home/micstn/workspace/semantic_canvas/docs/audits/strategy_0.2.5.md) for target audience, market analysis, hosting cost breakdown, and Pro upgrade options.
>
> **Core Operating Principles:**
> 1. **Zero AI hosting costs** — 100% user-provided AI (`vscode.lm`, 1-click OpenRouter OAuth PKCE, direct BYOK, Ollama) + offline Demo mode.
> 2. **Free static hosting first** — GitHub Pages (`micstn.github.io/semantic-canvas/`) with a 1-file `CNAME` upgrade once a custom domain is registered.
> 3. **Open viral loops first, monetize after signal** — Ship Interactive HTML Export open at launch (subtle footer credit); layer Pro upgrades & Coworking once real user demand is proven.
> 4. **Clean cross-dependency order** — Each minor release ships standalone value while building the exact foundation the next release needs.

---

## Dependency Map Across Versions

```mermaid
flowchart LR
  V25["v0.2.5\nHostAdapter + Themes +\nBYOK/Ollama + Open VSX +\nREADME Refresh"]
  V26["v0.2.6\nStandalone Web App / PWA +\nPlayable Demo +\n1-Click OpenRouter PKCE"]
  V27["v0.2.7\nInteractive Single-File HTML Export +\nPublic GitHub Canvas Viewer +\nLaunch Wave"]
  V28["v0.2.8\nMCP Server (@semcanvas/mcp) +\nPresentation / Walkthrough Mode"]
  V30["v0.3.0+\nUnified Pro License (VS Code + Web) +\nShared Coworking Area +\nCodebase Mapper / Playbooks"]

  V25 --> V26
  V26 --> V27
  V25 --> V28
  V27 --> V28
  V27 --> V30
  V28 --> V30
```

---

## Phase 1 — `v0.2.5`: IDE Reach, Themes & Host-Agnostic Foundation
**Effort:** Medium (~3–5 focused sessions) · **Risk:** Low · **Branch:** `release/v0.2.5`

*Why first:* Unlocks Cursor / Windsurf / Antigravity / VSCodium / non-Copilot users immediately AND creates the three clean interfaces (`HostAdapter`, `Theme System`, `src/shared/llmProviders.ts`) that the Standalone Web App and Interactive HTML Export depend on.

### Deliverables
1. **Decoupled `HostAdapter` Interface (`src/webview/bridge.ts`)**
   - Extract a clean `HostAdapter` interface (`postMessage`, `onMessage`, `getState`, `setState`, `kind: 'vscode' | 'web' | 'viewer'`) so `src/webview/` has zero hard assumptions about `acquireVsCodeApi()`.
   - Default implementation remains VS Code (`createVsCodeHostAdapter()`); existing Playwright tests and VS Code behavior remain 100% intact.
2. **Theme System (`src/webview/canvas.css`, `src/shared/protocol.ts`, `TopToolbar` / `Settings`)**
   - Add selectable theme presets built on the existing ~11 CSS custom properties:
     - `Auto (Match VS Code)` *(default in VS Code)*
     - `Midnight Slate` *(crisp dark)*
     - `Paper Light` *(clean daylight writing)*
     - `Warm Editorial` *(soft sepia/book aesthetic)*
     - `Nord` *(muted cool blue-slate)*
     - `High Contrast` *(accessibility)*
   - Persist theme preference cleanly (VS Code setting `semanticCanvas.theme` + quick switcher in webview menu).
3. **Shared Multi-Provider BYOK & Local LLM Layer (`src/shared/llmProviders.ts` + `src/host/lm.ts`)**
   - Pure `fetch`-based provider module in `src/shared/` (works identically in Node/VS Code AND Browser/PWA!):
     - **VS Code Language Model (`vscode.lm`)** — zero-config default inside VS Code when Copilot is present.
     - **OpenRouter** (`https://openrouter.ai/api/v1`) — single key for Claude, GPT, Gemini, DeepSeek, Llama, and free models.
     - **Google Gemini** (generous free tier via AI Studio).
     - **OpenAI** & **Anthropic** (browser CORS-ready).
     - **Local / Custom OpenAI-Compatible** (`Ollama http://localhost:11434/v1`, LM Studio, corporate gateways).
     - **Offline Demo** (unchanged fallback).
   - Inside VS Code: store API keys exclusively in `context.secrets` (`SecretStorage`) via a clean `Semantic Canvas: Configure AI Provider / API Key` command — never written to `settings.json` or `.semcanvas`.
4. **Open VSX Registry Publishing (`.github/workflows/release.yml`, `PUBLISHING.md`)**
   - Add an optional `Publish to Open VSX` step (`npx ovsx publish`) alongside VS Code Marketplace publishing (runs automatically when `OVSX_PAT` secret is configured; gracefully skips if not yet set).
   - Document one-time Open VSX namespace & token setup in [PUBLISHING.md](file:///home/micstn/workspace/semantic_canvas/PUBLISHING.md).
5. **README & Positioning Refresh (`README.md`)**
   - Prominently emphasize:
     - **AI-Powered Optical Semantic Zoom:** AI automatically generates the right level of abstraction (concept titles + summaries) as you write or import — zooming out never requires manual rewriting.
     - **Human + Agent Co-Editing & Git Versioning:** Humans and AI agents co-edit the exact same spatial board with deterministic Git-diffable JSON.
     - Works across **VS Code, Cursor, Windsurf, Antigravity, VSCodium** (via VS Code Marketplace + Open VSX) with Copilot, BYOK, Ollama, or Demo mode.

---

## Phase 2 — `v0.2.6`: Standalone Web App / PWA + Playable Demo (Free on GitHub Pages)
**Effort:** Medium (~3–4 focused sessions) · **Risk:** Low–Medium · **Depends on:** `v0.2.5` (`HostAdapter`, `Theme System`, `src/shared/llmProviders.ts`)

*Why second:* With the host adapter, themes, and browser-ready LLM providers already in place from `v0.2.5`, building the Standalone Web App / PWA is purely a thin browser shell (`src/web/`).

### Deliverables
1. **Browser Host Adapter (`src/web/webHost.ts`)**
   - Implements the exact same 16-message `protocol.ts` contract inside the browser:
     - **Playable Demo First:** First visit opens directly into the interactive *Sprint Backlog & 2D Priority Grid*, *System Architecture & Trade-Offs*, or *Product Launch & Marketing Campaign* starter board with zero signup — visitors can immediately zoom tiers, flip Lenses, and switch 2D Quadrant Saved Views in 3 seconds!
     - **Local File Editing:** Open & save real `.semcanvas` files on disk via the **File System Access API** (Chrome/Edge) with seamless Upload/Download + **IndexedDB** local autosave & multi-board library for all browsers (Safari/Firefox/mobile).
     - **Local Undo/Redo Stack:** Browser-native `Ctrl+Z` / `Ctrl+Shift+Z` stack mirroring VS Code's host undo behavior.
     - **URL Import Handling:** Graceful paste/import handling for Markdown, text, and `.md`/`.semcanvas` drag-and-drop.
2. **1-Click "Connect with OpenRouter" (OAuth PKCE) + BYOK Drawer**
   - Zero-backend browser PKCE flow (`openrouter.ai/auth` → `openrouter.ai/api/v1/auth/keys`) giving non-technical users a single-button connection to Claude, GPT, Gemini, and free-tier models.
   - Clean "Connect AI" modal supporting: **1-Click OpenRouter**, **Google Gemini key** (with link to free AI Studio key), **OpenAI**, **Anthropic**, **Local Ollama**, or **Offline Demo**.
   - All keys stay 100% in the user's browser storage — zero telemetry, zero server proxy.
3. **Installable PWA (`src/web/manifest.webmanifest`, `src/web/sw.js`)**
   - App icons, offline caching of the static shell, installable to desktop/dock as a standalone app.
   - Subtle top-right or welcome badge linking to VS Code Marketplace & Open VSX for IDE users.
4. **Automated Free Deployment (`.github/workflows/pages.yml`, `esbuild.config.mjs`)**
   - Add `npm run build:web` target outputting `dist/web/`.
   - Auto-deploy to **GitHub Pages** (`https://micstn.github.io/semantic-canvas/`) on push to `main`.
   - Ready for instant custom-domain cutover (e.g., `semcanvas.com`) via a single `CNAME` file.
5. **Playwright E2E Verification**
   - Automated Playwright checks verifying the Web App loads the playable demo, switches themes, edits cards, and exports/downloads `.semcanvas` cleanly with zero console errors.

---

## Phase 3 — `v0.2.7`: Interactive Single-File HTML Export + Public Launch Wave
**Effort:** Low–Medium (~2–3 focused sessions) · **Risk:** Low · **Depends on:** `v0.2.6` (reuses the standalone browser bundle!)

*Why third:* Once the standalone web bundle exists, generating a self-contained offline `.html` deliverable is straightforward — and gives us the ultimate **viral sharing artifact** right in time for a coordinated public launch!

### Deliverables
1. **Self-Contained Interactive HTML Export (Open at Launch)**
   - Available in **both** VS Code (`Export → Interactive HTML`) and the Standalone Web App (`Export → Interactive HTML`).
   - Bundles a lightweight read-only viewer + the `.semcanvas` JSON + chosen Theme into a single offline `.html` file (~100–150 KB).
   - Recipients open it in any browser (from email, Slack, PR attachment, Confluence) and get:
     - Full **Optical Semantic Zoom** (Abstract ↔ Summary ↔ Detail)
     - **Saved View switching** (Concept Map ↔ 2D Quadrant ↔ Theme Clusters)
     - **In-Place Lens tabs & Comfortable Reader** (all cached lens reframings readable offline!)
     - **Spotlight local search (`/`)**, **Minimap**, and **Theme / Light-Dark toggle**
     - Understated bottom-corner badge: *"Made with Semantic Canvas — Try online"* linking to our Web Playground.
2. **Read-Only Public URL Viewer (`?src=<raw-github-url>`)**
   - Open any public `.semcanvas` hosted on GitHub directly inside the Web App in read-only mode (with an *"Open Editable Copy"* button).
3. **Coordinated Launch Wave**
   - Add the live Web Playground link + an interactive exported HTML example at the top of `README.md`.
   - Post to **Hacker News (`Show HN`)**, **Reddit** (`r/vscode`, `r/PKMS`, `r/LocalLLaMA`, `r/cursor`), **X**, **LinkedIn**, and **Product Hunt**.
   - Include a lightweight non-intrusive feedback / feature-vote link in the Web App & About modal to measure demand for Pro features & Coworking before investing in billing/backend!

---

## Phase 4 — `v0.2.8`: Agent Ecosystem (MCP Server) & Presentation Mode
**Effort:** Medium (~3 sessions) · **Risk:** Low · **Depends on:** `v0.2.5` + `v0.2.7`

### Deliverables
1. **MCP Server (`@semcanvas/mcp` on npm)**
   - Thin ~150-line Model Context Protocol server wrapping `src/shared/agentOps.ts`.
   - Exposes `semcanvas_read`, `semcanvas_create`, `semcanvas_edit`, `semcanvas_export_markdown` to **Claude Desktop, Claude Code, Cursor, Windsurf, and Antigravity** via `npx @semcanvas/mcp`.
   - Submit to MCP directories (Smithery, PulseMCP, awesome-mcp-servers).
2. **Presentation / Walkthrough Mode**
   - Define an ordered path of camera stops across cards, groups, and Saved Views (e.g., *Overview → Zoom into Problem → Switch to Effort×Impact Quadrant → Zoom into Winning Proposal*).
   - Playable inside VS Code, Standalone Web App, AND embedded into Interactive HTML Exports!

---

## Phase 5 — `v0.3.0+`: Pro Upgrades & Shared Coworking (Post-Validation)
**Effort:** Medium–High · **Trigger:** Positive traction / demand signal from Phase 3–4 launch

Once users validate what they value most, introduce a **single unified Pro License** (Polar.sh or Lemon Squeezy — \$0 fixed monthly cost, automatic global VAT handling, offline-verifiable signed key stored in `SecretStorage` / `localStorage`) unlocking Pro across **both VS Code/Open VSX and the Standalone Web App**:

- **Zero-Server Pro Upgrades (One-Time \$39 or \$6/mo):**
  - **Branded / Unwatermarked Interactive HTML & Slide Export** (custom logo/footer, Presentation Mode exports, SVG/Hi-Res PNG)
  - **Pro Editorial Theme Pack & Custom Styling**
  - **Multi-Step Automated Playbooks / Workflows** (1-click *RFC Red-Team Suite*, *Deep Research Synthesizer*, *Multi-Lens Comparison Matrix*)
  - **VS Code Pro Exclusive:** **Codebase-to-Canvas Architecture Mapper** (live file/symbol-linked cards) & **Spatial Git Diff** (compare two commits visually)
  - **Workspace Multi-Canvas Knowledge Graph & Unlimited Saved Views**
- **Shared / Coworking Area (P2P WebRTC at \$0/mo or Managed Cloudflare Durable Objects at ~\$5/mo):**
  - Live multiplayer rooms with presence cursors, card comments, and shareable links usable seamlessly from both VS Code and the Web PWA.
