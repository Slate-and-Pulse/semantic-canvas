---
name: semantic-canvas
description: >-
  Read, create, update, organize, validate, and export Semantic Canvas
  (.semcanvas) spatial workspaces in VS Code or via the zero-dependency
  semcanvas CLI harness. Use whenever working with .semcanvas files, mapping
  system architecture or design trade-offs spatially, organizing Markdown
  checklists onto 2D quadrants, or synthesizing a canvas into a spec.
---

# Semantic Canvas — Agent Skill & Harness Guide

**Semantic Canvas** stores spatial thinking boards as deterministic, git-diffable **Schema v2 JSON** (`.semcanvas`) opened natively inside VS Code.

> [!IMPORTANT]
> **Never hand-edit raw `.semcanvas` JSON** unless unavoidable. Raw JSON often contains bulky `history[]` snapshots and inline SVG URIs, and hand-authored coordinates frequently overlap. Always prefer the **VS Code Native LM Tools** (when available) or the **`semcanvas` CLI harness** below — both guarantee Schema v2 validity, canonical sorted IDs, integer coordinates, and zero spatial overlaps.

---

## 1. Native VS Code Language Model Tools (Preferred Inside VS Code)

When running inside VS Code (e.g. GitHub Copilot Agent Mode or any VS Code Chat agent), Semantic Canvas natively registers four tools via `vscode.lm.registerTool`. Changes live-sync directly into any open `.semcanvas` editor with full VS Code undo/redo:

| Tool | Prompt Reference | Purpose |
| --- | --- | --- |
| `semcanvas_read` | `#semcanvasRead` | Read a compact semantic digest (`goal`, `views`, `groups`, `cards`, `edges`) without burning tokens on `history[]` or SVGs. Omit `path` to inspect the active canvas or list workspace canvases. Pass `cardIds` or `includeFullText: true` to read full prose. |
| `semcanvas_create` | `#semcanvasCreate` | Create a new `.semcanvas` file with `goal`, `addCards`, `addGroups`, `addEdges`, `importMarkdown`, and/or `addQuadrantView` — auto-laid-out cleanly and opened in VS Code. |
| `semcanvas_edit` | `#semcanvasEdit` | Apply atomic batch mutations (`setGoal`, `addCards`, `updateCards`, `deleteCardIds`, `addGroups`, `assignToGroup`, `addEdges`, `removeEdgeIds`, `importMarkdown`, `addQuadrantView`, `layout: "tidy" \| "groups"`). |
| `semcanvas_export_markdown` | `#semcanvasExport` | Export the whole board (or filtered `cardIds` / `groupId`) into clean grouped Markdown with connections. |

### Single-Call Batch Pattern (Use `ref` Aliases!)

When creating or expanding a board, assign short local `ref` aliases inside `addCards` so `addGroups`, `addEdges`, and `addQuadrantView` can wire everything together in **one atomic tool call**:

```json
{
  "path": "architecture.semcanvas",
  "goal": "Evaluate authentication options for the public API",
  "addCards": [
    {
      "ref": "jwt",
      "title": "Stateless JWTs",
      "summary": "Fast edge verification with zero session lookup, but revocation requires short TTLs.",
      "text": "Access tokens expire in 15 minutes; refresh tokens rotate on every use.",
      "accent": "teal",
      "role": "Option"
    },
    {
      "ref": "sessions",
      "title": "Redis Sessions",
      "summary": "Instant server-side revocation at the cost of a per-request cache hop.",
      "text": "Store opaque session IDs in Redis with sliding 7-day expiry.",
      "accent": "blue",
      "role": "Option"
    },
    {
      "ref": "risk",
      "title": "Token Theft Blast Radius",
      "summary": "Leaked stateless JWTs remain valid until expiry unless paired with a deny-list.",
      "text": "High-privilege endpoints should verify token version against a compact revocation bloom filter.",
      "accent": "rose",
      "role": "Risk"
    }
  ],
  "addGroups": [
    { "label": "Auth Mechanisms", "cardIds": ["jwt", "sessions"] },
    { "label": "Security Risks", "cardIds": ["risk"] }
  ],
  "addEdges": [
    { "from": "risk", "to": "jwt", "label": "threatens" },
    { "from": "sessions", "to": "risk", "label": "mitigates" }
  ],
  "addQuadrantView": {
    "name": "Effort × Impact",
    "xLow": "Low Effort",
    "xHigh": "High Effort",
    "yLow": "Low Impact",
    "yHigh": "High Impact",
    "scores": [
      { "cardId": "jwt", "x": 0.3, "y": 0.85 },
      { "cardId": "sessions", "x": 0.55, "y": 0.78 },
      { "cardId": "risk", "x": 0.25, "y": 0.92 }
    ]
  },
  "layout": "groups"
}
```

---

## 2. Terminal / Coding-Agent CLI Harness

For terminal-based agents (Antigravity, Claude Code, Codex, Cursor, CI scripts), Semantic Canvas bundles a zero-dependency Node CLI at `<SEMCANVAS_CLI_PATH>` (or `dist/cli.js` inside the Semantic Canvas repo):

```bash
# Compact, token-efficient inspection (strips history[] and SVGs)
node "<SEMCANVAS_CLI_PATH>" inspect design.semcanvas --json

# Read full prose for specific cards or filter by query
node "<SEMCANVAS_CLI_PATH>" inspect design.semcanvas --cards c_1,c_2 --full --json
node "<SEMCANVAS_CLI_PATH>" inspect design.semcanvas --query "latency" --json

# Create a new canvas from JSON ops (via stdin or --ops-json)
node "<SEMCANVAS_CLI_PATH>" create arch.semcanvas --ops - <<'EOF'
{
  "setGoal": "Map checkout service bottlenecks",
  "addCards": [
    { "ref": "db", "title": "Primary DB Locks", "summary": "Hot inventory rows serialize writes.", "accent": "rose", "role": "Bottleneck" },
    { "ref": "queue", "title": "Async Order Queue", "summary": "Decouple payment webhooks from fulfillment.", "accent": "teal", "role": "Fix" }
  ],
  "addEdges": [{ "from": "queue", "to": "db", "label": "relieves" }]
}
EOF

# Edit an existing canvas (live-reloads automatically if open in VS Code!)
node "<SEMCANVAS_CLI_PATH>" edit arch.semcanvas --tidy

# Turn a Markdown checklist or heading-structured spec into a grouped canvas
node "<SEMCANVAS_CLI_PATH>" import-md sprint.semcanvas tasks.md --mode list

# Export canvas to clean grouped Markdown
node "<SEMCANVAS_CLI_PATH>" export-md arch.semcanvas --out arch.md

# Validate Schema v2 invariants and auto-fix spatial overlaps
node "<SEMCANVAS_CLI_PATH>" validate arch.semcanvas --fix --json
```

---

## 3. Authoring Guidelines for High-Quality Boards

1. **Always set a crisp `goal`** — every human-triggered AI lens, unfold, or debate inside VS Code inherits `doc.goal` as grounding context.
2. **Write three clean semantic tiers per card**:
   - `title`: 2–5 punchy words (shown at **Abstract** zoom `< 0.7x`).
   - `summary`: 1 sharp, standalone sentence (shown at **Summary** zoom `0.7x–1.5x`).
   - `text`: Full Markdown prose, bullets, or code snippets (shown at **Detail** zoom `>= 1.5x` and Reader).
3. **Use semantic accents consistently**:
   - `teal` — strengths, decisions, completed items, mitigations
   - `blue` — core concepts, options, evidence, to-do items
   - `amber` — open questions, trade-offs, medium risk
   - `rose` — blockers, high risks, contradictions
   - `purple` — bridges, syntheses, meta-insights
4. **Never guess card coordinates** — omit `x`/`y` so the engine places cards with `findFreeSpot`, or pass `"layout": "groups"` / `"layout": "tidy"` to guarantee zero overlaps.
5. **Respect user edits** — before modifying an existing `.semcanvas` file, always inspect it first (`semcanvas_read` or `inspect --json`) so you preserve existing card IDs, groups, and user-written prose.
