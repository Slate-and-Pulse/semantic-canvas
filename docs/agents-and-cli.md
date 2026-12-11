# AI Agents, CLI Harness & `.semcanvas` Format

Semantic Canvas is designed for **two-way human ↔ AI collaboration**: you zoom, group, lens, and arrange visually while coding and research agents read, create, and update the **exact same Git-versioned `.semcanvas` file**.

For a schematic overview, see [Visual Guide §6–7](visual-guide.md#6-imports-exports--the-semcanvas-format).

---

## 1. Native VS Code Language Model Tools (Copilot Agent Mode)

Inside VS Code, Semantic Canvas automatically registers five native tools via `vscode.lm.registerTool` with strict field validation and typo hints. Any edit an agent makes **live-syncs immediately** into your open Semantic Canvas editor with full VS Code undo/redo:

| Tool | Prompt Reference | Purpose |
| --- | --- | --- |
| `semcanvas_read` | `#semcanvasRead` | Read a compact, token-efficient digest (`goal`, `views`, `groups`, `cards`, `edges`) without burning tokens on `history[]` or SVGs. Omit `path` to inspect the active canvas or list workspace canvases. |
| `semcanvas_create` | `#semcanvasCreate` | Create a new Schema v2 `.semcanvas` file with `goal`, `addCards` (with local `ref` aliases), `addGroups`, `addEdges`, `importMarkdown`, and/or `addQuadrantView` (refuses to overwrite existing files unless `overwrite: true`). |
| `semcanvas_edit` | `#semcanvasEdit` | Apply strict, atomic, overlap-free batch mutations (`setGoal`, `addCards`, `updateCards`, `deleteCardIds`, `addGroups`, `assignToGroup`, `addEdges`, `removeEdgeIds`, `importMarkdown`, `addQuadrantView`, `layout: "tidy" \| "groups"`). |
| `semcanvas_validate` | `#semcanvasValidate` | Validate Schema v2 integrity and run blind-agent quality checks (spatial overlaps, dangling refs, missing Goal, missing Summary tier sentences, empty or duplicate titles). Pass `fix: true` to auto-resolve overlaps. |
| `semcanvas_export_markdown` | `#semcanvasExport` | Export the active or specified board (or a filtered group / card subset) into clean grouped Markdown with connections. |

### Example Prompt in Copilot Chat
> *"Use `#semcanvasCreate` to map our authentication architecture in `auth-design.semcanvas` with cards for JWTs, Redis Sessions, and Key Rotation, group them cleanly, link trade-offs, and add an `Effort × Impact` 2D Quadrant view."*

---

## 2. Universal Stdio MCP Server (`semcanvas mcp`)

For **Claude Desktop, Claude Code, Cursor, Windsurf, and Antigravity**, Semantic Canvas includes a zero-dependency stdio MCP server exposing all five tools above (plus one-shot `exportHtmlPath` on create/edit, the `map_as_canvas` prompt, and `semcanvas://schema` + `semcanvas://quickstart` resources):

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

All file paths are strictly confined to `--root` (blocking directory traversal and symlink escapes).

---

## 3. Installing the Bundled Agent Skill (`SKILL.md`)

Run **`Semantic Canvas: Install Agent Skill & Instructions`** from the VS Code Command Palette (`Ctrl+Shift+P` / `⌘⇧P`) to install [skills/semantic-canvas/SKILL.md](../skills/semantic-canvas/SKILL.md) into:
- `.github/skills/semantic-canvas/` (VS Code & GitHub Copilot)
- `.agents/skills/semantic-canvas/` (Antigravity, Claude Code, Codex & multi-agent setups)

You can also copy the exact `semcanvas` CLI path directly from the same command.

---

## 4. Zero-Dependency CLI Harness (`semcanvas`)

Terminal and IDE agents (Antigravity, Claude Code, Cursor, Codex, CI pipelines) can operate on `.semcanvas` files directly using the zero-dependency Node CLI (`dist/cli.js` / `semcanvas`), backed by the exact same Schema v2 layout engine:

```bash
# 1. Inspect a board (compact token-efficient JSON, strips history[] & SVGs)
node dist/cli.js inspect design.semcanvas --json

# Read full prose for specific cards or filter by keyword/group
node dist/cli.js inspect design.semcanvas --cards c_1,c_2 --full --json
node dist/cli.js inspect design.semcanvas --query "latency" --json

# 2. Create a new board in one atomic call using local ref aliases
node dist/cli.js create arch.semcanvas --ops - <<'EOF'
{
  "setGoal": "Map checkout service bottlenecks",
  "addCards": [
    {
      "ref": "db",
      "title": "Primary DB Locks",
      "summary": "Hot inventory rows serialize writes during flash sales.",
      "text": "Lock contention spikes above 400 req/s on SKU inventory updates.",
      "accent": "rose",
      "role": "Bottleneck"
    },
    {
      "ref": "queue",
      "title": "Async Order Queue",
      "summary": "Decouple payment webhooks from fulfillment writes.",
      "text": "Buffer confirmed payments in a durable queue with idempotency keys.",
      "accent": "teal",
      "role": "Fix"
    }
  ],
  "addGroups": [{ "label": "Checkout Scaling", "cardIds": ["db", "queue"] }],
  "addEdges": [{ "from": "queue", "to": "db", "label": "relieves" }],
  "layout": "groups"
}
EOF

# 3. Edit an existing board (live-reloads if open in VS Code!)
node dist/cli.js edit arch.semcanvas --tidy
node dist/cli.js edit arch.semcanvas --ops-json '{"setGoal":"Finalize Q3 architecture"}'

# 4. Import a Markdown checklist or spec into grouped cards
node dist/cli.js import-md sprint.semcanvas tasks.md --mode list

# 5. Export to clean grouped Markdown or offline Interactive Single-File HTML
node dist/cli.js export-md arch.semcanvas --out arch.md
node dist/cli.js export-html arch.semcanvas --out arch.html --theme warm-editorial

# 6. Validate Schema v2 invariants, run quality lint, and auto-fix overlaps
node dist/cli.js validate arch.semcanvas --lint --fix --json
```

---

## 5. Schema v2 & Git Hygiene

`.semcanvas` files are designed to live cleanly inside Git repositories:
- **Deterministic 2-space JSON** with sorted card IDs and integer `(x, y)` coordinates.
- **Zero viewport noise:** Pan/zoom state is kept in editor/browser state rather than dirtying the file.
- **Automatic cleanup:** Dangling edge references are stripped on save and validation.
- **Safe hand-offs:** Agents should always prefer native LM tools or the `semcanvas` CLI over hand-editing raw JSON so overlaps, IDs, and Saved Views stay valid.
