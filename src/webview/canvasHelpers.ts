import { buildContextDigest } from '../shared/contextBudget';
import { CanvasContextDigest } from '../shared/prompts';
import {
  CanvasDocument,
  Card,
  CardAttributes,
  CardSource,
  Group,
  MergeIntent,
} from '../shared/schema';
import { ParsedImportDoc } from './importParser';
import { AxisVisual, QuadrantVisual } from './layout';
import { fmtMod } from './shortcuts';

export type CanvasMode = 'edit' | 'arrange';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface MergeSuggestion {
  id: string;
  fromId: string;
  toId: string;
  reason: string;
  variant: 'merge' | 'contradiction';
  tension?: string;
}

export interface PendingMerge {
  sourceId: string;
  targetId: string;
  origin: { x: number; y: number } | null;
  initialSteer?: string;
  preferredIntent?: MergeIntent;
}

export interface PullSelection {
  cardId: string;
  partIndex: number;
  start: number;
  end: number;
}

export interface PendingImport {
  parsed: ParsedImportDoc;
  src: CardSource | null;
}

export interface MarqueeBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface ArrangeBaseline {
  positions: Record<string, { x: number; y: number }>;
  groups: Group[];
  attributes: Record<string, CardAttributes | undefined>;
  axis: AxisVisual | null;
  quadrant: QuadrantVisual | null;
}

export function buildCardsSignature(cards: { id: string; title: string; summary: string }[]): string {
  return cards.map(c => `${c.id}:${c.title}:${c.summary.slice(0, 80)}`).join('|');
}

export function buildCanvasContextForCards(
  doc: CanvasDocument,
  focusCardIds: string[] = [],
  tokenBudget = 1200
): CanvasContextDigest {
  return buildContextDigest(doc, focusCardIds, tokenBudget);
}

export const EDIT_TIPS = [
  'Tip: Drag one card onto another to Merge, Group, or Link - or Shift+Drag to select multiple cards.',
  'Tip: Double-click empty canvas to drop a new card, or click Detail prose to edit Markdown inline.',
  'Tip: Import Markdown checklists or articles to turn every item into its own card.',
  'Tip: Drag any group header - or an Unfolded tray header - to move the whole cluster.',
  'Tip: Save a 2D Quadrant as a New View in Arrange Mode to switch layouts without losing your Concept Map.',
  `Tip: Press ${fmtMod('K')} for the Action Palette, +/− to zoom, L for links, or M for the Minimap.`,
];

export function isMissingModelError(err: unknown): boolean {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
  return code === 'NoPermissions' || code === 'NotFound' || code === 'no_model';
}

export function formatLlmError(err: unknown, hostKind?: 'vscode' | 'web' | 'viewer'): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
  const msg =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message: unknown }).message)
      : String(err);

  const isWeb = hostKind === 'web';

  if (code === 'NoPermissions') {
    return isWeb
      ? 'AI provider rejected this request. Check your saved API key or switch to Demo mode.'
      : 'Model access was declined. Select a language model and allow access.';
  }
  if (code === 'NotFound' || code === 'no_model') {
    return isWeb
      ? 'No AI model connected. Connect a free Google Gemini key, another API key, local Ollama, or Demo mode.'
      : 'No language model available. Sign in to Copilot, add an API key / Ollama, or switch to Demo mode.';
  }
  if (code === 'Blocked') {
    return 'The model blocked this request.';
  }
  if (code === 'cancelled') {
    return 'Request cancelled.';
  }
  if (err instanceof SyntaxError) {
    return 'The model reply was not valid JSON. Try Regenerate.';
  }
  return `Reasoning failed: ${msg}`;
}

export function getParentIdOfDerivedCard(card: Card): string | null {
  if (card.unfoldMeta?.parentCardId) return card.unfoldMeta.parentCardId;
  if (card.lensMeta?.sourceCardIds?.length === 1) return card.lensMeta.sourceCardIds[0];
  return null;
}

export function buildCanvasMarkdownExport(doc: CanvasDocument, subsetIds?: Set<string>): string {
  const activeCards = subsetIds
    ? doc.cards.filter(c => subsetIds.has(c.id))
    : doc.cards;
  const cardById = new Map(activeCards.map(c => [c.id, c]));
  const groupedIds = new Set<string>();
  const lines: string[] = ['# Semantic Canvas', ''];

  const renderCard = (c: Card) => {
    lines.push(`### ${c.title || 'Untitled'}`);
    if (c.summary) {
      lines.push('', `> ${c.summary}`);
    }
    for (const p of c.parts) {
      if (p.text.trim()) lines.push('', p.text.trim());
    }
    if (c.source) {
      lines.push('', `*Source: ${c.source.title || c.source.uri}*`);
    }
    lines.push('');
  };

  for (const g of doc.groups) {
    const members = g.cardIds
      .map(id => cardById.get(id))
      .filter((c): c is Card => Boolean(c));
    if (members.length === 0) continue;
    lines.push(`## ${g.label}`, '');
    if (g.overview) lines.push(g.overview, '');
    for (const m of members) {
      groupedIds.add(m.id);
      renderCard(m);
    }
  }

  const ungrouped = activeCards.filter(c => !groupedIds.has(c.id));
  if (ungrouped.length > 0) {
    if (groupedIds.size > 0) lines.push('## Cards', '');
    for (const c of ungrouped) renderCard(c);
  }

  return lines.join('\n').trim() + '\n';
}

export function serializeForSynthesis(doc: CanvasDocument, subsetIds?: Set<string>): string {
  const activeCards = subsetIds
    ? doc.cards.filter(c => subsetIds.has(c.id))
    : doc.cards;
  const activeSet = new Set(activeCards.map(c => c.id));
  const payload = {
    groups: doc.groups
      .map(g => ({
        label: g.label,
        overview: g.overview,
        cardIds: g.cardIds.filter(id => activeSet.has(id)),
      }))
      .filter(g => g.cardIds.length > 0),
    cards: activeCards.map(c => ({
      id: c.id,
      kind: c.kind,
      title: c.title,
      summary: c.summary,
      text: c.parts.map(p => p.text).join('\n\n').slice(0, 1500),
      source: c.source?.title || c.source?.uri || null,
      unresolved: c.mergeMeta?.unresolved || c.distillMeta?.unresolved || [],
      lenses: (c.lenses || []).map(l => ({ label: l.label, summary: l.summary })),
    })),
  };
  return JSON.stringify(payload, null, 2).slice(0, 18000);
}
