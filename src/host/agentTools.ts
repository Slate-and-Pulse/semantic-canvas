import * as path from 'node:path';
import * as vscode from 'vscode';
import {
  AgentBatchOperations,
  AgentReadOptions,
  applyAgentOperations,
  buildMarkdownFromCanvas,
  summarizeCanvasForAgent,
  validateAgentBatchOperations,
  validateCanvas,
} from '../shared/agentOps';
import {
  CanvasDocument,
  createEmptyCanvas,
  parseCanvasDocument,
  serializeCanvas,
} from '../shared/schema';
import { CanvasEditorManager, VIEW_TYPE } from './editor';

export interface ReadCanvasToolInput extends AgentReadOptions {
  path?: string;
}

export interface CreateCanvasToolInput extends AgentBatchOperations {
  path: string;
  goal?: string;
  openInEditor?: boolean;
  overwrite?: boolean;
  returnDigest?: boolean;
}

export interface EditCanvasToolInput extends AgentBatchOperations {
  path?: string;
  returnDigest?: boolean;
}

export interface ValidateCanvasToolInput {
  path?: string;
  lint?: boolean;
  fix?: boolean;
}

export interface ExportCanvasToolInput {
  path?: string;
  cardIds?: string[];
  groupId?: string;
  includeSummaries?: boolean;
}

function makeTextResult(text: string): vscode.LanguageModelToolResult {
  return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(text)]);
}

function ensureSemcanvasExt(filePath: string): string {
  const trimmed = filePath.trim();
  return trimmed.endsWith('.semcanvas') ? trimmed : `${trimmed}.semcanvas`;
}

function resolveCanvasUri(rawPath: string): vscode.Uri {
  const withExt = ensureSemcanvasExt(rawPath);
  if (path.isAbsolute(withExt)) {
    return vscode.Uri.file(withExt);
  }
  const ws = vscode.workspace.workspaceFolders?.[0];
  if (!ws) {
    throw new Error('No open workspace folder to resolve relative canvas path.');
  }
  const normalized = path.posix.normalize(withExt.replace(/\\/g, '/'));
  if (normalized.startsWith('..') || normalized.includes('/../')) {
    throw new Error(`Path escapes workspace root: ${rawPath}`);
  }
  return vscode.Uri.joinPath(ws.uri, normalized);
}

async function resolveExistingCanvasUri(
  manager: CanvasEditorManager,
  rawPath?: string
): Promise<vscode.Uri | null> {
  if (rawPath && rawPath.trim()) {
    return resolveCanvasUri(rawPath);
  }
  const active = manager.getActiveDocumentUri();
  if (active) return active;

  if (typeof vscode.workspace.findFiles === 'function') {
    const found = await vscode.workspace.findFiles('**/*.semcanvas', '**/node_modules/**', 5);
    if (found.length === 1) return found[0];
  }
  return null;
}

async function readCanvasFromUri(uri: vscode.Uri): Promise<{ doc: CanvasDocument; openDoc?: vscode.TextDocument }> {
  const openDoc = vscode.workspace.textDocuments?.find(
    d => d.uri.toString() === uri.toString()
  );
  const raw = openDoc
    ? openDoc.getText()
    : new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
  const parsed = parseCanvasDocument(raw);
  if (!parsed.ok) {
    throw new Error(parsed.error || 'Failed to parse .semcanvas file');
  }
  return { doc: parsed.doc, openDoc };
}

async function writeCanvasToUri(
  uri: vscode.Uri,
  doc: CanvasDocument,
  openDoc?: vscode.TextDocument
): Promise<void> {
  const text = serializeCanvas(doc);
  if (openDoc && typeof vscode.workspace.applyEdit === 'function') {
    const edit = new vscode.WorkspaceEdit();
    edit.replace(
      uri,
      openDoc.validateRange(new vscode.Range(0, 0, openDoc.lineCount, 0)),
      text
    );
    await vscode.workspace.applyEdit(edit);
    return;
  }
  await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(text));
}

export function createSemanticCanvasTools(manager: CanvasEditorManager): {
  readTool: vscode.LanguageModelTool<ReadCanvasToolInput>;
  createTool: vscode.LanguageModelTool<CreateCanvasToolInput>;
  editTool: vscode.LanguageModelTool<EditCanvasToolInput>;
  validateTool: vscode.LanguageModelTool<ValidateCanvasToolInput>;
  exportTool: vscode.LanguageModelTool<ExportCanvasToolInput>;
} {
  const readTool: vscode.LanguageModelTool<ReadCanvasToolInput> = {
    prepareInvocation(options) {
      const target = options.input?.path || 'active Semantic Canvas';
      return { invocationMessage: `Reading ${target}…` };
    },
    async invoke(options) {
      const input = options.input || {};
      const uri = await resolveExistingCanvasUri(manager, input.path);
      if (!uri) {
        const discovered =
          typeof vscode.workspace.findFiles === 'function'
            ? (await vscode.workspace.findFiles('**/*.semcanvas', '**/node_modules/**', 20)).map(u =>
                vscode.workspace.asRelativePath(u, false)
              )
            : [];
        return makeTextResult(
          JSON.stringify(
            {
              error: 'No active .semcanvas file found and no path was provided.',
              availableCanvases: discovered,
              hint: 'Pass `path` to read one of the available canvases, or call semcanvas_create to start a new one.',
            },
            null,
            2
          )
        );
      }

      const { doc } = await readCanvasFromUri(uri);
      const digest = summarizeCanvasForAgent(doc, {
        query: input.query,
        groupId: input.groupId,
        cardIds: input.cardIds,
        includeFullText: input.includeFullText,
      });
      return makeTextResult(
        JSON.stringify(
          {
            path: vscode.workspace.asRelativePath ? vscode.workspace.asRelativePath(uri, false) : uri.fsPath,
            ...digest,
          },
          null,
          2
        )
      );
    },
  };

  const createTool: vscode.LanguageModelTool<CreateCanvasToolInput> = {
    prepareInvocation(options) {
      const target = options.input?.path || 'canvas.semcanvas';
      return {
        invocationMessage: `Creating Semantic Canvas "${target}"…`,
        confirmationMessages: {
          title: 'Create Semantic Canvas',
          message: `Create and populate **${ensureSemcanvasExt(target)}**?`,
        },
      };
    },
    async invoke(options) {
      const input = options.input;
      if (!input?.path?.trim()) {
        throw new Error('`path` is required to create a .semcanvas file.');
      }
      validateAgentBatchOperations(input, {
        extraAllowedTopKeys: ['path', 'goal', 'openInEditor', 'overwrite', 'returnDigest'],
      });
      const uri = resolveCanvasUri(input.path);
      if (input.overwrite !== true && typeof vscode.workspace.fs.stat === 'function') {
        let exists = false;
        try {
          await vscode.workspace.fs.stat(uri);
          exists = true;
        } catch {
          exists = false;
        }
        if (exists) {
          const displayPath = vscode.workspace.asRelativePath
            ? vscode.workspace.asRelativePath(uri, false)
            : uri.fsPath;
          throw new Error(
            `File already exists: ${displayPath}. Pass overwrite:true to replace it, or use semcanvas_edit.`
          );
        }
      }
      const ops: AgentBatchOperations = {
        ...input,
        setGoal: input.setGoal !== undefined ? input.setGoal : input.goal,
      };
      const res = applyAgentOperations(createEmptyCanvas(), ops);
      await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(serializeCanvas(res.doc)));

      if (input.openInEditor !== false) {
        await vscode.commands.executeCommand('vscode.openWith', uri, VIEW_TYPE);
      }

      return makeTextResult(
        JSON.stringify(
          {
            path: vscode.workspace.asRelativePath ? vscode.workspace.asRelativePath(uri, false) : uri.fsPath,
            openedInEditor: input.openInEditor !== false,
            summary: res.summary,
            refMap: res.refMap,
            addedCardIds: res.addedCardIds,
            addedGroupIds: res.addedGroupIds,
            addedEdgeIds: res.addedEdgeIds,
            warnings: res.warnings,
            ...(input.returnDigest === true ? { digest: summarizeCanvasForAgent(res.doc) } : {}),
          },
          null,
          2
        )
      );
    },
  };

  const editTool: vscode.LanguageModelTool<EditCanvasToolInput> = {
    prepareInvocation(options) {
      const target = options.input?.path || 'active Semantic Canvas';
      return {
        invocationMessage: `Updating ${target}…`,
        confirmationMessages: {
          title: 'Edit Semantic Canvas',
          message: `Apply batch updates to **${target}**?`,
        },
      };
    },
    async invoke(options) {
      const input = options.input || {};
      validateAgentBatchOperations(input, {
        extraAllowedTopKeys: ['path', 'returnDigest'],
      });
      const uri = await resolveExistingCanvasUri(manager, input.path);
      if (!uri) {
        throw new Error(
          'No active .semcanvas file found. Pass `path` or call semcanvas_create first.'
        );
      }
      const { doc, openDoc } = await readCanvasFromUri(uri);
      const res = applyAgentOperations(doc, input);
      await writeCanvasToUri(uri, res.doc, openDoc);

      return makeTextResult(
        JSON.stringify(
          {
            path: vscode.workspace.asRelativePath ? vscode.workspace.asRelativePath(uri, false) : uri.fsPath,
            liveSynced: Boolean(openDoc),
            summary: res.summary,
            refMap: res.refMap,
            addedCardIds: res.addedCardIds,
            updatedCardIds: res.updatedCardIds,
            deletedCardIds: res.deletedCardIds,
            addedGroupIds: res.addedGroupIds,
            addedEdgeIds: res.addedEdgeIds,
            warnings: res.warnings,
            ...(input.returnDigest === true ? { digest: summarizeCanvasForAgent(res.doc) } : {}),
          },
          null,
          2
        )
      );
    },
  };

  const validateTool: vscode.LanguageModelTool<ValidateCanvasToolInput> = {
    prepareInvocation(options) {
      const target = options.input?.path || 'active Semantic Canvas';
      return { invocationMessage: `Validating ${target}...` };
    },
    async invoke(options) {
      const input = options.input || {};
      const uri = await resolveExistingCanvasUri(manager, input.path);
      if (!uri) {
        throw new Error('No active .semcanvas file found. Pass `path` explicitly.');
      }
      const lint = input.lint !== false;
      const shouldFix = input.fix === true;
      let { doc, openDoc } = await readCanvasFromUri(uri);
      let issues = validateCanvas(doc, { lint });
      let fixed = false;

      if (shouldFix && issues.length > 0) {
        const hasOverlaps = issues.some(i => i.code === 'card_overlap');
        const res = applyAgentOperations(doc, { layout: hasOverlaps ? 'tidy' : 'none' });
        await writeCanvasToUri(uri, res.doc, openDoc);
        doc = res.doc;
        issues = validateCanvas(doc, { lint });
        fixed = true;
      }

      const errorCount = issues.filter(i => i.severity === 'error').length;
      const warningCount = issues.filter(i => i.severity === 'warning').length;
      return makeTextResult(
        JSON.stringify(
          {
            path: vscode.workspace.asRelativePath ? vscode.workspace.asRelativePath(uri, false) : uri.fsPath,
            liveSynced: fixed ? Boolean(openDoc) : false,
            valid: errorCount === 0,
            clean: issues.length === 0,
            fixed,
            errorCount,
            warningCount,
            issues,
          },
          null,
          2
        )
      );
    },
  };

  const exportTool: vscode.LanguageModelTool<ExportCanvasToolInput> = {
    prepareInvocation(options) {
      const target = options.input?.path || 'active Semantic Canvas';
      return { invocationMessage: `Exporting ${target} to Markdown…` };
    },
    async invoke(options) {
      const input = options.input || {};
      const uri = await resolveExistingCanvasUri(manager, input.path);
      if (!uri) {
        throw new Error('No active .semcanvas file found. Pass `path` explicitly.');
      }
      const { doc } = await readCanvasFromUri(uri);
      const md = buildMarkdownFromCanvas(doc, {
        cardIds: input.cardIds,
        groupId: input.groupId,
        includeSummaries: input.includeSummaries,
      });
      return makeTextResult(md);
    },
  };

  return { readTool, createTool, editTool, validateTool, exportTool };
}

export function registerSemanticCanvasTools(
  manager: CanvasEditorManager,
  log: (line: string) => void
): vscode.Disposable[] {
  if (!vscode.lm || typeof vscode.lm.registerTool !== 'function') {
    log('vscode.lm.registerTool unavailable in this host; skipping LM tool registration.');
    return [];
  }
  const { readTool, createTool, editTool, validateTool, exportTool } = createSemanticCanvasTools(manager);
  return [
    vscode.lm.registerTool('semcanvas_read', readTool),
    vscode.lm.registerTool('semcanvas_create', createTool),
    vscode.lm.registerTool('semcanvas_edit', editTool),
    vscode.lm.registerTool('semcanvas_validate', validateTool),
    vscode.lm.registerTool('semcanvas_export_markdown', exportTool),
  ];
}

export async function installAgentSkillCommand(extensionUri: vscode.Uri): Promise<void> {
  const skillSrc = vscode.Uri.joinPath(extensionUri, 'skills', 'semantic-canvas', 'SKILL.md');
  const cliPath = vscode.Uri.joinPath(extensionUri, 'dist', 'cli.js').fsPath;

  let skillContent: string;
  try {
    skillContent = new TextDecoder().decode(await vscode.workspace.fs.readFile(skillSrc));
  } catch {
    vscode.window.showErrorMessage('Bundled Semantic Canvas SKILL.md was not found in the extension.');
    return;
  }

  const personalizedSkill = skillContent.replace(/<SEMCANVAS_CLI_PATH>/g, cliPath);

  const choice = await vscode.window.showQuickPick(
    [
      {
        label: 'Install for VS Code / GitHub Copilot (.github/skills/)',
        description: 'Writes .github/skills/semantic-canvas/SKILL.md in this workspace',
        id: 'github' as const,
      },
      {
        label: 'Install for Antigravity & Multi-Agent (.agents/skills/)',
        description: 'Writes .agents/skills/semantic-canvas/SKILL.md in this workspace',
        id: 'agents' as const,
      },
      {
        label: 'Install for Both (.github/skills/ and .agents/skills/)',
        description: 'Makes the Semantic Canvas skill discoverable by all workspace agents',
        id: 'both' as const,
      },
      {
        label: 'Copy CLI Harness Command to Clipboard',
        description: `node "${cliPath}" --help`,
        id: 'clip' as const,
      },
    ],
    {
      placeHolder: 'How would you like to equip agents with Semantic Canvas?',
    }
  );
  if (!choice) return;

  if (choice.id === 'clip') {
    await vscode.env.clipboard.writeText(`node "${cliPath}" --help`);
    vscode.window.showInformationMessage('Copied Semantic Canvas CLI harness command to clipboard.');
    return;
  }

  const ws = vscode.workspace.workspaceFolders?.[0];
  if (!ws) {
    vscode.window.showErrorMessage('Open a workspace folder first to install the agent skill.');
    return;
  }

  const targets: vscode.Uri[] = [];
  if (choice.id === 'github' || choice.id === 'both') {
    targets.push(vscode.Uri.joinPath(ws.uri, '.github', 'skills', 'semantic-canvas', 'SKILL.md'));
  }
  if (choice.id === 'agents' || choice.id === 'both') {
    targets.push(vscode.Uri.joinPath(ws.uri, '.agents', 'skills', 'semantic-canvas', 'SKILL.md'));
  }

  const bytes = new TextEncoder().encode(personalizedSkill);
  for (const dest of targets) {
    await vscode.workspace.fs.writeFile(dest, bytes);
  }

  const relList = targets
    .map(t => (vscode.workspace.asRelativePath ? vscode.workspace.asRelativePath(t, false) : t.fsPath))
    .join(' and ');
  vscode.window.showInformationMessage(`Installed Semantic Canvas agent skill at ${relList}.`);
}
