import { HostToWebviewMessage, ModelTier, WebviewToHostMessage } from '../shared/protocol';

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
  { resolve: (text: string) => void; reject: (err: { code: string; message: string }) => void }
>();
const listeners = new Set<(msg: HostToWebviewMessage) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('message', (event: MessageEvent) => {
    const msg = event.data as HostToWebviewMessage | undefined;
    if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

    if (msg.type === 'llm') {
      const entry = pendingLlm.get(msg.id);
      if (entry) {
        pendingLlm.delete(msg.id);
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

export function requestLlm(
  prompt: string,
  tier: ModelTier = 'smart'
): { id: number; promise: Promise<string>; cancel: () => void } {
  const id = ++requestCounter;
  const promise = new Promise<string>((resolve, reject) => {
    pendingLlm.set(id, { resolve, reject });
    postToHost({ type: 'llm', id, prompt, tier });
  });
  const cancel = () => {
    if (pendingLlm.has(id)) {
      postToHost({ type: 'cancel', id });
    }
  };
  return { id, promise, cancel };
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
