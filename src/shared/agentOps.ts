import { localFallbackAbstract } from './parsers';
import {
  CanvasDocument,
  CanvasView,
  Card,
  CardSource,
  Edge,
  Group,
  SemanticAccent,
  cloneDoc,
  createCard,
  createPart,
  ensureCanvasViews,
  generateId,
  syncActiveViewFromCards,
} from './schema';
import { parseDocumentIntoSections } from '../webview/importParser';
import {
  DEFAULT_CARD_WIDTH,
  computeQuadrantLayout,
  computeThemeLayout,
  computeTidyLayout,
  estimateCardHeight,
  findFreeSpot,
  getLayoutCardRect,
} from '../webview/layout';

const VALID_ACCENTS = new Set<SemanticAccent>(['blue', 'teal', 'amber', 'rose', 'purple']);
const VALID_EDGE_KINDS = new Set<Edge['kind']>([
  'manual',
  'unfold',
  'lens',
  'stress_test',
  'bridge',
  'pull_out',
  'import_hierarchy',
]);

export interface AgentReadOptions {
  query?: string;
  groupId?: string;
  cardIds?: string[];
  includeFullText?: boolean;
}

export interface AgentCardDigest {
  id: string;
  kind: Card['kind'];
  title: string;
  summary: string;
  x: number;
  y: number;
  width: number;
  groupId: string | null;
  accent?: SemanticAccent;
  role?: string;
  source?: string | null;
  lenses?: { label: string; summary: string }[];
  text?: string;
}

export interface AgentCanvasDigest {
  schemaVersion: number;
  canvasId: string;
  goal: string | null;
  activeViewId: string | null;
  views: { id: string; name: string; kind: CanvasView['kind']; hasQuadrant: boolean; hasAxis: boolean }[];
  groups: { id: string; label: string; kind: Group['kind']; overview: string; cardIds: string[] }[];
  cards: AgentCardDigest[];
  edges: { id: string; from: string; to: string; kind: Edge['kind']; label?: string }[];
  stats: {
    totalCards: number;
    returnedCards: number;
    totalGroups: number;
    totalEdges: number;
    totalViews: number;
  };
}

export interface AgentAddCardInput {
  /** Optional local alias so edges, groups, or views in the same batch can reference this newly created card. */
  ref?: string;
  title?: string;
  summary?: string;
  text?: string;
  accent?: SemanticAccent;
  role?: string;
  x?: number;
  y?: number;
  width?: number;
  source?: CardSource | null;
}

export interface AgentUpdateCardInput {
  id: string;
  title?: string;
  summary?: string;
  text?: string;
  appendText?: string;
  accent?: SemanticAccent | null;
  role?: string | null;
  x?: number;
  y?: number;
  width?: number;
  summaryPinned?: boolean;
}

export interface AgentAddEdgeInput {
  from: string;
  to: string;
  label?: string;
  kind?: Edge['kind'];
  style?: Edge['style'];
}

export interface AgentAddGroupInput {
  label: string;
  overview?: string;
  cardIds: string[];
  kind?: Group['kind'];
}

export interface AgentQuadrantViewInput {
  name: string;
  xLow: string;
  xHigh: string;
  yLow: string;
  yHigh: string;
  scores: { cardId: string; x: number; y: number }[];
  activate?: boolean;
}

export interface AgentBatchOperations {
  setGoal?: string | null;
  addCards?: AgentAddCardInput[];
  updateCards?: AgentUpdateCardInput[];
  deleteCardIds?: string[];
  addEdges?: AgentAddEdgeInput[];
  removeEdgeIds?: string[];
  addGroups?: AgentAddGroupInput[];
  assignToGroup?: { groupId: string; cardIds: string[] }[];
  importMarkdown?: {
    markdown: string;
    name?: string;
    mode?: 'auto' | 'list' | 'sections';
  };
  addQuadrantView?: AgentQuadrantViewInput;
  /** Runs cluster layout when groups exist, or non-overlapping tidy layout otherwise. */
  layout?: 'none' | 'tidy' | 'groups';
}

export interface AgentBatchResult {
  doc: CanvasDocument;
  refMap: Record<string, string>;
  addedCardIds: string[];
  updatedCardIds: string[];
  deletedCardIds: string[];
  addedEdgeIds: string[];
  addedGroupIds: string[];
  warnings: string[];
  summary: string;
}

export interface CanvasValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

function normalizeAccent(val: unknown): SemanticAccent | undefined {
  if (typeof val !== 'string') return undefined;
  const clean = val.trim().toLowerCase() as SemanticAccent;
  return VALID_ACCENTS.has(clean) ? clean : undefined;
}

/**
 * Produces a compact, token-efficient semantic digest of a canvas for AI agents.
 * Strips bulky history snapshots and SVG data URIs while preserving full structure.
 */
export function summarizeCanvasForAgent(
  doc: CanvasDocument,
  opts: AgentReadOptions = {}
): AgentCanvasDigest {
  const cardIdSet = opts.cardIds && opts.cardIds.length > 0 ? new Set(opts.cardIds) : null;
  const q = (opts.query || '').trim().toLowerCase();
  const groupLabelById = new Map(doc.groups.map(g => [g.id, g.label]));

  const filteredCards = doc.cards.filter(card => {
    if (cardIdSet && !cardIdSet.has(card.id)) return false;
    if (opts.groupId && card.groupId !== opts.groupId) return false;
    if (q) {
      const hay = [
        card.id,
        card.title,
        card.summary,
        card.attributes?.role || '',
        card.groupId ? groupLabelById.get(card.groupId) || '' : '',
        ...card.parts.map(p => p.text),
      ]
        .join('\n')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const includeFullText =
    typeof opts.includeFullText === 'boolean' ? opts.includeFullText : Boolean(cardIdSet);

  const visibleIds = new Set(filteredCards.map(c => c.id));
  const edges = doc.edges
    .filter(e => visibleIds.has(e.from) || visibleIds.has(e.to))
    .map(e => ({
      id: e.id,
      from: e.from,
      to: e.to,
      kind: e.kind,
      ...(e.label ? { label: e.label } : {}),
    }));

  return {
    schemaVersion: doc.schemaVersion,
    canvasId: doc.canvasId,
    goal: doc.goal || null,
    activeViewId: doc.activeViewId || null,
    views: (doc.views || []).map(v => ({
      id: v.id,
      name: v.name,
      kind: v.kind,
      hasQuadrant: Boolean(v.quadrant),
      hasAxis: Boolean(v.axis),
    })),
    groups: doc.groups.map(g => ({
      id: g.id,
      label: g.label,
      kind: g.kind,
      overview: g.overview,
      cardIds: [...g.cardIds],
    })),
    cards: filteredCards.map(c => ({
      id: c.id,
      kind: c.kind,
      title: c.title,
      summary: c.summary,
      x: Math.round(c.x),
      y: Math.round(c.y),
      width: Math.round(c.width || DEFAULT_CARD_WIDTH),
      groupId: c.groupId,
      ...(c.attributes?.accent ? { accent: c.attributes.accent } : {}),
      ...(c.attributes?.role ? { role: c.attributes.role } : {}),
      ...(c.source ? { source: c.source.title || c.source.uri } : {}),
      ...(c.lenses && c.lenses.length > 0
        ? { lenses: c.lenses.map(l => ({ label: l.label, summary: l.summary })) }
        : {}),
      ...(includeFullText ? { text: c.parts.map(p => p.text).join('\n\n') } : {}),
    })),
    edges,
    stats: {
      totalCards: doc.cards.length,
      returnedCards: filteredCards.length,
      totalGroups: doc.groups.length,
      totalEdges: doc.edges.length,
      totalViews: doc.views?.length || 1,
    },
  };
}

/**
 * Exports a canvas (or filtered subset) to clean grouped Markdown.
 */
export function buildMarkdownFromCanvas(
  doc: CanvasDocument,
  opts: { cardIds?: string[]; groupId?: string; includeSummaries?: boolean } = {}
): string {
  const idSet = opts.cardIds && opts.cardIds.length > 0 ? new Set(opts.cardIds) : null;
  const activeCards = doc.cards.filter(c => {
    if (idSet && !idSet.has(c.id)) return false;
    if (opts.groupId && c.groupId !== opts.groupId) return false;
    return true;
  });
  const cardById = new Map(activeCards.map(c => [c.id, c]));
  const groupedIds = new Set<string>();
  const includeSummaries = opts.includeSummaries !== false;

  const lines: string[] = ['# Semantic Canvas Notes', ''];
  if (doc.goal?.trim()) {
    lines.push(`> **Goal:** ${doc.goal.trim()}`, '');
  }

  const renderCard = (c: Card) => {
    const tag = c.attributes?.role ? ` *(${c.attributes.role})*` : '';
    lines.push(`### ${c.title || 'Untitled'}${tag}`);
    if (includeSummaries && c.summary?.trim()) {
      lines.push('', `> ${c.summary.trim()}`);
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
    if (g.overview?.trim()) lines.push(g.overview.trim(), '');
    for (const m of members) {
      groupedIds.add(m.id);
      renderCard(m);
    }
  }

  const ungrouped = activeCards.filter(c => !groupedIds.has(c.id));
  if (ungrouped.length > 0) {
    if (groupedIds.size > 0) lines.push('## Notes', '');
    for (const c of ungrouped) renderCard(c);
  }

  const visibleIds = new Set(activeCards.map(c => c.id));
  const relevantEdges = doc.edges.filter(e => visibleIds.has(e.from) && visibleIds.has(e.to));
  if (relevantEdges.length > 0) {
    lines.push('## Connections', '');
    for (const e of relevantEdges) {
      const a = cardById.get(e.from)?.title || e.from;
      const b = cardById.get(e.to)?.title || e.to;
      const lbl = e.label ? ` — *${e.label}*` : '';
      lines.push(`- **${a}** → **${b}**${lbl}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

/**
 * Imports a Markdown checklist or heading-structured document into a canvas with zero overlaps.
 */
export function importMarkdownIntoDoc(
  next: CanvasDocument,
  markdown: string,
  name = 'Imported Markdown',
  mode: 'auto' | 'list' | 'sections' = 'auto'
): { addedCardIds: string[]; addedGroupIds: string[] } {
  const parsed = parseDocumentIntoSections(markdown, name);
  const src: CardSource = { type: 'file', uri: name, title: name };
  const useList =
    mode === 'list' || (mode === 'auto' && parsed.isPrimarilyList && parsed.listItems.length >= 2);

  const addedCardIds: string[] = [];
  const addedGroupIds: string[] = [];

  if (useList && parsed.listItems.length > 0) {
    const byGroup = new Map<string, Card[]>();
    const groupOrder: string[] = [];
    for (const item of parsed.listItems) {
      const text = item.text.trim();
      const part = createPart(text, src);
      const fb = localFallbackAbstract([part]);
      const card = createCard({
        x: 0,
        y: 0,
        width: DEFAULT_CARD_WIDTH,
        title: item.title || fb.title,
        summary: fb.summary,
        status: 'ready',
        parts: [part],
        source: src,
        attributes:
          item.checked === true
            ? { accent: 'teal', role: 'Done' }
            : item.checked === false
              ? { accent: 'blue', role: 'To Do' }
              : undefined,
      });
      next.cards.push(card);
      addedCardIds.push(card.id);
      const gName = (item.groupLabel || parsed.title || '').trim();
      if (gName) {
        if (!byGroup.has(gName)) {
          byGroup.set(gName, []);
          groupOrder.push(gName);
        }
        byGroup.get(gName)!.push(card);
      }
    }

    const clusters: { label: string; cardIds: string[] }[] = [];
    for (const label of groupOrder) {
      const members = byGroup.get(label) || [];
      if (members.length === 0) continue;
      const g: Group = {
        id: generateId('g'),
        label,
        kind: 'import',
        overview: '',
        cardIds: members.map(m => m.id),
        source: src,
      };
      for (const m of members) m.groupId = g.id;
      next.groups.push(g);
      addedGroupIds.push(g.id);
      clusters.push({ label: g.label, cardIds: g.cardIds });
    }

    if (clusters.length > 0) {
      const baseX =
        next.cards.length > addedCardIds.length
          ? Math.max(...next.cards.filter(c => !addedCardIds.includes(c.id)).map(c => c.x + (c.width || DEFAULT_CARD_WIDTH))) + 120
          : 0;
      const positions = computeThemeLayout(clusters, next.cards);
      for (const id of addedCardIds) {
        const card = next.cards.find(c => c.id === id);
        const pos = positions.get(id);
        if (card && pos) {
          card.x = Math.round(pos.x + baseX);
          card.y = Math.round(pos.y);
        }
      }
    } else {
      const addedSet = new Set(addedCardIds);
      const placed = next.cards.filter(c => !addedSet.has(c.id));
      for (const id of addedCardIds) {
        const card = next.cards.find(c => c.id === id)!;
        const estH = estimateCardHeight(card);
        const [fx, fy] = findFreeSpot(0, 0, card.width || DEFAULT_CARD_WIDTH, estH, placed);
        card.x = Math.round(fx);
        card.y = Math.round(fy);
        placed.push(card);
      }
    }
    return { addedCardIds, addedGroupIds };
  }

  const sections =
    parsed.sections.length > 0
      ? parsed.sections
      : [{ level: 1, title: parsed.title || name, text: markdown.trim(), wordCount: markdown.trim().split(/\s+/).length }];

  const createdCards: Card[] = [];
  for (const sec of sections) {
    if (!sec.text.trim()) continue;
    const part = createPart(sec.text.trim(), src);
    const fb = localFallbackAbstract([part]);
    const card = createCard({
      x: 0,
      y: 0,
      width: DEFAULT_CARD_WIDTH,
      title: sec.title || fb.title,
      heading: sec.title || undefined,
      summary: fb.summary,
      status: 'ready',
      parts: [part],
      source: src,
    });
    next.cards.push(card);
    createdCards.push(card);
    addedCardIds.push(card.id);
  }

  if (createdCards.length >= 2) {
    const g: Group = {
      id: generateId('g'),
      label: parsed.title || name,
      kind: 'import',
      overview: '',
      cardIds: createdCards.map(c => c.id),
      source: src,
    };
    for (const c of createdCards) c.groupId = g.id;
    next.groups.push(g);
    addedGroupIds.push(g.id);
    const baseX =
      next.cards.length > createdCards.length
        ? Math.max(...next.cards.filter(c => !addedCardIds.includes(c.id)).map(c => c.x + (c.width || DEFAULT_CARD_WIDTH))) + 120
        : 0;
    const positions = computeThemeLayout([{ label: g.label, cardIds: g.cardIds }], next.cards);
    for (const c of createdCards) {
      const pos = positions.get(c.id);
      if (pos) {
        c.x = Math.round(pos.x + baseX);
        c.y = Math.round(pos.y);
      }
    }
  } else if (createdCards.length === 1) {
    const c = createdCards[0];
    const others = next.cards.filter(x => x.id !== c.id);
    const [fx, fy] = findFreeSpot(0, 0, c.width || DEFAULT_CARD_WIDTH, estimateCardHeight(c), others);
    c.x = Math.round(fx);
    c.y = Math.round(fy);
  }

  return { addedCardIds, addedGroupIds };
}

/**
 * Applies a deterministic, atomic batch of agent operations to a CanvasDocument.
 * Supports local `ref` aliases so newly added cards can be grouped, linked, and
 * plotted on a 2D Quadrant view in one single call with zero spatial overlaps.
 */
export function applyAgentOperations(
  doc: CanvasDocument,
  ops: AgentBatchOperations
): AgentBatchResult {
  const next = cloneDoc(doc);
  const refMap: Record<string, string> = {};
  const addedCardIds: string[] = [];
  const updatedCardIds: string[] = [];
  const deletedCardIds: string[] = [];
  const addedEdgeIds: string[] = [];
  const addedGroupIds: string[] = [];
  const warnings: string[] = [];

  const resolveId = (idOrRef: string): string => refMap[idOrRef] || idOrRef;

  // 1. Set or clear Canvas Goal
  if (ops.setGoal !== undefined) {
    const cleaned = typeof ops.setGoal === 'string' ? ops.setGoal.trim().slice(0, 600) : '';
    if (cleaned) next.goal = cleaned;
    else delete next.goal;
  }

  // 2. Import Markdown (optional)
  if (ops.importMarkdown?.markdown?.trim()) {
    const res = importMarkdownIntoDoc(
      next,
      ops.importMarkdown.markdown,
      ops.importMarkdown.name || 'Imported Markdown',
      ops.importMarkdown.mode || 'auto'
    );
    addedCardIds.push(...res.addedCardIds);
    addedGroupIds.push(...res.addedGroupIds);
  }

  // 3. Add Cards (with guaranteed non-overlapping placement when x/y omitted)
  if (Array.isArray(ops.addCards)) {
    for (const item of ops.addCards) {
      const rawText = typeof item.text === 'string' ? item.text.trim() : '';
      const rawSummary = typeof item.summary === 'string' ? item.summary.trim() : '';
      const rawTitle = typeof item.title === 'string' ? item.title.trim() : '';
      const prose = rawText || rawSummary || rawTitle;
      const part = createPart(prose, item.source ?? null);
      const fb = localFallbackAbstract([part]);
      const title = rawTitle || fb.title;
      const summary = rawSummary || fb.summary;
      const width =
        typeof item.width === 'number' && Number.isFinite(item.width)
          ? Math.max(220, Math.min(720, Math.round(item.width)))
          : DEFAULT_CARD_WIDTH;
      const estH = estimateCardHeight({ width, parts: [part], summary });

      let x: number;
      let y: number;
      if (
        typeof item.x === 'number' &&
        Number.isFinite(item.x) &&
        typeof item.y === 'number' &&
        Number.isFinite(item.y)
      ) {
        x = Math.round(item.x);
        y = Math.round(item.y);
      } else {
        const [fx, fy] = findFreeSpot(0, 0, width, estH, next.cards);
        x = Math.round(fx);
        y = Math.round(fy);
      }

      const accent = normalizeAccent(item.accent);
      const role = typeof item.role === 'string' && item.role.trim() ? item.role.trim().slice(0, 40) : undefined;
      const card = createCard({
        x,
        y,
        width,
        title,
        summary,
        status: 'ready',
        parts: [part],
        source: item.source ?? null,
        attributes: accent || role ? { ...(accent ? { accent } : {}), ...(role ? { role } : {}) } : undefined,
      });
      next.cards.push(card);
      addedCardIds.push(card.id);
      if (item.ref && item.ref.trim()) {
        refMap[item.ref.trim()] = card.id;
      }
    }
  }

  // 4. Update existing Cards
  if (Array.isArray(ops.updateCards)) {
    for (const upd of ops.updateCards) {
      const targetId = resolveId(upd.id);
      const card = next.cards.find(c => c.id === targetId);
      if (!card) {
        warnings.push(`Card not found for update: ${upd.id}`);
        continue;
      }
      if (typeof upd.title === 'string' && upd.title.trim()) {
        card.title = upd.title.trim();
        card.heading = upd.title.trim();
      }
      if (typeof upd.summary === 'string') {
        card.summary = upd.summary.trim();
      }
      if (typeof upd.text === 'string') {
        if (card.parts.length === 0) {
          card.parts.push(createPart(upd.text, card.source));
        } else {
          card.parts[0].text = upd.text;
        }
      } else if (typeof upd.appendText === 'string' && upd.appendText.trim()) {
        if (card.parts.length === 0) {
          card.parts.push(createPart(upd.appendText.trim(), card.source));
        } else {
          const last = card.parts[card.parts.length - 1];
          const base = last.text.trimEnd();
          last.text = base ? `${base}\n\n${upd.appendText.trim()}` : upd.appendText.trim();
        }
      }
      if (upd.accent === null) {
        if (card.attributes) {
          delete card.attributes.accent;
          if (!card.attributes.role && (!card.attributes.scores || Object.keys(card.attributes.scores).length === 0)) {
            delete card.attributes;
          }
        }
      } else if (upd.accent !== undefined) {
        const acc = normalizeAccent(upd.accent);
        if (acc) {
          card.attributes = { ...(card.attributes || {}), accent: acc };
        } else {
          warnings.push(`Ignored invalid accent "${String(upd.accent)}" on ${targetId}`);
        }
      }
      if (upd.role === null) {
        if (card.attributes) {
          delete card.attributes.role;
          if (!card.attributes.accent && (!card.attributes.scores || Object.keys(card.attributes.scores).length === 0)) {
            delete card.attributes;
          }
        }
      } else if (typeof upd.role === 'string' && upd.role.trim()) {
        card.attributes = { ...(card.attributes || {}), role: upd.role.trim().slice(0, 40) };
      }
      if (typeof upd.x === 'number' && Number.isFinite(upd.x)) card.x = Math.round(upd.x);
      if (typeof upd.y === 'number' && Number.isFinite(upd.y)) card.y = Math.round(upd.y);
      if (typeof upd.width === 'number' && Number.isFinite(upd.width)) {
        card.width = Math.max(220, Math.min(720, Math.round(upd.width)));
      }
      if (typeof upd.summaryPinned === 'boolean') card.summaryPinned = upd.summaryPinned;
      card.status = 'ready';
      updatedCardIds.push(card.id);
    }
  }

  // 5. Delete Cards (strips dangling edges & empty groups)
  if (Array.isArray(ops.deleteCardIds) && ops.deleteCardIds.length > 0) {
    const delSet = new Set(ops.deleteCardIds.map(resolveId));
    const existingIds = new Set(next.cards.map(c => c.id));
    for (const id of delSet) {
      if (existingIds.has(id)) deletedCardIds.push(id);
      else warnings.push(`Card not found for delete: ${id}`);
    }
    next.cards = next.cards.filter(c => !delSet.has(c.id));
    next.edges = next.edges.filter(e => !delSet.has(e.from) && !delSet.has(e.to));
    next.groups = next.groups
      .map(g => ({ ...g, cardIds: g.cardIds.filter(id => !delSet.has(id)) }))
      .filter(g => g.cardIds.length > 0);
  }

  // 6. Add Groups
  const validCardIds = new Set(next.cards.map(c => c.id));
  if (Array.isArray(ops.addGroups)) {
    for (const grp of ops.addGroups) {
      const resolvedMembers = [...new Set((grp.cardIds || []).map(resolveId))].filter(id => {
        if (!validCardIds.has(id)) {
          warnings.push(`Group "${grp.label}" skipped unknown card: ${id}`);
          return false;
        }
        return true;
      });
      if (resolvedMembers.length === 0) continue;
      const memberSet = new Set(resolvedMembers);
      // Remove cards from previous groups cleanly
      next.groups = next.groups
        .map(g => ({ ...g, cardIds: g.cardIds.filter(id => !memberSet.has(id)) }))
        .filter(g => g.cardIds.length > 0);

      const newGroup: Group = {
        id: generateId('g'),
        label: (grp.label || 'Group').trim().slice(0, 80) || 'Group',
        kind: grp.kind || 'theme',
        overview: (grp.overview || '').trim(),
        cardIds: resolvedMembers,
        source: null,
      };
      for (const c of next.cards) {
        if (memberSet.has(c.id)) c.groupId = newGroup.id;
      }
      next.groups.push(newGroup);
      addedGroupIds.push(newGroup.id);
    }
  }

  // 7. Assign Cards to existing Groups
  if (Array.isArray(ops.assignToGroup)) {
    for (const assign of ops.assignToGroup) {
      const targetGroup = next.groups.find(g => g.id === assign.groupId);
      if (!targetGroup) {
        warnings.push(`Group not found: ${assign.groupId}`);
        continue;
      }
      const resolved = [...new Set((assign.cardIds || []).map(resolveId))].filter(id =>
        validCardIds.has(id)
      );
      if (resolved.length === 0) continue;
      const moveSet = new Set(resolved);
      for (const g of next.groups) {
        if (g.id === targetGroup.id) {
          for (const id of resolved) {
            if (!g.cardIds.includes(id)) g.cardIds.push(id);
          }
        } else {
          g.cardIds = g.cardIds.filter(id => !moveSet.has(id));
        }
      }
      next.groups = next.groups.filter(g => g.cardIds.length > 0);
      for (const c of next.cards) {
        if (moveSet.has(c.id)) c.groupId = targetGroup.id;
      }
    }
  }

  // 8. Add Edges (deduplicated)
  if (Array.isArray(ops.addEdges)) {
    for (const edgeIn of ops.addEdges) {
      const from = resolveId(edgeIn.from);
      const to = resolveId(edgeIn.to);
      if (from === to) continue;
      if (!validCardIds.has(from) || !validCardIds.has(to)) {
        warnings.push(`Edge skipped (missing card): ${edgeIn.from} -> ${edgeIn.to}`);
        continue;
      }
      const existing = next.edges.find(
        e => (e.from === from && e.to === to) || (e.from === to && e.to === from)
      );
      if (existing) {
        if (edgeIn.label?.trim()) existing.label = edgeIn.label.trim().slice(0, 60);
        continue;
      }
      const kind = edgeIn.kind && VALID_EDGE_KINDS.has(edgeIn.kind) ? edgeIn.kind : 'manual';
      const edge: Edge = {
        id: generateId('e'),
        from,
        to,
        kind,
        style: edgeIn.style || (kind === 'manual' ? 'solid' : 'dashed'),
        ...(edgeIn.label?.trim() ? { label: edgeIn.label.trim().slice(0, 60) } : {}),
      };
      next.edges.push(edge);
      addedEdgeIds.push(edge.id);
    }
  }

  // 9. Remove Edges
  if (Array.isArray(ops.removeEdgeIds) && ops.removeEdgeIds.length > 0) {
    const rmSet = new Set(ops.removeEdgeIds);
    next.edges = next.edges.filter(e => !rmSet.has(e.id));
  }

  // 10. Optional deterministic layout pass (groups or tidy)
  const layoutMode =
    ops.layout ||
    (addedGroupIds.length > 0 && doc.cards.length === 0 ? 'groups' : 'none');

  if (layoutMode === 'groups' && next.groups.length > 0) {
    const groupedIds = new Set<string>();
    const clusters = next.groups.map(g => {
      for (const id of g.cardIds) groupedIds.add(id);
      return { label: g.label, cardIds: g.cardIds };
    });
    const ungrouped = next.cards.filter(c => !groupedIds.has(c.id));
    if (ungrouped.length > 0) {
      clusters.push({ label: 'Ungrouped', cardIds: ungrouped.map(c => c.id) });
    }
    const positions = computeThemeLayout(clusters, next.cards);
    for (const c of next.cards) {
      const p = positions.get(c.id);
      if (p) {
        c.x = Math.round(p.x);
        c.y = Math.round(p.y);
      }
    }
  } else if (layoutMode === 'tidy' && next.cards.length > 0) {
    const positions = computeTidyLayout(next.cards);
    for (const c of next.cards) {
      const p = positions.get(c.id);
      if (p) {
        c.x = Math.round(p.x);
        c.y = Math.round(p.y);
      }
    }
  }

  // 11. Optional 2D Quadrant Saved View
  if (ops.addQuadrantView && next.cards.length >= 2) {
    const qv = ops.addQuadrantView;
    ensureCanvasViews(next);
    const resolvedScores = qv.scores
      .map(s => ({ cardId: resolveId(s.cardId), x: s.x, y: s.y }))
      .filter(s => validCardIds.has(s.cardId));
    const { positions, quadrant } = computeQuadrantLayout(
      resolvedScores,
      { xLow: qv.xLow, xHigh: qv.xHigh, yLow: qv.yLow, yHigh: qv.yHigh },
      next.cards
    );
    const posRecord: Record<string, { x: number; y: number }> = {};
    for (const c of next.cards) {
      const p = positions.get(c.id);
      posRecord[c.id] = p ? { x: Math.round(p.x), y: Math.round(p.y) } : { x: c.x, y: c.y };
    }
    const newView: CanvasView = {
      id: generateId('view'),
      name: (qv.name || `${qv.xHigh} × ${qv.yHigh}`).trim().slice(0, 60),
      kind: 'quadrant',
      positions: posRecord,
      quadrant,
      axis: null,
    };
    next.views = [...(next.views || []), newView];
    if (qv.activate) {
      next.activeViewId = newView.id;
      for (const c of next.cards) {
        const p = posRecord[c.id];
        if (p) {
          c.x = p.x;
          c.y = p.y;
        }
        c.groupId = null;
      }
      next.groups = [];
    }
  }

  // Keep saved views synchronized if the doc already uses views
  if (next.views && next.views.length > 0 && !ops.addQuadrantView?.activate) {
    syncActiveViewFromCards(next);
  }

  const parts: string[] = [];
  if (ops.setGoal !== undefined) parts.push(next.goal ? 'updated goal' : 'cleared goal');
  if (addedCardIds.length > 0) parts.push(`added ${addedCardIds.length} card(s)`);
  if (updatedCardIds.length > 0) parts.push(`updated ${updatedCardIds.length} card(s)`);
  if (deletedCardIds.length > 0) parts.push(`deleted ${deletedCardIds.length} card(s)`);
  if (addedGroupIds.length > 0) parts.push(`created ${addedGroupIds.length} group(s)`);
  if (addedEdgeIds.length > 0) parts.push(`added ${addedEdgeIds.length} link(s)`);
  if (ops.addQuadrantView) parts.push(`added quadrant view "${ops.addQuadrantView.name}"`);
  if (layoutMode !== 'none') parts.push(`applied ${layoutMode} layout`);

  return {
    doc: next,
    refMap,
    addedCardIds,
    updatedCardIds,
    deletedCardIds,
    addedEdgeIds,
    addedGroupIds,
    warnings,
    summary: parts.length > 0 ? parts.join(', ') : 'no changes',
  };
}

/**
 * Validates Schema v2 invariants and spatial hygiene (overlaps, integer coords, dangling refs).
 */
export function validateCanvas(doc: CanvasDocument): CanvasValidationIssue[] {
  const issues: CanvasValidationIssue[] = [];
  const cardIds = new Set<string>();

  for (const c of doc.cards) {
    if (cardIds.has(c.id)) {
      issues.push({ severity: 'error', code: 'duplicate_card_id', message: `Duplicate card ID: ${c.id}` });
    }
    cardIds.add(c.id);
    if (!Number.isInteger(c.x) || !Number.isInteger(c.y)) {
      issues.push({
        severity: 'warning',
        code: 'non_integer_coords',
        message: `Card ${c.id} has non-integer coordinates (${c.x}, ${c.y})`,
      });
    }
    if (c.attributes?.accent && !VALID_ACCENTS.has(c.attributes.accent)) {
      issues.push({
        severity: 'warning',
        code: 'invalid_accent',
        message: `Card ${c.id} has invalid accent "${c.attributes.accent}"`,
      });
    }
  }

  for (const e of doc.edges) {
    if (!cardIds.has(e.from) || !cardIds.has(e.to)) {
      issues.push({
        severity: 'error',
        code: 'dangling_edge',
        message: `Edge ${e.id} references missing card (${e.from} -> ${e.to})`,
      });
    }
  }

  for (const g of doc.groups) {
    for (const id of g.cardIds) {
      if (!cardIds.has(id)) {
        issues.push({
          severity: 'error',
          code: 'dangling_group_member',
          message: `Group ${g.id} ("${g.label}") references missing card ${id}`,
        });
      }
    }
  }

  // Check pairwise overlaps
  const rects = doc.cards.map(c => ({ id: c.id, r: getLayoutCardRect(c) }));
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i].r;
      const b = rects[j].r;
      if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) {
        issues.push({
          severity: 'warning',
          code: 'card_overlap',
          message: `Cards ${rects[i].id} and ${rects[j].id} overlap spatially (run tidy to resolve)`,
        });
      }
    }
  }

  return issues;
}
