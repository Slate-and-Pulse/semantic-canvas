import * as crypto from 'node:crypto';
import * as vscode from 'vscode';
import {
  buildEncryptedInteractiveHtml,
  buildInteractiveHtml,
  slugifyExportFilename,
} from '../shared/htmlExport';
import { validatePolarLicenseKey } from '../shared/license';
import { HostToWebviewMessage, WebviewToHostMessage } from '../shared/protocol';
import { createEmptyCanvas, serializeCanvas } from '../shared/schema';
import { openMarkdownDocument, saveMarkdownDocument } from './export';
import { WithCanvasFn, importPicker, importUrlCommand, openSource } from './import';
import {
  LlmQueue,
  configureProviderCommand,
  getHostConfigState,
  selectModelCommand,
  setStoredBrandKits,
  setStoredPersonalPersonas,
  setStoredProLicense,
  setThemeId,
} from './lm';

export const VIEW_TYPE = 'semanticCanvas.editor';

export interface ActiveCanvasEntry {
  webview: vscode.Webview;
  panel: vscode.WebviewPanel;
  ready: Promise<void>;
  document: vscode.TextDocument;
}

export function createEmptyCanvasText(): string {
  return serializeCanvas(createEmptyCanvas());
}

export function buildWebviewHtml(webview: vscode.Webview, extensionUri: vscode.Uri): string {
  const distUri = (file: string) =>
    webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'dist', file));
  const nonce = crypto.randomBytes(16).toString('hex');
  const csp = [
    "default-src 'none'",
    `img-src ${webview.cspSource} data:`,
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `script-src 'nonce-${nonce}'`,
  ].join('; ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="color-scheme" content="light dark">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" href="${distUri('canvas.css')}">
  <title>Semantic Canvas</title>
</head>
<body>
  <div id="app" data-logo="${distUri('sc_logo.png')}"></div>
  <script nonce="${nonce}" src="${distUri('webview.js')}"></script>
</body>
</html>`;
}

export class CanvasEditorManager implements vscode.CustomTextEditorProvider {
  readonly registry = new Map<string, ActiveCanvasEntry>();
  private lastActive: ActiveCanvasEntry | null = null;

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly log: (line: string) => void
  ) {}

  async resolveCustomTextEditor(
    document: vscode.TextDocument,
    panel: vscode.WebviewPanel
  ): Promise<void> {
    const webview = panel.webview;
    webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'dist')],
    };
    webview.html = buildWebviewHtml(webview, this.extensionUri);

    const key = document.uri.toString();
    let lastText: string | null = null;
    let applying = false;
    let readyResolve!: () => void;
    const ready = new Promise<void>(resolve => {
      readyResolve = resolve;
    });

    const entry: ActiveCanvasEntry = { webview, panel, ready, document };
    this.registry.set(key, entry);
    this.lastActive = entry;

    const post = (msg: HostToWebviewMessage) => {
      void webview.postMessage(msg);
    };

    const queue = new LlmQueue(this.log, (running, queued) => {
      post({ type: 'queueState', running, queued });
    });

    const normEol = (s: string) => s.replace(/\r\n/g, '\n');

    const sendDoc = () => {
      lastText = document.getText();
      post({ type: 'load', text: lastText });
    };

    const sendConfig = async () => {
      const cfg = await getHostConfigState();
      post({ type: 'config', config: cfg });
    };

    const applyEdit = async (text: string) => {
      if (typeof text !== 'string' || normEol(text) === normEol(document.getText())) return;
      lastText = text;
      applying = true;
      try {
        const edit = new vscode.WorkspaceEdit();
        edit.replace(
          document.uri,
          document.validateRange(new vscode.Range(0, 0, document.lineCount, 0)),
          text
        );
        await vscode.workspace.applyEdit(edit);
      } finally {
        applying = false;
      }
    };

    const subs: vscode.Disposable[] = [
      vscode.workspace.onDidChangeTextDocument(e => {
        if (e.document.uri.toString() !== key || applying) return;
        if (lastText !== null && normEol(document.getText()) === normEol(lastText)) return;
        sendDoc();
      }),
      vscode.workspace.onDidChangeConfiguration(e => {
        if (e.affectsConfiguration('semanticCanvas')) {
          void sendConfig();
        }
      }),
      panel.onDidChangeViewState(() => {
        if (panel.active) this.lastActive = entry;
      }),
    ];

    const withCanvas: WithCanvasFn = fn => this.withCanvas(fn);

    const msgSub = webview.onDidReceiveMessage(async (msg: WebviewToHostMessage) => {
      try {
        if (!msg || typeof msg !== 'object') return;
        switch (msg.type) {
          case 'ready':
            sendDoc();
            await sendConfig();
            readyResolve();
            break;
          case 'edit':
            await applyEdit(msg.text);
            break;
          case 'save':
            if (typeof msg.text === 'string') {
              await applyEdit(msg.text);
            }
            if (typeof document.save === 'function') {
              await document.save();
            }
            post({ type: 'saved' });
            break;
          case 'llm':
            queue.enqueue(
              msg.id,
              String(msg.prompt || ''),
              msg.tier === 'fast' ? 'fast' : 'smart',
              result => post({ type: 'llm', ...result }),
              typeof msg.label === 'string' ? msg.label : undefined
            );
            break;
          case 'cancel':
            queue.cancel(msg.id);
            break;
          case 'cancelAll':
            queue.cancelAll();
            break;
          case 'import':
            await importPicker(withCanvas);
            break;
          case 'importUrl':
            if (typeof msg.url === 'string' && /^https?:\/\//i.test(msg.url.trim())) {
              await importUrlCommand(withCanvas, msg.url.trim());
            }
            break;
          case 'undo':
            await vscode.commands.executeCommand('undo');
            break;
          case 'redo':
            await vscode.commands.executeCommand('redo');
            break;
          case 'pickModel':
            await selectModelCommand(() => this.broadcastConfig());
            break;
          case 'configureProvider':
            await configureProviderCommand(() => this.broadcastConfig());
            break;
          case 'setTheme':
            await setThemeId(msg.theme);
            await this.broadcastConfig();
            break;
          case 'open':
            await openSource(msg.src);
            break;
          case 'openMarkdown':
            await openMarkdownDocument(String(msg.content || ''));
            break;
          case 'saveMarkdown':
            await saveMarkdownDocument(
              String(msg.content || ''),
              typeof msg.suggestedName === 'string' ? msg.suggestedName : undefined
            );
            break;
          case 'copyText':
            await vscode.env.clipboard.writeText(String(msg.text || ''));
            break;
          case 'exportJson': {
            const targetUri = await vscode.window.showSaveDialog({
              filters: { 'Semantic Canvas': ['semcanvas', 'json'] },
            });
            if (targetUri) {
              await vscode.workspace.fs.writeFile(
                targetUri,
                new TextEncoder().encode(String(msg.text || ''))
              );
              vscode.window.showInformationMessage(
                `Exported canvas to ${targetUri.path.split('/').pop()}`
              );
            }
            break;
          }
          case 'exportHtml': {
            const baseName =
              document.uri.path
                .split('/')
                .pop()
                ?.replace(/\.semcanvas$/i, '') || 'semantic-canvas';
            const boardTitle = (msg.title || baseName).trim() || baseName;
            const suggestedFile =
              msg.suggestedName || `${slugifyExportFilename(boardTitle, baseName)}.html`;
            const ws = vscode.workspace.workspaceFolders?.[0];
            const defaultUri = ws ? vscode.Uri.joinPath(ws.uri, suggestedFile) : undefined;
            const targetUri = await vscode.window.showSaveDialog({
              defaultUri,
              filters: { 'Interactive HTML': ['html'] },
            });
            if (!targetUri) break;
            const dec = new TextDecoder('utf-8');
            const [viewerJsBytes, viewerCssBytes, logoBytes] = await Promise.all([
              vscode.workspace.fs.readFile(vscode.Uri.joinPath(this.extensionUri, 'dist', 'viewer.js')),
              vscode.workspace.fs.readFile(vscode.Uri.joinPath(this.extensionUri, 'dist', 'canvas.css')),
              vscode.workspace.fs
                .readFile(vscode.Uri.joinPath(this.extensionUri, 'dist', 'sc_logo.png'))
                .then(b => b, () => null),
            ]);
            const logoDataUri = logoBytes
              ? `data:image/png;base64,${Buffer.from(logoBytes).toString('base64')}`
              : undefined;
            const cfg = await getHostConfigState();
            const extPkg = vscode.extensions.getExtension('micstn.semantic-canvas')?.packageJSON as
              | { version?: string }
              | undefined;
            const exportOpts = {
              canvasJson: String(msg.text || ''),
              title: boardTitle,
              theme: msg.theme ?? cfg.theme,
              viewerCss: dec.decode(viewerCssBytes),
              viewerJs: dec.decode(viewerJsBytes),
              logoDataUri,
              version: extPkg?.version || '0.3.0',
              brand: msg.brand,
              watermarkPreview: msg.watermarkPreview,
            };
            const html =
              typeof msg.password === 'string' && msg.password.trim()
                ? await buildEncryptedInteractiveHtml({
                    ...exportOpts,
                    password: msg.password.trim(),
                  })
                : buildInteractiveHtml(exportOpts);
            await vscode.workspace.fs.writeFile(targetUri, new TextEncoder().encode(html));
            vscode.window.showInformationMessage(
              `Exported interactive HTML to ${targetUri.path.split('/').pop()}`
            );
            break;
          }
          case 'validateProLicense': {
            const result = await validatePolarLicenseKey(String(msg.key || ''));
            post({ type: 'proLicenseResult', id: msg.id, result });
            break;
          }
          case 'saveProLicense':
            await setStoredProLicense(msg.key, msg.payload);
            await this.broadcastConfig();
            break;
          case 'clearProLicense':
            await setStoredProLicense(null, null);
            await this.broadcastConfig();
            break;
          case 'savePersonalPersonas':
            await setStoredPersonalPersonas(msg.personas || []);
            await this.broadcastConfig();
            break;
          case 'saveBrandKits':
            await setStoredBrandKits(msg.brandKits || []);
            await this.broadcastConfig();
            break;
        }
      } catch (err) {
        this.log(
          `[webview message ${msg?.type}] ${err instanceof Error ? err.stack || err.message : String(err)}`
        );
      }
    });
    subs.push(msgSub);

    panel.onDidDispose(() => {
      this.registry.delete(key);
      if (this.lastActive === entry) this.lastActive = null;
      for (const s of subs) s.dispose();
      queue.cancelAll();
    });
  }

  activeEntry(): ActiveCanvasEntry | null {
    if (
      this.lastActive &&
      this.registry.get(this.lastActive.document.uri.toString()) === this.lastActive
    ) {
      return this.lastActive;
    }
    return [...this.registry.values()][0] || null;
  }

  async broadcastConfig(): Promise<void> {
    const cfg = await getHostConfigState();
    for (const entry of this.registry.values()) {
      void entry.webview.postMessage({ type: 'config', config: cfg } satisfies HostToWebviewMessage);
    }
  }

  async withCanvas(fn: (post: (msg: unknown) => void) => void | Promise<void>): Promise<void> {
    let entry = this.activeEntry();
    if (!entry) {
      const ws = vscode.workspace.workspaceFolders?.[0];
      if (!ws) {
        vscode.window.showWarningMessage(
          'Open a folder or run "Semantic Canvas: New Canvas" first.'
        );
        return;
      }
      const uri = vscode.Uri.joinPath(ws.uri, 'canvas.semcanvas');
      try {
        await vscode.workspace.fs.stat(uri);
      } catch {
        await vscode.workspace.fs.writeFile(
          uri,
          new TextEncoder().encode(createEmptyCanvasText())
        );
      }
      await vscode.commands.executeCommand('vscode.openWith', uri, VIEW_TYPE);
      entry = await waitFor(() => this.registry.get(uri.toString()) || null, 8000);
      if (!entry) {
        vscode.window.showErrorMessage('Could not open the canvas editor.');
        return;
      }
    } else {
      entry.panel.reveal(undefined, true);
    }

    await entry.ready;
    await fn(msg => void entry!.webview.postMessage(msg));
  }

  getActiveDocumentUri(): vscode.Uri | null {
    const entry = this.lastActive || this.registry.values().next().value || null;
    return entry ? entry.document.uri : null;
  }

  async newCanvasCommand(): Promise<void> {
    const ws = vscode.workspace.workspaceFolders?.[0];
    let uri: vscode.Uri | undefined;
    if (ws) {
      const name = await vscode.window.showInputBox({
        prompt: 'Canvas file name',
        value: 'ideas.semcanvas',
        validateInput: v => (/\.semcanvas$/.test(v) ? undefined : 'Use the .semcanvas extension'),
      });
      if (!name) return;
      uri = vscode.Uri.joinPath(ws.uri, name);
    } else {
      uri = await vscode.window.showSaveDialog({
        filters: { 'Semantic Canvas': ['semcanvas'] },
      });
      if (!uri) return;
    }

    try {
      await vscode.workspace.fs.stat(uri);
    } catch {
      await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(createEmptyCanvasText()));
    }
    await vscode.commands.executeCommand('vscode.openWith', uri, VIEW_TYPE);
  }
}

async function waitFor<T>(fn: () => T | null, timeoutMs: number): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const value = fn();
    if (value) return value;
    await new Promise(r => setTimeout(r, 50));
  }
  return null;
}
