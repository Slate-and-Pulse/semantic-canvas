import { LicenseVerificationResult } from '../shared/license';
import { repairJsonPrompt } from '../shared/prompts';
import {
  HostKind,
  HostToWebviewMessage,
  ModelTier,
  QueueJobInfo,
  WebviewToHostMessage,
} from '../shared/protocol';

interface VsCodeApi {
  postMessage(message: WebviewToHostMessage): void;
  getState(): unknown;
  setState(state: unknown): void;
}

declare global {
  interface Window {
    acquireVsCodeApi?: () => VsCodeApi;
    __SEMCANVAS_HOST_ADAPTER__?: HostAdapter;
  }
}

/**
 * Host-agnostic RPC transport between the Preact canvas app and its host shell
 * (VS Code webview, Standalone Web App / PWA, or Read-Only Interactive HTML Viewer).
 */
export interface HostAdapter {
  readonly kind: HostKind;
  postMessage(message: WebviewToHostMessage): void;
  onMessage(listener: (message: HostToWebviewMessage) => void): () => void;
  getState(): unknown;
  setState(state: unknown): void;
}

export function createVsCodeHostAdapter(): HostAdapter {
  const api: VsCodeApi =
    typeof window !== 'undefined' && typeof window.acquireVsCodeApi === 'function'
      ? window.acquireVsCodeApi()
      : {
          postMessage: () => {},
          getState: () => null,
          setState: () => {},
        };

  return {
    kind: 'vscode',
    postMessage(msg) {
      api.postMessage(msg);
    },
    onMessage(listener) {
      if (typeof window === 'undefined') return () => {};
      const handler = (event: MessageEvent) => {
        const msg = event.data as HostToWebviewMessage | undefined;
        if (!msg || typeof msg !== 'object' || !('type' in msg)) return;
        listener(msg);
      };
      window.addEventListener('message', handler);
      return () => window.removeEventListener('message', handler);
    },
    getState() {
      return api.getState();
    },
    setState(state) {
      api.setState(state);
    },
  };
}

let activeAdapter: HostAdapter | null = null;
let unsubscribeAdapter: (() => void) | null = null;

let requestCounter = 0;
const pendingLlm = new Map<
  number,
  {
    resolve: (text: string) => void;
    reject: (err: { code: string; message: string }) => void;
    info: QueueJobInfo;
  }
>();
const pendingLicense = new Map<number, (result: LicenseVerificationResult) => void>();
const listeners = new Set<(msg: HostToWebviewMessage) => void>();
const queueListeners = new Set<(state: { running: QueueJobInfo[]; queued: QueueJobInfo[] }) => void>();
let lastHostQueueSnapshot: { running: QueueJobInfo[]; queued: QueueJobInfo[] } | null = null;

function notifyQueueListeners() {
  const snapshot = lastHostQueueSnapshot ?? {
    running: [...pendingLlm.values()].map(p => p.info),
    queued: [],
  };
  for (const fn of queueListeners) {
    fn(snapshot);
  }
}

function handleIncomingHostMessage(msg: HostToWebviewMessage): void {
  if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

  if (msg.type === 'queueState') {
    lastHostQueueSnapshot = { running: msg.running || [], queued: msg.queued || [] };
    notifyQueueListeners();
    return;
  }

  if (msg.type === 'proLicenseResult') {
    const resolve = pendingLicense.get(msg.id);
    if (resolve) {
      pendingLicense.delete(msg.id);
      resolve(msg.result);
    }
    return;
  }

  if (msg.type === 'llm') {
    const entry = pendingLlm.get(msg.id);
    if (entry) {
      pendingLlm.delete(msg.id);
      if (!lastHostQueueSnapshot) notifyQueueListeners();
      if (msg.error) {
        entry.reject({ code: msg.code || 'error', message: msg.error });
      } else {
        entry.resolve(msg.text || '');
      }
    }
    return;
  }

  for (const listener of listeners) {
    listener(msg);
  }
}

function ensureAdapter(): HostAdapter {
  if (!activeAdapter) {
    const preconfigured =
      typeof window !== 'undefined' ? window.__SEMCANVAS_HOST_ADAPTER__ : undefined;
    setHostAdapter(preconfigured ?? createVsCodeHostAdapter());
  }
  return activeAdapter!;
}

/**
 * Installs a custom HostAdapter (used by the Standalone Web App, Interactive HTML Viewer,
 * and test harnesses). Safe to call before mounting <App />.
 */
export function setHostAdapter(adapter: HostAdapter): void {
  if (unsubscribeAdapter) {
    unsubscribeAdapter();
    unsubscribeAdapter = null;
  }
  activeAdapter = adapter;
  unsubscribeAdapter = adapter.onMessage(handleIncomingHostMessage);
}

export function getHostKind(): HostKind {
  return ensureAdapter().kind;
}

// Initialize default adapter immediately in browser/webview environments so early host messages
// (e.g. Playwright harness or VS Code initial config) are never missed.
if (typeof window !== 'undefined') {
  ensureAdapter();
}

export function postToHost(msg: WebviewToHostMessage): void {
  ensureAdapter().postMessage(msg);
}

export function onHostMessage(listener: (msg: HostToWebviewMessage) => void): () => void {
  ensureAdapter();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function onQueueStateChange(
  listener: (state: { running: QueueJobInfo[]; queued: QueueJobInfo[] }) => void
): () => void {
  queueListeners.add(listener);
  return () => queueListeners.delete(listener);
}

export function cancelLlmJob(id: number): void {
  const entry = pendingLlm.get(id);
  postToHost({ type: 'cancel', id });
  if (entry) {
    pendingLlm.delete(id);
    entry.reject({ code: 'cancelled', message: 'Request cancelled.' });
    if (lastHostQueueSnapshot) {
      lastHostQueueSnapshot = {
        running: lastHostQueueSnapshot.running.filter(j => j.id !== id),
        queued: lastHostQueueSnapshot.queued.filter(j => j.id !== id),
      };
    }
    notifyQueueListeners();
  }
}

export function cancelAllLlmJobs(): void {
  postToHost({ type: 'cancelAll' });
  const entries = [...pendingLlm.values()];
  pendingLlm.clear();
  for (const entry of entries) {
    entry.reject({ code: 'cancelled', message: 'Request cancelled.' });
  }
  lastHostQueueSnapshot = { running: [], queued: [] };
  notifyQueueListeners();
}

export function requestLlm(
  prompt: string,
  tier: ModelTier = 'smart',
  label?: string
): { id: number; promise: Promise<string>; cancel: () => void } {
  const id = ++requestCounter;
  const cleanLabel = (label || '').trim().slice(0, 48) || (tier === 'fast' ? 'Quick analysis' : 'AI reasoning');
  const promise = new Promise<string>((resolve, reject) => {
    pendingLlm.set(id, {
      resolve,
      reject,
      info: {
        id,
        label: cleanLabel,
        tier,
        status: 'running',
        startedAt: Date.now(),
      },
    });
    if (!lastHostQueueSnapshot) notifyQueueListeners();
    postToHost({ type: 'llm', id, prompt, tier, label: cleanLabel });
  });
  const cancel = () => cancelLlmJob(id);
  return { id, promise, cancel };
}

/**
 * Executes a structured LLM call with runtime validation and a single automated JSON repair
 * fallback when the model returns malformed JSON or misses required fields.
 */
export async function requestStructuredLlm<T>(params: {
  prompt: string;
  tier: ModelTier;
  label?: string;
  schemaHint: string;
  parse: (raw: string) => T;
  executor?: (prompt: string, tier: ModelTier, label?: string) => Promise<string>;
}): Promise<T> {
  const run =
    params.executor ??
    ((p: string, t: ModelTier, l?: string) => requestLlm(p, t, l).promise);

  const raw = await run(params.prompt, params.tier, params.label);
  try {
    return params.parse(raw);
  } catch (firstErr) {
    const reason = firstErr instanceof Error ? firstErr.message : String(firstErr);
    const repairedRaw = await run(
      repairJsonPrompt(raw, reason, params.schemaHint),
      'fast',
      params.label ? `Repair: ${params.label}` : 'Repair JSON'
    );
    return params.parse(repairedRaw);
  }
}

export interface SavedViewState {
  S: number;
  PX: number;
  PY: number;
}

export function requestValidateProLicense(key: string): Promise<LicenseVerificationResult> {
  const id = ++requestCounter;
  return new Promise<LicenseVerificationResult>(resolve => {
    const timer = window.setTimeout(() => {
      if (pendingLicense.delete(id)) {
        resolve({ valid: false, reason: 'License validation timed out.' });
      }
    }, 15000);
    pendingLicense.set(id, result => {
      window.clearTimeout(timer);
      resolve(result);
    });
    postToHost({ type: 'validateProLicense', id, key });
  });
}

export function loadSavedViewState(): SavedViewState | null {
  const st = ensureAdapter().getState() as { view?: SavedViewState } | null;
  if (
    st?.view &&
    Number.isFinite(st.view.S) &&
    Number.isFinite(st.view.PX) &&
    Number.isFinite(st.view.PY)
  ) {
    return st.view;
  }
  return null;
}

export function saveViewState(view: SavedViewState): void {
  ensureAdapter().setState({ view });
}
