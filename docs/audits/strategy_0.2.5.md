# Semantic Canvas — Product, Distribution & Monetization Strategy (Pre-v0.2.5)

> **Context:** Branch `release/v0.2.5` is cut from `v0.2.4` (`019c873`). This document incorporates our strategic alignment around **zero-AI-cost distribution**, a **Standalone Web App / PWA** (starting with a playable demo), **Open VSX**, **BYOK / 1-click OpenRouter**, **custom themes**, **Interactive HTML Export**, and **Pro upgrades across both VS Code and Web**.

---

## 1. Strategic Direction & Core Positioning

### What Makes Semantic Canvas Uniquely Valuable
Most spatial tools are either *dumb sticky-note whiteboards* (Miro, FigJam, Excalidraw, Obsidian Canvas) or *proprietary cloud note apps* (Heptabase, Muse, Kinopio). Semantic Canvas combines four rare ideas:

1. **AI-Powered Optical Semantic Zoom** — Unlike manual mind maps where *you* have to write separate titles, summaries, and notes, **Semantic Canvas automatically generates the right level of abstraction with AI models as you capture or import**. Zooming out smoothly reveals high-level concepts; zooming in reveals one-sentence takeaways and full editable prose.
2. **Layout Decoupled from Prose (Arrange Mode & Saved Views)** — View the exact same notes simultaneously as a Concept Map, an *Effort × Impact* 2D Quadrant, a 1D axis, or theme clusters with semantic colors — without duplicating or mutating your writing.
3. **In-Place, Goal-Grounded AI Thinking** — Lenses, Unfold (`Preview & Pick`), Stress-Test, Contradiction Scan, and Ask & Debate operate directly *on* the canvas with full awareness of your Canvas Goal and neighbors.
4. **Humans & AI Agents Co-Editing the Same Git-Versioned Spatial Board** — Deterministic Schema v2 JSON means humans arrange, zoom, and critique visually while AI agents read, add, link, and score cards on the exact same file — with full Git diffing and undo/redo.

### README & Positioning Messaging Upgrades (Action Items for v0.2.5)
- **Lead with Auto-Abstraction Zoom:** Explicitly highlight in the opening paragraph and hero bullets that *AI models automatically synthesize each card's Abstract title and Summary tier so zooming across abstraction levels works effortlessly without manual double-entry*.
- **Lead with Human + Agent Co-Editing & Git Versioning:** Dedicate a prominent above-the-fold pillar to *humans and AI agents co-editing the exact same spatial board and versioning every change in Git*.

### Architectural Advantage: Already ~90% Host-Agnostic
| Layer | Codebase Location | Coupling to VS Code |
| --- | --- | --- |
| **Core Engine** | `src/shared/*` (`schema`, `agentOps`, `prompts`, `parsers`, `history`, `demoProvider`, `contextBudget`, `svg`) | **0%** — pure TypeScript; runs in Browser, Node, Workers, Tauri. |
| **UI Application** | `src/webview/*` (Preact SPA + `canvas.css`) | **~2%** — talks to host strictly via 16 typed messages ([protocol.ts](file:///home/micstn/workspace/semantic_canvas/src/shared/protocol.ts) + [bridge.ts](file:///home/micstn/workspace/semantic_canvas/src/webview/bridge.ts)); themes flow through ~11 CSS variables with fallbacks. |
| **CLI Harness** | `src/cli/semcanvas.ts` | **0%** — standalone Node CLI. |
| **VS Code Host Adapter** | `src/host/*` | **100%** — file I/O, `vscode.lm`, menus, undo/redo. |

---

## 2. Target Audience & Market Reality

### Who Is the Target Audience? (Three Concentric Rings)

| Ring | Persona | Core Pain Semantic Canvas Solves | How They Discover & Run It | Willingness to Pay |
| --- | --- | --- | --- | --- |
| **Ring 1: Immediate Beachhead (Today)** | **Software Architects, Senior/Staff Engineers, AI-Native Builders, Technical PMs** | Turning messy specs, RFCs, research, and agent outputs into clear architecture/tradeoff maps versioned alongside code. | VS Code Marketplace, **Open VSX** (Cursor / Windsurf / Antigravity / VSCodium), GitHub, Hacker News, MCP. Uses Copilot (`vscode.lm`) or BYOK. | **High** (already expense dev tools; love \$29–\$49 one-time Pro or \$8/mo team tools). |
| **Ring 2: High-Value Expansion (Near-Term)** | **Researchers, PhDs, Strategists, Management Consultants, Policy/Legal Analysts, Non-Fiction Writers** | Drowning in 20+ papers/interviews/articles; need to zoom between thesis and evidence, stress-test claims via Lenses, and map tradeoffs on 2×2 quadrants. | **Standalone Web App / PWA** (via playable demo, Reddit `r/PKMS`, YouTube/X demos, Interactive HTML shares). Uses 1-click OpenRouter or Gemini key. | **Very High** (Heptabase charges \$12/mo, Miro \$10–\$20/mo, Obsidian Sync/Publish \$5–\$10/mo). |
| **Ring 3: Corporate Knowledge Workers (Medium/Long-Term)** | **PMs, Ops Leads, Business Analysts, Strategy & Marketing Teams** | Synthesizing decks, feedback, and roadmaps; presenting executive overviews while keeping drill-down details one zoom away. | First encounter Semantic Canvas as **viewers of Interactive HTML Exports or Shared Coworking Boards**; adopt via **Web PWA** or **corporate VS Code + Copilot**. | **High via corporate cards / team seats** once sharing & frictionless auth exist. |

### Why Your Instinct About Corporate VS Code Is Sharp
Your intuition that VS Code could become a broader corporate knowledge tool is **not far-fetched at all**:
- Inside enterprises, **VS Code + GitHub Copilot** is increasingly the *only* pre-approved, IT-vetted desktop app that combines local Markdown files, Git version control, and enterprise-compliant frontier AI agents (Copilot / Claude / Gemini).
- Product managers, analysts, technical writers, and consultants inside tech-forward companies are already opening VS Code / Cursor / Antigravity to run AI agents over folders of Markdown notes.
- **Best hedge:** Ship **both** (1) VS Code + Open VSX (captures corporate Copilot users with zero API-key setup!) **and** (2) the **Standalone Web App / PWA** (captures everyone outside IDEs from the exact same codebase!).

### Marketplace & Ecosystem Scale: VS Code vs. Other Tools (Especially Corporate)

| Ecosystem / Platform | Approximate Scale | Corporate / Enterprise Reality | Strategic Takeaway for Us |
| --- | --- | --- | --- |
| **VS Code (Microsoft Marketplace)** | **~50M MAU** (Visual Studio + VS Code combined; ~70–75% of all developers). | **Massive enterprise advantage:** Pre-approved on almost every corporate laptop; GitHub Copilot enterprise seats already paid by IT (gives our app **free, compliant AI** with zero BYOK friction!). | **Home base.** Easiest path to corporate adoption today because IT already approved VS Code + Copilot. |
| **Open VSX Registry** *(Cursor, Windsurf, Antigravity, VSCodium, Positron, Kiro, Gitpod)* | **Millions of AI-first users** (Cursor alone >1M DAU & strong Fortune 500 adoption; plus air-gapped/open-source corporate IDEs). | Captures the **highest-intent, AI-forward early adopters** and companies using self-hosted/vendor-neutral registries. | **Must-do in v0.2.5.** Literally 1 CI step (`ovsx publish`) + BYOK unlocks millions of power users who currently can't find us. |
| **JetBrains Marketplace** *(IntelliJ, PyCharm, WebStorm)* | **12.5M+ active users** (~24–28% dev share, deep Java/Kotlin/enterprise backend). | Very high enterprise willingness to pay, and JetBrains has built-in Marketplace billing. | **Defer.** Requires rebuilding host integration in Kotlin/JVM (unlike VS Code/Open VSX/Web which share 98% TypeScript). |
| **Obsidian Community Plugins** | **Millions of PKM users** (researchers, writers, devs, consultants). | Personal/prosumer heavy, growing consulting/research adoption. | **Optional future port** — shares webview JS, great pull for Ring 2 thinkers. |
| **Open Web (Standalone PWA)** | **Universal (billions of browsers; every corporate laptop has Chrome/Edge).** | Zero IT installation friction — a PM or VP can open a URL or interactive `.html` file immediately without admin rights! | **Essential companion to VS Code.** Bridges devs → corporate stakeholders and unlocks Ring 2 & Ring 3. |

---

## 3. Solving the "Zero AI Hosting Cost" + "Single-Button AI Connect" Challenge

You made an important constraint crystal clear: **you do NOT want to host or pay for AI inference endpoints**, and you want **minimal hosting costs**. Good news — modern browser APIs make this completely viable:

### A. Hosting Costs Breakdown (No AI Proxy Needed!)

| Component | Recommended Infrastructure | Realistic Monthly Cost |
| --- | --- | --- |
| **Standalone Web App / PWA + Playable Demo** | **Cloudflare Pages** or **GitHub Pages** (100% static JS/CSS/HTML) | **\$0 / month** (Cloudflare Pages includes unlimited static bandwidth!) |
| **License Key & Checkout (MoR)** | **Polar.sh** or **Lemon Squeezy** (Merchant of Record handles global VAT/sales tax) | **\$0 fixed** (~4–5% + \$0.50 per actual sale only) |
| **Offline-Verifiable License Validation** | Ed25519 signed token verified locally (or Polar/LS free validation API) | **\$0 / month** |
| **Shared / Coworking Area (Pro Feature)** | **Option 1 (Zero-server):** WebRTC P2P (`y-webrtc` + Yjs CRDT) or **Bring-Your-Own-Storage** (sync via user's GitHub repo / Google Drive / OneDrive).<br>**Option 2 (Managed Rooms):** Cloudflare Workers + Durable Objects + R2 (stores tiny ~50 KB `.semcanvas` JSON + WebSocket cursor sync — **no AI traffic!**). | **Option 1: \$0 / month**<br>**Option 2: \$0 free tier → ~\$5 / month** handles thousands of active coworking rooms! |

> **Key Insight:** Hosting a **static PWA + lightweight JSON coworking sync** costs almost nothing (\$0–\$5/mo). The only thing that gets expensive and risky is proxying LLM inference — and by staying **100% BYOK / OAuth / Local**, your worst-case cloud bill stays near zero even if you go viral on Hacker News!

### B. Can We Offer a "Single-Button Connect" for Claude / GPT / Gemini With ZERO Backend?
**YES!** There are four browser-safe ways to connect AI in a static Web App / PWA (and inside Open VSX / Cursor / VS Code) without running a backend server:

1. **"Connect with OpenRouter" — True Single-Button OAuth PKCE (*Best UX for Non-Technicals & Multi-Model Users*)**
   - OpenRouter natively supports **browser-side OAuth PKCE with full CORS support** — zero backend server needed!
   - **User flow:** Click one button (`Connect AI Models`) → redirects to `openrouter.ai/auth` → user signs in with Google/GitHub, sets an optional spend cap (e.g. \$5), clicks Approve → automatically returns to Semantic Canvas with a scoped key stored locally in their browser (`localStorage`) or VS Code (`SecretStorage`).
   - Immediately unlocks **Claude, GPT, Gemini, DeepSeek, Llama, and even free-tier models** in one unified dropdown — while billing goes directly to the user's OpenRouter account!
2. **Direct BYOK Paste (Zero Backend, Direct Browser CORS)**
   - **Google Gemini API** (AI Studio) — supports direct browser CORS calls *and* offers a generous free tier (easiest free path for anyone with a Google account!).
   - **OpenAI API** — supports direct browser CORS calls with user's API key.
   - **Anthropic Claude API** — supports direct browser CORS calls via the official `anthropic-dangerous-direct-browser-access: true` header (explicitly built for client-side BYOK apps!).
   - **Custom OpenAI-Compatible Endpoint** — works with **Ollama (`http://localhost:11434/v1`)**, LM Studio, corporate Azure OpenAI / LiteLLM proxies, Groq, Together, Mistral.
3. **VS Code Native `vscode.lm` (Inside VS Code)**
   - Remains the zero-config default inside VS Code when GitHub Copilot (or another `vscode.lm` provider) is present.
4. **Offline Demo Mode + Future Local Browser AI (`Chrome Prompt API` / WebGPU)**
   - Demo mode lets anyone experience the full canvas immediately without logging in; optional Chrome Built-in AI (`LanguageModel` / Gemini Nano) can later offer zero-setup basic offline abstraction right in Chrome.

---

## 4. Explaining the MCP + npm CLI Idea (What Does Output in Claude Actually Look Like?)

Right now, Semantic Canvas has 4 agent tools (`semcanvas_read`, `semcanvas_create`, `semcanvas_edit`, `semcanvas_export_markdown`), registered via `vscode.lm.registerTool`. That means **only GitHub Copilot inside VS Code** can call them.

**MCP (Model Context Protocol)** is the universal USB-C standard for connecting tools to **Claude Desktop, Claude Code, Cursor, Windsurf, Antigravity, and ChatGPT Desktop**. Wrapping our existing `src/shared/agentOps.ts` engine in a tiny ~150-line npm package (`npx @semcanvas/mcp`) lets *all* those AI apps read and edit `.semcanvas` files directly!

### Concrete Walkthrough: What Happens on Screen in Claude?

Imagine a user opens **Claude Desktop** (or **Claude Code** / **Cursor**) with `@semcanvas/mcp` enabled and types:

> **User in Claude:**
> *"Read these 3 architecture RFC markdown files in `/docs/rfcs/` and map the competing database proposals onto a new `db-decision.semcanvas` board, grouped by approach, with an Effort × Risk 2D quadrant view."*

**Step 1 — Behind the scenes (Tool Call):**
Claude calls `semcanvas_create` via MCP (passing cards, `ref` aliases, groups, links, and `addQuadrantView` scores). Our deterministic engine computes overlap-free coordinates and writes clean Schema v2 JSON to `db-decision.semcanvas`.

**Step 2 — What Claude outputs in chat (Text Response):**
```text
Created `db-decision.semcanvas` with 9 cards in 3 groups and a saved "Effort × Risk" 2D quadrant view:

• Postgres + pgvector (3 cards) — lowest operational risk, proven team skill
• DynamoDB + OpenSearch (3 cards) — highest scale, dual-write sync complexity
• SQLite + Litestream (3 cards) — simplest ops, vertical scaling ceiling
• Added 4 cross-links highlighting latency and migration trade-offs.

Open `db-decision.semcanvas` in VS Code or the Semantic Canvas Web App to zoom,
rearrange cards, or run Skeptical Reviewer lenses on each proposal.
```

*(Bonus: With emerging **MCP Apps / interactive tool views**, Claude Desktop and supporting hosts can even render a live zoomable read-only preview of the canvas directly inline inside the chat pane!)*

**Step 3 — The Human + Agent Round-Trip (The Real Magic):**
1. The user opens `db-decision.semcanvas` visually (in VS Code or the Standalone Web App).
2. They zoom out to see the whole structure, drag two cards to different risk positions on the 2D Quadrant, run the **Skeptical Reviewer** lens on the Postgres card, and add a sticky note: *"Wait — what about EU data residency?"*.
3. They switch back to Claude and say: *"I updated `db-decision.semcanvas` with a new EU residency concern and moved DynamoDB to High Risk. Read the board and draft our final ADR Markdown doc."*
4. Claude calls `semcanvas_read`, sees the human's exact spatial changes and notes, and synthesizes the final decision doc — with the whole evolution committed in Git!

**Why this matters strategically:** It makes `.semcanvas` a **shared visual workbench between humans and any AI agent**, driving Claude/Cursor/Antigravity users straight into Semantic Canvas!

---

## 5. Custom Themes (Essential for Both VS Code & Standalone Web App)

Because [canvas.css](file:///home/micstn/workspace/semantic_canvas/src/webview/canvas.css#L1-L15) already routes the entire UI through ~11 CSS custom properties (`--bg`, `--ink`, `--mute`, `--acc`, `--card`, `--line`, `--dot`, `--warn`, `--ui`), adding a **Theme System** is surprisingly clean and high-impact:

- **In VS Code:** Default remains `Match VS Code Theme`, plus an optional theme picker (`Paper Light`, `Warm Sepia / Editorial`, `Midnight Slate`, `Nord`, `High Contrast`, `Forest Ink`, etc.) so users who code in a dark theme can still think/write in a calm warm paper theme if they want!
- **In Standalone Web App / PWA:** Theme switching is mandatory (Auto OS Dark/Light + curated presets).
- **In Exported Interactive HTML:** Embeds the chosen theme (plus a Light/Dark toggle in the exported HTML viewer so recipients always get a crisp presentation!).
- **Monetization tie-in:** Core themes (`Auto / VS Code`, `Light`, `Dark`) are Free; curated **Editorial / Presentation Themes + Custom Brand Accent/Logo** can live in Pro!

---

## 6. Pro Upgrades Matrix: VS Code Extension vs. Standalone Web App / PWA

One **unified Pro license** (bought once via Polar.sh / Lemon Squeezy, activated by key or OAuth deep-link) unlocks Pro in **both** the VS Code / Open VSX extension *and* the Standalone Web App / PWA.

### Golden Rule for Free Tier (Never Break Trust or Viral Adoption)
- **Free Forever:** Opening, editing, zooming (Abstract / Summary / Detail), manual links/colors/groups, Markdown & URL import, Markdown export, core AI operations (via `vscode.lm`, BYOK, OpenRouter, Ollama, or Demo), 1–2 Saved Views, core themes, CLI & MCP agent tools.
- *Why:* Any teammate receiving a `.semcanvas` file in Git must be able to open and edit it without hitting a paywall.

### Proposed Pro Upgrades — Side-by-Side

| Pro Capability | VS Code / Open VSX Extension | Standalone Web App / PWA | Hosting Cost to You | Why People Gladly Pay |
| --- | --- | --- | --- | --- |
| **1. Interactive Single-File HTML Export** *(with zoom tiers, Saved View tabs, Lenses, theme toggle & optional custom branding)* | ✅ Export right from editor (`Export → Interactive HTML`) | ✅ Export right from browser (`Download Interactive HTML`) | **\$0** (generated 100% client-side!) | Turns a private thinking board into a polished, zero-install deliverable you can email to a VP, attach to a PR, or drop in Slack/Notion. |
| **2. Presentation / Walkthrough Mode** *(Prezi-style guided camera stops across cards & Saved Views + Slide/Marp/SVG/Hi-Res PNG export)* | ✅ | ✅ | **\$0** | Present directly from your canvas in meetings — zoom out for the executive overview, zoom in when someone asks for details! |
| **3. Shared / Coworking Area** *(Live multiplayer room with cursors, card comments, and shareable live link)* | ✅ Click *Start Coworking Session* → generates room link teammates open in VS Code or Web! | ✅ Native real-time multiplayer rooms + stakeholder review links | **\$0** (WebRTC P2P / GitHub sync) or **~\$5/mo** (Cloudflare Durable Objects) | Unlocks team brainstorming, live architecture reviews, and stakeholder feedback without forcing everyone into VS Code. |
| **4. Multi-Step Automated Workflows / Playbooks** *(1-click chained AI pipelines: RFC Red-Team Suite, Deep Research Synthesizer, Meeting-to-Roadmap, Multi-Lens Comparison Matrix)* | ✅ | ✅ | **\$0** (runs on user's `vscode.lm` / BYOK / OpenRouter) | Saves 15–30 minutes of repetitive prompting; delivers structured multi-view outputs in one click. |
| **5. Pro Themes & Visual Polish** *(Editorial Paper, Sepia, Midnight, Nord, High-Contrast, custom typography & branded HTML export headers)* | ✅ Override IDE theme with calm writing themes | ✅ Full theme studio + custom export styling | **\$0** | Makes exported boards & presentations look executive-ready instead of "developer dark mode". |
| **6. Codebase-to-Canvas Mapper & Spatial Git Diff** *(VS Code Exclusive Killer Wedge)* | ✅ Scan repo folders/PR diffs into live code-linked architecture cards + visually diff two Git commits of a `.semcanvas` | — *(or read-only via GitHub repo URL)* | **\$0** | Undeniable developer superpower that no generic whiteboard (Miro/Heptabase) can replicate. |
| **7. Workspace Knowledge Graph & Unlimited Saved Views** *(Cross-canvas linking, global search across all `.semcanvas` files, unlimited Saved Views & custom Lens Packs)* | ✅ Across workspace folder | ✅ Across local folder (File System Access API) / IndexedDB library | **\$0** | Scales from single-topic scratchpad to a permanent thinking system. |

### Pricing Structure That Fits Both Worlds
- **Solo Pro — One-Time License (\$39 one-time, includes 1 year of updates & forever use of your version)** *OR* **\$6/mo (\$49/yr):** Unlocks all zero-server Pro features across both VS Code and the Standalone Web App (Interactive HTML Export, Presentation Mode, Pro Themes, Multi-Step Playbooks, Codebase Mapper, Spatial Git Diff, Unlimited Saved Views, P2P Coworking).
- **Cloud / Team Add-on (Optional Later — \$9/mo Solo or \$15/seat/mo Team):** Persistent hosted Coworking Rooms, permanent live share URLs (`semcanvas.app/v/...`), async stakeholder commenting, and shared team template/lens libraries (backed by low-cost Cloudflare Durable Objects / R2 — still zero AI inference cost!).

---

## 7. Recommended Phased Roadmap Starting With `v0.2.5`

This sequence respects your constraints (**\$0 AI hosting**, **fast path to playable Web App**, **Open VSX**, **BYOK + 1-click OpenRouter**, **Themes**, and **Interactive HTML Export**):

### Phase 1 — `v0.2.5`: Distribution Unlock + Playable Web App + Themes
1. **README & Positioning Polish:** Highlight *AI auto-abstraction on optical zoom* and *Human + Agent Git-versioned co-editing*.
2. **Host Adapter Refactor (`src/webview/bridge.ts`):** Cleanly abstract the 16-message bridge so the exact same Preact app builds for **VS Code** AND **Standalone Web / PWA**.
3. **Theme System:** Add theme presets (`Match VS Code`, `Dark Slate`, `Paper Light`, `Warm Editorial`, `Nord`) in both VS Code and Web.
4. **Multi-Provider BYOK + 1-Click OpenRouter OAuth PKCE:**
   - Inside VS Code / Open VSX: `vscode.lm` (default) + OpenRouter + OpenAI + Anthropic + Gemini + Ollama (`SecretStorage`).
   - Inside Web App / PWA: Offline Demo (default for instant play) + **1-click "Connect with OpenRouter" PKCE** + direct Gemini/OpenAI/Anthropic BYOK + Ollama + File System Access API (open/save local `.semcanvas` files right from Chrome/Edge!).
5. **Publish to Open VSX Registry** in CI alongside VS Code Marketplace.
6. **Deploy Standalone Web App / Playable Demo** free on GitHub Pages / Cloudflare Pages.

### Phase 2 — `v0.2.6` / `v0.3.0`: Viral Sharing + First Paid Pro Wedge
1. **Self-Contained Interactive HTML Export** (zoomable Abstract/Summary/Detail + Saved Views + Lenses + Light/Dark theme toggle — single offline `.html` file).
2. **MCP Server (`@semcanvas/mcp`)** wrapping `src/shared/agentOps.ts` so Claude Desktop, Claude Code, Cursor, and Antigravity co-edit `.semcanvas` natively.
3. **Public Launch Wave** (`Show HN`, `r/vscode`, `r/PKMS`, `r/LocalLLaMA`, `r/cursor`, X, LinkedIn, Product Hunt) using the live Web Playground as the #1 link.
4. **Introduce Pro License (Polar.sh / Lemon Squeezy)** gating Interactive HTML Export (or unwatermarked/branded HTML + Presentation Mode + Pro Themes + Multi-Step Workflows + Codebase-to-Canvas) — with a clear 14-day trial or watermarked preview so users see the value before buying.

### Phase 3 — `v0.4.0+`: Shared Coworking Area & Team Expansion
1. **Shared / Coworking Rooms** (Yjs CRDT over WebRTC P2P or low-cost Cloudflare Durable Objects) accessible from both VS Code and Web PWA.
2. **Codebase-to-Canvas Mapper & Spatial Git Diff** for VS Code Pro.
3. **PWA Polish** (offline installable app icon, local multi-canvas library, drag-and-drop PDF/Markdown).

---

## 8. Open Decisions to Confirm Before We Write the `v0.2.5` Engineering Plan

1. **Scope of `v0.2.5`:** Does the **Phase 1 bundle** above (*Host Adapter + Standalone Web Playground/PWA + Themes + BYOK/OpenRouter + Open VSX + README messaging*) feel like the right size for `v0.2.5`, or would you like to include **Interactive HTML Export** in `v0.2.5` too (either free/watermarked preview first or ready for Pro)?
2. **Web App Hosting:** Do you already have a domain in mind (e.g. `semcanvas.app` / `semanticcanvas.dev`), or should we start with **GitHub Pages** (`https://micstn.github.io/semantic-canvas/`) so deployment is 100% automated inside this repo?
3. **Interactive HTML Export Paywall Timing:** Should we ship Interactive HTML Export *unlocked with a subtle badge* during the initial launch wave to maximize viral sharing (and gate *custom branding / presentation mode / coworking / pro themes / playbooks* in Pro), or gate Interactive HTML Export immediately?
