import * as vscode from 'vscode';
import {
  createSemanticCanvasTools,
  installAgentSkillCommand,
  registerSemanticCanvasTools,
} from './agentTools';
import { CanvasEditorManager, VIEW_TYPE, buildWebviewHtml } from './editor';
import { openMarkdownDocument } from './export';
import {
  addSelectionCommand,
  fetchPage,
  importFileCommand,
  importUrlCommand,
  openSource,
} from './import';
import {
  LlmQueue,
  completePrompt,
  configureProviderCommand,
  extractErrorCode,
  getHostConfigState,
  getThemeId,
  initGlobalState,
  initSecretStorage,
  pickModel,
  selectModelCommand,
  setThemeId,
} from './lm';

export function activate(ctx: vscode.ExtensionContext): void {
  initSecretStorage(ctx.secrets ?? null);
  initGlobalState(ctx.globalState ?? null);
  const output = vscode.window.createOutputChannel('Semantic Canvas');
  const log = (line: string) => output.appendLine(line);
  const manager = new CanvasEditorManager(ctx.extensionUri, log);
  const withCanvas = manager.withCanvas.bind(manager);

  ctx.subscriptions.push(
    output,
    vscode.window.registerCustomEditorProvider(VIEW_TYPE, manager, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.commands.registerCommand('semanticCanvas.new', () => manager.newCanvasCommand()),
    vscode.commands.registerCommand('semanticCanvas.addSelection', () =>
      addSelectionCommand(withCanvas)
    ),
    vscode.commands.registerCommand('semanticCanvas.importFile', (uri?: vscode.Uri) =>
      importFileCommand(withCanvas, uri)
    ),
    vscode.commands.registerCommand('semanticCanvas.importUrl', (preset?: string) =>
      importUrlCommand(withCanvas, preset)
    ),
    vscode.commands.registerCommand('semanticCanvas.synthesizeToMarkdown', () =>
      withCanvas(post => post({ type: 'triggerSynthesize' }))
    ),
    vscode.commands.registerCommand('semanticCanvas.selectModel', () =>
      selectModelCommand(() => manager.broadcastConfig())
    ),
    vscode.commands.registerCommand('semanticCanvas.configureProvider', () =>
      configureProviderCommand(() => manager.broadcastConfig())
    ),
    vscode.commands.registerCommand('semanticCanvas.installAgentSkill', () =>
      installAgentSkillCommand(ctx.extensionUri)
    ),
    ...registerSemanticCanvasTools(manager, log)
  );
}

export function deactivate(): void {}

export const _test = {
  completePrompt,
  configureProviderCommand,
  fetchPage,
  pickModel,
  buildWebviewHtml,
  openSource,
  extractErrorCode,
  getHostConfigState,
  getThemeId,
  initGlobalState,
  initSecretStorage,
  openMarkdownDocument,
  setThemeId,
  LlmQueue,
  createSemanticCanvasTools,
  installAgentSkillCommand,
};
