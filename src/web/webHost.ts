import {
  BrandKit,
  ExportBrandConfig,
  loadStoredBrandKits,
  saveStoredBrandKits,
} from '../shared/brandKits';
import { runDemoPrompt } from '../shared/demoProvider';
import {
  buildEncryptedInteractiveHtml,
  buildInteractiveHtml,
  slugifyExportFilename,
} from '../shared/htmlExport';
import {
  ProLicensePayload,
  clearStoredLicenseKey,
  loadStoredLicenseKey,
  loadStoredLicensePayload,
  saveStoredLicenseKey,
  saveStoredLicensePayload,
  validatePolarLicenseKey,
  verifyProLicenseKey,
} from '../shared/license';
import {
  CustomPersona,
  loadStoredPersonalPersonas,
  saveStoredPersonalPersonas,
} from '../shared/personas';
import {
  AUTO_FALLBACK_EXTERNAL_ORDER,
  ExternalLlmProviderId,
  ProviderError,
  completeExternalPrompt,
  getExternalProviderMeta,
  isExternalProvider,
  resolveExternalModelName,
} from '../shared/llmProviders';
import {
  HostConfigState,
  HostToWebviewMessage,
  ModelTier,
  QueueJobInfo,
  WebShellAction,
  WebviewToHostMessage,
} from '../shared/protocol';
import { MAX_REMOTE_CANVAS_BYTES, normalizeRemoteCanvasUrl } from '../shared/remoteUrl';
import { DEFAULT_LENS_PRESETS, createEmptyCanvas, parseCanvasDocument, serializeCanvas } from '../shared/schema';
import { ThemeId, normalizeThemeId } from '../shared/themes';
import { HostAdapter } from '../webview/bridge';
import { completeOpenRouterPkceCallbackIfPresent } from './openrouterPkce';
import {
  clearCapturedInstallPrompt,
  getCapturedInstallPrompt,
  getPwaInstalledState,
  subscribePwaInstallState,
} from './pwaInstall';
import {
  StoredBoardRecord,
  WebAiProviderSettings,
  createNewBoardRecord,
  deleteStoredBoard,
  extractBoardStats,
  getActiveBoardId,
  getStoredBoard,
  isFirstWebVisit,
  listStoredBoards,
  loadWebAiSettings,
  loadWebTheme,
  loadWebViewState,
  markWebVisited,
  putStoredBoard,
  saveWebAiSettings,
  saveWebTheme,
  saveWebViewState,
  setActiveBoardId,
} from './storage';

declare const __APP_VERSION__: string | undefined;

interface FileSystemWritableLike {
  write(data: string | Blob): Promise<void>;
  close(): Promise<void>;
}

interface FileSystemFileHandleLike {
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<FileSystemWritableLike>;
}

interface WindowWithFsApi extends Window {
  showOpenFilePicker?: (options?: Record<string, unknown>) => Promise<FileSystemFileHandleLike[]>;
  showSaveFilePicker?: (options?: Record<string, unknown>) => Promise<FileSystemFileHandleLike>;
}

export interface WebShellUiState {
  connectAiOpen: boolean;
  boardsOpen: boolean;
  installDialogOpen: boolean;
  markdownPreview: { title: string; content: string } | null;
  aiSettings: WebAiProviderSettings;
  boards: StoredBoardRecord[];
  activeBoardId: string | null;
  activeBoardName: string;
  fileBacked: boolean;
  canInstallPwa: boolean;
  pwaInstalled: boolean;
  pkceStatusMessage: string | null;
}

interface PendingLlmJob {
  id: number;
  prompt: string;
  tier: ModelTier;
  label: string;
  startedAt: number;
  controller: AbortController;
}

const MAX_UNDO_STACK = 80;
const UNDO_GROUP_WINDOW_MS = 450;

function triggerBrowserDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function copyTextFallback(text: string): void {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    void navigator.clipboard.writeText(text).catch(() => {});
    return;
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  } catch {
    // Ignore clipboard fallback errors
  }
}

function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error || new Error('Failed to read blob'));
    reader.readAsDataURL(blob);
  });
}

function pickFileViaInput(accept: string): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.position = 'fixed';
    input.style.opacity = '0';
    input.style.pointerEvents = 'none';
    let settled = false;
    const finish = (file: File | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(file);
    };
    input.addEventListener('change', () => finish(input.files?.[0] || null), { once: true });
    input.addEventListener('cancel', () => finish(null), { once: true });
    document.body.appendChild(input);
    input.click();
  });
}

export class WebHostController {
  readonly adapter: HostAdapter;

  private readonly messageListeners = new Set<(msg: HostToWebviewMessage) => void>();
  private readonly uiListeners = new Set<(state: WebShellUiState) => void>();

  private activeBoard: StoredBoardRecord | null = null;
  private activeFileHandle: FileSystemFileHandleLike | null = null;
  private remoteView: {
    sourceUrl: string;
    fetchUrl: string;
    title: string;
    text: string;
  } | null = null;
  private boardsCache: StoredBoardRecord[] = [];
  private aiSettings: WebAiProviderSettings = loadWebAiSettings();
  private activeTheme: ThemeId = loadWebTheme();
  private proLicense: ProLicensePayload | null = loadStoredLicensePayload(loadStoredLicenseKey());
  private personalPersonas: CustomPersona[] = loadStoredPersonalPersonas();
  private brandKits: BrandKit[] = loadStoredBrandKits();

  private undoStack: string[] = [];
  private redoStack: string[] = [];
  private lastCommittedText = '';
  private lastUndoPushAt = 0;

  private readonly maxConcurrent = 2;
  private readonly queuedJobs: PendingLlmJob[] = [];
  private readonly runningJobs = new Map<number, PendingLlmJob>();

  private viewerAssetCache: { css: string; js: string; logoDataUri: string } | null = null;
  private pwaInstalled = getPwaInstalledState();

  private uiState: WebShellUiState = {
    connectAiOpen: false,
    boardsOpen: false,
    installDialogOpen: false,
    markdownPreview: null,
    aiSettings: this.aiSettings,
    boards: [],
    activeBoardId: null,
    activeBoardName: 'Untitled Board',
    fileBacked: false,
    canInstallPwa: !this.pwaInstalled,
    pwaInstalled: this.pwaInstalled,
    pkceStatusMessage: null,
  };

  constructor() {
    this.adapter = {
      kind: 'web',
      postMessage: msg => {
        void this.handleMessage(msg);
      },
      onMessage: listener => {
        this.messageListeners.add(listener);
        return () => this.messageListeners.delete(listener);
      },
      getState: () => loadWebViewState(this.activeBoard?.id),
      setState: state => saveWebViewState(state, this.activeBoard?.id),
    };

    if (typeof window !== 'undefined') {
      subscribePwaInstallState((_prompt, installed) => {
        const wasInstalled = this.pwaInstalled;
        this.pwaInstalled = installed;
        this.updateUiState({
          pwaInstalled: installed,
          canInstallPwa: !installed,
          ...(installed ? { installDialogOpen: false } : {}),
        });
        this.broadcastConfig();
        if (installed && !wasInstalled) {
          this.emit({
            type: 'notify',
            message: 'Semantic Canvas installed locally on your device.',
          });
        }
      });
    }
  }

  onUiStateChange(listener: (state: WebShellUiState) => void): () => void {
    this.uiListeners.add(listener);
    listener(this.uiState);
    return () => this.uiListeners.delete(listener);
  }

  getUiState(): WebShellUiState {
    return this.uiState;
  }

  private emit(msg: HostToWebviewMessage): void {
    for (const fn of this.messageListeners) {
      fn(msg);
    }
  }

  private updateUiState(patch: Partial<WebShellUiState>): void {
    this.uiState = { ...this.uiState, ...patch };
    for (const fn of this.uiListeners) {
      fn(this.uiState);
    }
  }

  private resolveActiveExternalProvider(): ExternalLlmProviderId | null {
    const p = this.aiSettings.provider;
    if (p === 'demo') return null;
    if (isExternalProvider(p)) {
      const meta = getExternalProviderMeta(p);
      if (!meta.requiresApiKey || Boolean(this.aiSettings.apiKeys[p]?.trim())) {
        return p;
      }
      return null;
    }
    // 'auto': pick first external provider with a saved key
    for (const candidate of AUTO_FALLBACK_EXTERNAL_ORDER) {
      if (this.aiSettings.apiKeys[candidate]?.trim()) {
        return candidate;
      }
    }
    return null;
  }

  private buildHostConfig(): HostConfigState {
    if (this.remoteView) {
      return {
        modelLabel: 'Read-only Viewer',
        modelAvailable: false,
        isDemo: false,
        maxConcurrentRequests: this.maxConcurrent,
        lensPresets: DEFAULT_LENS_PRESETS,
        theme: this.activeTheme,
        providerId: 'demo',
        hostKind: 'web',
        readOnly: true,
        boardTitle: this.remoteView.title,
        fileBacked: false,
        remoteSourceUrl: this.remoteView.sourceUrl,
        canInstallPwa: !this.pwaInstalled,
      };
    }

    const external = this.resolveActiveExternalProvider();
    let modelLabel = 'Demo Mode (Offline)';
    let isDemo = true;
    let modelAvailable = true;
    let providerId = this.aiSettings.provider;

    if (external) {
      const meta = getExternalProviderMeta(external);
      const models = this.aiSettings.models[external];
      const smart = resolveExternalModelName(external, 'smart', models?.smart, models?.fast);
      modelLabel = `${meta.shortLabel} (${smart})`;
      isDemo = false;
      modelAvailable = true;
      providerId = external;
    } else if (isExternalProvider(this.aiSettings.provider)) {
      const meta = getExternalProviderMeta(this.aiSettings.provider);
      modelLabel = `${meta.shortLabel} (API key needed)`;
      isDemo = false;
      modelAvailable = false;
      providerId = this.aiSettings.provider;
    } else {
      providerId = 'demo';
    }

    return {
      modelLabel,
      modelAvailable,
      isDemo,
      maxConcurrentRequests: this.maxConcurrent,
      lensPresets: DEFAULT_LENS_PRESETS,
      theme: this.activeTheme,
      providerId,
      hostKind: 'web',
      readOnly: false,
      boardTitle: this.activeBoard?.name || 'Untitled Board',
      fileBacked: Boolean(this.activeFileHandle),
      canInstallPwa: !this.pwaInstalled,
      proLicense: this.proLicense,
      personalPersonas: this.personalPersonas,
      brandKits: this.brandKits,
    };
  }

  private clearSrcQueryParam(): void {
    try {
      const url = new URL(window.location.href);
      if (!url.searchParams.has('src')) return;
      url.searchParams.delete('src');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch {
      // Ignore history API restrictions
    }
  }

  private setSrcQueryParam(rawUrl: string): void {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('src', rawUrl);
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch {
      // Ignore history API restrictions
    }
  }

  private broadcastConfig(): void {
    const config = this.buildHostConfig();
    this.emit({ type: 'config', config });
    this.updateUiState({
      aiSettings: this.aiSettings,
      activeBoardId: this.activeBoard?.id || null,
      activeBoardName: this.activeBoard?.name || 'Untitled Board',
      fileBacked: Boolean(this.activeFileHandle),
    });
  }

  private emitQueueState(): void {
    const running: QueueJobInfo[] = [...this.runningJobs.values()].map(j => ({
      id: j.id,
      label: j.label,
      tier: j.tier,
      status: 'running',
      startedAt: j.startedAt,
    }));
    const queued: QueueJobInfo[] = this.queuedJobs.map(j => ({
      id: j.id,
      label: j.label,
      tier: j.tier,
      status: 'queued',
      startedAt: j.startedAt,
    }));
    this.emit({ type: 'queueState', running, queued });
  }

  private async initializeOnReady(): Promise<void> {
    // Handle OpenRouter OAuth PKCE redirect (?code=...) before sending config
    const pkce = await completeOpenRouterPkceCallbackIfPresent();
    if (pkce.handled) {
      if (pkce.apiKey) {
        this.aiSettings = {
          ...this.aiSettings,
          provider: 'openrouter',
          apiKeys: {
            ...this.aiSettings.apiKeys,
            openrouter: pkce.apiKey,
          },
        };
        saveWebAiSettings(this.aiSettings);
        this.updateUiState({
          aiSettings: this.aiSettings,
          pkceStatusMessage: 'Connected with OpenRouter! Ready for Claude, GPT, Gemini & free models.',
        });
      } else if (pkce.error) {
        this.updateUiState({ pkceStatusMessage: pkce.error });
      }
    }

    const boards = await listStoredBoards();
    this.boardsCache = boards;

    // Check for ?src=<url> public read-only canvas link before opening local workspace
    let remoteBootError: string | null = null;
    try {
      const srcParam = new URLSearchParams(window.location.search).get('src')?.trim() || '';
      if (srcParam) {
        this.updateUiState({ boards: this.boardsCache });
        const loaded = await this.openRemoteCanvasUrl(srcParam, { syncAddressBar: false });
        if (loaded.ok) {
          return;
        }
        remoteBootError = loaded.error;
        this.clearSrcQueryParam();
      }
    } catch {
      // Ignore malformed location URLs
    }

    const firstVisit = isFirstWebVisit() && boards.length === 0;
    let board: StoredBoardRecord | null = null;

    const activeId = getActiveBoardId();
    if (activeId) {
      board = boards.find(b => b.id === activeId) || (await getStoredBoard(activeId));
    }
    if (!board && boards.length > 0) {
      board = boards[0];
    }
    if (!board) {
      board = createNewBoardRecord('My Workspace');
      await putStoredBoard(board);
      this.boardsCache = [board];
    }

    setActiveBoardId(board.id);
    this.activeBoard = board;
    this.activeFileHandle = null;
    this.remoteView = null;
    this.lastCommittedText = board.text;
    this.undoStack = [];
    this.redoStack = [];

    this.updateUiState({
      boards: this.boardsCache,
      activeBoardId: board.id,
      activeBoardName: board.name,
      fileBacked: false,
    });

    const savedKey = loadStoredLicenseKey();
    if (savedKey && savedKey.startsWith('SC1.') && !this.proLicense) {
      const verified = await verifyProLicenseKey(savedKey);
      if (verified.valid && verified.payload) {
        saveStoredLicensePayload(savedKey, verified.payload);
        this.proLicense = verified.payload;
      }
    }

    this.broadcastConfig();
    this.emit({ type: 'load', text: board.text, fitView: true });

    if (remoteBootError) {
      this.emit({ type: 'notify', message: remoteBootError });
    } else if (pkce.handled && pkce.apiKey) {
      this.emit({
        type: 'notify',
        message: 'Connected with OpenRouter! Live AI models are now active.',
      });
    } else if (pkce.handled && pkce.error) {
      this.emit({ type: 'notify', message: pkce.error });
    }

    if (firstVisit && !remoteBootError) {
      markWebVisited();
    }
  }

  private async handleMessage(msg: WebviewToHostMessage): Promise<void> {
    switch (msg.type) {
      case 'ready':
        await this.initializeOnReady();
        return;

      case 'edit':
        await this.handleEdit(msg.text);
        return;

      case 'save':
        await this.handleSave(msg.text);
        return;

      case 'undo':
        await this.handleUndo();
        return;

      case 'redo':
        await this.handleRedo();
        return;

      case 'llm':
        this.enqueueLlm(msg.id, msg.prompt, msg.tier, msg.label);
        return;

      case 'cancel':
        this.cancelLlm(msg.id);
        return;

      case 'cancelAll':
        this.cancelAllLlm();
        return;

      case 'import':
        await this.handleImportFile();
        return;

      case 'importUrl':
        await this.handleImportUrl(msg.url);
        return;

      case 'pickModel':
      case 'configureProvider':
        this.openConnectAiModal();
        return;

      case 'setTheme':
        this.activeTheme = normalizeThemeId(msg.theme);
        saveWebTheme(this.activeTheme);
        this.broadcastConfig();
        return;

      case 'open': {
        const uri = typeof msg.src === 'string' ? msg.src : msg.src?.uri;
        if (uri && /^https?:\/\//i.test(uri)) {
          window.open(uri, '_blank', 'noopener,noreferrer');
        }
        return;
      }

      case 'openMarkdown':
        this.updateUiState({
          markdownPreview: {
            title: msg.title || this.activeBoard?.name || 'Synthesized Markdown',
            content: String(msg.content || ''),
          },
        });
        return;

      case 'saveMarkdown': {
        const filename =
          msg.suggestedName ||
          `${slugifyExportFilename(this.activeBoard?.name || 'semantic-canvas')}.md`;
        triggerBrowserDownload(filename, String(msg.content || ''), 'text/markdown;charset=utf-8');
        this.emit({ type: 'notify', message: `Downloaded ${filename}` });
        return;
      }

      case 'copyText':
        copyTextFallback(String(msg.text || ''));
        return;

      case 'exportJson': {
        const filename =
          msg.suggestedName ||
          `${slugifyExportFilename(this.activeBoard?.name || 'semantic-canvas')}.semcanvas`;
        triggerBrowserDownload(filename, String(msg.text || ''), 'application/json;charset=utf-8');
        this.emit({ type: 'notify', message: `Downloaded ${filename}` });
        return;
      }

      case 'exportHtml':
        await this.handleExportHtml(
          msg.text,
          msg.title,
          msg.theme,
          msg.suggestedName,
          msg.brand,
          msg.password,
          msg.watermarkPreview
        );
        return;

      case 'validateProLicense': {
        const result = await validatePolarLicenseKey(String(msg.key || ''));
        this.emit({ type: 'proLicenseResult', id: msg.id, result });
        return;
      }

      case 'saveProLicense':
        saveStoredLicenseKey(msg.key);
        saveStoredLicensePayload(msg.key, msg.payload);
        this.proLicense = msg.payload;
        this.broadcastConfig();
        return;

      case 'clearProLicense':
        clearStoredLicenseKey();
        this.proLicense = null;
        this.broadcastConfig();
        return;

      case 'savePersonalPersonas':
        saveStoredPersonalPersonas(msg.personas || []);
        this.personalPersonas = loadStoredPersonalPersonas();
        this.broadcastConfig();
        return;

      case 'saveBrandKits':
        saveStoredBrandKits(msg.brandKits || []);
        this.brandKits = loadStoredBrandKits();
        this.broadcastConfig();
        return;

      case 'webAction':
        await this.handleWebAction(msg.action);
        return;
    }
  }

  private async handleEdit(text: string): Promise<void> {
    if (this.remoteView) return;
    if (typeof text !== 'string' || text === this.lastCommittedText) return;
    const now = Date.now();
    if (this.lastCommittedText && now - this.lastUndoPushAt >= UNDO_GROUP_WINDOW_MS) {
      this.undoStack.push(this.lastCommittedText);
      if (this.undoStack.length > MAX_UNDO_STACK) {
        this.undoStack.shift();
      }
      this.lastUndoPushAt = now;
    } else if (this.lastCommittedText && this.undoStack.length === 0) {
      this.undoStack.push(this.lastCommittedText);
      this.lastUndoPushAt = now;
    }
    this.redoStack = [];
    this.lastCommittedText = text;

    if (!this.activeBoard) {
      this.activeBoard = createNewBoardRecord('My Workspace', text);
      setActiveBoardId(this.activeBoard.id);
    } else {
      const stats = extractBoardStats(text);
      this.activeBoard = {
        ...this.activeBoard,
        text,
        updatedAt: now,
        cardCount: stats.cardCount,
        goal: stats.goal,
      };
    }

    await putStoredBoard(this.activeBoard);
    await this.refreshBoardsCache();
  }

  private async handleSave(optionalText?: string): Promise<void> {
    if (typeof optionalText === 'string') {
      await this.handleEdit(optionalText);
    }
    const text = this.activeBoard?.text || this.lastCommittedText;
    if (this.activeFileHandle) {
      try {
        const writable = await this.activeFileHandle.createWritable();
        await writable.write(text);
        await writable.close();
        this.emit({ type: 'saved' });
        this.emit({ type: 'notify', message: `Saved to ${this.activeFileHandle.name}` });
        return;
      } catch (err) {
        this.emit({
          type: 'notify',
          message: `Saved locally in browser (could not write disk file: ${err instanceof Error ? err.message : String(err)}).`,
        });
        this.emit({ type: 'saved' });
        return;
      }
    }
    this.emit({ type: 'saved' });
  }

  private async handleUndo(): Promise<void> {
    if (this.undoStack.length === 0) return;
    const prev = this.undoStack.pop()!;
    this.redoStack.push(this.lastCommittedText);
    this.lastCommittedText = prev;
    if (this.activeBoard) {
      const stats = extractBoardStats(prev);
      this.activeBoard = {
        ...this.activeBoard,
        text: prev,
        updatedAt: Date.now(),
        cardCount: stats.cardCount,
        goal: stats.goal,
      };
      await putStoredBoard(this.activeBoard);
      await this.refreshBoardsCache();
    }
    this.emit({ type: 'load', text: prev });
  }

  private async handleRedo(): Promise<void> {
    if (this.redoStack.length === 0) return;
    const next = this.redoStack.pop()!;
    this.undoStack.push(this.lastCommittedText);
    this.lastCommittedText = next;
    if (this.activeBoard) {
      const stats = extractBoardStats(next);
      this.activeBoard = {
        ...this.activeBoard,
        text: next,
        updatedAt: Date.now(),
        cardCount: stats.cardCount,
        goal: stats.goal,
      };
      await putStoredBoard(this.activeBoard);
      await this.refreshBoardsCache();
    }
    this.emit({ type: 'load', text: next });
  }

  private enqueueLlm(id: number, prompt: string, tier: ModelTier, label?: string): void {
    const cleanLabel =
      (label || '').trim().slice(0, 48) || (tier === 'fast' ? 'Quick analysis' : 'AI reasoning');
    const job: PendingLlmJob = {
      id,
      prompt: String(prompt || ''),
      tier: tier === 'fast' ? 'fast' : 'smart',
      label: cleanLabel,
      startedAt: Date.now(),
      controller: new AbortController(),
    };
    this.queuedJobs.push(job);
    this.pumpLlmQueue();
  }

  private pumpLlmQueue(): void {
    while (this.runningJobs.size < this.maxConcurrent && this.queuedJobs.length > 0) {
      const job = this.queuedJobs.shift()!;
      this.runningJobs.set(job.id, job);
      void this.executeLlmJob(job);
    }
    this.emitQueueState();
  }

  private async executeLlmJob(job: PendingLlmJob): Promise<void> {
    try {
      const external = this.resolveActiveExternalProvider();
      let text: string;
      if (external) {
        const models = this.aiSettings.models[external];
        const model = resolveExternalModelName(external, job.tier, models?.smart, models?.fast);
        text = await completeExternalPrompt(
          {
            provider: external,
            apiKey: this.aiSettings.apiKeys[external],
            model,
            baseUrl: external === 'openai-compatible' ? this.aiSettings.baseUrl : undefined,
            isBrowser: true,
            appReferer: window.location.origin,
          },
          job.prompt,
          job.tier,
          job.controller.signal
        );
      } else if (isExternalProvider(this.aiSettings.provider)) {
        const meta = getExternalProviderMeta(this.aiSettings.provider);
        throw new ProviderError(
          `${meta.label} requires an API key. Open "Connect AI" to add a key or switch to Demo mode.`,
          'missing_key'
        );
      } else {
        text = runDemoPrompt(job.prompt);
      }

      if (job.controller.signal.aborted) {
        this.emit({ type: 'llm', id: job.id, error: 'Request cancelled.', code: 'cancelled' });
      } else {
        this.emit({ type: 'llm', id: job.id, text });
      }
    } catch (err) {
      const code = err instanceof ProviderError ? err.code : 'error';
      const message = err instanceof Error ? err.message : String(err);
      this.emit({ type: 'llm', id: job.id, error: message, code });
    } finally {
      this.runningJobs.delete(job.id);
      this.pumpLlmQueue();
    }
  }

  private cancelLlm(id: number): void {
    const qIdx = this.queuedJobs.findIndex(j => j.id === id);
    if (qIdx >= 0) {
      this.queuedJobs.splice(qIdx, 1);
      this.emit({ type: 'llm', id, error: 'Request cancelled.', code: 'cancelled' });
      this.emitQueueState();
      return;
    }
    const running = this.runningJobs.get(id);
    if (running) {
      running.controller.abort();
      this.runningJobs.delete(id);
      this.emit({ type: 'llm', id, error: 'Request cancelled.', code: 'cancelled' });
      this.pumpLlmQueue();
    }
  }

  private cancelAllLlm(): void {
    while (this.queuedJobs.length > 0) {
      const j = this.queuedJobs.shift()!;
      this.emit({ type: 'llm', id: j.id, error: 'Request cancelled.', code: 'cancelled' });
    }
    for (const [id, job] of this.runningJobs.entries()) {
      job.controller.abort();
      this.emit({ type: 'llm', id, error: 'Request cancelled.', code: 'cancelled' });
    }
    this.runningJobs.clear();
    this.emitQueueState();
  }

  private async handleImportFile(): Promise<void> {
    const file = await pickFileViaInput('.md,.markdown,.txt,.html,.htm,.semcanvas,.json');
    if (!file) return;
    const text = await file.text();
    if (/\.semcanvas$/i.test(file.name)) {
      await this.loadExternalSemcanvasText(file.name.replace(/\.semcanvas$/i, ''), text, null);
      return;
    }
    this.emit({ type: 'importText', text, name: file.name, src: null });
  }

  private async handleImportUrl(rawUrl: string): Promise<void> {
    const trimmed = rawUrl.trim();
    if (!/^https?:\/\//i.test(trimmed)) return;
    // Automatically resolve GitHub file pages (`github.com/.../blob/...`) to raw text URLs
    const normalized = normalizeRemoteCanvasUrl(trimmed);
    const fetchUrl = normalized.ok ? normalized.fetchUrl : trimmed;
    const displayTitle = normalized.ok ? normalized.suggestedTitle : trimmed;

    try {
      const res = await fetch(fetchUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      let text = await res.text();
      if (!text.trim()) throw new Error('Empty response');

      let pageTitle = displayTitle;
      if (contentType.includes('text/html') || /^\s*<(?:!doctype\s+html|html)\b/i.test(text)) {
        const doc = new DOMParser().parseFromString(text, 'text/html');
        const hTitle = doc.querySelector('title')?.textContent?.trim();
        if (hTitle) pageTitle = hTitle;
        for (const el of doc.querySelectorAll('script, style, noscript, nav, footer, header, aside')) {
          el.remove();
        }
        const root = doc.querySelector('article, main') || doc.body;
        const blocks: string[] = [];
        for (const node of root.querySelectorAll('h1, h2, h3, h4, p, li, blockquote, pre')) {
          const t = (node.textContent || '').replace(/\s+/g, ' ').trim();
          if (!t) continue;
          const tag = node.tagName.toLowerCase();
          if (tag === 'h1') blocks.push(`# ${t}`);
          else if (tag === 'h2') blocks.push(`## ${t}`);
          else if (tag === 'h3' || tag === 'h4') blocks.push(`### ${t}`);
          else if (tag === 'li') blocks.push(`- ${t}`);
          else if (tag === 'blockquote') blocks.push(`> ${t}`);
          else blocks.push(t);
        }
        if (blocks.length > 0) {
          text = blocks.join('\n\n');
        } else {
          text = (root.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
        }
      }

      this.emit({
        type: 'importText',
        text,
        name: pageTitle,
        src: { type: 'url', uri: trimmed, title: pageTitle },
      });
    } catch {
      this.emit({
        type: 'notify',
        message:
          'This website blocks direct browser fetching (CORS). Open Import → Paste text (or press Ctrl/Cmd+V) and attach the URL as the source link.',
      });
    }
  }

  private async loadViewerAssets(): Promise<{ css: string; js: string; logoDataUri: string }> {
    if (this.viewerAssetCache) return this.viewerAssetCache;
    const [cssRes, jsRes, logoRes] = await Promise.all([
      fetch('./canvas.css'),
      fetch('./viewer.js'),
      fetch('./sc_logo.png').catch(() => null),
    ]);
    if (!cssRes.ok || !jsRes.ok) {
      throw new Error('Could not load viewer bundle assets for Interactive HTML export.');
    }
    const [css, js] = await Promise.all([cssRes.text(), jsRes.text()]);
    let logoDataUri = '';
    if (logoRes && logoRes.ok) {
      try {
        logoDataUri = await blobToDataUri(await logoRes.blob());
      } catch {
        logoDataUri = '';
      }
    }
    this.viewerAssetCache = { css, js, logoDataUri };
    return this.viewerAssetCache;
  }

  private async handleExportHtml(
    canvasJson: string,
    title?: string,
    theme?: ThemeId,
    suggestedName?: string,
    brand?: ExportBrandConfig,
    password?: string,
    watermarkPreview?: boolean
  ): Promise<void> {
    try {
      const assets = await this.loadViewerAssets();
      const boardTitle = (title || this.activeBoard?.name || 'Semantic Canvas').trim();
      const exportOpts = {
        canvasJson,
        title: boardTitle,
        theme: theme ?? this.activeTheme,
        viewerCss: assets.css,
        viewerJs: assets.js,
        logoDataUri: assets.logoDataUri,
        version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.3.0',
        brand,
        watermarkPreview,
      };
      const isEncrypted = Boolean(password && password.trim());
      const html = isEncrypted
        ? await buildEncryptedInteractiveHtml({ ...exportOpts, password: password!.trim() })
        : buildInteractiveHtml(exportOpts);
      const filename = suggestedName || `${slugifyExportFilename(boardTitle)}.html`;
      triggerBrowserDownload(filename, html, 'text/html;charset=utf-8');
      this.emit({
        type: 'notify',
        message: isEncrypted
          ? `Exported password-protected HTML (${filename}) - decrypts offline in any browser.`
          : `Exported interactive HTML (${filename}) - opens offline in any browser.`,
      });
    } catch (err) {
      this.emit({
        type: 'notify',
        message: `Interactive HTML export failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }

  private async handleWebAction(action: WebShellAction): Promise<void> {
    if (action === 'openBoards') {
      await this.openBoardsModal();
      return;
    }
    if (action === 'newBoard') {
      await this.createAndSwitchBoard();
      return;
    }
    if (action === 'openFile') {
      await this.openLocalSemcanvasFile();
      return;
    }
    if (action === 'saveAs') {
      await this.saveAsLocalFile();
      return;
    }
    if (action === 'cloneRemoteBoard') {
      await this.cloneRemoteBoardToLocal();
      return;
    }
    if (action === 'installPwa') {
      await this.triggerPwaInstall();
      return;
    }
  }

  async triggerPwaInstall(): Promise<void> {
    const promptEvt = getCapturedInstallPrompt();
    if (!promptEvt) {
      this.updateUiState({ installDialogOpen: true, boardsOpen: false, connectAiOpen: false });
      return;
    }
    try {
      await promptEvt.prompt();
      const choice = await promptEvt.userChoice;
      clearCapturedInstallPrompt(choice.outcome === 'accepted');
    } catch {
      clearCapturedInstallPrompt(false);
      this.updateUiState({ installDialogOpen: true, boardsOpen: false, connectAiOpen: false });
    }
  }

  closeInstallDialog(): void {
    this.updateUiState({ installDialogOpen: false });
  }

  private async refreshBoardsCache(): Promise<void> {
    this.boardsCache = await listStoredBoards();
    this.updateUiState({
      boards: this.boardsCache,
      activeBoardId: this.activeBoard?.id || null,
      activeBoardName: this.activeBoard?.name || 'Untitled Board',
      fileBacked: Boolean(this.activeFileHandle),
    });
  }

  /* ---------------- Public Shell Actions (used by Web Modals) ---------------- */

  openConnectAiModal(): void {
    this.updateUiState({ connectAiOpen: true, boardsOpen: false, pkceStatusMessage: null });
  }

  closeConnectAiModal(): void {
    this.updateUiState({ connectAiOpen: false });
  }

  saveAiSettingsFromModal(next: WebAiProviderSettings): void {
    this.aiSettings = next;
    saveWebAiSettings(next);
    this.broadcastConfig();
    this.updateUiState({ connectAiOpen: false });
    const ext = this.resolveActiveExternalProvider();
    if (ext) {
      this.emit({
        type: 'notify',
        message: `AI connected: ${getExternalProviderMeta(ext).label}.`,
      });
    } else if (next.provider === 'demo') {
      this.emit({ type: 'notify', message: 'Switched to built-in Demo Mode (offline).' });
    }
  }

  async openBoardsModal(): Promise<void> {
    await this.refreshBoardsCache();
    this.updateUiState({ boardsOpen: true, connectAiOpen: false });
  }

  closeBoardsModal(): void {
    this.updateUiState({ boardsOpen: false });
  }

  closeMarkdownPreview(): void {
    this.updateUiState({ markdownPreview: null });
  }

  openDemoPickerFromShell(): void {
    if (this.remoteView) {
      this.remoteView = null;
      this.clearSrcQueryParam();
      this.broadcastConfig();
    }
    this.updateUiState({ boardsOpen: false });
    this.emit({ type: 'openDemoPicker', welcome: false });
  }

  async openRemoteCanvasUrl(
    rawUrl: string,
    options?: { syncAddressBar?: boolean }
  ): Promise<{ ok: true } | { ok: false; error: string }> {
    const normalized = normalizeRemoteCanvasUrl(rawUrl);
    if (!normalized.ok) {
      return normalized;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15_000);
    let text = '';
    try {
      const resp = await fetch(normalized.fetchUrl, {
        method: 'GET',
        signal: controller.signal,
      });
      if (!resp.ok) {
        return {
          ok: false,
          error: `Could not open that board (${resp.status} ${resp.statusText || 'Error'}). Check that the link points to a public .semcanvas file.`,
        };
      }
      const lenHeader = Number(resp.headers.get('content-length') || 0);
      if (lenHeader > MAX_REMOTE_CANVAS_BYTES) {
        return {
          ok: false,
          error: 'That file is too large to open from a link (maximum 5 MB).',
        };
      }
      text = await resp.text();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return {
          ok: false,
          error: 'Loading that board timed out. Check the link and try again.',
        };
      }
      return {
        ok: false,
        error:
          'Could not fetch that link from the browser. Make sure the file is public and allows browser access (such as a public GitHub file link).',
      };
    } finally {
      window.clearTimeout(timer);
    }

    if (text.length > MAX_REMOTE_CANVAS_BYTES) {
      return {
        ok: false,
        error: 'That file is too large to open from a link (maximum 5 MB).',
      };
    }

    const parsed = parseCanvasDocument(text);
    if (!parsed.ok) {
      return {
        ok: false,
        error: `That link did not return a valid .semcanvas file (${parsed.error}).`,
      };
    }

    const normalizedText = serializeCanvas(parsed.doc);
    this.remoteView = {
      sourceUrl: normalized.displayUrl,
      fetchUrl: normalized.fetchUrl,
      title: normalized.suggestedTitle,
      text: normalizedText,
    };
    this.activeFileHandle = null;
    this.undoStack = [];
    this.redoStack = [];
    this.lastCommittedText = normalizedText;

    if (options?.syncAddressBar) {
      this.setSrcQueryParam(normalized.displayUrl);
    }

    this.updateUiState({
      boardsOpen: false,
      activeBoardName: normalized.suggestedTitle,
      fileBacked: false,
    });
    this.broadcastConfig();
    this.emit({ type: 'load', text: normalizedText, fitView: true });
    return { ok: true };
  }

  async cloneRemoteBoardToLocal(): Promise<void> {
    if (!this.remoteView) return;
    const { title, text } = this.remoteView;
    const record = createNewBoardRecord(title || 'Shared Board', text);
    await putStoredBoard(record);
    this.remoteView = null;
    this.activeBoard = record;
    this.activeFileHandle = null;
    setActiveBoardId(record.id);
    this.lastCommittedText = text;
    this.undoStack = [];
    this.redoStack = [];
    this.clearSrcQueryParam();
    await this.refreshBoardsCache();
    this.broadcastConfig();
    this.emit({
      type: 'notify',
      message: `Saved an editable copy ("${record.name}") to your browser.`,
    });
  }

  async switchToBoard(boardId: string): Promise<void> {
    const found =
      this.boardsCache.find(b => b.id === boardId) || (await getStoredBoard(boardId));
    if (!found) return;
    this.remoteView = null;
    this.clearSrcQueryParam();
    this.activeBoard = found;
    this.activeFileHandle = null;
    setActiveBoardId(found.id);
    this.lastCommittedText = found.text;
    this.undoStack = [];
    this.redoStack = [];
    this.updateUiState({ boardsOpen: false });
    this.broadcastConfig();
    this.emit({ type: 'load', text: found.text, fitView: true });
  }

  async createAndSwitchBoard(name?: string): Promise<void> {
    const nextNum = this.boardsCache.length + 1;
    const record = createNewBoardRecord(name || `Board ${nextNum}`, serializeCanvas(createEmptyCanvas()));
    await putStoredBoard(record);
    this.remoteView = null;
    this.clearSrcQueryParam();
    this.activeBoard = record;
    this.activeFileHandle = null;
    setActiveBoardId(record.id);
    this.lastCommittedText = record.text;
    this.undoStack = [];
    this.redoStack = [];
    await this.refreshBoardsCache();
    this.updateUiState({ boardsOpen: false });
    this.broadcastConfig();
    this.emit({ type: 'load', text: record.text, fitView: true });
    this.emit({ type: 'notify', message: `Created "${record.name}".` });
  }

  async renameBoard(boardId: string, nextName: string): Promise<void> {
    const clean = nextName.trim().slice(0, 80);
    if (!clean) return;
    const target =
      this.boardsCache.find(b => b.id === boardId) || (await getStoredBoard(boardId));
    if (!target) return;
    const updated: StoredBoardRecord = { ...target, name: clean, updatedAt: Date.now() };
    await putStoredBoard(updated);
    if (this.activeBoard?.id === boardId) {
      this.activeBoard = updated;
      this.broadcastConfig();
    }
    await this.refreshBoardsCache();
  }

  async deleteBoard(boardId: string): Promise<void> {
    await deleteStoredBoard(boardId);
    const remaining = await listStoredBoards();
    this.boardsCache = remaining;
    if (this.activeBoard?.id === boardId) {
      if (remaining.length > 0) {
        await this.switchToBoard(remaining[0].id);
      } else {
        await this.createAndSwitchBoard('My Workspace');
      }
    } else {
      await this.refreshBoardsCache();
    }
  }

  async openLocalSemcanvasFile(): Promise<void> {
    const win = window as WindowWithFsApi;
    if (typeof win.showOpenFilePicker === 'function') {
      try {
        const handles = await win.showOpenFilePicker({
          multiple: false,
          types: [
            {
              description: 'Semantic Canvas (.semcanvas)',
              accept: { 'application/json': ['.semcanvas', '.json'] },
            },
          ],
        });
        const handle = handles[0];
        if (!handle) return;
        const file = await handle.getFile();
        const text = await file.text();
        await this.loadExternalSemcanvasText(
          file.name.replace(/\.(semcanvas|json)$/i, ''),
          text,
          handle
        );
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // Fall through to <input type="file"> fallback
      }
    }

    const file = await pickFileViaInput('.semcanvas,.json');
    if (!file) return;
    const text = await file.text();
    await this.loadExternalSemcanvasText(file.name.replace(/\.(semcanvas|json)$/i, ''), text, null);
  }

  async loadExternalSemcanvasText(
    boardName: string,
    text: string,
    handle: FileSystemFileHandleLike | null
  ): Promise<void> {
    const parsed = parseCanvasDocument(text);
    if (!parsed.ok) {
      this.emit({ type: 'notify', message: `Could not open canvas file: ${parsed.error}` });
      return;
    }
    const normalizedText = serializeCanvas(parsed.doc);
    const record = createNewBoardRecord(boardName || 'Imported Canvas', normalizedText);
    await putStoredBoard(record);
    this.remoteView = null;
    this.clearSrcQueryParam();
    this.activeBoard = record;
    this.activeFileHandle = handle;
    setActiveBoardId(record.id);
    this.lastCommittedText = normalizedText;
    this.undoStack = [];
    this.redoStack = [];
    await this.refreshBoardsCache();
    this.updateUiState({ boardsOpen: false });
    this.broadcastConfig();
    this.emit({ type: 'load', text: normalizedText, fitView: true });
    this.emit({
      type: 'notify',
      message: handle
        ? `Opened ${handle.name} — Ctrl+S saves directly back to disk.`
        : `Loaded "${record.name}" into browser workspace.`,
    });
  }

  async saveAsLocalFile(): Promise<void> {
    const text = this.activeBoard?.text || this.lastCommittedText || serializeCanvas(createEmptyCanvas());
    const suggested = `${slugifyExportFilename(this.activeBoard?.name || 'semantic-canvas')}.semcanvas`;
    const win = window as WindowWithFsApi;
    if (typeof win.showSaveFilePicker === 'function') {
      try {
        const handle = await win.showSaveFilePicker({
          suggestedName: suggested,
          types: [
            {
              description: 'Semantic Canvas (.semcanvas)',
              accept: { 'application/json': ['.semcanvas'] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(text);
        await writable.close();
        this.activeFileHandle = handle;
        if (this.activeBoard) {
          this.activeBoard = {
            ...this.activeBoard,
            name: handle.name.replace(/\.semcanvas$/i, '') || this.activeBoard.name,
          };
          await putStoredBoard(this.activeBoard);
          await this.refreshBoardsCache();
        }
        this.broadcastConfig();
        this.emit({ type: 'saved' });
        this.emit({ type: 'notify', message: `Saved to ${handle.name}` });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    triggerBrowserDownload(suggested, text, 'application/json;charset=utf-8');
    this.emit({ type: 'notify', message: `Downloaded ${suggested}` });
  }
}
