import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import {
  AgentBatchOperations,
  applyAgentOperations,
  buildMarkdownFromCanvas,
  summarizeCanvasForAgent,
  validateAgentBatchOperations,
  validateCanvas,
} from '../shared/agentOps';
import { ExportBrandConfig } from '../shared/brandKits';
import {
  buildEncryptedInteractiveHtml,
  buildInteractiveHtml,
} from '../shared/htmlExport';
import {
  CanvasDocument,
  createEmptyCanvas,
  parseCanvasDocument,
  serializeCanvas,
} from '../shared/schema';
import { normalizeThemeId } from '../shared/themes';

declare const __APP_VERSION__: string | undefined;
const SERVER_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.3.0';
const MCP_PROTOCOL_VERSION = '2024-11-05';

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface McpPromptDefinition {
  name: string;
  description: string;
  arguments?: Array<{
    name: string;
    description: string;
    required?: boolean;
  }>;
}

export interface McpResourceDefinition {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
}

export const MCP_PROMPTS: readonly McpPromptDefinition[] = [
  {
    name: 'map_as_canvas',
    description:
      'Turn a complex topic, architecture comparison, research synthesis, or roadmap into a structured 3-tier Semantic Canvas (.semcanvas) board with groups, labeled links, and an optional 2D priority matrix.',
    arguments: [
      {
        name: 'topic',
        description: 'Topic, decision, architecture, or list of notes to map spatially.',
        required: true,
      },
      {
        name: 'outputPath',
        description: 'Optional output path for the .semcanvas file (defaults to ./board.semcanvas).',
        required: false,
      },
      {
        name: 'quadrant',
        description: 'Optional 2D priority matrix axes (e.g. "Effort x Impact" or "Risk x Value").',
        required: false,
      },
    ],
  },
];

export const MCP_RESOURCES: readonly McpResourceDefinition[] = [
  {
    uri: 'semcanvas://schema',
    name: 'Semantic Canvas Schema v2 Reference',
    description:
      'Canonical .semcanvas Schema v2 JSON structure, 3-tier zoom model (title/summary/text), semantic accents, edge kinds, and Saved Spatial Views.',
    mimeType: 'application/json',
  },
  {
    uri: 'semcanvas://quickstart',
    name: 'Semantic Canvas Agent Quickstart',
    description:
      'Concise playbook for creating, editing, validating, and exporting .semcanvas boards via MCP or CLI with zero spatial overlaps.',
    mimeType: 'text/markdown',
  },
];

const SEMCANVAS_SCHEMA_RESOURCE = JSON.stringify(
  {
    schemaVersion: 2,
    zoomTiers: {
      abstract: 'title (2-5 punchy words, visible at zoom < 0.7x)',
      summary: 'summary (1 standalone sentence, visible at zoom 0.7x-1.5x)',
      detail: 'text (full Markdown prose, checklists, or code, visible at zoom >= 1.5x)',
    },
    accents: ['blue', 'teal', 'amber', 'rose', 'purple'],
    edgeKinds: ['manual', 'bridge', 'unfold', 'lens', 'stress_test', 'pull_out', 'import_hierarchy'],
    groupKinds: ['theme', 'import', 'manual', 'unfold'],
    themes: ['auto', 'midnight-slate', 'paper-light', 'warm-editorial', 'nord', 'high-contrast'],
    exampleCreateInput: {
      path: 'architecture.semcanvas',
      goal: 'Evaluate auth mechanisms for the public API',
      addCards: [
        {
          ref: 'jwt',
          title: 'Stateless JWT',
          summary: 'Fast edge verification with short TTLs.',
          text: 'Access tokens expire in 15m; refresh tokens rotate per use.',
          accent: 'teal',
          role: 'Option',
        },
        {
          ref: 'redis',
          title: 'Redis Sessions',
          summary: 'Instant server-side revocation at the cost of a cache lookup.',
          text: 'Store opaque session IDs in Redis with sliding 7-day expiry.',
          accent: 'blue',
          role: 'Option',
        },
      ],
      addGroups: [{ label: 'Auth Options', cardIds: ['jwt', 'redis'] }],
      addEdges: [{ from: 'jwt', to: 'redis', label: 'trade-off' }],
      layout: 'groups',
    },
  },
  null,
  2
);

const SEMCANVAS_QUICKSTART_RESOURCE = `# Semantic Canvas - Agent Quickstart

Use Semantic Canvas when mapping system architecture, comparing options on a 2D priority matrix, structuring research, or co-editing Git-versioned \`.semcanvas\` boards with a human.

## Best Practices
1. Always set \`goal\` (or \`setGoal\`) so human-triggered AI lenses, unfolds, and debates stay grounded.
2. Fill all three semantic zoom tiers per card: \`title\` (2-5 words), \`summary\` (1 crisp sentence), and \`text\` (full Markdown).
3. Use local \`ref\` aliases in \`addCards\` so \`addGroups\`, \`addEdges\`, and \`addQuadrantView\` wire up in one atomic call.
4. Omit \`x\`/\`y\` (or pass \`layout: "groups"\` / \`"tidy"\`) for guaranteed zero-overlap coordinates.
5. Run \`semcanvas_validate\` (\`lint: true\`) after large edits to catch overlaps, missing summaries, or dangling references.
`;

const CREATE_EXAMPLE_DESC =
  'Strict validation rejects unknown fields with typo hints. Use local ref aliases in addCards so addGroups, addEdges, and addQuadrantView wire up in one call. ' +
  'Example: {"path":"plan.semcanvas","goal":"Compare auth options","addCards":[{"ref":"a","title":"JWT","summary":"Fast edge checks.","text":"Short 15m TTL.","accent":"teal","role":"Option"}],"addGroups":[{"label":"Options","cardIds":["a"]}],"layout":"groups"}.';

const EDIT_EXAMPLE_DESC =
  'Strict validation rejects unknown fields with typo hints. Allowed top-level keys: path, setGoal, addCards, updateCards, deleteCardIds, addGroups, assignToGroup, addEdges, removeEdgeIds, importMarkdown, addQuadrantView, layout ("none"|"tidy"|"groups"), returnDigest, exportHtmlPath, exportTheme. ' +
  'Example: {"path":"plan.semcanvas","updateCards":[{"id":"c_123","accent":"rose","appendText":"- [ ] Add rate limit"}],"layout":"tidy"}.';

export const MCP_TOOLS: readonly McpToolDefinition[] = [
  {
    name: 'semcanvas_read',
    description:
      'Read a Semantic Canvas (.semcanvas) board as a compact, token-efficient digest (goal, saved views, groups, cards, and links) without bulky history snapshots or SVG data URIs. Omit path to open the sole workspace canvas or list available .semcanvas files. Pass cardIds or includeFullText:true for full Markdown prose.',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Workspace-relative path to a .semcanvas file. Omit to auto-discover workspace canvases.',
        },
        query: {
          type: 'string',
          description: 'Optional keyword filter across card titles, summaries, prose, roles, and group names.',
        },
        groupId: {
          type: 'string',
          description: 'Optional group ID to return only cards belonging to that group.',
        },
        cardIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of card IDs to inspect in full detail (automatically includes full prose).',
        },
        includeFullText: {
          type: 'boolean',
          description: 'When true, includes full prose text for every returned card.',
        },
      },
    },
  },
  {
    name: 'semcanvas_create',
    description:
      `Create a new Schema v2 Semantic Canvas (.semcanvas) file with zero spatial overlaps. Refuses to overwrite existing files unless overwrite:true is passed. Optionally pass exportHtmlPath to write a self-contained offline Interactive HTML file in the same call. ${CREATE_EXAMPLE_DESC}`,
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: { type: 'string', description: 'Destination workspace-relative .semcanvas file path.' },
        goal: { type: 'string', description: 'Canvas Goal statement grounding future AI operations.' },
        setGoal: { type: ['string', 'null'] },
        overwrite: {
          type: 'boolean',
          description: 'Must be true to replace an existing .semcanvas file (defaults to false).',
        },
        returnDigest: {
          type: 'boolean',
          description: 'When true, include the compact semantic digest in the response (defaults to false).',
        },
        exportHtmlPath: {
          type: 'string',
          description: 'Optional destination path for a one-shot offline Interactive Single-File HTML export.',
        },
        exportTheme: {
          type: 'string',
          enum: ['auto', 'midnight-slate', 'paper-light', 'warm-editorial', 'nord', 'high-contrast'],
        },
        addCards: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              ref: { type: 'string' },
              title: { type: 'string' },
              summary: { type: 'string' },
              text: { type: 'string' },
              accent: { type: 'string', enum: ['blue', 'teal', 'amber', 'rose', 'purple'] },
              role: { type: 'string' },
              x: { type: 'number' },
              y: { type: 'number' },
              width: { type: 'number' },
            },
          },
        },
        addGroups: {
          type: 'array',
          items: {
            type: 'object',
            required: ['label', 'cardIds'],
            properties: {
              label: { type: 'string' },
              overview: { type: 'string' },
              cardIds: { type: 'array', items: { type: 'string' } },
              kind: { type: 'string', enum: ['theme', 'import', 'manual', 'unfold'] },
            },
          },
        },
        addEdges: {
          type: 'array',
          items: {
            type: 'object',
            required: ['from', 'to'],
            properties: {
              from: { type: 'string' },
              to: { type: 'string' },
              label: { type: 'string' },
              kind: {
                type: 'string',
                enum: ['manual', 'bridge', 'unfold', 'lens', 'stress_test', 'pull_out', 'import_hierarchy'],
              },
              style: { type: 'string', enum: ['solid', 'dashed'] },
            },
          },
        },
        importMarkdown: {
          type: 'object',
          required: ['markdown'],
          properties: {
            markdown: { type: 'string' },
            name: { type: 'string' },
            mode: { type: 'string', enum: ['auto', 'list', 'sections'] },
          },
        },
        addQuadrantView: {
          type: 'object',
          required: ['name', 'xLow', 'xHigh', 'yLow', 'yHigh', 'scores'],
          properties: {
            name: { type: 'string' },
            xLow: { type: 'string' },
            xHigh: { type: 'string' },
            yLow: { type: 'string' },
            yHigh: { type: 'string' },
            activate: { type: 'boolean' },
            scores: {
              type: 'array',
              items: {
                type: 'object',
                required: ['cardId', 'x', 'y'],
                properties: {
                  cardId: { type: 'string' },
                  x: { type: 'number' },
                  y: { type: 'number' },
                },
              },
            },
          },
        },
        layout: { type: 'string', enum: ['none', 'tidy', 'groups'] },
      },
    },
  },
  {
    name: 'semcanvas_edit',
    description:
      `Apply deterministic, atomic, overlap-free batch mutations to an existing .semcanvas file. ${EDIT_EXAMPLE_DESC}`,
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: { type: 'string', description: 'Workspace-relative path to the .semcanvas file.' },
        setGoal: { type: ['string', 'null'] },
        returnDigest: {
          type: 'boolean',
          description: 'When true, include the updated compact digest in the response (defaults to false).',
        },
        exportHtmlPath: {
          type: 'string',
          description: 'Optional destination path to re-export offline Interactive HTML immediately after editing.',
        },
        exportTheme: {
          type: 'string',
          enum: ['auto', 'midnight-slate', 'paper-light', 'warm-editorial', 'nord', 'high-contrast'],
        },
        addCards: { type: 'array', items: { type: 'object' } },
        updateCards: { type: 'array', items: { type: 'object' } },
        deleteCardIds: { type: 'array', items: { type: 'string' } },
        addGroups: { type: 'array', items: { type: 'object' } },
        assignToGroup: { type: 'array', items: { type: 'object' } },
        addEdges: { type: 'array', items: { type: 'object' } },
        removeEdgeIds: { type: 'array', items: { type: 'string' } },
        importMarkdown: { type: 'object' },
        addQuadrantView: { type: 'object' },
        layout: { type: 'string', enum: ['none', 'tidy', 'groups'] },
      },
    },
  },
  {
    name: 'semcanvas_validate',
    description:
      'Validate Schema v2 integrity and run blind-agent quality checks on a .semcanvas file (detecting spatial overlaps, dangling edges/groups/views, missing Canvas Goal, missing Summary tier sentences, empty titles, duplicate titles, and unstructured card dumps). Pass fix:true to automatically resolve overlaps and rewrite canonical Schema v2 JSON.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: { type: 'string', description: 'Workspace-relative path to the .semcanvas file.' },
        lint: {
          type: 'boolean',
          description: 'Include blind-agent quality lint warnings (defaults to true).',
        },
        fix: {
          type: 'boolean',
          description: 'Automatically resolve overlaps and rewrite canonical Schema v2 JSON (defaults to false).',
        },
      },
    },
  },
  {
    name: 'semcanvas_export_markdown',
    description:
      'Export a .semcanvas board (or filtered cardIds/groupId subset) to structured Markdown with Goal, grouped headings, summaries, prose, and connections. Optionally pass outPath to write the Markdown file directly inside the workspace.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: { type: 'string', description: 'Workspace-relative path to the .semcanvas file.' },
        outPath: { type: 'string', description: 'Optional workspace-relative path to save the exported .md file.' },
        cardIds: { type: 'array', items: { type: 'string' } },
        groupId: { type: 'string' },
        includeSummaries: { type: 'boolean' },
      },
    },
  },
];

function ensureSemcanvasExt(filePath: string): string {
  const trimmed = filePath.trim();
  return trimmed.endsWith('.semcanvas') ? trimmed : `${trimmed}.semcanvas`;
}

/**
 * Resolves a workspace-relative (or absolute inside root) path and blocks directory traversal.
 */
export function resolveWorkspaceFilePath(rawPath: string, rootDir: string): string {
  const trimmed = String(rawPath || '').trim();
  if (!trimmed) {
    throw new Error('File path must be a non-empty string.');
  }
  const absRoot = path.resolve(rootDir);
  const candidate = path.isAbsolute(trimmed)
    ? path.resolve(trimmed)
    : path.resolve(absRoot, trimmed);
  const rel = path.relative(absRoot, candidate);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Path escapes workspace root "${absRoot}": ${rawPath}`);
  }
  // Guard against symlink escapes on existing ancestor directories
  let checkDir = fs.existsSync(candidate) ? candidate : path.dirname(candidate);
  while (checkDir && !fs.existsSync(checkDir)) {
    const parent = path.dirname(checkDir);
    if (parent === checkDir) break;
    checkDir = parent;
  }
  if (checkDir && fs.existsSync(checkDir)) {
    const realRoot = fs.existsSync(absRoot) ? fs.realpathSync(absRoot) : absRoot;
    const realCheck = fs.realpathSync(checkDir);
    const realRel = path.relative(realRoot, realCheck);
    if (realRel.startsWith('..') || path.isAbsolute(realRel)) {
      throw new Error(`Resolved symlink escapes workspace root "${realRoot}": ${rawPath}`);
    }
  }
  return candidate;
}

function discoverSemcanvasFiles(rootDir: string, maxFiles = 20): string[] {
  const absRoot = path.resolve(rootDir);
  const results: string[] = [];
  const skipDirs = new Set(['node_modules', '.git', 'dist', '.vscode', '.vscode-test']);

  function walk(dir: string, depth: number): void {
    if (depth > 4 || results.length >= maxFiles || !fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (results.length >= maxFiles) return;
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(path.join(dir, entry.name), depth + 1);
      } else if (entry.isFile() && entry.name.endsWith('.semcanvas')) {
        results.push(path.relative(absRoot, path.join(dir, entry.name)).replace(/\\/g, '/'));
      }
    }
  }

  walk(absRoot, 0);
  return results.sort();
}

function readCanvasSync(filePath: string): CanvasDocument {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Canvas file not found: ${filePath}`);
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = parseCanvasDocument(raw);
  if (!parsed.ok) {
    throw new Error(parsed.error || `Failed to parse .semcanvas file: ${filePath}`);
  }
  return parsed.doc;
}

function writeCanvasSync(filePath: string, doc: CanvasDocument): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, serializeCanvas(doc), 'utf8');
}

function findViewerBundleDir(): string | null {
  const candidates = [
    __dirname,
    path.resolve(__dirname, '..'),
    path.resolve(process.cwd(), 'dist'),
  ];
  for (const dir of candidates) {
    if (
      fs.existsSync(path.join(dir, 'viewer.js')) &&
      fs.existsSync(path.join(dir, 'canvas.css'))
    ) {
      return dir;
    }
  }
  return null;
}

/**
 * Exports a CanvasDocument to a self-contained offline Interactive Single-File HTML string in Node.
 */
export function exportCanvasToInteractiveHtmlNode(
  doc: CanvasDocument,
  opts: { title?: string; theme?: string; brand?: ExportBrandConfig } = {}
): string {
  const bundleDir = findViewerBundleDir();
  if (!bundleDir) {
    throw new Error(
      'Interactive HTML viewer assets (dist/viewer.js and dist/canvas.css) were not found. Run "npm run build" first.'
    );
  }
  const viewerJs = fs.readFileSync(path.join(bundleDir, 'viewer.js'), 'utf8');
  const viewerCss = fs.readFileSync(path.join(bundleDir, 'canvas.css'), 'utf8');
  const logoPath = path.join(bundleDir, 'sc_logo.png');
  const logoDataUri = fs.existsSync(logoPath)
    ? `data:image/png;base64,${fs.readFileSync(logoPath).toString('base64')}`
    : undefined;

  return buildInteractiveHtml({
    canvasJson: serializeCanvas(doc),
    title: opts.title || doc.goal || 'Semantic Canvas',
    theme: normalizeThemeId(opts.theme),
    viewerCss,
    viewerJs,
    logoDataUri,
    version: SERVER_VERSION,
    brand: opts.brand,
  });
}

export async function exportCanvasToEncryptedHtmlNode(
  doc: CanvasDocument,
  opts: { title?: string; theme?: string; brand?: ExportBrandConfig; password: string }
): Promise<string> {
  const bundleDir = findViewerBundleDir();
  if (!bundleDir) {
    throw new Error(
      'Interactive HTML viewer assets (dist/viewer.js and dist/canvas.css) were not found. Run "npm run build" first.'
    );
  }
  const viewerJs = fs.readFileSync(path.join(bundleDir, 'viewer.js'), 'utf8');
  const viewerCss = fs.readFileSync(path.join(bundleDir, 'canvas.css'), 'utf8');
  const logoPath = path.join(bundleDir, 'sc_logo.png');
  const logoDataUri = fs.existsSync(logoPath)
    ? `data:image/png;base64,${fs.readFileSync(logoPath).toString('base64')}`
    : undefined;

  return buildEncryptedInteractiveHtml({
    canvasJson: serializeCanvas(doc),
    title: opts.title || doc.goal || 'Semantic Canvas',
    theme: normalizeThemeId(opts.theme),
    viewerCss,
    viewerJs,
    logoDataUri,
    version: SERVER_VERSION,
    brand: opts.brand,
    password: opts.password,
  });
}

function toRelDisplay(absPath: string, rootDir: string): string {
  return path.relative(path.resolve(rootDir), absPath).replace(/\\/g, '/') || path.basename(absPath);
}

export function executeMcpToolCall(
  toolName: string,
  args: Record<string, unknown>,
  rootDir: string
): Record<string, unknown> {
  if (toolName === 'semcanvas_read') {
    const rawPath = typeof args.path === 'string' && args.path.trim() ? args.path.trim() : undefined;
    let absPath: string | null = null;
    if (rawPath) {
      absPath = resolveWorkspaceFilePath(ensureSemcanvasExt(rawPath), rootDir);
    } else {
      const discovered = discoverSemcanvasFiles(rootDir, 20);
      if (discovered.length === 1) {
        absPath = resolveWorkspaceFilePath(discovered[0], rootDir);
      } else {
        return {
          error:
            discovered.length === 0
              ? 'No .semcanvas files found in workspace root.'
              : 'Multiple .semcanvas files found; pass "path" explicitly.',
          availableCanvases: discovered,
          hint: 'Pass "path" to inspect a specific board, or call semcanvas_create to start a new one.',
        };
      }
    }

    const doc = readCanvasSync(absPath);
    const digest = summarizeCanvasForAgent(doc, {
      query: typeof args.query === 'string' ? args.query : undefined,
      groupId: typeof args.groupId === 'string' ? args.groupId : undefined,
      cardIds: Array.isArray(args.cardIds) ? args.cardIds.filter((x): x is string => typeof x === 'string') : undefined,
      includeFullText: typeof args.includeFullText === 'boolean' ? args.includeFullText : undefined,
    });
    return {
      path: toRelDisplay(absPath, rootDir),
      absolutePath: absPath,
      ...digest,
    };
  }

  if (toolName === 'semcanvas_create') {
    validateAgentBatchOperations(args, {
      extraAllowedTopKeys: [
        'path',
        'goal',
        'overwrite',
        'returnDigest',
        'exportHtmlPath',
        'exportTheme',
      ],
    });
    if (typeof args.path !== 'string' || !args.path.trim()) {
      throw new Error('Field "path" is required for semcanvas_create.');
    }
    const absPath = resolveWorkspaceFilePath(ensureSemcanvasExt(args.path), rootDir);
    if (fs.existsSync(absPath) && args.overwrite !== true) {
      throw new Error(
        `File already exists: ${toRelDisplay(absPath, rootDir)}. Pass overwrite:true to replace it, or use semcanvas_edit.`
      );
    }

    const ops: AgentBatchOperations = {
      ...(args as unknown as AgentBatchOperations),
      setGoal:
        args.setGoal !== undefined
          ? (args.setGoal as string | null)
          : typeof args.goal === 'string'
            ? args.goal
            : undefined,
    };
    const res = applyAgentOperations(createEmptyCanvas(), ops);
    writeCanvasSync(absPath, res.doc);

    let htmlExport: { path: string; absolutePath: string; bytes: number } | undefined;
    if (typeof args.exportHtmlPath === 'string' && args.exportHtmlPath.trim()) {
      const htmlAbs = resolveWorkspaceFilePath(args.exportHtmlPath, rootDir);
      const html = exportCanvasToInteractiveHtmlNode(res.doc, {
        title: path.basename(absPath, '.semcanvas'),
        theme: typeof args.exportTheme === 'string' ? args.exportTheme : undefined,
      });
      fs.mkdirSync(path.dirname(htmlAbs), { recursive: true });
      fs.writeFileSync(htmlAbs, html, 'utf8');
      htmlExport = {
        path: toRelDisplay(htmlAbs, rootDir),
        absolutePath: htmlAbs,
        bytes: Buffer.byteLength(html, 'utf8'),
      };
    }

    return {
      path: toRelDisplay(absPath, rootDir),
      absolutePath: absPath,
      summary: res.summary,
      refMap: res.refMap,
      addedCardIds: res.addedCardIds,
      addedGroupIds: res.addedGroupIds,
      addedEdgeIds: res.addedEdgeIds,
      warnings: res.warnings,
      ...(htmlExport ? { exportedHtml: htmlExport } : {}),
      ...(args.returnDigest === true ? { digest: summarizeCanvasForAgent(res.doc) } : {}),
    };
  }

  if (toolName === 'semcanvas_edit') {
    validateAgentBatchOperations(args, {
      extraAllowedTopKeys: ['path', 'returnDigest', 'exportHtmlPath', 'exportTheme'],
    });
    if (typeof args.path !== 'string' || !args.path.trim()) {
      throw new Error('Field "path" is required for semcanvas_edit.');
    }
    const absPath = resolveWorkspaceFilePath(ensureSemcanvasExt(args.path), rootDir);
    const doc = readCanvasSync(absPath);
    const res = applyAgentOperations(doc, args as unknown as AgentBatchOperations);
    writeCanvasSync(absPath, res.doc);

    let htmlExport: { path: string; absolutePath: string; bytes: number } | undefined;
    if (typeof args.exportHtmlPath === 'string' && args.exportHtmlPath.trim()) {
      const htmlAbs = resolveWorkspaceFilePath(args.exportHtmlPath, rootDir);
      const html = exportCanvasToInteractiveHtmlNode(res.doc, {
        title: path.basename(absPath, '.semcanvas'),
        theme: typeof args.exportTheme === 'string' ? args.exportTheme : undefined,
      });
      fs.mkdirSync(path.dirname(htmlAbs), { recursive: true });
      fs.writeFileSync(htmlAbs, html, 'utf8');
      htmlExport = {
        path: toRelDisplay(htmlAbs, rootDir),
        absolutePath: htmlAbs,
        bytes: Buffer.byteLength(html, 'utf8'),
      };
    }

    return {
      path: toRelDisplay(absPath, rootDir),
      absolutePath: absPath,
      summary: res.summary,
      refMap: res.refMap,
      addedCardIds: res.addedCardIds,
      updatedCardIds: res.updatedCardIds,
      deletedCardIds: res.deletedCardIds,
      addedGroupIds: res.addedGroupIds,
      addedEdgeIds: res.addedEdgeIds,
      warnings: res.warnings,
      ...(htmlExport ? { exportedHtml: htmlExport } : {}),
      ...(args.returnDigest === true ? { digest: summarizeCanvasForAgent(res.doc) } : {}),
    };
  }

  if (toolName === 'semcanvas_validate') {
    if (typeof args.path !== 'string' || !args.path.trim()) {
      throw new Error('Field "path" is required for semcanvas_validate.');
    }
    const absPath = resolveWorkspaceFilePath(ensureSemcanvasExt(args.path), rootDir);
    const lint = args.lint !== false;
    const shouldFix = args.fix === true;
    let doc = readCanvasSync(absPath);
    let issues = validateCanvas(doc, { lint });
    let fixed = false;

    if (shouldFix && issues.length > 0) {
      const hasOverlaps = issues.some(i => i.code === 'card_overlap');
      const res = applyAgentOperations(doc, { layout: hasOverlaps ? 'tidy' : 'none' });
      writeCanvasSync(absPath, res.doc);
      doc = readCanvasSync(absPath);
      issues = validateCanvas(doc, { lint });
      fixed = true;
    }

    const errorCount = issues.filter(i => i.severity === 'error').length;
    const warningCount = issues.filter(i => i.severity === 'warning').length;
    return {
      path: toRelDisplay(absPath, rootDir),
      valid: errorCount === 0,
      clean: issues.length === 0,
      fixed,
      errorCount,
      warningCount,
      issues,
    };
  }

  if (toolName === 'semcanvas_export_markdown') {
    if (typeof args.path !== 'string' || !args.path.trim()) {
      throw new Error('Field "path" is required for semcanvas_export_markdown.');
    }
    const absPath = resolveWorkspaceFilePath(ensureSemcanvasExt(args.path), rootDir);
    const doc = readCanvasSync(absPath);
    const md = buildMarkdownFromCanvas(doc, {
      cardIds: Array.isArray(args.cardIds) ? args.cardIds.filter((x): x is string => typeof x === 'string') : undefined,
      groupId: typeof args.groupId === 'string' ? args.groupId : undefined,
      includeSummaries: typeof args.includeSummaries === 'boolean' ? args.includeSummaries : undefined,
    });
    if (typeof args.outPath === 'string' && args.outPath.trim()) {
      const outAbs = resolveWorkspaceFilePath(args.outPath, rootDir);
      fs.mkdirSync(path.dirname(outAbs), { recursive: true });
      fs.writeFileSync(outAbs, md, 'utf8');
      return {
        path: toRelDisplay(absPath, rootDir),
        outPath: toRelDisplay(outAbs, rootDir),
        absoluteOutPath: outAbs,
        bytes: Buffer.byteLength(md, 'utf8'),
        markdown: md,
      };
    }
    return {
      path: toRelDisplay(absPath, rootDir),
      bytes: Buffer.byteLength(md, 'utf8'),
      markdown: md,
    };
  }

  throw new Error(`Unknown MCP tool "${toolName}".`);
}

export function handleMcpRequest(req: JsonRpcRequest, rootDir: string): JsonRpcResponse | null {
  const id = req.id ?? null;

  // JSON-RPC notifications have no id and expect no response
  if (req.id === undefined && req.method.startsWith('notifications/')) {
    return null;
  }

  try {
    switch (req.method) {
      case 'initialize':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: MCP_PROTOCOL_VERSION,
            capabilities: {
              tools: {},
              prompts: {},
              resources: {},
            },
            serverInfo: {
              name: 'semantic-canvas',
              version: SERVER_VERSION,
            },
          },
        };

      case 'ping':
        return { jsonrpc: '2.0', id, result: {} };

      case 'tools/list':
        return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };

      case 'prompts/list':
        return { jsonrpc: '2.0', id, result: { prompts: MCP_PROMPTS } };

      case 'prompts/get': {
        const params = req.params ?? {};
        const name = typeof params.name === 'string' ? params.name : '';
        if (name !== 'map_as_canvas') {
          return {
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: `Unknown prompt: ${name}` },
          };
        }
        const promptArgs =
          params.arguments && typeof params.arguments === 'object'
            ? (params.arguments as Record<string, unknown>)
            : {};
        const topic = typeof promptArgs.topic === 'string' ? promptArgs.topic : 'the requested topic';
        const outputPath =
          typeof promptArgs.outputPath === 'string' && promptArgs.outputPath.trim()
            ? promptArgs.outputPath.trim()
            : 'board.semcanvas';
        const quadrantNote =
          typeof promptArgs.quadrant === 'string' && promptArgs.quadrant.trim()
            ? ` Also include an addQuadrantView for "${promptArgs.quadrant.trim()}" scoring every card from 0..1.`
            : '';

        return {
          jsonrpc: '2.0',
          id,
          result: {
            description: 'Map a complex topic onto a structured 3-tier Semantic Canvas board.',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text:
                    `Use semcanvas_create to build "${outputPath}" for: ${topic}. ` +
                    `Set a clear goal, create cards with ref aliases, 2-5 word titles, 1-sentence summaries, detailed Markdown text, semantic accents (teal/blue/amber/rose/purple), thematic addGroups, labeled addEdges, and layout:"groups".${quadrantNote} ` +
                    `Finish by calling semcanvas_validate with lint:true to verify zero overlaps and complete zoom tiers.`,
                },
              },
            ],
          },
        };
      }

      case 'resources/list':
        return { jsonrpc: '2.0', id, result: { resources: MCP_RESOURCES } };

      case 'resources/read': {
        const params = req.params ?? {};
        const uri = typeof params.uri === 'string' ? params.uri : '';
        if (uri === 'semcanvas://schema') {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [{ uri, mimeType: 'application/json', text: SEMCANVAS_SCHEMA_RESOURCE }],
            },
          };
        }
        if (uri === 'semcanvas://quickstart') {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [{ uri, mimeType: 'text/markdown', text: SEMCANVAS_QUICKSTART_RESOURCE }],
            },
          };
        }
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: `Unknown resource URI: ${uri}` },
        };
      }

      case 'tools/call': {
        const params = req.params ?? {};
        const toolName = typeof params.name === 'string' ? params.name : '';
        const toolArgs =
          params.arguments && typeof params.arguments === 'object'
            ? (params.arguments as Record<string, unknown>)
            : {};
        try {
          const output = executeMcpToolCall(toolName, toolArgs, rootDir);
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
            },
          };
        } catch (err) {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [
                {
                  type: 'text',
                  text: err instanceof Error ? err.message : String(err),
                },
              ],
            },
          };
        }
      }

      default:
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Method not found: ${req.method}` },
        };
    }
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: -32603,
        message: err instanceof Error ? err.message : String(err),
      },
    };
  }
}

/**
 * Starts the newline-delimited JSON-RPC 2.0 MCP server over stdin/stdout.
 */
export function runStdioMcpServer(rootDir: string): void {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  rl.on('line', line => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed: JsonRpcRequest;
    try {
      parsed = JSON.parse(trimmed) as JsonRpcRequest;
    } catch {
      const errResp: JsonRpcResponse = {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error: invalid JSON' },
      };
      process.stdout.write(JSON.stringify(errResp) + '\n');
      return;
    }

    const response = handleMcpRequest(parsed, rootDir);
    if (response) {
      process.stdout.write(JSON.stringify(response) + '\n');
    }
  });
}
