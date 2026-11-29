import {
  CanvasDocument,
  Card,
  HistoryEntry,
  HistoryOp,
  cloneDoc,
  generateId,
} from './schema';

export function createHistoryEntry(params: {
  op: HistoryOp;
  targetIds: string[];
  createdIds?: { cards?: string[]; groups?: string[]; edges?: string[] };
  snapshot?: Partial<HistoryEntry['snapshot']>;
}): HistoryEntry {
  return {
    id: generateId('op'),
    timestamp: new Date().toISOString(),
    op: params.op,
    targetIds: [...params.targetIds],
    createdIds: {
      cards: [...(params.createdIds?.cards ?? [])],
      groups: [...(params.createdIds?.groups ?? [])],
      edges: [...(params.createdIds?.edges ?? [])],
    },
    snapshot: {
      replacedCards: structuredClone(params.snapshot?.replacedCards ?? []),
      replacedGroups: structuredClone(params.snapshot?.replacedGroups ?? []),
      replacedEdges: structuredClone(params.snapshot?.replacedEdges ?? []),
      previousPositions: structuredClone(params.snapshot?.previousPositions ?? {}),
      ...(params.snapshot?.previousAttributes
        ? { previousAttributes: structuredClone(params.snapshot.previousAttributes) }
        : {}),
    },
  };
}

export function appendHistory(doc: CanvasDocument, entry: HistoryEntry): CanvasDocument {
  const next = cloneDoc(doc);
  next.history.push(entry);
  return next;
}

export function findLatestHistoryIndexForCard(doc: CanvasDocument, cardId: string): number {
  for (let i = doc.history.length - 1; i >= 0; i -= 1) {
    const entry = doc.history[i];
    if (entry.op === 'layout') continue;
    if (entry.targetIds.includes(cardId) || entry.createdIds.cards.includes(cardId)) {
      return i;
    }
  }
  return -1;
}

export function hasHistoryForCard(doc: CanvasDocument, cardId: string): boolean {
  return findLatestHistoryIndexForCard(doc, cardId) >= 0;
}

const BACK_OP_LABELS: Record<HistoryOp, string> = {
  merge: 'Unmerge',
  bridge: 'Undo bridge',
  lens: 'Undo pull-out',
  distill_group: 'Expand group',
  unfold: 'Undo unfold',
  stress_test: 'Undo stress-test',
  pull_out: 'Undo pull-out',
  import: 'Undo import',
  layout: 'Undo layout',
};

export function getBackLabelForCard(doc: CanvasDocument, cardId: string): string | null {
  const idx = findLatestHistoryIndexForCard(doc, cardId);
  if (idx < 0) return null;
  return BACK_OP_LABELS[doc.history[idx].op] || 'Undo';
}

export function hasLayoutHistory(doc: CanvasDocument): boolean {
  return doc.history.some(e => e.op === 'layout');
}

export interface BackResult {
  doc: CanvasDocument;
  entry: HistoryEntry;
  restoredCardIds: string[];
  removedCardIds: string[];
}

function undoHistoryEntryAt(doc: CanvasDocument, index: number): BackResult {
  const next = cloneDoc(doc);
  const [entry] = next.history.splice(index, 1);

  const createdCardSet = new Set(entry.createdIds.cards);
  const createdGroupSet = new Set(entry.createdIds.groups);
  const createdEdgeSet = new Set(entry.createdIds.edges);

  // Remove created entities
  next.cards = next.cards.filter(c => !createdCardSet.has(c.id));
  next.groups = next.groups
    .filter(g => !createdGroupSet.has(g.id))
    .map(g => ({ ...g, cardIds: g.cardIds.filter(id => !createdCardSet.has(id)) }))
    .filter(g => g.cardIds.length > 0);
  next.edges = next.edges.filter(
    e => !createdEdgeSet.has(e.id) && !createdCardSet.has(e.from) && !createdCardSet.has(e.to)
  );

  // Restore replaced cards (replacing any existing card with the same id)
  const existingCardIds = new Set(next.cards.map(c => c.id));
  const restoredCardIds: string[] = [];
  for (const rc of entry.snapshot.replacedCards) {
    const restored = structuredClone(rc);
    if (existingCardIds.has(restored.id)) {
      next.cards = next.cards.map(c => (c.id === restored.id ? restored : c));
    } else {
      next.cards.push(restored);
      existingCardIds.add(restored.id);
    }
    restoredCardIds.push(restored.id);
  }

  // Restore replaced groups
  const existingGroupIds = new Set(next.groups.map(g => g.id));
  for (const rg of entry.snapshot.replacedGroups) {
    const restored = structuredClone(rg);
    if (existingGroupIds.has(restored.id)) {
      next.groups = next.groups.map(g => (g.id === restored.id ? restored : g));
    } else {
      next.groups.push(restored);
      existingGroupIds.add(restored.id);
    }
  }

  // Restore replaced edges
  const existingEdgeIds = new Set(next.edges.map(e => e.id));
  for (const re of entry.snapshot.replacedEdges) {
    if (!existingEdgeIds.has(re.id)) {
      next.edges.push(structuredClone(re));
      existingEdgeIds.add(re.id);
    }
  }

  return {
    doc: next,
    entry,
    restoredCardIds,
    removedCardIds: [...createdCardSet],
  };
}

/**
 * Per-card Back: finds the latest non-layout HistoryEntry where cardId appears
 * in targetIds or createdIds.cards, removes createdIds, restores snapshots, and removes that entry.
 */
export function applyBack(doc: CanvasDocument, cardId: string): BackResult | null {
  const idx = findLatestHistoryIndexForCard(doc, cardId);
  if (idx < 0) return null;
  return undoHistoryEntryAt(doc, idx);
}

/**
 * Pinch apart (on a merged or distilled card): runs Back for its merge or distill_group entry
 * and offsets restored cards cleanly around the card's current (x, y) coordinates.
 */
export function applyPinchApart(doc: CanvasDocument, cardId: string): BackResult | null {
  const card = doc.cards.find(c => c.id === cardId);
  if (!card) return null;

  let idx = -1;
  for (let i = doc.history.length - 1; i >= 0; i -= 1) {
    const e = doc.history[i];
    if (
      (e.op === 'merge' || e.op === 'distill_group') &&
      (e.targetIds.includes(cardId) || e.createdIds.cards.includes(cardId))
    ) {
      idx = i;
      break;
    }
  }
  if (idx < 0) return null;

  const result = undoHistoryEntryAt(doc, idx);
  const restored = result.restoredCardIds
    .map(id => result.doc.cards.find(c => c.id === id))
    .filter((c): c is Card => Boolean(c));

  if (restored.length > 1) {
    const cols = Math.ceil(Math.sqrt(restored.length));
    const maxW = restored.reduce((m, rc) => Math.max(m, rc.width || 440), 280);
    const spacingX = maxW + 48;
    const spacingY = 230;
    const totalW = (Math.min(restored.length, cols) - 1) * spacingX;
    const rows = Math.ceil(restored.length / cols);
    const totalH = (rows - 1) * spacingY;
    restored.forEach((rc, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      rc.x = Math.round(card.x - totalW / 2 + col * spacingX);
      rc.y = Math.round(card.y - totalH / 2 + row * spacingY);
    });
  }

  return result;
}

/**
 * Originals (on a merged or distilled card): recursively replays Back across
 * all ancestor merge and distill_group entries until only original leaf cards remain.
 */
export function applyOriginals(doc: CanvasDocument, cardId: string): {
  doc: CanvasDocument;
  leafCardIds: string[];
  stepsUndone: number;
} {
  let currentDoc = doc;
  let frontier = [cardId];
  let stepsUndone = 0;

  for (let depth = 0; depth < 16; depth += 1) {
    let moved = false;
    const nextFrontier: string[] = [];

    for (const id of frontier) {
      let mergeIdx = -1;
      for (let i = currentDoc.history.length - 1; i >= 0; i -= 1) {
        const e = currentDoc.history[i];
        if (
          (e.op === 'merge' || e.op === 'distill_group') &&
          (e.targetIds.includes(id) || e.createdIds.cards.includes(id))
        ) {
          mergeIdx = i;
          break;
        }
      }

      if (mergeIdx >= 0) {
        const res = undoHistoryEntryAt(currentDoc, mergeIdx);
        currentDoc = res.doc;
        nextFrontier.push(...res.restoredCardIds);
        moved = true;
        stepsUndone += 1;
      } else {
        nextFrontier.push(id);
      }
    }

    frontier = nextFrontier;
    if (!moved) break;
  }

  return { doc: currentDoc, leafCardIds: frontier, stepsUndone };
}

/**
 * Undo arrangement: finds the latest op: 'layout' entry and restores previousPositions,
 * prior groups, and prior card attributes without duplicating card text.
 */
export function applyUndoArrangement(doc: CanvasDocument): CanvasDocument | null {
  let idx = -1;
  for (let i = doc.history.length - 1; i >= 0; i -= 1) {
    if (doc.history[i].op === 'layout') {
      idx = i;
      break;
    }
  }
  if (idx < 0) return null;

  const next = cloneDoc(doc);
  const [entry] = next.history.splice(idx, 1);

  for (const card of next.cards) {
    const pos = entry.snapshot.previousPositions[card.id];
    if (pos) {
      card.x = Math.round(pos.x);
      card.y = Math.round(pos.y);
    }
    if (entry.snapshot.previousAttributes && card.id in entry.snapshot.previousAttributes) {
      const prevAttr = entry.snapshot.previousAttributes[card.id];
      if (prevAttr) {
        card.attributes = structuredClone(prevAttr);
      } else {
        delete card.attributes;
      }
    }
  }

  if (entry.createdIds.groups.length > 0 || entry.snapshot.replacedGroups.length > 0) {
    const createdGroupSet = new Set(entry.createdIds.groups);
    next.groups = next.groups.filter(g => !createdGroupSet.has(g.id));
    for (const rg of entry.snapshot.replacedGroups) {
      if (!next.groups.some(g => g.id === rg.id)) {
        next.groups.push(structuredClone(rg));
      }
    }
    const cardToGroup = new Map<string, string>();
    for (const g of next.groups) {
      for (const cid of g.cardIds) cardToGroup.set(cid, g.id);
    }
    for (const card of next.cards) {
      card.groupId = cardToGroup.get(card.id) ?? null;
    }
  }

  return next;
}
