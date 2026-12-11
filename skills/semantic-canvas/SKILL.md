---
name: semantic-canvas
description: >-
  Read, create, update, organize, validate, and export Semantic Canvas
  (.semcanvas) spatial workspaces via native VS Code LM tools, the zero-dependency
  stdio MCP server (`semcanvas mcp`), or the CLI harness. Use whenever working
  with .semcanvas files, mapping system architecture or design trade-offs
  spatially, organizing Markdown checklists onto 2D quadrants, or synthesizing
  a canvas into a spec or offline interactive HTML board.
---

# Semantic Canvas - Agent Skill & Harness Guide

**Semantic Canvas** stores spatial thinking boards as deterministic, git-diffable **Schema v2 JSON** (`.semcanvas`) opened natively inside VS Code or at `https://semcanvas.com`.

> [!IMPORTANT]
> **Never hand-edit raw `.semcanvas` JSON** unless unavoidable. Raw JSON often contains bulky `history[]` snapshots and inline SVG URIs, and hand-authored coordinates frequently overlap. Always prefer the **VS Code Native LM Tools**, the **stdio MCP server (`semcanvas mcp`)**, or the **`semcanvas` CLI harness** below. All three guarantee Schema v2 validity, strict field validation with typo hints, canonical sorted IDs, integer coordinates, and zero spatial overlaps.

---

## 1. Native VS Code LM Tools & Stdio MCP Server

Inside VS Code (GitHub Copilot Agent Mode and VS Code Chat), Semantic Canvas registers five native tools via `vscode.lm.registerTool` with live editor sync and undo/redo. Outside VS Code (Claude Desktop, Claude Code, Cursor, Windsurf, Antigravity), launch the exact same five tools over stdio MCP via `semcanvas mcp --root .` (or `npx -y semantic-canvas mcp --root .`):

| Tool | VS Code Ref | Purpose |
| --- | --- | --- |
| `semcanvas_read` | `#semcanvasRead` | Read a compact semantic digest (`goal`, `views`, `groups`, `cards`, `edges`) without burning tokens on `history[]` or SVGs. Omit `path` to inspect the active/sole canvas or list workspace canvases. Pass `cardIds` or `includeFullText: true` to read full prose. |
| `semcanvas_create` | `#semcanvasCreate` | Create a new `.semcanvas` file with `goal`, `addCards`, `addGroups`, `addEdges`, `importMarkdown`, and/or `addQuadrantView` (refuses to overwrite existing files unless `overwrite: true`). MCP also supports one-shot `exportHtmlPath`. |
| `semcanvas_edit` | `#semcanvasEdit` | Apply strict, atomic batch mutations (`setGoal`, `addCards`, `updateCards`, `deleteCardIds`, `addGroups`, `assignToGroup`, `addEdges`, `removeEdgeIds`, `importMarkdown`, `addQuadrantView`, `layout: "tidy" \| "groups"`). Pass `returnDigest: true` to include the updated digest. |
| `semcanvas_validate` | `#semcanvasValidate` | Validate Schema v2 integrity and run blind-agent quality lint checks (overlaps, dangling refs, missing Goal, missing Summary tier sentences, empty or duplicate titles). Pass `fix: true` to auto-resolve overlaps and rewrite canonical JSON. |
| `semcanvas_export_markdown` | `#semcanvasExport` | Export the whole board (or filtered `cardIds` / `groupId`) into clean grouped Markdown with connections. |

### Stdio MCP Server Config (Claude Desktop / Claude Code / Cursor / Antigravity)

```json
{
  "mcpServers": {
    "semantic-canvas": {
      "command": "npx",
      "args": ["-y", "semantic-canvas", "mcp", "--root", "."]
    }
  }
}
```

### Single-Call Batch Pattern (Use `ref` Aliases)

Assign short local `ref` aliases inside `addCards` so `addGroups`, `addEdges`, and `addQuadrantView` wire everything together in **one atomic tool call**:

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
    "name": "Effort x Impact",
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

For terminal-based agents and CI scripts, Semantic Canvas bundles a zero-dependency Node CLI at `<SEMCANVAS_CLI_PATH>` (or `dist/cli.js` inside the repo):

```bash
# Start the stdio MCP server scoped to the current directory
node "<SEMCANVAS_CLI_PATH>" mcp --root .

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

# Edit an existing canvas (live-reloads automatically if open in VS Code)
node "<SEMCANVAS_CLI_PATH>" edit arch.semcanvas --tidy

# Turn a Markdown checklist or heading-structured spec into a grouped canvas
node "<SEMCANVAS_CLI_PATH>" import-md sprint.semcanvas tasks.md --mode list

# Export canvas to clean grouped Markdown or offline Interactive Single-File HTML
node "<SEMCANVAS_CLI_PATH>" export-md arch.semcanvas --out arch.md
node "<SEMCANVAS_CLI_PATH>" export-html arch.semcanvas --out arch.html --theme warm-editorial

# Validate Schema v2 invariants, run quality lint, and auto-fix spatial overlaps
node "<SEMCANVAS_CLI_PATH>" validate arch.semcanvas --lint --fix --json
```

---

## 3. Authoring Guidelines for High-Quality Boards

1. **Always set a crisp `goal`:** every human-triggered AI lens, unfold, or debate inside VS Code inherits `doc.goal` as grounding context.
2. **Write three clean semantic tiers per card:**
   - `title`: 2-5 punchy words (shown at **Abstract** zoom `< 0.7x`).
   - `summary`: 1 sharp, standalone sentence (shown at **Summary** zoom `0.7x-1.5x`).
   - `text`: Full Markdown prose, bullets, or code snippets (shown at **Detail** zoom `>= 1.5x` and Card Editor).
3. **Use semantic accents consistently:**
   - `teal`: strengths, decisions, completed items, mitigations
   - `blue`: core concepts, options, evidence, to-do items
   - `amber`: open questions, trade-offs, medium risk
   - `rose`: blockers, high risks, contradictions
   - `purple`: bridges, syntheses, meta-insights
4. **Never guess card coordinates:** omit `x`/`y` so the engine places cards with `findFreeSpot`, or pass `"layout": "groups"` / `"layout": "tidy"` to guarantee zero overlaps.
5. **Validate after large batches:** call `semcanvas_validate` (`lint: true`) or `semcanvas validate --lint --fix` to verify zero overlaps, valid references, and complete zoom tiers.
6. **Respect user edits:** before modifying an existing `.semcanvas` file, always inspect it first (`semcanvas_read` or `inspect --json`) so you preserve existing card IDs, groups, and user-written prose.
