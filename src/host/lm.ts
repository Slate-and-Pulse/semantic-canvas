import * as vscode from 'vscode';
import { BrandKit, normalizeBrandKitList } from '../shared/brandKits';
import { runDemoPrompt } from '../shared/demoProvider';
import { ProLicensePayload, isValidLicensePayload } from '../shared/license';
import { CustomPersona, normalizePersonaList } from '../shared/personas';
import {
  AUTO_FALLBACK_EXTERNAL_ORDER,
  EXTERNAL_PROVIDER_CATALOG,
  ExternalLlmProviderId,
  FetchLike,
  completeExternalPrompt,
  getExternalProviderMeta,
  isExternalProvider,
  normalizeProviderId,
  resolveExternalModelName,
} from '../shared/llmProviders';
import { HostConfigState, LlmProviderId, ModelTier, QueueJobInfo } from '../shared/protocol';
import { LensPreset, normalizeLensPresets } from '../shared/schema';
import { ThemeId, normalizeThemeId } from '../shared/themes';

export const DEMO_MODEL_FAMILY = 'demo';

let secretStorage: vscode.SecretStorage | null = null;
let globalStateStore: vscode.Memento | null = null;

const GLOBAL_PRO_LICENSE_KEY = 'semanticCanvas.proLicense.v1';
const GLOBAL_PERSONAL_PERSONAS_KEY = 'semanticCanvas.personalPersonas.v1';
const GLOBAL_BRAND_KITS_KEY = 'semanticCanvas.brandKits.v1';

export function initSecretStorage(secrets: vscode.SecretStorage | null): void {
  secretStorage = secrets;
}

export function initGlobalState(state: vscode.Memento | null): void {
  globalStateStore = state;
}

export function getStoredProLicense(): ProLicensePayload | null {
  if (!globalStateStore) return null;
  const entry = globalStateStore.get<{ key?: string; payload?: unknown }>(GLOBAL_PRO_LICENSE_KEY);
  return entry && isValidLicensePayload(entry.payload) ? entry.payload : null;
}

export async function setStoredProLicense(
  key: string | null,
  payload: ProLicensePayload | null
): Promise<void> {
  if (!globalStateStore) return;
  if (!key || !payload) {
    await globalStateStore.update(GLOBAL_PRO_LICENSE_KEY, undefined);
    return;
  }
  await globalStateStore.update(GLOBAL_PRO_LICENSE_KEY, { key: key.trim(), payload });
}

export function getStoredPersonalPersonas(): CustomPersona[] {
  if (!globalStateStore) return [];
  return normalizePersonaList(globalStateStore.get(GLOBAL_PERSONAL_PERSONAS_KEY), 'personal');
}

export async function setStoredPersonalPersonas(personas: CustomPersona[]): Promise<void> {
  if (!globalStateStore) return;
  const clean = normalizePersonaList(personas, 'personal').map(p => ({
    ...p,
    scope: 'personal' as const,
  }));
  await globalStateStore.update(GLOBAL_PERSONAL_PERSONAS_KEY, clean);
}

export function getStoredBrandKits(): BrandKit[] {
  if (!globalStateStore) return [];
  return normalizeBrandKitList(globalStateStore.get(GLOBAL_BRAND_KITS_KEY));
}

export async function setStoredBrandKits(kits: BrandKit[]): Promise<void> {
  if (!globalStateStore) return;
  await globalStateStore.update(GLOBAL_BRAND_KITS_KEY, normalizeBrandKitList(kits));
}

function secretKeyName(provider: ExternalLlmProviderId): string {
  return `semanticCanvas.apiKey.${provider}`;
}

export async function getStoredApiKey(provider: ExternalLlmProviderId): Promise<string> {
  if (!secretStorage) return '';
  try {
    return ((await secretStorage.get(secretKeyName(provider))) || '').trim();
  } catch {
    return '';
  }
}

export async function setStoredApiKey(
  provider: ExternalLlmProviderId,
  value: string
): Promise<void> {
  if (!secretStorage) return;
  const clean = value.trim();
  if (!clean) {
    await secretStorage.delete(secretKeyName(provider));
  } else {
    await secretStorage.store(secretKeyName(provider), clean);
  }
}

export function getExtensionConfig(): vscode.WorkspaceConfiguration {
  return vscode.workspace.getConfiguration('semanticCanvas');
}

export function getMaxConcurrentRequests(): number {
  const raw = Number(getExtensionConfig().get<number>('maxConcurrentRequests', 2));
  if (!Number.isFinite(raw)) return 2;
  return Math.max(1, Math.min(8, Math.round(raw)));
}

export function getLensPresets(): LensPreset[] {
  const raw = getExtensionConfig().get<LensPreset[]>('lensPresets');
  return normalizeLensPresets(raw, 1);
}

export function getThemeId(): ThemeId {
  return normalizeThemeId(getExtensionConfig().get<string>('theme', 'auto'));
}

export async function setThemeId(theme: ThemeId): Promise<void> {
  await getExtensionConfig().update(
    'theme',
    normalizeThemeId(theme),
    vscode.ConfigurationTarget.Global
  );
}

export function getConfiguredProviderId(): LlmProviderId {
  return normalizeProviderId(getExtensionConfig().get<string>('provider', 'auto'));
}

export function getApiBaseUrl(): string {
  return (getExtensionConfig().get<string>('apiBaseUrl', '') || '').trim();
}

export type ResolvedModel =
  | { kind: 'demo'; label: string; providerId: 'demo' }
  | { kind: 'lm'; model: vscode.LanguageModelChat; label: string; providerId: 'vscode-lm' }
  | {
      kind: 'external';
      provider: ExternalLlmProviderId;
      providerId: ExternalLlmProviderId;
      model: string;
      apiKey: string;
      baseUrl?: string;
      label: string;
    };

function scoreModelForTier(m: vscode.LanguageModelChat, tier: ModelTier): number {
  const key = `${m.family || ''} ${m.id || ''} ${m.name || ''}`.toLowerCase();
  const isMiniOrFast = /\b(mini|nano|haiku|flash|lite|small)\b/.test(key);
  if (tier === 'fast') {
    if (key.includes('gpt-5-mini') || key.includes('gpt-5-nano')) return 104;
    if (key.includes('claude') && key.includes('haiku') && /4|3\.7|3-7/.test(key)) return 102;
    if (key.includes('gemini') && key.includes('flash') && /2\.5|3/.test(key)) return 101;
    if (key.includes('gpt-4.1-mini')) return 100;
    if (key.includes('gpt-4o-mini')) return 95;
    if (key.includes('claude') && key.includes('haiku')) return 92;
    if (key.includes('gemini') && key.includes('flash')) return 90;
    if (key.includes('gpt-4.1') && !isMiniOrFast) return 80;
    if (key.includes('gpt-4o') && !isMiniOrFast) return 75;
    if (isMiniOrFast) return 70;
    return 50;
  }
  // 'smart' tier: prefer flagship reasoning/writing models over mini/nano variants
  if (key.includes('claude') && key.includes('opus') && /4/.test(key)) return 112;
  if (key.includes('claude') && key.includes('sonnet') && /4\.5|4-5|4\.6|4-6/.test(key)) return 110;
  if (key.includes('gpt-5') && !isMiniOrFast) return 108;
  if (key.includes('claude') && key.includes('sonnet') && /4|3\.7|3-7/.test(key)) return 105;
  if (key.includes('gemini') && key.includes('pro') && /2\.5|3/.test(key)) return 104;
  if (key.includes('claude') && key.includes('sonnet')) return 100;
  if (key.includes('gpt-4.1') && !isMiniOrFast) return 96;
  if (key.includes('gpt-4o') && !isMiniOrFast) return 92;
  if (key.includes('gemini') && key.includes('pro')) return 90;
  if (/\b(o3|o4-mini|o1)\b/.test(key)) return 86;
  if (key.includes('claude') && !isMiniOrFast) return 84;
  if (key.includes('gpt-4') && !isMiniOrFast) return 80;
  if (isMiniOrFast) return 40;
  return 60;
}

export function rankModelsForTier(
  models: vscode.LanguageModelChat[],
  tier: ModelTier
): vscode.LanguageModelChat[] {
  return [...models].sort((a, b) => scoreModelForTier(b, tier) - scoreModelForTier(a, tier));
}

async function resolveExternalProvider(
  provider: ExternalLlmProviderId,
  tier: ModelTier,
  primary: string,
  fast: string
): Promise<ResolvedModel | null> {
  const meta = getExternalProviderMeta(provider);
  const apiKey = await getStoredApiKey(provider);
  if (meta.requiresApiKey && !apiKey) {
    return null;
  }
  const model = resolveExternalModelName(provider, tier, primary, fast);
  const baseUrl = provider === 'openai-compatible' ? getApiBaseUrl() || meta.defaultBaseUrl : undefined;
  return {
    kind: 'external',
    provider,
    providerId: provider,
    model,
    apiKey,
    baseUrl,
    label: `${model} (${meta.shortLabel})`,
  };
}

/**
 * Picks a language model:
 * 1. Built-in Demo provider if configured via modelFamily='demo' or provider='demo'
 * 2. Explicitly configured external BYOK / Ollama provider (if selected)
 * 3. VS Code Language Model API (preferring Copilot, then any vendor)
 * 4. In 'auto' mode, if no vscode.lm model is available (e.g. Cursor / VSCodium / no Copilot),
 *    automatically fall back to any BYOK provider with a saved API key in SecretStorage.
 */
export async function pickModel(tier: ModelTier): Promise<ResolvedModel | null> {
  const cfg = getExtensionConfig();
  const provider = getConfiguredProviderId();
  const primary = (cfg.get<string>('modelFamily') || '').trim();
  const fast = (cfg.get<string>('fastModelFamily') || '').trim();
  const family = tier === 'fast' && fast ? fast : primary;

  if (family.toLowerCase() === DEMO_MODEL_FAMILY || provider === 'demo') {
    return { kind: 'demo', label: 'Demo (built-in offline)', providerId: 'demo' };
  }

  if (isExternalProvider(provider)) {
    return resolveExternalProvider(provider, tier, primary, fast);
  }

  if (vscode.lm && typeof vscode.lm.selectChatModels === 'function') {
    if (family) {
      const copilotMatch = await vscode.lm.selectChatModels({ vendor: 'copilot', family });
      if (copilotMatch.length > 0) {
        const best = rankModelsForTier(copilotMatch, tier)[0];
        return { kind: 'lm', model: best, label: formatModelLabel(best), providerId: 'vscode-lm' };
      }
      const anyVendorMatch = await vscode.lm.selectChatModels({ family });
      if (anyVendorMatch.length > 0) {
        const best = rankModelsForTier(anyVendorMatch, tier)[0];
        return { kind: 'lm', model: best, label: formatModelLabel(best), providerId: 'vscode-lm' };
      }
    }

    const copilotAny = await vscode.lm.selectChatModels({ vendor: 'copilot' });
    if (copilotAny.length > 0) {
      const best = rankModelsForTier(copilotAny, tier)[0];
      return { kind: 'lm', model: best, label: formatModelLabel(best), providerId: 'vscode-lm' };
    }

    const anyModels = await vscode.lm.selectChatModels({});
    if (anyModels.length > 0) {
      const best = rankModelsForTier(anyModels, tier)[0];
      return { kind: 'lm', model: best, label: formatModelLabel(best), providerId: 'vscode-lm' };
    }
  }

  if (provider === 'auto') {
    for (const candidate of AUTO_FALLBACK_EXTERNAL_ORDER) {
      const resolved = await resolveExternalProvider(candidate, tier, primary, fast);
      if (resolved) return resolved;
    }
  }

  return null;
}

export function formatModelLabel(m: vscode.LanguageModelChat): string {
  const name = m.name || m.family || m.id;
  if (m.vendor && m.vendor !== 'copilot') {
    return `${name} (${m.vendor})`;
  }
  return name;
}

export function extractErrorCode(err: unknown): string {
  if (vscode.LanguageModelError && err instanceof vscode.LanguageModelError) {
    return err.code;
  }
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return 'error';
}

export async function completePrompt(
  prompt: string,
  tier: ModelTier,
  token: vscode.CancellationToken,
  fetchImpl?: FetchLike
): Promise<string> {
  const resolved = await pickModel(tier);
  if (!resolved) {
    const provider = getConfiguredProviderId();
    const detail = isExternalProvider(provider)
      ? `${getExternalProviderMeta(provider).label} is selected but no API key is configured. Run "Semantic Canvas: Configure AI Provider / API Key".`
      : 'No language model is available. Sign in to GitHub Copilot, configure an API key / Ollama, or switch to the built-in Demo mode.';
    const err = new Error(detail) as Error & { code: string };
    err.code = isExternalProvider(provider) ? 'missing_key' : 'no_model';
    throw err;
  }

  if (resolved.kind === 'demo') {
    if (token.isCancellationRequested) {
      const err = new Error('Request cancelled.') as Error & { code: string };
      err.code = 'cancelled';
      throw err;
    }
    return runDemoPrompt(prompt);
  }

  if (resolved.kind === 'external') {
    const controller = new AbortController();
    if (token.isCancellationRequested) {
      controller.abort();
    }
    const sub =
      typeof token.onCancellationRequested === 'function'
        ? token.onCancellationRequested(() => controller.abort())
        : undefined;
    try {
      return await completeExternalPrompt(
        {
          provider: resolved.provider,
          apiKey: resolved.apiKey,
          model: resolved.model,
          baseUrl: resolved.baseUrl,
          isBrowser: false,
        },
        prompt,
        tier,
        controller.signal,
        fetchImpl
      );
    } finally {
      sub?.dispose?.();
    }
  }

  const messages = [vscode.LanguageModelChatMessage.User(prompt)];
  const res = await resolved.model.sendRequest(
    messages,
    {
      justification:
        'Semantic Canvas abstracts, synthesizes, reframes, and organizes your notes with a language model.',
    },
    token
  );
  let text = '';
  for await (const chunk of res.text) {
    if (token.isCancellationRequested) {
      const err = new Error('Request cancelled.') as Error & { code: string };
      err.code = 'cancelled';
      throw err;
    }
    text += chunk;
  }
  return text;
}

export async function getHostConfigState(): Promise<HostConfigState> {
  let modelLabel = '';
  let modelAvailable = false;
  let isDemo = false;
  let providerId: LlmProviderId = getConfiguredProviderId();
  try {
    const resolved = await pickModel('smart');
    if (resolved) {
      modelLabel = resolved.label;
      modelAvailable = true;
      isDemo = resolved.kind === 'demo';
      providerId = resolved.providerId;
    }
  } catch {
    modelAvailable = false;
  }

  return {
    modelLabel,
    modelAvailable,
    isDemo,
    maxConcurrentRequests: getMaxConcurrentRequests(),
    lensPresets: getLensPresets(),
    theme: getThemeId(),
    providerId,
    hostKind: 'vscode',
    proLicense: getStoredProLicense(),
    personalPersonas: getStoredPersonalPersonas(),
    brandKits: getStoredBrandKits(),
  };
}

export async function configureProviderCommand(onUpdated: () => Promise<void>): Promise<void> {
  const currentProvider = getConfiguredProviderId();
  type ProviderPickItem = vscode.QuickPickItem & {
    action: 'provider' | 'vscode-lm' | 'clear';
    provider?: ExternalLlmProviderId;
  };

  const keyStates = await Promise.all(
    EXTERNAL_PROVIDER_CATALOG.map(async meta => ({
      meta,
      hasKey: Boolean(await getStoredApiKey(meta.id)),
    }))
  );

  const items: ProviderPickItem[] = [
    ...keyStates.map(({ meta, hasKey }) => ({
      label: `${meta.id === 'openai-compatible' ? '$(server)' : '$(key)'} ${meta.label}`,
      description:
        meta.id === 'openai-compatible'
          ? `${getApiBaseUrl() || meta.defaultBaseUrl}${currentProvider === meta.id ? ' · active' : ''}`
          : `${hasKey ? 'Key saved' : 'No key set'}${currentProvider === meta.id ? ' · active' : ''}`,
      detail: meta.description,
      action: 'provider' as const,
      provider: meta.id,
    })),
    {
      label: '$(sparkle) Use VS Code / GitHub Copilot (Automatic)',
      description: currentProvider === 'auto' ? 'active' : 'switch back to automatic GitHub Copilot',
      detail: 'Uses GitHub Copilot when signed in, falling back to any saved API key.',
      action: 'vscode-lm',
    },
    {
      label: '$(trash) Clear all saved API keys',
      description: 'Remove all saved API keys from VS Code secure storage',
      action: 'clear',
    },
  ];

  const picked = await vscode.window.showQuickPick(items, {
    placeHolder: 'Connect your own AI key or local Ollama model (keys stay in VS Code secure storage)',
  });
  if (!picked) return;

  const cfg = getExtensionConfig();

  if (picked.action === 'vscode-lm') {
    await cfg.update('provider', 'auto', vscode.ConfigurationTarget.Global);
    await cfg.update('modelFamily', '', vscode.ConfigurationTarget.Global);
    await onUpdated();
    vscode.window.showInformationMessage('Semantic Canvas switched to Automatic (VS Code / Copilot) mode.');
    return;
  }

  if (picked.action === 'clear') {
    for (const meta of EXTERNAL_PROVIDER_CATALOG) {
      await setStoredApiKey(meta.id, '');
    }
    if (isExternalProvider(currentProvider)) {
      await cfg.update('provider', 'auto', vscode.ConfigurationTarget.Global);
    }
    await onUpdated();
    vscode.window.showInformationMessage('Cleared all Semantic Canvas API keys from VS Code secure storage.');
    return;
  }

  const provider = picked.provider!;
  const meta = getExternalProviderMeta(provider);
  const existingKey = await getStoredApiKey(provider);

  if (provider === 'openai-compatible') {
    const baseUrl = await vscode.window.showInputBox({
      title: `${meta.label} — Local Server URL`,
      prompt: 'Enter your local or custom server URL (for example http://localhost:11434/v1 for Ollama)',
      value: getApiBaseUrl() || meta.defaultBaseUrl,
      ignoreFocusOut: true,
      validateInput: v => (/^https?:\/\/.+/i.test(v.trim()) ? undefined : 'Enter a valid http:// or https:// URL'),
    });
    if (baseUrl === undefined) return;
    await cfg.update('apiBaseUrl', baseUrl.trim(), vscode.ConfigurationTarget.Global);
  }

  const keyInput = await vscode.window.showInputBox({
    title: `${meta.label} — API Key`,
    prompt: meta.requiresApiKey
      ? `Paste your ${meta.label} API key (get one at ${meta.keyHelpUrl}). Saved privately in VS Code secure storage.${existingKey ? ' Leave blank to keep your existing key.' : ''}`
      : 'Optional API key (leave blank for local Ollama / LM Studio).',
    placeHolder: meta.keyPlaceholder,
    password: true,
    ignoreFocusOut: true,
  });
  if (keyInput === undefined) return;

  if (keyInput.trim()) {
    await setStoredApiKey(provider, keyInput.trim());
  } else if (meta.requiresApiKey && !existingKey) {
    vscode.window.showWarningMessage(`No API key entered for ${meta.label}. Configuration unchanged.`);
    return;
  }

  const currentModel = (cfg.get<string>('modelFamily') || '').trim();
  const suggestedModel =
    currentProvider === provider && currentModel && currentModel !== DEMO_MODEL_FAMILY
      ? currentModel
      : meta.defaultSmartModel;

  const modelInput = await vscode.window.showInputBox({
    title: `${meta.label} — Primary Model`,
    prompt: `Model ID for reasoning (leave default "${meta.defaultSmartModel}" or enter any ${meta.label} model ID).`,
    value: suggestedModel,
    ignoreFocusOut: true,
  });
  if (modelInput === undefined) return;

  await cfg.update('provider', provider, vscode.ConfigurationTarget.Global);
  await cfg.update('modelFamily', modelInput.trim(), vscode.ConfigurationTarget.Global);
  await onUpdated();
  vscode.window.showInformationMessage(
    `Semantic Canvas configured to use ${meta.label} (${modelInput.trim() || meta.defaultSmartModel}).`
  );
}

export async function selectModelCommand(onUpdated: () => Promise<void>): Promise<void> {
  let allModels: vscode.LanguageModelChat[] = [];
  try {
    allModels = await vscode.lm.selectChatModels({});
  } catch {
    allModels = [];
  }

  // Sort Copilot models first
  allModels.sort((a, b) => {
    const aCopilot = a.vendor === 'copilot' ? 0 : 1;
    const bCopilot = b.vendor === 'copilot' ? 0 : 1;
    return aCopilot - bCopilot || (a.name || a.family).localeCompare(b.name || b.family);
  });

  const savedExternal: Array<{ id: ExternalLlmProviderId; label: string; detail: string }> = [];
  for (const meta of EXTERNAL_PROVIDER_CATALOG) {
    const hasKey = Boolean(await getStoredApiKey(meta.id));
    if (hasKey || meta.id === 'openai-compatible') {
      savedExternal.push({
        id: meta.id,
        label: `$(cloud) ${meta.label}`,
        detail: hasKey
          ? `Use saved API key · default ${meta.defaultSmartModel}`
          : `Local endpoint (${getApiBaseUrl() || meta.defaultBaseUrl})`,
      });
    }
  }

  type ModelPickItem = vscode.QuickPickItem & {
    kindAction: 'auto' | 'lm' | 'external' | 'configure' | 'demo';
    family?: string;
    provider?: ExternalLlmProviderId;
  };

  const items: ModelPickItem[] = [
    {
      label: '$(sparkle) Automatic',
      description: 'prefer GitHub Copilot, falling back to any available model or saved API key',
      kindAction: 'auto',
      family: '',
    },
    ...allModels.map(m => ({
      label: m.name || m.family,
      description: `${m.vendor || 'lm'} · ${m.family}`,
      detail: m.maxInputTokens ? `${m.maxInputTokens} input tokens` : undefined,
      kindAction: 'lm' as const,
      family: m.family,
    })),
    ...savedExternal.map(ext => ({
      label: ext.label,
      description: 'API Key / Local',
      detail: ext.detail,
      kindAction: 'external' as const,
      provider: ext.id,
    })),
    {
      label: '$(key) Configure AI Provider / API Key / Ollama…',
      description: 'OpenRouter, Gemini, OpenAI, Anthropic, or local Ollama',
      kindAction: 'configure',
    },
    {
      label: '$(beaker) Demo Mode (Offline)',
      description: 'built-in sample AI responses (no Copilot or API key required)',
      kindAction: 'demo',
      family: DEMO_MODEL_FAMILY,
    },
  ];

  const picked = await vscode.window.showQuickPick(items, {
    placeHolder: 'Select an AI model or saved API key for Semantic Canvas',
  });
  if (!picked) return;

  if (picked.kindAction === 'configure') {
    await configureProviderCommand(onUpdated);
    return;
  }

  const cfg = getExtensionConfig();
  if (picked.kindAction === 'demo') {
    await cfg.update('provider', 'demo', vscode.ConfigurationTarget.Global);
    await cfg.update('modelFamily', DEMO_MODEL_FAMILY, vscode.ConfigurationTarget.Global);
  } else if (picked.kindAction === 'external' && picked.provider) {
    await cfg.update('provider', picked.provider, vscode.ConfigurationTarget.Global);
    if ((cfg.get<string>('modelFamily') || '').trim().toLowerCase() === DEMO_MODEL_FAMILY) {
      await cfg.update('modelFamily', '', vscode.ConfigurationTarget.Global);
    }
  } else {
    await cfg.update('provider', 'auto', vscode.ConfigurationTarget.Global);
    await cfg.update('modelFamily', picked.family || '', vscode.ConfigurationTarget.Global);
  }
  await onUpdated();
}

interface QueuedTask {
  id: number;
  label: string;
  prompt: string;
  tier: ModelTier;
  startedAt: number;
  cts: vscode.CancellationTokenSource;
  onResult: (msg: { id: number; text?: string; error?: string; code?: string }) => void;
}

/**
 * Concurrency-limited request queue with per-request cancellation and live queue state reporting.
 */
export class LlmQueue {
  private active = 0;
  private readonly runningTasks = new Map<number, QueuedTask>();
  private readonly pending: QueuedTask[] = [];
  private readonly tokens = new Map<number, vscode.CancellationTokenSource>();

  constructor(
    private readonly log: (line: string) => void,
    private readonly onQueueChange?: (running: QueueJobInfo[], queued: QueueJobInfo[]) => void
  ) {}

  private emitQueueState(): void {
    if (!this.onQueueChange) return;
    const running: QueueJobInfo[] = [...this.runningTasks.values()].map(t => ({
      id: t.id,
      label: t.label,
      tier: t.tier,
      status: 'running',
      startedAt: t.startedAt,
    }));
    const queued: QueueJobInfo[] = this.pending.map(t => ({
      id: t.id,
      label: t.label,
      tier: t.tier,
      status: 'queued',
      startedAt: t.startedAt,
    }));
    this.onQueueChange(running, queued);
  }

  enqueue(
    id: number,
    prompt: string,
    tier: ModelTier,
    onResult: (msg: { id: number; text?: string; error?: string; code?: string }) => void,
    label?: string
  ): void {
    const cts = new vscode.CancellationTokenSource();
    this.tokens.set(id, cts);
    this.pending.push({
      id,
      label: (label || '').trim().slice(0, 48) || (tier === 'fast' ? 'Quick analysis' : 'AI reasoning'),
      prompt,
      tier,
      startedAt: Date.now(),
      cts,
      onResult,
    });
    this.pump();
    this.emitQueueState();
  }

  cancel(id: number): void {
    const cts = this.tokens.get(id);
    if (cts) {
      cts.cancel();
    }
    const idx = this.pending.findIndex(t => t.id === id);
    if (idx >= 0) {
      const [task] = this.pending.splice(idx, 1);
      this.tokens.delete(id);
      task.cts.dispose();
      task.onResult({ id, error: 'Request cancelled.', code: 'cancelled' });
    }
    this.emitQueueState();
  }

  cancelAll(): void {
    for (const task of this.pending.splice(0)) {
      task.cts.cancel();
      task.cts.dispose();
      this.tokens.delete(task.id);
      task.onResult({ id: task.id, error: 'Request cancelled.', code: 'cancelled' });
    }
    for (const cts of this.tokens.values()) {
      cts.cancel();
    }
    this.tokens.clear();
    this.emitQueueState();
  }

  private pump(): void {
    const limit = getMaxConcurrentRequests();
    while (this.active < limit && this.pending.length > 0) {
      const task = this.pending.shift()!;
      if (task.cts.token.isCancellationRequested) {
        this.tokens.delete(task.id);
        task.cts.dispose();
        task.onResult({ id: task.id, error: 'Request cancelled.', code: 'cancelled' });
        continue;
      }
      this.active += 1;
      this.runningTasks.set(task.id, task);
      void this.runTask(task);
    }
  }

  private async runTask(task: QueuedTask): Promise<void> {
    try {
      const text = await completePrompt(task.prompt, task.tier, task.cts.token);
      task.onResult({ id: task.id, text });
    } catch (err) {
      const code = extractErrorCode(err);
      const message = err instanceof Error ? err.message : String(err);
      this.log(`[llm] ${code}: ${message}`);
      task.onResult({ id: task.id, error: message, code });
    } finally {
      this.runningTasks.delete(task.id);
      this.tokens.delete(task.id);
      task.cts.dispose();
      this.active = Math.max(0, this.active - 1);
      this.pump();
      this.emitQueueState();
    }
  }
}
