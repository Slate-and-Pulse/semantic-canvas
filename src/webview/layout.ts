import { Card, Group } from '../shared/schema';

export const DEFAULT_CARD_WIDTH = 250;
export const COLLAPSE_ZOOM_THRESHOLD = 0.5;

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function zoomLevel(scale: number): 0 | 1 | 2 {
  if (scale < 0.7) return 0;
  if (scale < 1.5) return 1;
  return 2;
}

export function isGroupCollapsed(scale: number): boolean {
  return scale < COLLAPSE_ZOOM_THRESHOLD;
}

export function estimateCardHeight(card: Pick<Card, 'width' | 'parts'>): number {
  const w = card.width || DEFAULT_CARD_WIDTH;
  const cpl = Math.max(14, Math.floor(w / 8.4));
  const body = card.parts.reduce(
    (sum, part) => sum + Math.max(2, Math.ceil(part.text.length / cpl)) * 22 + 14,
    0
  );
  return Math.min(900, 150 + body);
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getCardRect(card: Card, measuredHeights?: Map<string, number>): Rect {
  const w = card.width || DEFAULT_CARD_WIDTH;
  const measured = measuredHeights?.get(card.id) || 0;
  return {
    x: card.x,
    y: card.y,
    w,
    h: Math.max(measured, estimateCardHeight(card)),
  };
}

export function overlapsAny(
  x: number,
  y: number,
  w: number,
  h: number,
  cards: Card[],
  skipIds?: Set<string>,
  measuredHeights?: Map<string, number>
): boolean {
  return cards.some(other => {
    if (skipIds?.has(other.id)) return false;
    const b = getCardRect(other, measuredHeights);
    return x < b.x + b.w + 24 && x + w + 24 > b.x && y < b.y + b.h + 24 && y + h + 24 > b.y;
  });
}

export function findFreeSpot(
  x: number,
  y: number,
  w: number,
  h: number,
  cards: Card[],
  skipIds?: Set<string>,
  measuredHeights?: Map<string, number>
): [number, number] {
  if (!overlapsAny(x, y, w, h, cards, skipIds, measuredHeights)) {
    return [Math.round(x), Math.round(y)];
  }
  for (let ring = 1; ring <= 16; ring += 1) {
    const radius = ring * 150;
    for (let k = 0; k < 12; k += 1) {
      const angle = (k / 12) * Math.PI * 2;
      const nx = Math.round(x + Math.cos(angle) * radius);
      const ny = Math.round(y + Math.sin(angle) * radius);
      if (!overlapsAny(nx, ny, w, h, cards, skipIds, measuredHeights)) {
        return [nx, ny];
      }
    }
  }
  return [Math.round(x), Math.round(y)];
}

export function computeGroupBBox(
  group: Group,
  cards: Card[],
  measuredHeights?: Map<string, number>
): { x0: number; y0: number; x1: number; y1: number; members: Card[] } | null {
  const idSet = new Set(group.cardIds);
  const members = cards.filter(c => idSet.has(c.id));
  if (members.length === 0) return null;

  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const c of members) {
    const r = getCardRect(c, measuredHeights);
    x0 = Math.min(x0, r.x);
    y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.w);
    y1 = Math.max(y1, r.y + r.h);
  }
  return { x0, y0, x1, y1, members };
}

export function computeFitViewport(
  cards: Card[],
  viewportW: number,
  viewportH: number,
  measuredHeights?: Map<string, number>
): { S: number; PX: number; PY: number } | null {
  if (cards.length === 0) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const c of cards) {
    const r = getCardRect(c, measuredHeights);
    x0 = Math.min(x0, r.x);
    y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.w);
    y1 = Math.max(y1, r.y + r.h);
  }
  const S = clamp(
    Math.min(viewportW / Math.max(100, x1 - x0 + 90), viewportH / Math.max(100, y1 - y0 + 180)),
    0.15,
    1.2
  );
  const PX = viewportW / 2 - ((x0 + x1) / 2) * S;
  const PY = viewportH / 2 - ((y0 + y1) / 2) * S;
  return { S, PX, PY };
}

export function computeThemeLayout(
  clusters: { label: string; cardIds: string[] }[],
  cards: Card[],
  measuredHeights?: Map<string, number>
): Map<string, { x: number; y: number }> {
  const byId = new Map(cards.map(c => [c.id, c]));
  const positions = new Map<string, { x: number; y: number }>();
  let x0 = 0;

  for (const cluster of clusters) {
    const members = cluster.cardIds.map(id => byId.get(id)).filter((c): c is Card => Boolean(c));
    if (members.length === 0) continue;
    const cols = Math.ceil(Math.sqrt(members.length));
    let y = 0;
    let maxColW = DEFAULT_CARD_WIDTH;
    for (let j = 0; j < members.length; j += cols) {
      const row = members.slice(j, j + cols);
      let rowH = 0;
      row.forEach((c, colIdx) => {
        const w = c.width || DEFAULT_CARD_WIDTH;
        maxColW = Math.max(maxColW, w);
        positions.set(c.id, { x: Math.round(x0 + colIdx * (w + 32)), y: Math.round(y) });
        rowH = Math.max(rowH, getCardRect(c, measuredHeights).h);
      });
      y += rowH + 38;
    }
    x0 += cols * (maxColW + 32) + 120;
  }

  return positions;
}

export interface AxisVisual {
  x0: number;
  x1: number;
  y: number;
  low: string;
  high: string;
}

export function computeAxisLayout(
  scores: { cardId: string; value: number }[],
  low: string,
  high: string,
  cards: Card[],
  measuredHeights?: Map<string, number>
): { positions: Map<string, { x: number; y: number }>; axis: AxisVisual } {
  const byId = new Map(cards.map(c => [c.id, c]));
  const ordered = scores
    .map(s => ({ card: byId.get(s.cardId), value: clamp(s.value, 0, 1) }))
    .filter((x): x is { card: Card; value: number } => Boolean(x.card))
    .sort((a, b) => a.value - b.value);

  const width = Math.max(900, ordered.length * 240);
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  const positions = new Map<string, { x: number; y: number }>();

  for (const item of ordered) {
    const r = getCardRect(item.card, measuredHeights);
    const x = Math.round(item.value * width);
    let y = 0;
    for (let guard = 0; guard < 40; guard += 1) {
      const hit = placed.find(
        p => Math.abs(p.x - x) < r.w + 20 && y < p.y + p.h + 24 && y + r.h + 24 > p.y
      );
      if (!hit) break;
      y = Math.round(hit.y + hit.h + 24);
    }
    placed.push({ x, y, w: r.w, h: r.h });
    positions.set(item.card.id, { x, y });
  }

  return {
    positions,
    axis: { x0: 0, x1: width + DEFAULT_CARD_WIDTH, y: -64, low, high },
  };
}

export function computeTidyLayout(
  cards: Card[],
  measuredHeights?: Map<string, number>
): Map<string, { x: number; y: number }> {
  const ordered = [...cards].sort((a, b) => a.y - b.y || a.x - b.x);
  const placedCards: Card[] = [];
  const positions = new Map<string, { x: number; y: number }>();

  for (const c of ordered) {
    const r = getCardRect(c, measuredHeights);
    const [fx, fy] = findFreeSpot(c.x, c.y, r.w, r.h, placedCards, undefined, measuredHeights);
    positions.set(c.id, { x: fx, y: fy });
    placedCards.push({ ...c, x: fx, y: fy });
  }
  return positions;
}
