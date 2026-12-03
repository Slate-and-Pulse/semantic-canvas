import fs from 'node:fs';
import path from 'node:path';
import {
  AgentBatchOperations,
  applyAgentOperations,
  buildMarkdownFromCanvas,
  summarizeCanvasForAgent,
  validateCanvas,
} from '../shared/agentOps';
import {
  CanvasDocument,
  createEmptyCanvas,
  parseCanvasDocument,
  serializeCanvas,
} from '../shared/schema';

declare const __APP_VERSION__: string | undefined;
const CLI_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.2.9';

function printHelp(): void {
  process.stdout.write(`Semantic Canvas CLI Harness v${CLI_VERSION}

Usage:
  semcanvas inspect <file.semcanvas> [--full] [--cards id1,id2] [--group id] [--query text] [--json]
  semcanvas create <file.semcanvas> [--goal "..."] [--ops <file|->] [--ops-json '{...}'] [--md <file.md>] [--force]
  semcanvas edit <file.semcanvas> [--ops <file|->] [--ops-json '{...}'] [--goal "..."] [--tidy]
  semcanvas import-md <file.semcanvas> <source.md|-> [--mode auto|list|sections] [--goal "..."]
  semcanvas export-md <file.semcanvas> [--out <file.md>] [--cards id1,id2] [--group id]
  semcanvas validate <file.semcanvas> [--fix] [--json]
  semcanvas --version | --help

Examples:
  semcanvas inspect architecture.semcanvas --json
  semcanvas create plan.semcanvas --goal "Evaluate auth options" --ops-json '{"addCards":[{"ref":"a","title":"JWT","summary":"Stateless tokens"}],"addGroups":[{"label":"Options","cardIds":["a"]}]}'
  semcanvas import-md sprint.semcanvas tasks.md --mode list
  semcanvas validate plan.semcanvas --fix
`);
}

interface ParsedArgs {
  positional: string[];
  flags: Record<string, string | boolean>;
}

function parseArgs(argv: string[]): ParsedArgs {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') {
      positional.push(...argv.slice(i + 1));
      break;
    }
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      if (eq > 0) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (
          next !== undefined &&
          !next.startsWith('--') &&
          !['full', 'json', 'tidy', 'force', 'fix', 'help', 'version'].includes(key)
        ) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
    } else if (arg === '-h') {
      flags.help = true;
    } else if (arg === '-v') {
      flags.version = true;
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function readStdin(): string {
  return fs.readFileSync(0, 'utf8');
}

function ensureExt(filePath: string): string {
  return filePath.endsWith('.semcanvas') ? filePath : `${filePath}.semcanvas`;
}

function readCanvasFile(filePath: string): CanvasDocument {
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = parseCanvasDocument(raw);
  if (!parsed.ok) {
    throw new Error(parsed.error || 'Failed to parse .semcanvas file');
  }
  return parsed.doc;
}

function writeCanvasFile(filePath: string, doc: CanvasDocument): void {
  fs.mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true });
  fs.writeFileSync(filePath, serializeCanvas(doc), 'utf8');
}

function loadOps(flags: Record<string, string | boolean>): AgentBatchOperations {
  let ops: AgentBatchOperations = {};
  if (typeof flags['ops-json'] === 'string') {
    ops = JSON.parse(flags['ops-json']) as AgentBatchOperations;
  } else if (typeof flags.ops === 'string') {
    const raw = flags.ops === '-' ? readStdin() : fs.readFileSync(flags.ops, 'utf8');
    ops = JSON.parse(raw) as AgentBatchOperations;
  }
  if (typeof flags.goal === 'string') {
    ops.setGoal = flags.goal;
  }
  if (flags.tidy === true) {
    ops.layout = 'tidy';
  }
  return ops;
}

function main(): void {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  if (flags.version) {
    process.stdout.write(`${CLI_VERSION}\n`);
    return;
  }
  if (flags.help || positional.length === 0) {
    printHelp();
    return;
  }

  const cmd = positional[0];

  if (cmd === 'inspect') {
    const target = positional[1];
    if (!target) throw new Error('Missing <file.semcanvas> path.');
    const doc = readCanvasFile(target);
    const cardIds =
      typeof flags.cards === 'string'
        ? flags.cards
            .split(',')
            .map(s => s.trim())
            .filter(Boolean)
        : undefined;
    const digest = summarizeCanvasForAgent(doc, {
      cardIds,
      groupId: typeof flags.group === 'string' ? flags.group : undefined,
      query: typeof flags.query === 'string' ? flags.query : undefined,
      includeFullText: flags.full === true ? true : undefined,
    });
    if (flags.json) {
      process.stdout.write(JSON.stringify(digest, null, 2) + '\n');
    } else {
      const lines: string[] = [
        `Canvas: ${target} (${digest.stats.totalCards} cards, ${digest.stats.totalGroups} groups, ${digest.stats.totalEdges} links, ${digest.stats.totalViews} view(s))`,
      ];
      if (digest.goal) lines.push(`Goal: ${digest.goal}`);
      if (digest.groups.length > 0) {
        lines.push('\nGroups:');
        for (const g of digest.groups) {
          lines.push(`  - [${g.id}] ${g.label} (${g.cardIds.length} cards)`);
        }
      }
      lines.push(`\nCards (${digest.cards.length}):`);
      for (const c of digest.cards) {
        const tag = c.role ? ` [${c.role}]` : c.accent ? ` [${c.accent}]` : '';
        lines.push(`  - [${c.id}] ${c.title}${tag}: ${c.summary}`);
        if (c.text) lines.push(`      ${c.text.replace(/\n/g, '\n      ')}`);
      }
      if (digest.edges.length > 0) {
        lines.push(`\nLinks (${digest.edges.length}):`);
        for (const e of digest.edges) {
          lines.push(`  - [${e.id}] ${e.from} -> ${e.to}${e.label ? ` (${e.label})` : ''}`);
        }
      }
      process.stdout.write(lines.join('\n') + '\n');
    }
    return;
  }

  if (cmd === 'create') {
    const rawTarget = positional[1];
    if (!rawTarget) throw new Error('Missing <file.semcanvas> path.');
    const target = ensureExt(rawTarget);
    if (fs.existsSync(target) && !flags.force) {
      throw new Error(`File already exists: ${target} (pass --force to overwrite or use "edit")`);
    }
    const ops = loadOps(flags);
    if (typeof flags.md === 'string') {
      const md = flags.md === '-' ? readStdin() : fs.readFileSync(flags.md, 'utf8');
      ops.importMarkdown = {
        markdown: md,
        name: flags.md === '-' ? 'stdin.md' : path.basename(flags.md),
        mode: (typeof flags.mode === 'string' ? flags.mode : 'auto') as 'auto' | 'list' | 'sections',
      };
    }
    const res = applyAgentOperations(createEmptyCanvas(), ops);
    writeCanvasFile(target, res.doc);
    process.stdout.write(
      JSON.stringify(
        {
          file: target,
          summary: res.summary,
          refMap: res.refMap,
          addedCardIds: res.addedCardIds,
          addedGroupIds: res.addedGroupIds,
          addedEdgeIds: res.addedEdgeIds,
          warnings: res.warnings,
        },
        null,
        2
      ) + '\n'
    );
    return;
  }

  if (cmd === 'edit') {
    const target = positional[1];
    if (!target) throw new Error('Missing <file.semcanvas> path.');
    const doc = readCanvasFile(target);
    const ops = loadOps(flags);
    const res = applyAgentOperations(doc, ops);
    writeCanvasFile(target, res.doc);
    process.stdout.write(
      JSON.stringify(
        {
          file: target,
          summary: res.summary,
          refMap: res.refMap,
          addedCardIds: res.addedCardIds,
          updatedCardIds: res.updatedCardIds,
          deletedCardIds: res.deletedCardIds,
          addedGroupIds: res.addedGroupIds,
          addedEdgeIds: res.addedEdgeIds,
          warnings: res.warnings,
        },
        null,
        2
      ) + '\n'
    );
    return;
  }

  if (cmd === 'import-md') {
    const rawTarget = positional[1];
    const srcPath = positional[2];
    if (!rawTarget || !srcPath) {
      throw new Error('Usage: semcanvas import-md <file.semcanvas> <source.md|-> [--mode auto|list|sections]');
    }
    const target = ensureExt(rawTarget);
    const baseDoc = fs.existsSync(target) ? readCanvasFile(target) : createEmptyCanvas();
    const md = srcPath === '-' ? readStdin() : fs.readFileSync(srcPath, 'utf8');
    const ops: AgentBatchOperations = {
      ...(typeof flags.goal === 'string' ? { setGoal: flags.goal } : {}),
      importMarkdown: {
        markdown: md,
        name: srcPath === '-' ? 'stdin.md' : path.basename(srcPath),
        mode: (typeof flags.mode === 'string' ? flags.mode : 'auto') as 'auto' | 'list' | 'sections',
      },
    };
    const res = applyAgentOperations(baseDoc, ops);
    writeCanvasFile(target, res.doc);
    process.stdout.write(
      JSON.stringify(
        {
          file: target,
          summary: res.summary,
          addedCardIds: res.addedCardIds,
          addedGroupIds: res.addedGroupIds,
          warnings: res.warnings,
        },
        null,
        2
      ) + '\n'
    );
    return;
  }

  if (cmd === 'export-md') {
    const target = positional[1];
    if (!target) throw new Error('Missing <file.semcanvas> path.');
    const doc = readCanvasFile(target);
    const cardIds =
      typeof flags.cards === 'string'
        ? flags.cards
            .split(',')
            .map(s => s.trim())
            .filter(Boolean)
        : undefined;
    const md = buildMarkdownFromCanvas(doc, {
      cardIds,
      groupId: typeof flags.group === 'string' ? flags.group : undefined,
    });
    if (typeof flags.out === 'string') {
      fs.writeFileSync(flags.out, md, 'utf8');
      process.stdout.write(`Exported Markdown to ${flags.out}\n`);
    } else {
      process.stdout.write(md);
    }
    return;
  }

  if (cmd === 'validate') {
    const target = positional[1];
    if (!target) throw new Error('Missing <file.semcanvas> path.');
    let doc = readCanvasFile(target);
    let issues = validateCanvas(doc);
    let fixed = false;
    if (flags.fix === true && issues.length > 0) {
      const hasOverlaps = issues.some(i => i.code === 'card_overlap');
      const res = applyAgentOperations(doc, { layout: hasOverlaps ? 'tidy' : 'none' });
      writeCanvasFile(target, res.doc);
      doc = readCanvasFile(target);
      issues = validateCanvas(doc);
      fixed = true;
    }
    if (flags.json) {
      process.stdout.write(JSON.stringify({ file: target, valid: issues.length === 0, fixed, issues }, null, 2) + '\n');
    } else if (issues.length === 0) {
      process.stdout.write(`OK: ${target}${fixed ? ' (auto-fixed)' : ''} — Schema v2 valid, zero overlaps.\n`);
    } else {
      for (const issue of issues) {
        process.stdout.write(`[${issue.severity}] ${issue.code}: ${issue.message}\n`);
      }
      if (issues.some(i => i.severity === 'error')) {
        process.exitCode = 1;
      }
    }
    return;
  }

  throw new Error(`Unknown command "${cmd}". Run "semcanvas --help" for usage.`);
}

try {
  main();
} catch (err) {
  const msg = err instanceof Error ? err.message : String(err);
  process.stderr.write(`Error: ${msg}\n`);
  process.exit(1);
}
