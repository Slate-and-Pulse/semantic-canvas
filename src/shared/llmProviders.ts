import { LlmProviderId, ModelTier } from './protocol';

export type ExternalLlmProviderId =
  | 'openrouter'
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'openai-compatible';

export interface ExternalProviderMeta {
  id: ExternalLlmProviderId;
  label: string;
  shortLabel: string;
  description: string;
  requiresApiKey: boolean;
  defaultBaseUrl: string;
  defaultSmartModel: string;
  defaultFastModel: string;
  keyHelpUrl: string;
  keyPlaceholder: string;
}

export const EXTERNAL_PROVIDER_CATALOG: readonly ExternalProviderMeta[] = [
  {
    id: 'openrouter',
    label: 'OpenRouter',
    shortLabel: 'OpenRouter',
    description: 'One API key for Claude, GPT, Gemini, DeepSeek, Llama, and free models',
    requiresApiKey: true,
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultSmartModel: 'anthropic/claude-sonnet-4',
    defaultFastModel: 'google/gemini-2.5-flash',
    keyHelpUrl: 'https://openrouter.ai/keys',
    keyPlaceholder: 'sk-or-v1-...',
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    shortLabel: 'Gemini',
    description: 'Use a Google Gemini API key (free personal tier available)',
    requiresApiKey: true,
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultSmartModel: 'gemini-2.5-pro',
    defaultFastModel: 'gemini-2.5-flash',
    keyHelpUrl: 'https://aistudio.google.com/apikey',
    keyPlaceholder: 'AIza...',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    shortLabel: 'OpenAI',
    description: 'Use your OpenAI API key (GPT-5, GPT-4.1, and GPT-4o models)',
    requiresApiKey: true,
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultSmartModel: 'gpt-5',
    defaultFastModel: 'gpt-5-mini',
    keyHelpUrl: 'https://platform.openai.com/api-keys',
    keyPlaceholder: 'sk-...',
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    shortLabel: 'Anthropic',
    description: 'Use your Anthropic Claude API key (Sonnet, Opus, and Haiku models)',
    requiresApiKey: true,
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    defaultSmartModel: 'claude-sonnet-4-5',
    defaultFastModel: 'claude-haiku-4-5',
    keyHelpUrl: 'https://console.anthropic.com/settings/keys',
    keyPlaceholder: 'sk-ant-...',
  },
  {
    id: 'openai-compatible',
    label: 'Ollama / Local Model',
    shortLabel: 'Ollama / Local',
    description: 'Run a local AI model on your computer (Ollama, LM Studio, or custom server)',
    requiresApiKey: false,
    defaultBaseUrl: 'http://localhost:11434/v1',
    defaultSmartModel: 'llama3.2',
    defaultFastModel: 'llama3.2',
    keyHelpUrl: 'https://ollama.com',
    keyPlaceholder: 'Optional API key (leave blank for local Ollama)',
  },
] as const;

export const AUTO_FALLBACK_EXTERNAL_ORDER: readonly ExternalLlmProviderId[] = [
  'openrouter',
  'gemini',
  'openai',
  'anthropic',
];

const VALID_PROVIDER_IDS = new Set<string>([
  'auto',
  'vscode-lm',
  'demo',
  ...EXTERNAL_PROVIDER_CATALOG.map(p => p.id),
]);

const EXTERNAL_PROVIDER_IDS = new Set<string>(EXTERNAL_PROVIDER_CATALOG.map(p => p.id));

export function normalizeProviderId(raw: unknown): LlmProviderId {
  if (typeof raw === 'string') {
    const trimmed = raw.trim().toLowerCase();
    if (VALID_PROVIDER_IDS.has(trimmed)) {
      return trimmed as LlmProviderId;
    }
  }
  return 'auto';
}

export function isExternalProvider(id: LlmProviderId): id is ExternalLlmProviderId {
  return EXTERNAL_PROVIDER_IDS.has(id);
}

export function getExternalProviderMeta(id: ExternalLlmProviderId): ExternalProviderMeta {
  return EXTERNAL_PROVIDER_CATALOG.find(p => p.id === id) ?? EXTERNAL_PROVIDER_CATALOG[0];
}

export function resolveExternalModelName(
  provider: ExternalLlmProviderId,
  tier: ModelTier,
  configuredModel?: string,
  configuredFastModel?: string
): string {
  const meta = getExternalProviderMeta(provider);
  const primary = (configuredModel || '').trim();
  const fast = (configuredFastModel || '').trim();
  if (tier === 'fast') {
    if (fast && fast.toLowerCase() !== 'demo') return fast;
    if (primary && primary.toLowerCase() !== 'demo') {
      return provider === 'openai-compatible' ? primary : meta.defaultFastModel;
    }
    return meta.defaultFastModel;
  }
  if (primary && primary.toLowerCase() !== 'demo') return primary;
  return meta.defaultSmartModel;
}

export interface ExternalLlmConfig {
  provider: ExternalLlmProviderId;
  apiKey?: string;
  model: string;
  baseUrl?: string;
  isBrowser?: boolean;
  appReferer?: string;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class ProviderError extends Error {
  readonly code: string;
  constructor(message: string, code: string) {
    super(message);
    this.name = 'ProviderError';
    this.code = code;
  }
}

function normalizeBaseUrl(raw: string | undefined, fallback: string): string {
  const value = (raw || '').trim() || fallback;
  return value.replace(/\/+$/, '');
}

function mapHttpError(status: number, providerLabel: string, detail: string): ProviderError {
  const cleanDetail = detail.trim().slice(0, 220);
  const suffix = cleanDetail ? `: ${cleanDetail}` : '';
  if (status === 401 || status === 403) {
    return new ProviderError(
      `${providerLabel} authentication failed (HTTP ${status}). Check your API key in Settings${suffix}`,
      'auth'
    );
  }
  if (status === 429) {
    return new ProviderError(
      `${providerLabel} rate limit exceeded (HTTP 429). Wait a moment or switch models${suffix}`,
      'rate_limit'
    );
  }
  if (status === 404) {
    return new ProviderError(
      `${providerLabel} model or endpoint not found (HTTP 404). Verify the model name and base URL${suffix}`,
      'not_found'
    );
  }
  return new ProviderError(`${providerLabel} request failed (HTTP ${status})${suffix}`, 'provider_error');
}

async function readErrorSnippet(res: Response): Promise<string> {
  try {
    const raw = await res.text();
    if (!raw) return '';
    try {
      const parsed = JSON.parse(raw) as {
        error?: { message?: string } | string;
        message?: string;
      };
      if (typeof parsed.error === 'string') return parsed.error;
      if (parsed.error && typeof parsed.error.message === 'string') return parsed.error.message;
      if (typeof parsed.message === 'string') return parsed.message;
    } catch {
      // Fall back to plain snippet
    }
    return raw.slice(0, 200);
  } catch {
    return '';
  }
}

function extractOpenAiContent(payload: unknown): string {
  const data = payload as {
    choices?: Array<{
      message?: {
        content?: string | Array<{ type?: string; text?: string }>;
      };
      text?: string;
    }>;
  };
  const first = data?.choices?.[0];
  if (!first) return '';
  if (typeof first.message?.content === 'string') {
    return first.message.content;
  }
  if (Array.isArray(first.message?.content)) {
    return first.message.content
      .map(part => (typeof part?.text === 'string' ? part.text : ''))
      .join('');
  }
  if (typeof first.text === 'string') {
    return first.text;
  }
  return '';
}

function extractGeminiContent(payload: unknown): string {
  const data = payload as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts.map(p => (typeof p?.text === 'string' ? p.text : '')).join('');
}

function extractAnthropicContent(payload: unknown): string {
  const data = payload as {
    content?: Array<{ type?: string; text?: string }>;
  };
  if (!Array.isArray(data?.content)) return '';
  return data.content
    .filter(block => block?.type === 'text' && typeof block.text === 'string')
    .map(block => block.text || '')
    .join('');
}

/**
 * Executes a single prompt against an external BYOK or local OpenAI-compatible provider.
 * Zero external dependencies — works identically in Node 22+ (VS Code host) and browsers (Web PWA).
 */
export async function completeExternalPrompt(
  config: ExternalLlmConfig,
  prompt: string,
  tier: ModelTier,
  signal?: AbortSignal,
  fetchImpl: FetchLike = globalThis.fetch.bind(globalThis)
): Promise<string> {
  const meta = getExternalProviderMeta(config.provider);
  const apiKey = (config.apiKey || '').trim();
  if (meta.requiresApiKey && !apiKey) {
    throw new ProviderError(
      `${meta.label} requires an API key. Open "Semantic Canvas: Configure AI Provider / API Key" to add one.`,
      'missing_key'
    );
  }
  if (signal?.aborted) {
    throw new ProviderError('Request cancelled.', 'cancelled');
  }

  const baseUrl = normalizeBaseUrl(config.baseUrl, meta.defaultBaseUrl);
  const model = (config.model || '').trim() || (tier === 'fast' ? meta.defaultFastModel : meta.defaultSmartModel);

  let url: string;
  let headers: Record<string, string>;
  let body: Record<string, unknown>;

  if (config.provider === 'gemini') {
    url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`;
    headers = {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    };
    body = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    };
  } else if (config.provider === 'anthropic') {
    url = `${baseUrl}/messages`;
    headers = {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    };
    if (config.isBrowser) {
      headers['anthropic-dangerous-direct-browser-access'] = 'true';
    }
    body = {
      model,
      max_tokens: tier === 'fast' ? 2048 : 4096,
      messages: [{ role: 'user', content: prompt }],
    };
  } else {
    // OpenRouter, OpenAI, and Ollama / custom OpenAI-compatible endpoints
    url = `${baseUrl}/chat/completions`;
    headers = {
      'Content-Type': 'application/json',
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }
    if (config.provider === 'openrouter') {
      headers['HTTP-Referer'] = config.appReferer || 'https://semcanvas.com';
      headers['X-Title'] = 'Semantic Canvas';
    }
    body = {
      model,
      messages: [{ role: 'user', content: prompt }],
    };
  }

  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      throw new ProviderError('Request cancelled.', 'cancelled');
    }
    const hint =
      config.provider === 'openai-compatible'
        ? ` Is your local server running at ${baseUrl}?`
        : '';
    throw new ProviderError(
      `Network error reaching ${meta.label}: ${err instanceof Error ? err.message : String(err)}.${hint}`,
      'network'
    );
  }

  if (!res.ok) {
    const detail = await readErrorSnippet(res);
    throw mapHttpError(res.status, meta.label, detail);
  }

  let payload: unknown;
  try {
    payload = await res.json();
  } catch {
    throw new ProviderError(`${meta.label} returned non-JSON output.`, 'bad_response');
  }

  const text =
    config.provider === 'gemini'
      ? extractGeminiContent(payload)
      : config.provider === 'anthropic'
        ? extractAnthropicContent(payload)
        : extractOpenAiContent(payload);

  if (!text.trim()) {
    throw new ProviderError(`${meta.label} returned an empty response.`, 'bad_response');
  }
  return text;
}
