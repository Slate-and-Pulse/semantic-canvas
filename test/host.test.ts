import assert from 'node:assert/strict';
import Module from 'node:module';
import { describe, it } from 'node:test';
import { DEFAULT_LENS_PRESETS } from '../src/shared/schema';

/* ---------------- fake vscode module ---------------- */
class LanguageModelError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

class LanguageModelTextPart {
  value: string;
  constructor(value: string) {
    this.value = value;
  }
}

class LanguageModelToolResult {
  content: unknown[];
  constructor(content: unknown[]) {
    this.content = content;
  }
}

class Range {
  start: { line: number; character: number };
  end: { line: number; character: number };
  constructor(a: number, b: number, c: number, d: number) {
    this.start = { line: a, character: b };
    this.end = { line: c, character: d };
  }
}

class WorkspaceEdit {
  ops: { uri: unknown; range: Range; text: string }[] = [];
  replace(uri: unknown, range: Range, text: string) {
    this.ops.push({ uri, range, text });
  }
}

class CancellationTokenSource {
  token = { isCancellationRequested: false };
  cancel() {
    this.token.isCancellationRequested = true;
  }
  dispose() {}
}

const Uri = {
  parse: (s: string) => {
    const m = /^([a-z][a-z0-9+.-]*):(?:\/\/)?(.*)$/i.exec(s) || [];
    const p = '/' + (m[2] || '');
    return { scheme: m[1] || 'file', path: p, fsPath: p, toString: () => s };
  },
  file: (p: string) => ({
    scheme: 'file',
    path: p,
    fsPath: p,
    toString: () => 'file://' + p,
  }),
  joinPath: (b: { scheme: string; path: string }, ...parts: string[]) => {
    const joined = [b.path.replace(/\/$/, ''), ...parts].join('/');
    return {
      scheme: b.scheme,
      path: joined,
      fsPath: joined,
      toString: () => b.scheme + '://' + joined,
    };
  },
};

interface FakeModel {
  name: string;
  vendor: string;
  family: string;
  id: string;
  maxInputTokens: number;
  sendRequest: (
    msgs: unknown[],
    opts: { justification?: string },
    token: { isCancellationRequested: boolean }
  ) => Promise<{ text: AsyncGenerator<string> }>;
}

const state = {
  cfg: {
    modelFamily: '',
    fastModelFamily: '',
    maxImportBytes: 3_000_000,
    maxConcurrentRequests: 2,
    lensPresets: DEFAULT_LENS_PRESETS,
  } as Record<string, unknown>,
  models: [] as FakeModel[],
  selectCalls: [] as Record<string, unknown>[],
  provider: null as { id: string; p: { resolveCustomTextEditor: (doc: unknown, panel: unknown) => Promise<void> } } | null,
  commands: {} as Record<string, (...args: unknown[]) => Promise<void>>,
  executedCommands: [] as string[],
  external: [] as string[],
  applied: [] as WorkspaceEdit[],
  shown: [] as { uri: unknown; opts: unknown }[],
  openedMarkdown: [] as { language: string; content: string }[],
  warnings: [] as string[],
  activeTextEditor: undefined as unknown,
  changeHandlers: [] as ((e: { document: unknown }) => void)[],
  tools: {} as Record<string, { invoke: (opts: { input: unknown }, token?: unknown) => Promise<{ content: { value: string }[] }> }>,
  virtualFs: new Map<string, Uint8Array>(),
  textDocuments: [] as unknown[],
  clipboardWrites: [] as string[],
};

function makeModel(
  family: string,
  vendor = 'copilot',
  behaviour?: FakeModel['sendRequest']
): FakeModel {
  return {
    name: family.toUpperCase(),
    vendor,
    family,
    id: `${vendor}:${family}`,
    maxInputTokens: 32000,
    sendRequest:
      behaviour ||
      (async () => ({
        text: (async function* () {
          yield '{"title":"Ok",';
          yield '"summary":"Done."}';
        })(),
      })),
  };
}

const vscodeMock = {
  LanguageModelError,
  LanguageModelTextPart,
  LanguageModelToolResult,
  Range,
  WorkspaceEdit,
  CancellationTokenSource,
  Uri,
  LanguageModelChatMessage: { User: (content: string) => ({ role: 'user', content }) },
  ProgressLocation: { Notification: 15 },
  ConfigurationTarget: { Global: 1 },
  lm: {
    selectChatModels: async (sel: { vendor?: string; family?: string } = {}) => {
      state.selectCalls.push(sel);
      return state.models.filter(
        m => (!sel.vendor || m.vendor === sel.vendor) && (!sel.family || m.family === sel.family)
      );
    },
    registerTool: (
      name: string,
      tool: { invoke: (opts: { input: unknown }, token?: unknown) => Promise<{ content: { value: string }[] }> }
    ) => {
      state.tools[name] = tool;
      return { dispose() {} };
    },
  },
  workspace: {
    workspaceFolders: [{ uri: Uri.parse('file://ws') }],
    get textDocuments() {
      return state.textDocuments;
    },
    asRelativePath: (u: { path?: string; fsPath?: string }) =>
      (u.path || u.fsPath || '').replace(/^\/ws\//, ''),
    findFiles: async () => [],
    getConfiguration: () => ({
      get: (k: string, def?: unknown) => (k in state.cfg ? state.cfg[k] : def),
      update: async (k: string, v: unknown) => {
        state.cfg[k] = v;
      },
    }),
    onDidChangeTextDocument: (h: (e: { document: unknown }) => void) => {
      state.changeHandlers.push(h);
      return { dispose() {} };
    },
    onDidChangeConfiguration: () => ({ dispose() {} }),
    applyEdit: async (edit: WorkspaceEdit) => {
      state.applied.push(edit);
      const op = edit.ops[0] as { uri: { __doc: { text: string } }; text: string };
      op.uri.__doc.text = op.text;
      state.changeHandlers.forEach(h => h({ document: op.uri.__doc }));
      return true;
    },
    openTextDocument: async (opts: { language: string; content: string }) => {
      state.openedMarkdown.push(opts);
      return opts;
    },
    fs: {
      stat: async (u: { toString(): string }) => {
        if (state.virtualFs.has(u.toString())) return { size: state.virtualFs.get(u.toString())!.byteLength };
        throw new Error('nope');
      },
      writeFile: async (u: { toString(): string }, bytes: Uint8Array) => {
        state.virtualFs.set(u.toString(), bytes);
      },
      readFile: async (u: { toString(): string }) => {
        const hit = state.virtualFs.get(u.toString());
        if (hit) return hit;
        return new TextEncoder().encode('# Heading\n\nSection body text here.');
      },
    },
  },
  window: {
    createOutputChannel: () => ({ appendLine() {}, dispose() {} }),
    registerCustomEditorProvider: (id: string, p: { resolveCustomTextEditor: (doc: unknown, panel: unknown) => Promise<void> }) => {
      state.provider = { id, p };
      return { dispose() {} };
    },
    showInputBox: async () => 'https://example.com/article',
    showQuickPick: async (items: unknown[]) => items[0],
    showWarningMessage: async (m: string) => {
      state.warnings.push(m);
    },
    showErrorMessage: async (m: string) => {
      state.warnings.push(m);
    },
    showInformationMessage: async (m: string) => {
      state.warnings.push(m);
    },
    showOpenDialog: async () => undefined,
    showSaveDialog: async (opts?: { defaultUri?: { toString(): string } }) =>
      opts?.defaultUri ?? Uri.file('/ws/exported.html'),
    showTextDocument: async (uri: unknown, opts: unknown) => {
      state.shown.push({ uri, opts });
    },
    withProgress: async <T>(_o: unknown, fn: () => Promise<T>) => fn(),
    get activeTextEditor() {
      return state.activeTextEditor;
    },
  },
  commands: {
    registerCommand: (id: string, fn: (...args: unknown[]) => Promise<void>) => {
      state.commands[id] = fn;
      return { dispose() {} };
    },
    executeCommand: async (id: string) => {
      state.executedCommands.push(id);
    },
  },
  env: {
    openExternal: async (u: { toString(): string }) => {
      state.external.push(u.toString());
    },
    clipboard: {
      readText: async () => 'clipboard text',
      writeText: async (t: string) => {
        state.clipboardWrites.push(t);
      },
    },
  },
  extensions: {
    getExtension: () => ({ packageJSON: { version: '0.2.6' } }),
  },
};

const modAny = Module as unknown as { _load: (req: string, ...rest: unknown[]) => unknown };
const origLoad = modAny._load;
modAny._load = function (req: string, ...rest: unknown[]) {
  return req === 'vscode' ? vscodeMock : origLoad.call(this, req, ...rest);
};

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ext = require('../src/host/extension') as typeof import('../src/host/extension');

function createFakeEditor(text: string) {
  const doc = {
    text,
    uri: null as unknown as { scheme: string; path: string; toString: () => string; __doc: unknown },
    get lineCount() {
      return this.text.split('\n').length;
    },
    getText() {
      return this.text;
    },
    validateRange: (r: Range) => r,
  };
  doc.uri = {
    scheme: 'file',
    path: '/ws/ideas.semcanvas',
    toString: () => 'file:///ws/ideas.semcanvas',
    __doc: doc,
  };
  const posted: Record<string, unknown>[] = [];
  let handler!: (msg: unknown) => Promise<void>;
  const webview = {
    options: null,
    html: '',
    cspSource: 'vscode-resource:',
    asWebviewUri: (u: { path: string }) => ({ toString: () => 'wv:' + u.path }),
    postMessage: (m: Record<string, unknown>) => {
      posted.push(m);
      return Promise.resolve(true);
    },
    onDidReceiveMessage: (h: (msg: unknown) => Promise<void>) => {
      handler = h;
      return { dispose() {} };
    },
  };
  const panel = {
    webview,
    active: true,
    reveal() {},
    onDidChangeViewState: () => ({ dispose() {} }),
    onDidDispose: () => ({ dispose() {} }),
  };
  return { doc, posted, webview, panel, send: (m: unknown) => handler(m) };
}

describe('extension host', () => {
  const ctx = {
    subscriptions: [] as { dispose(): void }[],
    extensionUri: Uri.parse('file://ext'),
  };
  ext.activate(ctx as unknown as import('vscode').ExtensionContext);

  const emptyV2 = JSON.stringify({
    schemaVersion: 2,
    canvasId: 'cv_1',
    cards: [],
    groups: [],
    edges: [],
    history: [],
  });
  const ed = createFakeEditor(emptyV2);

  it('registers custom editor, all 7 commands, and all 4 native LM tools', () => {
    assert.equal(state.provider?.id, 'semanticCanvas.editor');
    for (const cmd of [
      'new',
      'addSelection',
      'importFile',
      'importUrl',
      'synthesizeToMarkdown',
      'selectModel',
      'installAgentSkill',
    ]) {
      assert.ok(state.commands[`semanticCanvas.${cmd}`], cmd);
    }
    for (const toolName of [
      'semcanvas_read',
      'semcanvas_create',
      'semcanvas_edit',
      'semcanvas_export_markdown',
    ]) {
      assert.ok(state.tools[toolName], toolName);
    }
  });

  it('builds nonce-based CSP HTML with dist/webview.js and dist/canvas.css', async () => {
    state.models = [makeModel('gpt-4o')];
    await state.provider!.p.resolveCustomTextEditor(ed.doc, ed.panel);
    const html = ed.webview.html;
    const nonce = /script-src 'nonce-([a-f0-9]+)'/.exec(html);
    assert.ok(nonce, 'nonce in CSP');
    assert.ok(html.includes(`<script nonce="${nonce[1]}" src="wv:`));
    assert.ok(html.includes('webview.js') && html.includes('canvas.css'));
    assert.ok(!/unsafe-eval/.test(html));
    assert.ok(!/<script(?![^>]*src=)[^>]*>/.test(html));
  });

  it('sends document and config (including 9 persona lens presets) on ready', async () => {
    ed.posted.length = 0;
    await ed.send({ type: 'ready' });
    const loadMsg = ed.posted.find(m => m.type === 'load');
    const cfgMsg = ed.posted.find(m => m.type === 'config') as {
      config: { modelLabel: string; lensPresets: { id: string }[]; maxConcurrentRequests: number };
    };
    assert.equal(loadMsg?.text, emptyV2);
    assert.equal(cfgMsg.config.modelLabel, 'GPT-4O');
    assert.equal(cfgMsg.config.lensPresets.length, 9);
    assert.equal(cfgMsg.config.lensPresets[0].id, 'curious-9yo');
    assert.equal(cfgMsg.config.maxConcurrentRequests, 2);

    // Stale pre-0.2.2 default presets in user settings auto-upgrade to the 9 personas
    state.cfg.lensPresets = [
      { id: 'why', label: 'Why?', prompt: 'old why' },
      { id: 'reverse', label: 'Reverse', prompt: 'old reverse' },
    ];
    ed.posted.length = 0;
    await ed.send({ type: 'ready' });
    const upgradedCfg = ed.posted.find(m => m.type === 'config') as {
      config: { lensPresets: { id: string }[] };
    };
    assert.equal(upgradedCfg.config.lensPresets[0].id, 'curious-9yo');
    state.cfg.lensPresets = DEFAULT_LENS_PRESETS;
  });

  it('picks Copilot first, falls back to any vscode.lm vendor, and supports Demo mode', async () => {
    state.models = [makeModel('gemini-pro', 'google'), makeModel('gpt-4o', 'copilot')];
    state.cfg.modelFamily = '';
    const first = await ext._test.pickModel('smart');
    assert.equal(first?.kind, 'lm');
    assert.equal(first?.label, 'GPT-4O');

    // Non-copilot fallback when no copilot models exist
    state.models = [makeModel('gemini-pro', 'google')];
    const fallback = await ext._test.pickModel('smart');
    assert.equal(fallback?.kind, 'lm');
    assert.equal(fallback?.label, 'GEMINI-PRO (google)');

    // Automatic tier ranking: smart prefers flagship over mini; fast prefers mini
    state.models = [
      makeModel('gpt-4o-mini', 'copilot'),
      makeModel('claude-3.7-sonnet', 'copilot'),
      makeModel('gpt-4o', 'copilot'),
    ];
    state.cfg.modelFamily = '';
    state.cfg.fastModelFamily = '';
    const smartPick = await ext._test.pickModel('smart');
    const fastPick = await ext._test.pickModel('fast');
    assert.equal(smartPick?.label, 'CLAUDE-3.7-SONNET');
    assert.equal(fastPick?.label, 'GPT-4O-MINI');

    // Built-in Demo mode
    state.cfg.modelFamily = 'demo';
    const demo = await ext._test.pickModel('smart');
    assert.equal(demo?.kind, 'demo');

    // Reset
    state.cfg.modelFamily = '';
    state.models = [makeModel('gpt-4o', 'copilot')];
  });

  it('streams LLM replies, reports queueState, supports cancellation, and propagates LanguageModelError codes', async () => {
    ed.posted.length = 0;
    await ed.send({ type: 'llm', id: 11, prompt: 'hello', tier: 'smart', label: 'Test job' });
    await new Promise(r => setTimeout(r, 20));
    const llmReply = ed.posted.find(m => m.type === 'llm' && m.id === 11);
    const queueEvents = ed.posted.filter(m => m.type === 'queueState');
    assert.ok(queueEvents.length >= 1, 'emits queueState updates');
    assert.deepEqual(llmReply, {
      type: 'llm',
      id: 11,
      text: '{"title":"Ok","summary":"Done."}',
    });

    state.models = [
      makeModel('gpt-4o', 'copilot', async () => {
        throw new LanguageModelError('denied', 'NoPermissions');
      }),
    ];
    ed.posted.length = 0;
    await ed.send({ type: 'llm', id: 12, prompt: 'hello', tier: 'smart' });
    await new Promise(r => setTimeout(r, 20));
    const errReply = ed.posted.find(m => m.type === 'llm' && m.id === 12) as { code?: string };
    assert.equal(errReply?.code, 'NoPermissions');

    // Verify cancelAll cancels pending queued requests
    state.cfg.maxConcurrentRequests = 1;
    let releaseFirst!: () => void;
    state.models = [
      makeModel('gpt-4o', 'copilot', async () => ({
        text: (async function* () {
          await new Promise<void>(r => {
            releaseFirst = r;
          });
          yield '{"title":"Ok","summary":"Done."}';
        })(),
      })),
    ];
    ed.posted.length = 0;
    void ed.send({ type: 'llm', id: 21, prompt: 'slow 1', tier: 'smart', label: 'Slow 1' });
    void ed.send({ type: 'llm', id: 22, prompt: 'slow 2', tier: 'smart', label: 'Slow 2' });
    await new Promise(r => setTimeout(r, 15));
    await ed.send({ type: 'cancelAll' });
    releaseFirst?.();
    await new Promise(r => setTimeout(r, 20));
    const cancelledPending = ed.posted.find(m => m.type === 'llm' && m.id === 22) as { code?: string };
    assert.equal(cancelledPending?.code, 'cancelled');

    state.cfg.maxConcurrentRequests = 2;
    state.models = [makeModel('gpt-4o', 'copilot')];
  });

  it('applies webview edits without echo and pushes external document edits', async () => {
    ed.posted.length = 0;
    state.applied.length = 0;
    const updated = JSON.stringify({
      schemaVersion: 2,
      canvasId: 'cv_1',
      cards: [{ id: 'c_1' }],
      groups: [],
      edges: [],
      history: [],
    });
    await ed.send({ type: 'edit', text: updated });
    assert.equal(state.applied.length, 1);
    assert.equal(ed.doc.text, updated);
    assert.ok(!ed.posted.some(m => m.type === 'load'));

    // External change (git checkout / undo)
    ed.posted.length = 0;
    ed.doc.text = emptyV2;
    state.changeHandlers.forEach(h => h({ document: ed.doc }));
    assert.deepEqual(ed.posted[0], { type: 'load', text: emptyV2 });
  });

  it('supports addSelection, importFile, fetchPage security, openSource security, and openMarkdown', async () => {
    state.activeTextEditor = {
      selection: { isEmpty: false, start: { line: 4 }, end: { line: 6 } },
      document: {
        uri: { toString: () => 'file:///ws/docs/spec.md', path: '/ws/docs/spec.md' },
        getText: () => '  Key architecture note.  ',
        lineAt: () => ({ range: {} }),
      },
    };
    ed.posted.length = 0;
    await state.commands['semanticCanvas.addSelection']();
    const noteMsg = ed.posted.find(m => m.type === 'addNote') as {
      text: string;
      src: { type: string; title: string; range: { startLine: number; endLine: number } };
    };
    assert.equal(noteMsg.text, 'Key architecture note.');
    assert.equal(noteMsg.src.type, 'file');
    assert.equal(noteMsg.src.title, 'spec.md:5-7');

    // URL fetch security checks
    const realFetch = global.fetch;
    const fakeResp = (body: string, type = 'text/html', ok = true, status = 200) =>
      ({
        ok,
        status,
        headers: { get: () => type },
        body: {
          getReader() {
            let done = false;
            return {
              read: async () =>
                done
                  ? { done: true, value: undefined }
                  : ((done = true), { done: false, value: new TextEncoder().encode(body) }),
              cancel: async () => {},
            };
          },
        },
      }) as unknown as Response;

    global.fetch = (async () => fakeResp('<h1>Hi</h1>')) as typeof fetch;
    await assert.rejects(ext._test.fetchPage('file:///etc/passwd'), /http and https/);
    await assert.rejects(ext._test.fetchPage('javascript:alert(1)'), /http and https/);
    global.fetch = (async () => fakeResp('x', 'application/pdf')) as typeof fetch;
    await assert.rejects(ext._test.fetchPage('https://example.com/a'), /Unsupported content type/);
    global.fetch = realFetch;

    // openSource scheme security
    state.external.length = 0;
    state.shown.length = 0;
    await ext._test.openSource({ type: 'url', uri: 'https://example.com/doc' });
    await ext._test.openSource({ type: 'url', uri: 'javascript:alert(1)' });
    assert.deepEqual(state.external, ['https://example.com/doc']);

    await ext._test.openSource({
      type: 'file',
      uri: 'file:///ws/spec.md',
      range: { startLine: 2, endLine: 4 },
    });
    await ext._test.openSource({
      type: 'file',
      uri: 'command:workbench.action.reloadWindow',
    });
    assert.equal(state.shown.length, 1);

    // openMarkdown tab
    state.openedMarkdown.length = 0;
    await ed.send({ type: 'openMarkdown', content: '# Synthesized\n\nBody.' });
    assert.equal(state.openedMarkdown.length, 1);
    assert.equal(state.openedMarkdown[0].language, 'markdown');
  });

  it('ranks modern 2025/2026 flagship and fast model families accurately and handles undo/redo/importUrl messages', async () => {
    // Modern smart vs fast model ranking
    state.cfg.modelFamily = '';
    state.cfg.fastModelFamily = '';
    state.models = [
      makeModel('gpt-4o', 'copilot'),
      makeModel('claude-sonnet-4.5', 'copilot'),
      makeModel('gpt-5-mini', 'copilot'),
      makeModel('gemini-2.5-flash', 'copilot'),
    ];
    const smartPick = await ext._test.pickModel('smart');
    const fastPick = await ext._test.pickModel('fast');
    assert.equal(smartPick?.label, 'CLAUDE-SONNET-4.5');
    assert.ok(
      fastPick?.label === 'GPT-5-MINI' || fastPick?.label === 'GEMINI-2.5-FLASH',
      `expected fast mini/flash model, got ${fastPick?.label}`
    );

    // Webview undo/redo bridge
    state.executedCommands.length = 0;
    await ed.send({ type: 'undo' });
    await ed.send({ type: 'redo' });
    assert.deepEqual(state.executedCommands, ['undo', 'redo']);

    // Direct pasted URL import via webview importUrl message
    const realFetch = global.fetch;
    global.fetch = (async () =>
      ({
        ok: true,
        status: 200,
        headers: { get: () => 'text/html' },
        body: {
          getReader() {
            let done = false;
            return {
              read: async () =>
                done
                  ? { done: true, value: undefined }
                  : ((done = true),
                    {
                      done: false,
                      value: new TextEncoder().encode(
                        '<html><head><title>Pasted Doc</title></head><body><h1>Pasted Doc</h1><p>Imported via smart paste URL.</p></body></html>'
                      ),
                    }),
              cancel: async () => {},
            };
          },
        },
      }) as unknown as Response) as typeof fetch;

    ed.posted.length = 0;
    await ed.send({ type: 'importUrl', url: 'https://example.com/pasted' });
    global.fetch = realFetch;

    const impMsg = ed.posted.find(m => m.type === 'importText') as
      | { name: string; text: string; src: { uri: string } }
      | undefined;
    assert.ok(impMsg, 'importUrl should post importText back to webview');
    assert.equal(impMsg?.name, 'example.com');
    assert.ok(impMsg?.text.includes('Imported via smart paste URL.'));
    assert.equal(impMsg?.src.uri, 'https://example.com/pasted');

    // Reset models
    state.models = [makeModel('gpt-4o', 'copilot')];
  });

  it('supports native VS Code LM tools (create, read, live-synced edit, export) and installAgentSkill', async () => {
    // 1. Create a brand-new .semcanvas board via semcanvas_create
    state.executedCommands.length = 0;
    const createRes = await state.tools.semcanvas_create.invoke({
      input: {
        path: 'design.semcanvas',
        goal: 'Plan v0.2.4 agent tooling',
        addCards: [
          { ref: 'lm', title: 'VS Code LM Tools', summary: 'Native registerTool integration.', accent: 'teal' },
          { ref: 'cli', title: 'CLI Harness', summary: 'Zero-dep terminal CLI.', accent: 'blue' },
        ],
        addEdges: [{ from: 'lm', to: 'cli', label: 'shares engine' }],
      },
    });
    const created = JSON.parse(createRes.content[0].value);
    assert.equal(created.addedCardIds.length, 2);
    assert.equal(created.addedEdgeIds.length, 1);
    assert.ok(state.executedCommands.includes('vscode.openWith'));

    // 2. Read compact digest via semcanvas_read
    const readRes = await state.tools.semcanvas_read.invoke({
      input: { path: 'design.semcanvas' },
    });
    const digest = JSON.parse(readRes.content[0].value);
    assert.equal(digest.goal, 'Plan v0.2.4 agent tooling');
    assert.equal(digest.cards.length, 2);
    assert.equal(digest.edges[0].label, 'shares engine');

    // 3. Edit the live open active canvas via WorkspaceEdit (instant webview push)
    state.textDocuments = [ed.doc];
    ed.doc.text = emptyV2;
    ed.posted.length = 0;
    const editRes = await state.tools.semcanvas_edit.invoke({
      input: {
        setGoal: 'Live synced from agent',
        addCards: [{ ref: 'n1', title: 'Live Card', summary: 'Pushed directly into open canvas.' }],
      },
    });
    const edited = JSON.parse(editRes.content[0].value);
    assert.equal(edited.liveSynced, true);
    assert.equal(edited.addedCardIds.length, 1);
    assert.ok(ed.posted.some(m => m.type === 'load' && String(m.text).includes('Live Card')));

    // 4. Export Markdown via semcanvas_export_markdown
    const expRes = await state.tools.semcanvas_export_markdown.invoke({
      input: { path: 'design.semcanvas' },
    });
    assert.ok(expRes.content[0].value.includes('VS Code LM Tools'));
    assert.ok(expRes.content[0].value.includes('shares engine'));

    // 5. Install Agent Skill command writes personalized SKILL.md into workspace .github/skills/
    const bundledSkillUri = Uri.joinPath(ctx.extensionUri, 'skills', 'semantic-canvas', 'SKILL.md');
    state.virtualFs.set(
      bundledSkillUri.toString(),
      new TextEncoder().encode('# Semantic Canvas Skill\nRun: node "<SEMCANVAS_CLI_PATH>" inspect\n')
    );
    await state.commands['semanticCanvas.installAgentSkill']();
    const installedUri = Uri.joinPath(Uri.parse('file://ws'), '.github', 'skills', 'semantic-canvas', 'SKILL.md');
    const installedBytes = state.virtualFs.get(installedUri.toString());
    assert.ok(installedBytes, 'installAgentSkill should write .github/skills/semantic-canvas/SKILL.md');
    const installedText = new TextDecoder().decode(installedBytes!);
    assert.ok(installedText.includes('/ext/dist/cli.js'), 'should inject concrete CLI path');
    state.textDocuments = [];
  });

  it('supports SecretStorage BYOK auto-fallback, local Ollama endpoint, and theme persistence (v0.2.5)', async () => {
    const secretMap = new Map<string, string>();
    const fakeSecrets = {
      get: async (k: string) => secretMap.get(k),
      store: async (k: string, v: string) => {
        secretMap.set(k, v);
      },
      delete: async (k: string) => {
        secretMap.delete(k);
      },
      onDidChange: () => ({ dispose() {} }),
    };
    ext._test.initSecretStorage(fakeSecrets as never);

    // 1. Webview HTML includes Modern Web Guidance color-scheme meta tag
    const html = ext._test.buildWebviewHtml(
      { asWebviewUri: (u: { path: string }) => 'wv:' + u.path, cspSource: 'wv:' } as never,
      Uri.file('/ext') as never
    );
    assert.ok(html.includes('<meta name="color-scheme" content="light dark">'));

    // 2. Theme persistence via setTheme message & getHostConfigState
    ed.posted.length = 0;
    await ed.send({ type: 'setTheme', theme: 'warm-editorial' });
    assert.equal(state.cfg.theme, 'warm-editorial');
    assert.equal(ext._test.getThemeId(), 'warm-editorial');
    const cfgPush = ed.posted.find(m => m.type === 'config') as { config: { theme: string } } | undefined;
    assert.equal(cfgPush?.config.theme, 'warm-editorial');
    await ext._test.setThemeId('auto');

    // 3. Auto-fallback to saved OpenRouter BYOK key when vscode.lm has zero models (e.g. Cursor / VSCodium)
    const prevModels = state.models;
    state.models = [];
    state.cfg.provider = 'auto';
    state.cfg.modelFamily = '';
    await fakeSecrets.store('semanticCanvas.apiKey.openrouter', 'sk-or-test-key');

    const resolved = await ext._test.pickModel('smart');
    assert.equal(resolved?.kind, 'external');
    if (resolved?.kind === 'external') {
      assert.equal(resolved.provider, 'openrouter');
      assert.equal(resolved.model, 'anthropic/claude-sonnet-4');
    }

    const fakeFetch = async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: 'BYOK hello' } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    const out = await ext._test.completePrompt('test', 'smart', { isCancellationRequested: false } as never, fakeFetch);
    assert.equal(out, 'BYOK hello');

    // 4. Explicit local Ollama (openai-compatible) requires zero API key
    state.cfg.provider = 'openai-compatible';
    state.cfg.apiBaseUrl = 'http://localhost:11434/v1';
    state.cfg.modelFamily = 'llama3.2';
    const ollamaResolved = await ext._test.pickModel('fast');
    assert.equal(ollamaResolved?.kind, 'external');
    if (ollamaResolved?.kind === 'external') {
      assert.equal(ollamaResolved.provider, 'openai-compatible');
      assert.equal(ollamaResolved.model, 'llama3.2');
      assert.equal(ollamaResolved.baseUrl, 'http://localhost:11434/v1');
    }

    // Restore clean host test state
    state.cfg.provider = 'auto';
    state.cfg.modelFamily = '';
    state.models = prevModels;
    ext._test.initSecretStorage(null);
  });

  it('exports self-contained Interactive Single-File HTML from VS Code editor (v0.2.6)', async () => {
    const viewerJsUri = Uri.joinPath(ctx.extensionUri, 'dist', 'viewer.js');
    const viewerCssUri = Uri.joinPath(ctx.extensionUri, 'dist', 'canvas.css');
    const logoUri = Uri.joinPath(ctx.extensionUri, 'dist', 'sc_logo.png');
    state.virtualFs.set(viewerJsUri.toString(), new TextEncoder().encode('window.__VIEWER_OK__=true;'));
    state.virtualFs.set(viewerCssUri.toString(), new TextEncoder().encode('body{margin:0}'));
    state.virtualFs.set(logoUri.toString(), new Uint8Array([137, 80, 78, 71]));

    const boardJson = JSON.stringify({
      schemaVersion: 2,
      canvasId: 'cv_html',
      goal: 'Architecture Review',
      cards: [],
      groups: [],
      edges: [],
      history: [],
    });

    await ed.send({
      type: 'exportHtml',
      text: boardJson,
      title: 'Architecture Review',
      theme: 'nord',
    });

    const outUri = Uri.joinPath(Uri.parse('file://ws'), 'architecture-review.html');
    const savedBytes = state.virtualFs.get(outUri.toString());
    assert.ok(savedBytes, 'exportHtml should save architecture-review.html to disk');
    const savedHtml = new TextDecoder().decode(savedBytes!);
    assert.ok(savedHtml.includes('data-theme="nord"'));
    assert.ok(savedHtml.includes('id="semcanvas-data"'));
    assert.ok(savedHtml.includes('window.__VIEWER_OK__=true;'));
    assert.ok(savedHtml.includes('data:image/png;base64,'));
    assert.ok(savedHtml.includes('Architecture Review'));
  });

  it('registers semcanvas_validate, enforces overwrite guard, and rejects unknown agent fields (v0.2.10)', async () => {
    assert.ok(state.tools.semcanvas_validate, 'semcanvas_validate LM tool should be registered');

    // Create refuses to overwrite an already-existing file unless overwrite:true
    await assert.rejects(
      () =>
        state.tools.semcanvas_create.invoke({
          input: { path: 'design.semcanvas', goal: 'Accidental clobber' },
        }),
      /already exists/
    );

    // Strict validation catches typo field names with actionable suggestions
    await assert.rejects(
      () =>
        state.tools.semcanvas_edit.invoke({
          input: { path: 'design.semcanvas', cards: [{ title: 'Oops' }] },
        }),
      /did you mean "addCards"/
    );

    // Validate returns structured valid/issues report
    const valRes = await state.tools.semcanvas_validate.invoke({
      input: { path: 'design.semcanvas', lint: true },
    });
    const parsed = JSON.parse(valRes.content[0].value);
    assert.equal(parsed.valid, true);
    assert.equal(parsed.errorCount, 0);
  });

  it('proxies Polar Pro license validation, persists Pro state in globalState, and exports encrypted HTML (v0.3.0)', async () => {
    const globalMap = new Map<string, unknown>();
    const fakeGlobalState = {
      get: <T,>(k: string) => globalMap.get(k) as T | undefined,
      update: async (k: string, v: unknown) => {
        if (v === undefined) globalMap.delete(k);
        else globalMap.set(k, v);
      },
      keys: () => [...globalMap.keys()],
    };
    ext._test.initGlobalState(fakeGlobalState as never);

    // 1. Polar validation proxy via extension host (webview CSP stays offline!)
    const prevFetch = global.fetch;
    global.fetch = (async () =>
      new Response(
        JSON.stringify({
          status: 'granted',
          display_key: 'SC-HOST-777',
          limit_activations: 5,
          created_at: '2026-12-11T00:00:00Z',
          customer: { name: 'VS Code Pro User' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as unknown as typeof fetch;

    ed.posted.length = 0;
    await ed.send({ type: 'validateProLicense', id: 42, key: 'SC-HOST-777' });
    global.fetch = prevFetch;

    const valMsg = ed.posted.find(m => m.type === 'proLicenseResult') as
      | { id: number; result: { valid: boolean; payload?: { id: string; tier: string; seats: number; issuedAt: string; v: 1 } } }
      | undefined;
    assert.equal(valMsg?.id, 42);
    assert.equal(valMsg?.result.valid, true);
    assert.equal(valMsg?.result.payload?.id, 'SC-HOST-777');

    // 2. Persist Pro license, personal personas, and brand kits in globalState
    ed.posted.length = 0;
    await ed.send({
      type: 'saveProLicense',
      key: 'SC-HOST-777',
      payload: valMsg!.result.payload!,
    });
    await ed.send({
      type: 'savePersonalPersonas',
      personas: [
        {
          id: 'pers_cfo',
          name: 'CFO',
          description: 'Asks for ROI.',
          mode: 'challenge',
          scope: 'personal',
        },
      ],
    });
    const cfgMsg = [...ed.posted].reverse().find(m => m.type === 'config') as
      | { config: { proLicense?: { id: string }; personalPersonas?: { name: string }[] } }
      | undefined;
    assert.equal(cfgMsg?.config.proLicense?.id, 'SC-HOST-777');
    assert.equal(cfgMsg?.config.personalPersonas?.[0]?.name, 'CFO');

    // 3. Export AES-GCM password-protected HTML via host
    const viewerJsUri = Uri.joinPath(ctx.extensionUri, 'dist', 'viewer.js');
    const viewerCssUri = Uri.joinPath(ctx.extensionUri, 'dist', 'canvas.css');
    state.virtualFs.set(viewerJsUri.toString(), new TextEncoder().encode('window.__V__=1;'));
    state.virtualFs.set(viewerCssUri.toString(), new TextEncoder().encode('body{}'));
    await ed.send({
      type: 'exportHtml',
      text: JSON.stringify({
        schemaVersion: 2,
        canvasId: 'cv_secret',
        goal: 'Secret Acquisition Plan',
        cards: [],
        groups: [],
        edges: [],
        history: [],
      }),
      title: 'Encrypted Board',
      theme: 'midnight-slate',
      password: 'secret-passphrase',
    });
    const encUri = Uri.joinPath(Uri.parse('file://ws'), 'encrypted-board.html');
    const encHtml = new TextDecoder().decode(state.virtualFs.get(encUri.toString())!);
    assert.ok(encHtml.includes('id="semcanvas-encrypted"'));
    assert.equal(encHtml.includes('Secret Acquisition Plan'), false);

    ext._test.initGlobalState(null);
  });
});
