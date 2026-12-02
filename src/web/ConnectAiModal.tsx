import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  EXTERNAL_PROVIDER_CATALOG,
  ExternalLlmProviderId,
  getExternalProviderMeta,
  isExternalProvider,
} from '../shared/llmProviders';
import { LlmProviderId } from '../shared/protocol';
import { Icon } from '../webview/icons';
import { startOpenRouterPkceFlow } from './openrouterPkce';
import { WebAiProviderSettings } from './storage';

export interface ConnectAiModalProps {
  open: boolean;
  settings: WebAiProviderSettings;
  statusMessage?: string | null;
  onSave: (next: WebAiProviderSettings) => void;
  onClose: () => void;
}

const PROVIDER_TABS: Array<{ id: LlmProviderId; label: string; badge?: string }> = [
  { id: 'gemini', label: 'Google Gemini', badge: 'Free tier' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'openrouter', label: 'OpenRouter' },
  { id: 'openai-compatible', label: 'Ollama / Local' },
  { id: 'demo', label: 'Demo (Offline)' },
];

export function ConnectAiModal({
  open,
  settings,
  statusMessage,
  onSave,
  onClose,
}: ConnectAiModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const initialProvider: LlmProviderId =
    settings.provider === 'auto' || settings.provider === 'demo' ? 'gemini' : settings.provider;
  const [provider, setProvider] = useState<LlmProviderId>(initialProvider);
  const [apiKeys, setApiKeys] = useState<Partial<Record<ExternalLlmProviderId, string>>>(
    () => ({ ...settings.apiKeys })
  );
  const [models, setModels] = useState<
    Partial<Record<ExternalLlmProviderId, { smart?: string; fast?: string }>>
  >(() => structuredClone(settings.models));
  const [baseUrl, setBaseUrl] = useState<string>(settings.baseUrl || 'http://localhost:11434/v1');
  const [showKey, setShowKey] = useState(false);
  const [pkceBusy, setPkceBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setProvider(
      settings.provider === 'auto' || settings.provider === 'demo' ? 'gemini' : settings.provider
    );
    setApiKeys({ ...settings.apiKeys });
    setModels(structuredClone(settings.models));
    setBaseUrl(settings.baseUrl || 'http://localhost:11434/v1');
    setShowKey(false);
    setErrorMsg(null);
  }, [open, settings]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open]);

  // Light-dismiss fallback for browsers without native <dialog closedby="any">
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg || 'closedBy' in HTMLDialogElement.prototype) return;
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dlg.close();
      pressedOutside = false;
    };
    dlg.addEventListener('pointerdown', onDown);
    dlg.addEventListener('pointerup', onUp);
    return () => {
      dlg.removeEventListener('pointerdown', onDown);
      dlg.removeEventListener('pointerup', onUp);
    };
  }, []);

  const externalId: ExternalLlmProviderId | null = isExternalProvider(provider) ? provider : null;
  const meta = externalId ? getExternalProviderMeta(externalId) : null;
  const activeKey = externalId ? apiKeys[externalId] || '' : '';
  const activeSmartModel = externalId ? models[externalId]?.smart || '' : '';
  const activeFastModel = externalId ? models[externalId]?.fast || '' : '';

  const handleOpenRouterPkce = async () => {
    setErrorMsg(null);
    setPkceBusy(true);
    try {
      await startOpenRouterPkceFlow();
    } catch (err) {
      setPkceBusy(false);
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    setErrorMsg(null);
    if (externalId && meta?.requiresApiKey && !activeKey.trim()) {
      setErrorMsg(`Enter a ${meta.label} API key, or switch to Demo (Offline) mode.`);
      return;
    }
    const cleanedKeys: Partial<Record<ExternalLlmProviderId, string>> = {};
    for (const p of EXTERNAL_PROVIDER_CATALOG) {
      const v = apiKeys[p.id]?.trim();
      if (v) cleanedKeys[p.id] = v;
    }
    const cleanedModels: Partial<Record<ExternalLlmProviderId, { smart?: string; fast?: string }>> = {};
    for (const p of EXTERNAL_PROVIDER_CATALOG) {
      const smart = models[p.id]?.smart?.trim();
      const fast = models[p.id]?.fast?.trim();
      if (smart || fast) {
        cleanedModels[p.id] = {
          ...(smart ? { smart } : {}),
          ...(fast ? { fast } : {}),
        };
      }
    }
    onSave({
      provider,
      apiKeys: cleanedKeys,
      models: cleanedModels,
      baseUrl: baseUrl.trim() || 'http://localhost:11434/v1',
    });
  };

  return (
    <dialog
      ref={dialogRef}
      id="connect-ai-dialog"
      class="web-modal-dialog"
      aria-labelledby="connect-ai-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        if (open) onClose();
      }}
      onPointerDown={e => e.stopPropagation()}
    >
      <div class="web-modal-inner">
        <div class="web-modal-hd">
          <div>
            <h1 id="connect-ai-title">Connect AI Engine</h1>
            <p class="web-modal-sub">
              Browser-direct BYOK with zero server proxy. Keys stay strictly in your local browser storage.
            </p>
          </div>
          <button
            type="button"
            class="web-modal-close"
            aria-label="Close Connect AI dialog"
            onClick={onClose}
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <div id="web-copilot-callout" class="web-copilot-banner">
          <div class="web-copilot-copy">
            <div class="web-copilot-title-row">
              <span class="web-rec-badge">Recommended · Zero API keys</span>
              <strong>Already have GitHub Copilot?</strong>
            </div>
            <p>
              Install Semantic Canvas in VS Code to run Claude, GPT, and Gemini on the exact same{' '}
              <code>.semcanvas</code> files using your existing Copilot access — with zero API keys
              and full Git versioning.
            </p>
          </div>
          <div class="web-copilot-actions">
            <a
              class="btn-primary web-copilot-cta"
              href="https://marketplace.visualstudio.com/items?itemName=micstn.semantic-canvas"
              target="_blank"
              rel="noopener noreferrer"
            >
              VS Code Marketplace ↗
            </a>
            <a
              class="btn-ghost web-copilot-cta"
              href="https://open-vsx.org/extension/micstn/semantic-canvas"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open VSX ↗
            </a>
          </div>
        </div>

        {(statusMessage || errorMsg) && (
          <div
            class={`web-modal-alert${errorMsg ? ' error' : ''}`}
            role="status"
            aria-live="polite"
          >
            {errorMsg || statusMessage}
          </div>
        )}

        <form class="web-ai-form" onSubmit={handleSubmit}>
          <fieldset class="web-provider-fieldset">
            <legend>Or connect directly in your browser (BYOK)</legend>
            <div class="web-provider-tabs">
              {PROVIDER_TABS.map(tab => {
                const isSelected = provider === tab.id;
                const hasKey =
                  isExternalProvider(tab.id) && Boolean(apiKeys[tab.id]?.trim());
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-web-provider={tab.id}
                    aria-pressed={isSelected}
                    class={`web-provider-tab${isSelected ? ' active' : ''}`}
                    onClick={() => {
                      setProvider(tab.id);
                      setErrorMsg(null);
                      setShowKey(false);
                    }}
                  >
                    <span>{tab.label}</span>
                    {tab.badge && <span class="web-free-badge">{tab.badge}</span>}
                    {hasKey && <span class="web-key-dot" title="API key saved" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {provider === 'demo' ? (
            <div class="web-demo-note">
              <strong>Offline Demo Provider</strong>
              <p>
                Explore Optical Semantic Zoom, Lenses, Unfold, 2D Quadrants, and Ask &amp; Debate
                instantly using built-in deterministic responses — zero account or API key required.
              </p>
            </div>
          ) : (
            meta &&
            externalId && (
              <div class="web-provider-fields">
                <p class="web-provider-desc">
                  {externalId === 'gemini' ? (
                    <>
                      Easiest way to try real AI in the browser: Google AI Studio offers a free
                      personal API key with no credit card required (calls Google directly from your
                      browser).{' '}
                      <a href={meta.keyHelpUrl} target="_blank" rel="noopener noreferrer">
                        Create free Gemini key ↗
                      </a>
                    </>
                  ) : (
                    <>
                      {meta.description}{' '}
                      <a href={meta.keyHelpUrl} target="_blank" rel="noopener noreferrer">
                        Get key / docs ↗
                      </a>
                    </>
                  )}
                </p>

                {externalId === 'openrouter' && (
                  <div class="web-or-helper">
                    <span>
                      Already have an OpenRouter account? Sign in to import a scoped key, or set
                      model to <code>openrouter/free</code> for free-tier models.
                    </span>
                    <button
                      type="button"
                      id="openrouter-pkce-btn"
                      class="btn-ghost web-or-btn"
                      disabled={pkceBusy}
                      onClick={() => void handleOpenRouterPkce()}
                    >
                      {pkceBusy ? 'Redirecting…' : 'Sign in with OpenRouter ↗'}
                    </button>
                  </div>
                )}

                {externalId === 'openai-compatible' && (
                  <div class="web-field">
                    <label htmlFor="web-ai-baseurl">Endpoint Base URL</label>
                    <input
                      id="web-ai-baseurl"
                      name="baseUrl"
                      type="url"
                      value={baseUrl}
                      autocorrect="off"
                      autocapitalize="none"
                      spellcheck={false}
                      placeholder="http://localhost:11434/v1"
                      onInput={e => setBaseUrl(e.currentTarget.value)}
                    />
                    <span class="web-field-hint">
                      For Ollama in a browser, start Ollama with{' '}
                      <code>OLLAMA_ORIGINS=https://semcanvas.com</code> (or <code>*</code>).
                    </span>
                  </div>
                )}

                <div class="web-field">
                  <div class="web-field-label-row">
                    <label htmlFor="web-ai-key">
                      {meta.shortLabel} API Key{meta.requiresApiKey ? '' : ' (optional)'}
                    </label>
                    {activeKey && (
                      <button
                        type="button"
                        class="web-inline-link"
                        onClick={() =>
                          setApiKeys(prev => ({
                            ...prev,
                            [externalId]: '',
                          }))
                        }
                      >
                        Clear key
                      </button>
                    )}
                  </div>
                  <div class="web-secret-row">
                    <input
                      id="web-ai-key"
                      name="apiKey"
                      type={showKey ? 'text' : 'password'}
                      value={activeKey}
                      autocomplete="off"
                      autocorrect="off"
                      autocapitalize="none"
                      spellcheck={false}
                      placeholder={meta.keyPlaceholder}
                      aria-invalid={Boolean(errorMsg) || undefined}
                      onInput={e => {
                        setApiKeys(prev => ({
                          ...prev,
                          [externalId]: e.currentTarget.value,
                        }));
                        if (errorMsg) setErrorMsg(null);
                      }}
                    />
                    <button
                      type="button"
                      class="web-secret-toggle"
                      aria-pressed={showKey}
                      aria-label={showKey ? 'Hide API key' : 'Show API key'}
                      onClick={() => setShowKey(s => !s)}
                    >
                      <Icon name={showKey ? 'eyeOff' : 'eye'} size={14} />
                    </button>
                  </div>
                </div>

                <div class="web-model-grid">
                  <div class="web-field">
                    <label htmlFor="web-ai-smart">Primary reasoning model</label>
                    <input
                      id="web-ai-smart"
                      name="smartModel"
                      type="text"
                      value={activeSmartModel}
                      autocorrect="off"
                      autocapitalize="none"
                      spellcheck={false}
                      placeholder={meta.defaultSmartModel}
                      onInput={e =>
                        setModels(prev => ({
                          ...prev,
                          [externalId]: {
                            ...prev[externalId],
                            smart: e.currentTarget.value,
                          },
                        }))
                      }
                    />
                  </div>
                  <div class="web-field">
                    <label htmlFor="web-ai-fast">Fast model (titles &amp; layouts)</label>
                    <input
                      id="web-ai-fast"
                      name="fastModel"
                      type="text"
                      value={activeFastModel}
                      autocorrect="off"
                      autocapitalize="none"
                      spellcheck={false}
                      placeholder={meta.defaultFastModel}
                      onInput={e =>
                        setModels(prev => ({
                          ...prev,
                          [externalId]: {
                            ...prev[externalId],
                            fast: e.currentTarget.value,
                          },
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            )
          )}

          <div class="web-modal-footer">
            <button type="button" class="btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" id="web-ai-save-btn" class="btn-primary">
              Save AI settings
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

void h;
