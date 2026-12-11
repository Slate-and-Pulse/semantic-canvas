import { h, render } from 'preact';
import { useState } from 'preact/hooks';
import {
  EmbeddedViewerMeta,
  EncryptedCanvasEnvelope,
  decryptCanvasPayload,
} from '../shared/htmlExport';
import { HostConfigState, HostToWebviewMessage, WebviewToHostMessage } from '../shared/protocol';
import { DEFAULT_LENS_PRESETS } from '../shared/schema';
import { ThemeId, normalizeThemeId } from '../shared/themes';
import { App } from '../webview/App';
import { HostAdapter, setHostAdapter } from '../webview/bridge';

function readEmbeddedJson(id: string): string {
  const el = document.getElementById(id);
  return el?.textContent?.trim() || '';
}

function parseMeta(): EmbeddedViewerMeta {
  const raw = readEmbeddedJson('semcanvas-meta');
  try {
    const parsed = JSON.parse(raw) as Partial<EmbeddedViewerMeta>;
    return {
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : 'Semantic Canvas',
      theme: normalizeThemeId(parsed.theme),
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : '',
      version: typeof parsed.version === 'string' ? parsed.version : '0.3.0',
      ...(parsed.brand ? { brand: parsed.brand } : {}),
      ...(parsed.watermarkPreview ? { watermarkPreview: true } : {}),
      ...(parsed.encrypted ? { encrypted: true } : {}),
    };
  } catch {
    return { title: 'Semantic Canvas', theme: 'auto', exportedAt: '', version: '0.3.0' };
  }
}

function createReadOnlyViewerAdapter(canvasJson: string, meta: EmbeddedViewerMeta): HostAdapter {
  let activeTheme: ThemeId = meta.theme;
  let savedView: unknown = null;
  const listeners = new Set<(msg: HostToWebviewMessage) => void>();

  const emit = (msg: HostToWebviewMessage) => {
    for (const fn of listeners) {
      fn(msg);
    }
  };

  const makeConfig = (): HostConfigState => ({
    modelLabel: 'Read-only Viewer',
    modelAvailable: false,
    isDemo: false,
    maxConcurrentRequests: 1,
    lensPresets: DEFAULT_LENS_PRESETS,
    theme: activeTheme,
    hostKind: 'viewer',
    readOnly: true,
    boardTitle: meta.title,
    exportBrand: meta.brand,
    watermarkPreview: meta.watermarkPreview,
  });

  const copyFallback = (text: string) => {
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
      // Ignore clipboard failures in restricted environments
    }
  };

  return {
    kind: 'viewer',
    postMessage(msg: WebviewToHostMessage) {
      if (msg.type === 'ready') {
        emit({ type: 'config', config: makeConfig() });
        emit({ type: 'load', text: canvasJson, fitView: true });
        return;
      }
      if (msg.type === 'setTheme') {
        activeTheme = normalizeThemeId(msg.theme);
        emit({ type: 'config', config: makeConfig() });
        return;
      }
      if (msg.type === 'copyText') {
        copyFallback(msg.text);
        return;
      }
      if (msg.type === 'open') {
        const uri = typeof msg.src === 'string' ? msg.src : msg.src?.uri;
        if (uri && /^https?:\/\//i.test(uri)) {
          window.open(uri, '_blank', 'noopener,noreferrer');
        }
        return;
      }
      if (msg.type === 'exportJson') {
        const blob = new Blob([msg.text], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = msg.suggestedName || 'canvas.semcanvas';
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    },
    onMessage(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getState() {
      return savedView;
    },
    setState(state) {
      savedView = state;
    },
  };
}

function EncryptedUnlockGate({
  meta,
  envelope,
  onUnlocked,
}: {
  meta: EmbeddedViewerMeta;
  envelope: EncryptedCanvasEnvelope;
  onUnlocked: (decryptedJson: string) => void;
}) {
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleUnlock = async (e: Event) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const plain = await decryptCanvasPayload(envelope, password);
      onUnlocked(plain);
    } catch {
      setErrorMsg('Incorrect passphrase. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="sc-unlock-shell" data-encrypted-gate="1">
      <form class="sc-unlock-card" onSubmit={e => void handleUnlock(e)}>
        <span class="sc-pro-kicker">AES-GCM-256 Encrypted Offline Board</span>
        <h1>{meta.title}</h1>
        <p class="sc-pro-lead">
          This interactive canvas is encrypted locally. Enter the passphrase to decrypt and explore
          it offline in your browser.
        </p>
        <label class="sc-field">
          <span class="sc-field-label">Passphrase</span>
          <input
            type="password"
            class="sc-input"
            data-unlock-password="1"
            autoFocus
            value={password}
            onInput={e => setPassword(e.currentTarget.value)}
          />
        </label>
        {errorMsg && (
          <div class="sc-pro-error" role="alert" data-unlock-error="1">
            {errorMsg}
          </div>
        )}
        <button
          type="submit"
          class="sc-btn-primary"
          data-unlock-submit="1"
          disabled={busy || !password.trim()}
        >
          {busy ? 'Decrypting offline...' : 'Unlock Board'}
        </button>
      </form>
    </div>
  );
}

const meta = parseMeta();
const encryptedRaw = readEmbeddedJson('semcanvas-encrypted');
const root = document.getElementById('app');

if (root) {
  if (encryptedRaw) {
    let envelope: EncryptedCanvasEnvelope | null = null;
    try {
      envelope = JSON.parse(encryptedRaw) as EncryptedCanvasEnvelope;
    } catch {
      envelope = null;
    }
    if (envelope) {
      render(
        <EncryptedUnlockGate
          meta={meta}
          envelope={envelope}
          onUnlocked={plainJson => {
            setHostAdapter(createReadOnlyViewerAdapter(plainJson, meta));
            root.replaceChildren();
            render(<App />, root);
          }}
        />,
        root
      );
    }
  } else {
    const canvasJson = readEmbeddedJson('semcanvas-data');
    setHostAdapter(createReadOnlyViewerAdapter(canvasJson, meta));
    render(<App />, root);
  }
}

void h;
