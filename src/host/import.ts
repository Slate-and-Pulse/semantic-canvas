import * as vscode from 'vscode';
import { CardSource } from '../shared/schema';
import { getExtensionConfig } from './lm';

const MAX_IMPORT_BYTES_DEFAULT = 3_000_000;
const ALLOWED_LOCAL_SCHEMES = new Set(['file', 'vscode-remote', 'vscode-vfs', 'untitled']);

export type WithCanvasFn = (
  fn: (post: (msg: unknown) => void) => void | Promise<void>
) => Promise<void>;

export async function readUtf8File(uri: vscode.Uri): Promise<string> {
  const max = getExtensionConfig().get<number>('maxImportBytes') || MAX_IMPORT_BYTES_DEFAULT;
  const bytes = await vscode.workspace.fs.readFile(uri);
  if (bytes.byteLength > max) {
    throw new Error(`File is larger than ${max} bytes (semanticCanvas.maxImportBytes).`);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export async function fetchPage(
  url: string
): Promise<{ text: string; name: string; url: string }> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('That is not a valid URL.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http and https links can be imported.');
  }

  const max = getExtensionConfig().get<number>('maxImportBytes') || MAX_IMPORT_BYTES_DEFAULT;
  const res = await fetch(parsed, {
    redirect: 'follow',
    signal: AbortSignal.timeout(15_000),
    headers: {
      Accept: 'text/html,text/markdown,text/plain;q=0.9,*/*;q=0.1',
      'User-Agent': 'semantic-canvas-vscode',
    },
  });

  if (!res.ok) {
    throw new Error(`The server answered ${res.status}.`);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (contentType && !/(text\/|xml|json)/.test(contentType)) {
    throw new Error(`Unsupported content type: ${contentType.split(';')[0]}.`);
  }

  if (!res.body) {
    throw new Error('Empty response body.');
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalSize = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    totalSize += value.byteLength;
    if (totalSize > max) {
      await reader.cancel();
      throw new Error(`The page is larger than ${max} bytes (semanticCanvas.maxImportBytes).`);
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(totalSize);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return {
    text: new TextDecoder('utf-8').decode(merged),
    name: parsed.hostname.replace(/^www\./, ''),
    url: parsed.toString(),
  };
}

export async function openSource(src: CardSource | string | null | undefined): Promise<void> {
  if (!src) return;
  if (typeof src === 'string') {
    if (/^https?:\/\//i.test(src)) {
      await vscode.env.openExternal(vscode.Uri.parse(src));
    }
    return;
  }

  if (src.type === 'url') {
    if (/^https?:\/\//i.test(src.uri)) {
      await vscode.env.openExternal(vscode.Uri.parse(src.uri));
    }
    return;
  }

  if (src.type !== 'file') return;

  const uri = vscode.Uri.parse(String(src.uri || ''));
  if (!ALLOWED_LOCAL_SCHEMES.has(uri.scheme)) return;

  const startLine = Math.max(0, Number(src.range?.startLine ?? 0) || 0);
  const endLine = Math.max(startLine, Number(src.range?.endLine ?? startLine) || startLine);
  await vscode.window.showTextDocument(uri, {
    selection: new vscode.Range(startLine, 0, endLine, Number.MAX_SAFE_INTEGER),
    preview: true,
  });
}

export async function addSelectionCommand(withCanvas: WithCanvasFn): Promise<void> {
  const ed = vscode.window.activeTextEditor;
  if (!ed) return;
  const sel = ed.selection;
  const range = sel.isEmpty ? ed.document.lineAt(sel.start.line).range : sel;
  const text = ed.document.getText(range).trim();
  if (!text) {
    vscode.window.showInformationMessage('Select some text first.');
    return;
  }
  const base = ed.document.uri.path.split('/').pop() || 'file';
  const lineLabel = `${base}:${range.start.line + 1}${range.end.line > range.start.line ? '-' + (range.end.line + 1) : ''}`;
  const src: CardSource = {
    type: 'file',
    uri: ed.document.uri.toString(),
    range: { startLine: range.start.line, endLine: range.end.line },
    title: lineLabel,
  };
  await withCanvas(post => post({ type: 'addNote', text: text.slice(0, 6000), src }));
}

export async function importFileCommand(
  withCanvas: WithCanvasFn,
  uri?: vscode.Uri
): Promise<void> {
  let target = uri;
  if (!target) {
    const picked = await vscode.window.showOpenDialog({
      canSelectMany: false,
      filters: { 'Markdown, HTML, text': ['md', 'markdown', 'html', 'htm', 'txt'] },
    });
    if (!picked || picked.length === 0) return;
    target = picked[0];
  }

  let text: string;
  try {
    text = await readUtf8File(target);
  } catch (err) {
    vscode.window.showErrorMessage(
      `Import failed: ${err instanceof Error ? err.message : String(err)}`
    );
    return;
  }

  const fileName = target.path.split('/').pop() || 'document';
  const name = fileName.replace(/\.[^.]+$/, '');
  const src: CardSource = {
    type: 'file',
    uri: target.toString(),
    title: fileName,
  };
  await withCanvas(post => post({ type: 'importText', text, name, src }));
}

export async function importUrlCommand(
  withCanvas: WithCanvasFn,
  preset?: string
): Promise<void> {
  const url =
    typeof preset === 'string'
      ? preset
      : await vscode.window.showInputBox({
          prompt: 'Web page or article URL',
          placeHolder: 'https://example.com/article',
          validateInput: v => {
            try {
              const u = new URL(v);
              return /^https?:$/.test(u.protocol) ? undefined : 'Use an http or https link';
            } catch {
              return 'Enter a full URL';
            }
          },
        });
  if (!url) return;

  let page: { text: string; name: string; url: string };
  try {
    page = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: 'Fetching page…' },
      () => fetchPage(url)
    );
  } catch (err) {
    vscode.window.showErrorMessage(
      `Import failed: ${err instanceof Error ? err.message : String(err)}`
    );
    return;
  }

  const src: CardSource = {
    type: 'url',
    uri: page.url,
    title: page.name,
  };
  await withCanvas(post => post({ type: 'importText', text: page.text, name: page.name, src }));
}

export async function importPicker(withCanvas: WithCanvasFn): Promise<void> {
  const pick = await vscode.window.showQuickPick(
    [
      { label: '$(file) From a file…', id: 'file' },
      { label: '$(globe) From a URL…', id: 'url' },
      { label: '$(edit) From the active editor', id: 'editor' },
      { label: '$(clippy) From the clipboard', id: 'clip' },
    ],
    { placeHolder: 'Import as linked section cards' }
  );
  if (!pick) return;

  if (pick.id === 'file') {
    await importFileCommand(withCanvas);
    return;
  }
  if (pick.id === 'url') {
    await importUrlCommand(withCanvas);
    return;
  }

  if (pick.id === 'editor') {
    const ed = vscode.window.activeTextEditor;
    if (!ed) {
      vscode.window.showInformationMessage('No active editor.');
      return;
    }
    const text = ed.document.getText();
    const fileName = ed.document.uri.path.split('/').pop() || 'Editor';
    const src: CardSource = {
      type: 'file',
      uri: ed.document.uri.toString(),
      title: fileName,
    };
    await withCanvas(post => post({ type: 'importText', text, name: fileName, src }));
    return;
  }

  const text = await vscode.env.clipboard.readText();
  const src: CardSource = { type: 'clipboard', uri: 'clipboard://', title: 'Clipboard' };
  await withCanvas(post => post({ type: 'importText', text, name: 'Clipboard', src }));
}
