# Semantic Canvas `v0.2.7` — Engineering Plan & Launch Polish

> **Context:** `v0.2.6` shipped the Standalone Web App / PWA (`https://semcanvas.com`) and pulled forward **Interactive Single-File HTML Export** across both VS Code and Web. `v0.2.7` builds on top of `release/v0.2.6` (new branch `release/v0.2.7`) and focuses on **broad-audience clarity**, **zero-friction public URL viewing (`?src=<url>`)**, and **Launch Wave readiness**, while preserving the agreed **Custom Personas** design in the backlog for a follow-up release.

---

## 1. Locked-In Decisions (From Design Review)

1. **Git Branching:** Cut `release/v0.2.7` from `release/v0.2.6`.
2. **Plain-Language Register:** Plain English everywhere user-visible (**Web App, VS Code extension, Interactive HTML Viewer, and `README.md`**), keeping only widely known product/file terms (`Git`, `Markdown`, `VS Code`, `Ollama`, `API key`).
3. **3 Universal Starter Demos (`src/webview/demos.ts`):**
   - **Demo 1 (`tasks`):** *Q3 Product Roadmap & 2D Matrix*
   - **Demo 2 (`architecture`):** *Launching an AI Support Assistant* (architecture + risk + product trade-offs)
   - **Demo 3 (`campaign`):** *New Product Launch Plan* (fictional product)
4. **Public URL Viewer (`?src=<url>`):** Opens in **clean Read-Only mode** (zoom, Saved Views, Lenses, Spotlight, Theme — skipping first-visit demo prompt and leaving local boards untouched) with a 1-click **"Open Editable Copy"** button in the top bar that saves to browser boards and clears `?src=`.
5. **URL Discoverability & Live Showcase:** Add **"Open from URL…"** inside [BoardsModal.tsx](file:///home/micstn/workspace/semantic_canvas/src/web/BoardsModal.tsx) AND commit a clean showcase board (`examples/ai-support-assistant.semcanvas`) linked via `https://semcanvas.com/?src=...` at the top of `README.md`.
6. **Feedback Link:** Point to GitHub Issues (`https://github.com/micstn/semantic-canvas/issues`) via a subtle **"Share feedback / Ideas ↗"** link inside the Canvas Menu (`⋯`) and About modal in **both Web and VS Code**.
7. **Demo GIFs (`assets/demos/*.gif`):** Re-record all 3 GIFs as part of `v0.2.7`, **only right before final release once all UI, copy, and demos are confirmed**, with the **product/roadmap recording shot in the Warm Editorial theme**.
8. **Backlog (Deferred — Not in `v0.2.7`):** Custom Personas (*My Personas* private default + optional *Save inside this board* toggle; strip private prompt & communication samples from saved cards while keeping generated lens text visible everywhere) documented in [Section 6](#6-backlog-design-spec-custom-personas-deferred).

---

## 2. Workstream 1 — Plain-Language UI Copy Polish

**Rule:** Plain English everywhere user-visible (Web, VS Code, HTML Viewer, and `README.md`), keeping only widely known terms (`Git`, `Markdown`, `VS Code`, `Ollama`, `API key`). Remove `BYOK`, `PKCE`, `IndexedDB`, `Offline Mock`, `deterministic`, `passive XML data tags`, `RFC`, `ICP`, `GTM`, `WAL`, `CDC`, `LSN`, `2PC`, `PSP`, `INP`.

### File-by-File Copy Updates

| File | Current Jargon | Plain-Language Replacement |
| --- | --- | --- |
| `src/web/ConnectAiModal.tsx` | `"Browser-direct BYOK with zero server proxy. Keys stay strictly in your local browser storage."` | `"Connect your own AI key directly from your browser. Your keys stay private on this device and never touch our servers."` |
| `src/web/ConnectAiModal.tsx` | `"Or connect directly in your browser (BYOK)"` | `"Or connect your own AI key"` |
| `src/web/ConnectAiModal.tsx` | `"built-in deterministic responses"` | `"built-in sample responses — no account or API key needed."` |
| `src/web/ConnectAiModal.tsx` | `"Sign in to import a scoped key, or set model to openrouter/free for free-tier models."` | `"Already use OpenRouter? Sign in to connect automatically, or enter openrouter/free as the model to try free models."` |
| `src/web/ConnectAiModal.tsx` | `"Primary reasoning model"` / `"Endpoint Base URL"` | `"Main AI model"` / `"Local server URL"` (keep the `OLLAMA_ORIGINS` tip neatly framed as a small setup note for local Ollama users). |
| `src/web/BoardsModal.tsx` | `"Auto-saved locally in your browser (IndexedDB), or open & edit real .semcanvas files directly on disk."` | `"Saved automatically in your browser, or open and edit .semcanvas files directly on your computer."` |
| `src/web/BoardsModal.tsx` | `"Co-edit in Git with Copilot & AI Agents"` | `"Work in VS Code with GitHub Copilot & AI assistants"` (mention saving alongside project files in Git clearly in the subtitle). |
| `src/webview/components/AboutModal.tsx` | `"Built-in Demo / Offline Mock provider"` | `"Built-in Demo Mode (works offline)"` |
| `src/webview/components/AboutModal.tsx` | `"Plain .semcanvas JSON (schema v2), diffable in git with zero telemetry. All card prose is sent inside passive XML data tags with zero model tools attached."` | `"Saved as portable .semcanvas files with zero tracking. Your notes go straight to your chosen AI model and never touch our servers."` |
| `src/webview/components/TopToolbar.tsx` | `"Running in built-in Demo / Offline Mock mode."` | `"Using Built-in Demo Mode (offline sample AI)."` |
| `src/webview/components/TopToolbar.tsx` | `"Export a self-contained offline .html viewer..."` | `"Save as an interactive webpage (.html) anyone can open and zoom offline."` |
| `src/web/webHost.ts` & `src/host/lm.ts` | `"Demo / Offline Mock"`, `"saved BYOK key"`, `"Configure BYOK AI provider..."`, `"BYOK / Local"` | `"Demo Mode (Offline)"`, `"your saved API key"`, `"Connect your own AI key or local Ollama model"`, `"API Key / Local"` |
| `src/shared/llmProviders.ts` | `"Direct Anthropic Messages API"`, `"Direct Google AI Studio API"`, `"OpenAI-compatible gateway"` | `"Use your Anthropic Claude key directly"`, `"Use a Google Gemini key (free personal tier available)"`, `"Run a local AI model on your computer (Ollama, LM Studio, or custom server)"` |
| `src/shared/schema.ts` | `bestFor: 'Stress-testing claims, RFCs, research synthesis, and strategy memos'` | `bestFor: 'Stress-testing claims, proposals, research, and strategy memos'` |
| `package.json` | Settings/command descriptions mentioning `BYOK`, `deterministic offline Demo provider` | Plain English (`your own API key`, `Built-in offline Demo mode`). Keep `"byok"` only if helpful in `keywords[]` search tags or remove if unneeded. |
| `README.md` | Opening paragraphs referencing `BYOK`, `RFC`, `ICP`, `GTM`, `PWA` | Lead with clear everyday language (*"use GitHub Copilot, your own AI key, local Ollama, or offline Demo mode"*) + top live playground & `?src=` showcase links. |

---

## 3. Workstream 2 — Universally Understandable Starter Demos (`src/webview/demos.ts`)

**Design Standard:** Every demo is immediately understandable to a **high-level software engineer, architect, product owner, AND marketing person**, while preserving 3 visually distinct layouts and showcasing Optical Zoom, Lenses, Unfold Stress-Test trays, Bridge cards, 2D Quadrants, 1D Axes, Markdown checklists, and Synthesize.

### Demo 1: `Q3 Product Roadmap & 2D Matrix` *(id: `'tasks'`)*
- **Visual Silhouette:** 8 wide roadmap cards stacked in 2 clean vertical columns (*Launch Must-Haves* & *Growth & Adoption*) + 1-click **Effort × Impact** 2D Quadrant Saved View.
- **8 Relatable Cross-Functional Cards:**
  1. **Speed Up Mobile Checkout** *(Must-Have, Rose)* — Android shoppers wait nearly 3 seconds on the payment screen, driving a 14% drop-off before purchase. Checklist: measure real phone wait times, delay non-essential scripts, target under 0.6s response across 500 test checkouts. *(2 Lenses: Seasoned Practitioner, Strict Editor)*
  2. **Prevent Duplicate Billing Charges** *(Must-Have, Rose)* — Flash-sale traffic spikes caused billing updates to retry and leave some customer plans out of sync. Checklist: test 5× peak volume, ignore repeated payment notices safely, alert the team if retries fail.
  3. **Upgrade Account Session Security** *(Security, Amber)* — Old 30-day login sessions stay active on other devices even after a password reset. Checklist: move to short-lived auto-refreshing sessions, verify instant sign-out across devices, document one-click rollback.
  4. **Automate Nightly Recovery Drills** *(Reliability, Amber)* — Backups run daily, but we haven't practiced a full restore since adding the new billing tables. Checklist: run automated nightly test restores in staging, verify data completeness, alert if restore exceeds 15 minutes.
  5. **Simplify First-Time Setup** *(Quick Win, Teal)* — Nearly half of new signups leave an empty workspace before completing their first task. Checklist: show 3 starter templates on first visit, guide new users to one quick win in under 2 minutes. *(1 Lens: Future Historian)*
  6. **Record 20-Second Product Clips** *(Quick Win, Teal)* — Customers scan short visuals before reading release notes. Three focused silent clips under 20 seconds: list-to-matrix, zoom-to-detail, and one-click summary export.
  7. **Add One-Click Team Invites** *(Expansion, Blue)* — Early teams want to invite teammates and stakeholders via a shareable link with Viewer or Editor access, without manual admin setup.
  8. **Improve Light & Dark Readability** *(Polish, Blue)* — Audit badge contrast, card borders, and keyboard focus outlines across Light, Warm Editorial, and Dark themes.

### Demo 2: `Launching an AI Support Assistant` *(id: `'architecture'`)*
- **Visual Silhouette:** Asymmetric multi-tier decision map with rich multi-paragraph prose, an unfolded **Stress-Test** sibling tray on the right, a central **Bridge** card, 6 Lenses across 2 cards, and a 1D **Quick Guardrail ↔ Long-Term Architecture** Saved View.
- **Groups:** *Core Design & Accuracy* + *Safety, Cost & Fallback*.
- **Cards:**
  1. **Answer Only from Approved Help Docs** *(Core Design, Teal)* — Letting a general AI model answer customer questions from memory leads to confident, wrong policies. Ground every reply strictly in our live Help Center and return clickable source citations so both customers and agents can verify answers immediately. *(4 Lenses: Skeptical Reviewer — "Stale help articles still cause wrong answers", Seasoned Practitioner — "Keep doc updates syncing within minutes, not nightly", Systems Thinker — "Support quality now depends on documentation hygiene", Curious 9-Year-Old — "Do customers actually want chat, or just better search?")*
  2. **Confidence Score & Strict Refusal Rule** *(Safety Rule, Blue)* — When the assistant isn't highly confident an answer matches an approved policy (especially refunds, cancellations, or billing disputes), refuse to guess and surface the relevant help article or offer a human agent immediately.
  3. **Unfolded Stress-Test Tray (2 sibling cards attached to Card 1):**
     - **Wrong Refund Promise Goes Viral** *(Failure Mode, Rose)* — If a user tricks the assistant into promising an unauthorized discount or refund, support still absorbs the reputation hit unless financial actions remain locked behind human approval.
     - **Outage Traffic Multiplies AI Costs** *(Scale Limit, Amber)* — During a product outage, support volume can jump 10× in an hour; without a shared cached answer for known incidents, AI spend spikes right when customers only need a single status banner.
  4. **Seamless Human Handoff with Context (Bridge Card)** *(Bridge, Purple)* — The biggest complaint about support bots is repeating your story to a human. Pass a 3-bullet summary, customer tier, and tried steps straight into the agent queue whenever escalation triggers. *(2 Lenses: Thoughtful Contrarian — "Let VIP and frustrated users skip the bot entirely", Patient Teacher — "Think of it like a hospital triage nurse handing a clear chart to the doctor")*
  5. **Customer Privacy & Data Boundaries** *(Trust Risk, Rose)* — Never send payment details, passwords, or private account records into AI prompts without redaction, and confirm zero model-training retention with our AI vendor before turning this on for business accounts.
  6. **Instant Fallback to Guided Search** *(Mitigation, Amber)* — If the AI provider slows past 3 seconds or goes down, silently switch the widget to fast keyword search + direct ticket submission so customers never stare at a broken spinner.

### Demo 3: `New Product Launch Plan` *(id: `'campaign'`)*
- **Visual Silhouette:** 3-tier top-down Launch Map (*Core Story & Audience* → *Try-Before-You-Buy Experience* Bridge → *Launch Channels* & *Buyer Questions & Success Goals*) + 5 Lenses + **Reach × Confidence** 2D Quadrant Saved View.
- **Cards (Fictional collaborative planning app — zero self-meta or niche acronyms):**
  1. **Core Story: One Clear Before & After** *(Core Story, Teal)* — Skip vague buzzwords. Anchor the homepage and launch post on one concrete shift: turning scattered meeting notes and 10-page docs into a single clear plan leadership can review in 5 minutes. *(3 Lenses: Outside Reader, Thoughtful Contrarian, Curious 9-Year-Old)*
  2. **Who Feels the Pain Most** *(Audience, Blue)* — Product leads, engineering managers, and strategy owners preparing for weekly leadership reviews — people who judge a new tool in under 3 minutes and immediately share outputs with 5–15 teammates.
  3. **Try-Before-You-Buy Playground (Bridge)** *(Growth Loop, Purple)* — Replace "Book a Demo" forms with an instant interactive sample right on the homepage, plus shareable read-only briefs that carry a subtle link back so colleagues discover the app organically.
  4. **Community & Partner Launch Wave** *(Channel, Teal)* — Sequence a problem-first launch post, live walkthroughs with early customer champions, and features in 3 trusted product, engineering, and marketing newsletters.
  5. **20-Second Silent Demo Clips** *(Content, Teal)* — Social feeds reward instant visual clarity with sound off: 0–4s messy notes, 4–12s instant priority matrix, 12–18s clean executive summary export.
  6. **Security & Privacy One-Pager** *(Objection, Amber)* — Give internal champions a 3-bullet privacy summary they can paste straight into an IT review ticket: local files, zero tracking, and direct connection to their company's approved AI provider. *(2 Lenses: Strict Editor, Outside Reader — "Explain privacy in plain English instead of security acronyms")*
  7. **Week-2 Usage & Retention Goals** *(Metrics, Blue)* — Measure real value rather than vanity signups: >40% of homepage visitors interact with the live sample, >25% export their first summary, and track repeat usage in week 2.

---

## 4. Workstream 3 — Public URL Viewer (`?src=<url>`), Open from URL & Feedback Link

### A. URL Parsing & Safe Fetch (`src/web/remoteSource.ts`)
- Parse `?src=<url>` on boot in `WebHostController.initializeOnReady()`.
- Automatically normalize GitHub web URLs:
  - `https://github.com/<owner>/<repo>/blob/<ref>/<path>` → `https://raw.githubusercontent.com/<owner>/<repo>/<ref>/<path>`
- Strict validation:
  - Allow `https:` URLs (plus `http://localhost` / `http://127.0.0.1` for local dev & Playwright E2E tests). Reject `javascript:`, `data:`, `file:`, and arbitrary `http:` URLs.
  - Enforce 15s fetch timeout, 5 MB payload ceiling, and Schema v2 validation via `parseCanvasDocument()`.
  - Derive readable `boardTitle` from URL filename (e.g., `ai-support-assistant.semcanvas` → `ai-support-assistant`).

### B. Read-Only Web Mode & "Open Editable Copy" (`src/web/webHost.ts`, `src/shared/protocol.ts`, `src/webview/components/TopToolbar.tsx`)
- Extend `HostConfigState` with optional `remoteSourceUrl?: string` and `WebShellAction` with `'cloneRemoteBoard'` (plus `'openUrl'` if triggered from `BoardsModal`).
- When `?src=` loads cleanly:
  - Enter read-only mode (`readOnly: true`, `hostKind: 'web'`) — skip first-visit demo picker and never overwrite existing IndexedDB boards.
  - Top toolbar displays board title + `Read-only` badge + prominent **"Open Editable Copy"** primary button alongside `Fit`, `Links`, `Spotlight`, `Theme`, and read-only `Export` options.
- Clicking **"Open Editable Copy"**:
  - Persists the loaded board as a new IndexedDB board, sets it active, removes `?src=` via `window.history.replaceState`, switches `readOnly` to `false`, broadcasts updated config, and shows a plain-language confirmation toast (*"Saved an editable copy to your browser"*).
- Graceful failure recovery: if fetch fails (404, CORS, offline) or JSON is invalid, fall back cleanly to the normal workspace and show a clear plain-language notification explaining why the URL couldn't be opened.

### C. "Open from URL…" in `BoardsModal.tsx`
- Add a clean **"Open from URL…"** button/inline prompt inside `BoardsModal.tsx` where users can paste any public GitHub or HTTPS `.semcanvas` link.
- Loads the remote board in Read-Only mode and updates `?src=<url>` in the address bar via `window.history.replaceState` so the viewer link is immediately shareable.

### D. Showcase Board & Feedback Links
- Commit `examples/ai-support-assistant.semcanvas` (generated cleanly from our rewritten Demo 2) so `README.md` features a working 1-click **"Open live example board ↗"** link (`https://semcanvas.com/?src=https://github.com/micstn/semantic-canvas/blob/main/examples/ai-support-assistant.semcanvas`).
- Add a subtle **"Share feedback / Ideas ↗"** link (`https://github.com/micstn/semantic-canvas/issues`) inside:
  - `AboutModal.tsx` (both Web & VS Code)
  - `TopToolbar.tsx` Canvas Menu (`⋯` → Canvas section, both Web & VS Code)

---

## 5. Verification, GIF Recording & Release Checklist

1. **Automated Tests (`npm test`):**
   - Unit tests for `normalizeRemoteCanvasUrl()` (GitHub `blob` → `raw`, scheme rejection, filename extraction) and all 3 rewritten starter demos (Schema v2 validity, zero overlaps, saved views intact).
   - Host tests (`npm run test:host`) updated for plain-language labels.
   - Webview Playwright tests (`npm run test:webview`) passing with updated demos.
   - Web App Playwright tests (`npm run test:web`) verifying:
     - `?src=<local-http-url>` opens directly in read-only mode (no welcome modal), renders board, and **"Open Editable Copy"** promotes it to IndexedDB while clearing `?src=`.
     - **"Open from URL…"** flow inside `BoardsModal`.
     - Invalid / 404 `?src=` recovers gracefully with a clear error message.
     - Zero console errors across Web App and exported Interactive HTML.
2. **Final Confirmation → Re-record 3 README GIFs (`assets/demos/*.gif`):**
   - **Only after** all UI copy, demos, and `?src=` features are implemented, tested, and visually confirmed:
   - Re-record the 3 workflow GIFs using the new plain-language demos.
   - **Requirement:** Shoot the **Product Roadmap / 2D Matrix** recording in the **Warm Editorial** theme.
3. **Version Bump & Local VS Code Reinstall (`AGENTS.md`):**
   - Bump version to `0.2.7` across `package.json`, `package-lock.json`, `CHANGELOG.md`, fallback version strings, and `README.md`.
   - Run `npm run package`, `code --uninstall-extension micstn.semantic-canvas`, and `code --install-extension semantic-canvas-0.2.7.vsix --force`.

---

## 6. Backlog Design Spec: Custom Personas (Deferred)

> **Status:** Agreed architecture — parked in backlog for a future version (not implemented in `v0.2.7`).

### Core Concept
Let users create custom reviewer/rewrite personas modeled on real stakeholders or voices — e.g., *"Joe from Architecture — pushes back on operational complexity; here are 3 of his Slack/email messages"* — with **zero backend servers and zero user accounts**.

### Agreed 3-Bucket Storage Model
1. **My Personas (Private — Default):**
   - **Web App:** Stored locally in browser storage (`semcanvas:web:personas:v1`), automatically available across all boards on that device.
   - **VS Code:** Stored in VS Code User Settings (`semanticCanvas.personalLenses`), syncing via VS Code Settings Sync and never written to the project repo.
   - **Portability:** 1-click **Export / Import Personas (`.json`)** to copy personal personas between Web and VS Code without cloud accounts.
2. **Board Personas (Shared — Explicit Opt-In Toggle: *"Save inside this board"*):**
   - Stored inside `.semcanvas` as an optional additive Schema v2 field (`boardLenses?: CustomLensPreset[]`, deterministically sorted by ID).
   - Ideal for shared project profiles (*Enterprise Buyer*, *Compliance Reviewer*, *Brand Voice*) that teammates opening the file inherit automatically.
3. **Built-in Lenses:** Existing 9 universal persona lenses (`DEFAULT_LENS_PRESETS`).

### Agreed Privacy Protection Rule
- When a **Personal Persona** is applied to a card, **strip the private persona's prompt and communication samples** before persisting `card.lenses[]` inside `.semcanvas` (store `prompt: ''` alongside the display label and generated `title`, `summary`, `body`, `keyPoints`).
- The generated lens output remains visible everywhere (including shared files and HTML exports), while private candid notes and pasted Slack/email samples never leak into `.semcanvas` or Git.

### Persona Builder UX & Prompt Design
- **Fields:**
  - `name` (e.g. `Joe — Architecture`)
  - `description` (who they are & what they care about)
  - `mode`: `challenge` (*Challenge like them*) | `rewrite_for` (*Rewrite to win them over*) | `voice` (*Write in their style*)
  - `writingSample` *(optional, up to ~2,000 chars of real emails/messages, passed in a dedicated passive `<writing_sample>` tag separate from the `<lens>` cap, with anti-caricature prompting)*
  - `scope`: `personal` *(default, 🔒 Private to this device)* | `board` *(📄 Shared inside this board)*
