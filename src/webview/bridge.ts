import { repairJsonPrompt } from '../shared/prompts';
import { HostToWebviewMessage, ModelTier, QueueJobInfo, WebviewToHostMessage } from '../shared/protocol';

interface VsCodeApi {
  postMessage(message: WebviewToHostMessage): void;
  getState(): unknown;
  setState(state: unknown): void;
}

declare global {
  interface Window {
    acquireVsCodeApi?: () => VsCodeApi;
  }
}

const api: VsCodeApi =
  typeof window !== 'undefined' && typeof window.acquireVsCodeApi === 'function'
    ? window.acquireVsCodeApi()
    : {
        postMessage: () => {},
        getState: () => null,
        setState: () => {},
      };

let requestCounter = 0;
const pendingLlm = new Map<
  number,
  {
    resolve: (text: string) => void;
    reject: (err: { code: string; message: string }) => void;
    info: QueueJobInfo;
  }
>();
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

if (typeof window !== 'undefined') {
  window.addEventListener('message', (event: MessageEvent) => {
    const msg = event.data as HostToWebviewMessage | undefined;
    if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

    if (msg.type === 'queueState') {
      lastHostQueueSnapshot = { running: msg.running || [], queued: msg.queued || [] };
      notifyQueueListeners();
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
  });
}

export function postToHost(msg: WebviewToHostMessage): void {
  api.postMessage(msg);
}

export function onHostMessage(listener: (msg: HostToWebviewMessage) => void): () => void {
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

export function loadSavedViewState(): SavedViewState | null {
  const st = api.getState() as { view?: SavedViewState } | null;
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
  api.setState({ view });
}
