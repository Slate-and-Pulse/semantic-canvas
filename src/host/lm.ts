import * as vscode from 'vscode';
import { runDemoPrompt } from '../shared/demoProvider';
import { HostConfigState, ModelTier, QueueJobInfo } from '../shared/protocol';
import { LensPreset, normalizeLensPresets } from '../shared/schema';

export const DEMO_MODEL_FAMILY = 'demo';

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

export type ResolvedModel =
  | { kind: 'demo'; label: string }
  | { kind: 'lm'; model: vscode.LanguageModelChat; label: string };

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

/**
 * Picks a language model:
 * 1. Built-in Demo provider if configured as 'demo'
 * 2. Configured family preferring Copilot, then any vendor matching that family
 * 3. Smart tier-ranked fallback preferring Copilot, then any available vscode.lm vendor
 */
export async function pickModel(tier: ModelTier): Promise<ResolvedModel | null> {
  const cfg = getExtensionConfig();
  const primary = (cfg.get<string>('modelFamily') || '').trim();
  const fast = (cfg.get<string>('fastModelFamily') || '').trim();
  const family = tier === 'fast' && fast ? fast : primary;

  if (family.toLowerCase() === DEMO_MODEL_FAMILY) {
    return { kind: 'demo', label: 'Demo (built-in offline)' };
  }

  if (!vscode.lm || typeof vscode.lm.selectChatModels !== 'function') {
    return null;
  }

  if (family) {
    const copilotMatch = await vscode.lm.selectChatModels({ vendor: 'copilot', family });
    if (copilotMatch.length > 0) {
      const best = rankModelsForTier(copilotMatch, tier)[0];
      return { kind: 'lm', model: best, label: formatModelLabel(best) };
    }
    const anyVendorMatch = await vscode.lm.selectChatModels({ family });
    if (anyVendorMatch.length > 0) {
      const best = rankModelsForTier(anyVendorMatch, tier)[0];
      return { kind: 'lm', model: best, label: formatModelLabel(best) };
    }
  }

  const copilotAny = await vscode.lm.selectChatModels({ vendor: 'copilot' });
  if (copilotAny.length > 0) {
    const best = rankModelsForTier(copilotAny, tier)[0];
    return { kind: 'lm', model: best, label: formatModelLabel(best) };
  }

  const anyModels = await vscode.lm.selectChatModels({});
  if (anyModels.length > 0) {
    const best = rankModelsForTier(anyModels, tier)[0];
    return { kind: 'lm', model: best, label: formatModelLabel(best) };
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
  token: vscode.CancellationToken
): Promise<string> {
  const resolved = await pickModel(tier);
  if (!resolved) {
    const err = new Error(
      'No language model is available. Sign in to GitHub Copilot or switch to the built-in Demo mode.'
    ) as Error & { code: string };
    err.code = 'no_model';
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
  try {
    const resolved = await pickModel('smart');
    if (resolved) {
      modelLabel = resolved.label;
      modelAvailable = true;
      isDemo = resolved.kind === 'demo';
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
  };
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

  type ModelPickItem = vscode.QuickPickItem & { family: string };
  const items: ModelPickItem[] = [
    {
      label: '$(sparkle) Automatic',
      description: 'prefer GitHub Copilot, fallback to any available model',
      family: '',
    },
    ...allModels.map(m => ({
      label: m.name || m.family,
      description: `${m.vendor || 'lm'} · ${m.family}`,
      detail: m.maxInputTokens ? `${m.maxInputTokens} input tokens` : undefined,
      family: m.family,
    })),
    {
      label: '$(beaker) Demo / Offline Mock',
      description: 'built-in deterministic reasoning (no Copilot required)',
      family: DEMO_MODEL_FAMILY,
    },
  ];

  const picked = await vscode.window.showQuickPick(items, {
    placeHolder: 'Select language model for Semantic Canvas reasoning',
  });
  if (!picked) return;

  await getExtensionConfig().update(
    'modelFamily',
    picked.family,
    vscode.ConfigurationTarget.Global
  );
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
