# Semantic Canvas — Marketing, Reach & Monetization Strategy (`v0.2.7+`)

> **Operating Constraints:** Zero backend database, zero AI inference hosting costs (100% user-provided AI via GitHub Copilot, personal API keys, local Ollama, or offline Demo mode), and zero user tracking. Distribution spans **VS Code Marketplace**, **Open VSX** (Cursor, Windsurf, Antigravity, VSCodium), and the standalone local-first web app at **[semcanvas.com](https://semcanvas.com)**.

---

## 1. Positioning & Core Messaging

Do **not** position Semantic Canvas as *"another sticky-note whiteboard"* (Miro, FigJam) or *"another note-taking app"* (Notion, Obsidian). Professionals switch tools when they need to turn **messy, multi-factor information into a clear structure and a defensible decision**.

- **Category Frame:** *AI-powered visual thinking & decision boards — local-first, private, and instantly shareable.*
- **Primary Hero Hook (Broad & Plain English):**
  > **"Zoom out for the big picture. Zoom in for the fine print. Turn messy notes into clear decisions."**
- **Supporting Pillars:**
  1. **Optical Semantic Zoom:** Write or paste messy notes once — AI automatically keeps your high-level titles and one-sentence summaries in sync, so zooming out reveals the structure without manual rewriting.
  2. **Multiple Perspectives on One Board:** Switch the exact same notes between a Concept Map, an *Effort × Impact* 2D priority matrix, and grounded analytical Lenses without duplicating or altering your prose.
  3. **Private & Local-First by Default:** No account, no cloud database, zero tracking. Everything is stored locally on your device — nothing is shared unless you decide to share a `.semcanvas` file (or exported HTML). Works directly with your existing GitHub Copilot or your own AI key.

### Long-Term App Vision & Core Communication Pillars (Adapt Gradually)

> Keep these 4 north-star themes in mind as copy, landing pages, demos, and future versions evolve:

1. **100% Local & Private by Default:** Everything is stored locally on your device — nothing is shared with anyone unless you explicitly decide to share a `.semcanvas` file (or exported HTML).
2. **The Two-Way AI Interface for Working with Ideas:** Not just a one-way note canvas — a visual interface for **two-way communication** between humans and AI. You sketch, organize, and challenge visually, *and* your AI agents can also organize, map, and write back to you on the board to explain ideas, processes, architectures, and topics.
3. **Visual AI Spatial Manipulation:** Inspect visually, zoom in and out between high-level concepts and fine detail, arrange into clusters, color-code, and align across any arbitrary axis or 2D grid — all automatically powered by your AI model.
4. **Zero-Friction Local & Free Entry Points:**
   - **Installable Local Web App (PWA):** Runs directly in your browser or as an installed local desktop/mobile app with everything stored locally.
   - **Free Ways to Start with AI:** Use **VS Code + GitHub Copilot Free** (zero API keys, Git-versioned boards, two-way agent editing) or **Google Gemini Free Tier** directly in the browser (free personal API key via Google AI Studio), plus local Ollama / LM Studio.

---

## 2. Target Audience — Professionals (Prioritized Rings)

| Priority | Professional Segment | Recurring Trigger Moment | Primary Entry Point | Why They Convert to Pro |
| --- | --- | --- | --- | --- |
| **Ring 1: Beachhead** | **Senior/Staff Engineers, Solutions Architects, Technical PMs** | Turning sprawling specs, design docs, and AI outputs into clear trade-off maps versioned alongside code. | VS Code Marketplace, Open VSX (Cursor / Windsurf / Antigravity), GitHub, Hacker News. Uses existing **Copilot** (zero setup friction). | Expense dev/productivity tools easily (\$49 one-time or \$8/mo); high value on automated workflows & Git integration. |
| **Ring 2: Broad Professional Expansion** | **Product Owners, Strategy Leads, Consultants, Marketing Directors, Researchers** | Prioritizing a quarterly roadmap, structuring a product launch, or synthesizing 20+ interviews/articles into an executive brief. | **`semcanvas.com`** (instant zero-signup demo), LinkedIn/X 20-second visual clips, Interactive HTML boards received from colleagues. | Already pay \$10–\$20/mo for Miro, Notion, or Heptabase; gladly pay for 1-click playbooks, presentation mode, and clean deliverables. |
| **Ring 3: Team & Enterprise Pull-Through** | **VPs, Directors, Cross-Functional Stakeholders** | Opening an exported **Interactive HTML** board or `?src=` link sent by a teammate — zero install, zero IT approval needed. | Shared `.html` deliverables and `semcanvas.com/?src=...` links. | Corporate cards / team seats for branded deliverables, live review sessions, and shared team playbooks. |

---

## 3. Reach Engine & 4-Week Organic Launch Playbook (\$0 Paid Ads)

### A. Built-In Product-Led Viral Loops
1. **Interactive Single-File HTML Export:** Every board exported as a standalone offline `.html` file and dropped in Slack, email, Notion, or a PR exposes 5–15 colleagues to Optical Zoom, Saved Views, and Lenses with zero friction — carrying an understated *"Made with Semantic Canvas · Try at semcanvas.com"* credit.
2. **"Template-as-Content" (`semcanvas.com/?src=...`):** Publish a curated set of real workplace templates under `examples/` (e.g., *Q3 Product Roadmap*, *AI Feature Rollout Trade-Offs*, *Product Launch Plan*, *Build vs. Buy Decision*, *Incident Post-Mortem*). Actionable live templates get bookmarked, shared in Slack channels, and forwarded far more than generic blog posts.
3. **20-Second Silent Visual Clips:** Semantic Zoom and Checklist-to-2D-Quadrant are inherently visual. Short silent-autoplay clips (especially in the calm **Warm Editorial** theme) stop scrollers on LinkedIn and X without needing audio or narration.

### B. Sequenced 4-Week Launch Wave
- **Week 1 — High-Intent Builder Wave:**
  - **Show HN** linking directly to `semcanvas.com` (mobile-ready, instant starter demos) with a crisp, honest maker post highlighting local-first privacy, zero cloud DB, AI optical zoom, and VS Code + Web parity.
  - **VS Code Marketplace & Open VSX Optimization:** Align title, summary, and keywords with high-intent searches (*spatial canvas, priority matrix, Copilot thinking tool, Markdown mind map*).
- **Week 2 — Cross-Functional Professional Reach (LinkedIn + Reddit):**
  - **LinkedIn (Primary Channel for PMs, Architects, Consultants, Marketers):** Publish 3 problem-first posts pairing 20-second Warm Editorial clips with live `?src=` template links in the first comment (*"Turn a messy 30-item list into an Effort × Impact matrix in 20 seconds"*, *"Zoom between executive summary and detailed plan on one board"*).
  - **Targeted Communities:** Tailored, workflow-specific posts (never copy-pasted) in `r/ProductManagement`, `r/softwarearchitecture`, `r/vscode`, `r/cursor`, `r/PKMS`, and `r/LocalLLaMA`.
- **Week 3 — Ecosystem & Curator Leverage:**
  - **MCP & AI Agent Directories** (once `@semcanvas/mcp` ships): Submit to Smithery, PulseMCP, and `awesome-mcp-servers` to capture Claude Desktop, Claude Code, Cursor, and Windsurf users passively.
  - **Niche Newsletters:** Pitch 5–10 high-trust product, engineering, and design newsletters (*TLDR Product*, *TLDR Dev*, *Dense Discovery*, *Superhuman AI*) with a 1-click `?src=` interactive board they can explore in 5 seconds.
- **Week 4 — Demand Validation Before Building Billing:**
  - Use the subtle **"Share feedback / Ideas"** link + a lightweight Pro early-access / feature-vote page to confirm which paid capabilities draw the highest purchase intent before investing in checkout & licensing code.

---

## 4. Monetization Strategy: Free → Pro Conversion

### Golden Rule: What Stays Free Forever
Never paywall core spatial editing or file compatibility — any colleague receiving a `.semcanvas` file must be able to open, zoom, and edit it cleanly without hitting a wall:
- Full canvas editing, Optical Semantic Zoom, manual links/colors/groups, Markdown & URL import, Markdown synthesis.
- 9 built-in Lenses, Ask & Debate, Unfold, 2D Quadrants & 1D Axes (e.g., up to 2–3 Saved Views per board), standard themes.
- Local-first web app, VS Code / Open VSX extension, CLI & MCP tools, and standard Interactive HTML export (with subtle attribution footer).

---

### Flagship Pro Pillar: One-Click Multi-Step Playbooks ("Workflows")

> **Why this is a standout paid wedge:** Professionals don't want to click 8 separate AI buttons in sequence or remember complex prompt recipes. **Playbooks** turn Semantic Canvas from a blank tool into a **repeatable thinking accelerator** — chaining multiple canvas operations (clustering, scoring, stress-testing, lens checks, contradiction scans, saved views, and executive synthesis) into **one click**, while running **100% on the user's own AI / Copilot at \$0 server cost to you**.

#### How Playbooks Work Visually (Transparent, Non-Destructive, Reversible)
1. User clicks **Playbooks** in the toolbar (or Action Palette) and picks a workflow — e.g., *Decision Pre-Mortem* or *Backlog to Priority Plan*.
2. A compact step progress bar shows each stage executing live on the board (*1/4 Grouping themes → 2/4 Stress-testing top risks → 3/4 Plotting Effort × Impact view → 4/4 Drafting 1-page summary*).
3. Every mutation lands cleanly on the canvas with Saved Views and full `history[]` undo support — nothing happens in a hidden black box.

#### High-Value Built-In Pro Playbooks (Cross-Functional Library)

| Playbook | Target Professionals | Automated Multi-Step Pipeline | Concrete Output |
| --- | --- | --- | --- |
| **1. Messy Notes → Priority Plan** | Product Owners, Managers, Founders | Import/parse items → Group by theme → Score & save **Effort × Impact** 2D Quadrant view → Color-code Quick Wins vs. Blockers → Draft 1-page Executive Summary. | Ready-to-share priority board + 1-page Markdown action plan. |
| **2. Proposal & Architecture Red-Team** | Architects, Senior Engineers, Tech Leads | Scan board for contradictions → Run **Skeptical Reviewer** & **Seasoned Practitioner** lenses on core cards → Unfold **Stress-Test** failure modes on highest-risk cards → Generate Risk & Mitigation brief. | Hardened design board with explicit failure modes and open questions. |
| **3. Multi-Stakeholder Perspective Matrix** | PMs, Marketers, Consultants, Execs | Run 3–4 selected Lenses (or Custom Personas) across chosen cards → Compare tensions & blind spots → Synthesize a tailored Stakeholder Alignment Brief. | Clear view of how Engineering, Finance, Leadership, and Customers will react. |
| **4. Deep Research & Article Synthesizer** | Strategists, Analysts, Researchers, Writers | Group imported sources by theme → Distill each cluster into a thesis card with sentence-level source attribution → Run Contradiction Scan across sources → Synthesize Structured Report. | Attributed literature/research map + structured report with zero copy-paste. |
| **5. Launch Readiness Check** | Marketing & Product Teams | Cluster campaign bets → Plot **Reach × Confidence** 2D Quadrant → Run **Outside Reader** & **Strict Editor** on messaging cards → Generate Launch Checklist & FAQ brief. | Sharpened positioning + ranked launch bets + stakeholder brief. |
| **6. Custom Playbook Builder** *(v2)* | Power Users & Teams | Let users chain their own 2–5 steps (choose Lenses, Saved Views, Accent rules, and Synthesis template) and export/share Playbooks as tiny `.json` recipes. | Repeatable personal or team review rituals. |

---

### Complete Paid Tiers & Pricing Architecture

One **unified Pro license** (via **Polar.sh** or **Lemon Squeezy** — \$0 fixed monthly fee, automatic global VAT/sales tax handling, offline-verifiable signed key stored locally so you keep your **no-account** promise!) unlocks Pro across **both VS Code / Open VSX and `semcanvas.com`**.

#### Tier 1: **Semantic Canvas Pro** *(Solo Professional — **\$49 one-time** with 1 year of updates, OR **\$8/mo / \$69/yr**)*
1. **One-Click Multi-Step Playbooks / Workflows** *(flagship productivity multiplier — see above)*.
2. **Custom Stakeholder Personas ("My Personas" + Communication Samples)** — private on-device personas (e.g. *VP of Finance*, *Lead Architect*) with *Challenge like them* & *Rewrite for them* modes + JSON backup/transfer (see [plan_0.2.7.md](plan_0.2.7.md#6-backlog-design-spec-custom-personas-deferred)).
3. **Presentation & Walkthrough Mode** — Prezi-style guided camera stops across zoom tiers and Saved Views, playable live in meetings and embedded inside exported Interactive HTML.
4. **Branded / Unwatermarked Deliverables & Visual Exports** — remove the attribution footer on Interactive HTML exports, add custom logo/title bar, plus crisp **SVG / Hi-Res PNG / Slide-ready Markdown (Marp)** exports.
5. **Pro Editorial Themes & Unlimited Saved Views** — curated presentation themes, custom brand accent color, and unlimited Saved Views per board.
6. **VS Code Pro Power Pack** — **Codebase-to-Canvas Mapper** (turn folders/PR diffs into clickable code-linked architecture cards) and **Visual Spatial Git Diff** (compare two commits of a `.semcanvas` visually).

#### Tier 2: **Teams / Coworking Add-On** *(Post-Traction — **\$12–\$15/seat/mo**)*
- **Live Multiplayer Coworking Rooms** (WebRTC P2P or low-cost Cloudflare Durable Objects at ~\$5/mo infra — still **\$0 AI hosting**): live cursors, async card comments, and permanent team review links (`semcanvas.com/r/...`).
- **Shared Team Playbook & Persona Packs** (standardized review rituals, brand voice, and buyer personas across the team).

---

## 5. Natural In-Product Conversion Triggers (Zero Nagging Popups)

Surface Pro naturally right at high-intent moments when a professional wants speed or a polished deliverable:
1. **Toolbar / Action Palette (`Playbooks`):** Show 1–2 runnable preview playbooks (or clear step preview) alongside the full Pro Playbook library.
2. **Interactive HTML Export dialog:** Clean optional toggle — `[ ] Remove footer credit & add custom logo (Pro)`.
3. **Lens Picker:** Visible **`+ Create Custom Persona`** entry right below the 9 built-in lenses (e.g., 1 free personal persona to experience the value, unlimited personas + communication samples in Pro).
4. **Top Toolbar / Canvas Menu:** Subtle **`Present (Walkthrough)`** entry.

---

## 6. Privacy-Respecting Growth Metrics (Zero User Tracking)

You can measure reach and Pro demand accurately without adding intrusive telemetry:
- **Reach:** Aggregate static edge analytics (Cloudflare / GitHub Pages pageviews & `?src=` template visits), VS Code Marketplace & Open VSX install counts, and social clip engagement/bookmarks.
- **Activation & Conversion Signal:** Click-throughs to the GitHub Issues / Feature-Vote board, template downloads, and signups on a lightweight **"Pro Early Access"** waitlist ranking which Pro pillar (*Playbooks*, *Custom Personas*, *Presentation Mode*, *Branded HTML*, *Coworking*) users want first.

---

## 7. Immediate Execution Sequence

1. **Finish & Ship `v0.2.7`:** Complete plain-language polish, mobile ergonomics, `?src=` Public URL Viewer, and re-record the 3 README GIFs (with the Product Roadmap clip in **Warm Editorial** theme).
2. **Seed the Template Gallery (`examples/`):** Ship 3–4 crisp, clickable workplace templates linked via `semcanvas.com/?src=...` for launch posts on LinkedIn, HN, and Reddit.
3. **Run the 4-Week Launch Wave & Measure Pull:** Use feedback votes to confirm whether **One-Click Playbooks + Custom Personas + Branded HTML / Presentation Mode** is the strongest `v0.3.0` Pro bundle.
