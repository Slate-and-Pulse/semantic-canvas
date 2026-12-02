import { AxisVisualData, Card, Group, QuadrantVisualData } from '../shared/schema';

export type AxisVisual = AxisVisualData;
export type QuadrantVisual = QuadrantVisualData;

export const DEFAULT_CARD_WIDTH = 440;
export const COLLAPSE_ZOOM_THRESHOLD = 0.5;
export const ZOOM_HYSTERESIS_BAND = 0.04;

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function zoomLevel(scale: number): 0 | 1 | 2 {
  if (scale < 0.7) return 0;
  if (scale < 1.5) return 1;
  return 2;
}

/**
 * Hysteresis-stabilized Optical Zoom tier transition:
 * - Abstract (0) <-> Summary (1): enter Summary at >= 0.74, revert to Abstract at <= 0.66
 * - Summary (1) <-> Detail (2): enter Detail at >= 1.54, revert to Summary at <= 1.46
 */
export function nextZoomLevel(scale: number, prev: 0 | 1 | 2): 0 | 1 | 2 {
  const enterSummary = 0.74;
  const leaveSummary = 0.66;
  const enterDetail = 1.54;
  const leaveDetail = 1.46;

  if (prev === 0) {
    if (scale >= enterDetail) return 2;
    if (scale >= enterSummary) return 1;
    return 0;
  }
  if (prev === 1) {
    if (scale <= leaveSummary) return 0;
    if (scale >= enterDetail) return 2;
    return 1;
  }
  // prev === 2
  if (scale <= leaveSummary) return 0;
  if (scale <= leaveDetail) return 1;
  return 2;
}

export function isGroupCollapsed(scale: number): boolean {
  return scale < COLLAPSE_ZOOM_THRESHOLD;
}

/**
 * Hysteresis-stabilized group overview collapse threshold:
 * - Collapse at <= 0.46, expand back at >= 0.54 (±0.04 deadband around 0.50).
 */
export function nextGroupCollapsed(scale: number, prevCollapsed: boolean): boolean {
  if (prevCollapsed) {
    return scale < 0.54;
  }
  return scale <= 0.46;
}

export function estimateCardHeight(card: Pick<Card, 'width' | 'parts'> & { summary?: string }): number {
  const w = card.width || DEFAULT_CARD_WIDTH;
  const cpl = Math.max(14, Math.floor((w - 28) / 8.2));
  const summaryLines = card.summary ? Math.max(1, Math.ceil(Math.min(card.summary.length, 320) / cpl)) : 1;
  const body = card.parts.reduce((sum, part) => {
    const text = String(part.text || '').slice(0, 1200);
    const wrappedLines = text
      .split('\n')
      .reduce((acc, line) => acc + Math.max(1, Math.ceil(line.length / cpl)), 0);
    // Matches CardView autoGrow cap (300px per textarea) + part separator chrome
    return sum + Math.min(300, Math.max(2, wrappedLines) * 23 + 12) + 14;
  }, 0);
  // Header + summary + chips/footer chrome (~150px) + Detail prose body
  return Math.min(540, Math.max(210, 140 + summaryLines * 20 + body));
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Visual bounding rect at the current zoom level (used for flush SVG edge ports & hit testing). */
export function getCardRect(card: Card, measuredHeights?: Map<string, number>): Rect {
  const w = card.width || DEFAULT_CARD_WIDTH;
  const measured = measuredHeights?.get(card.id) || 0;
  return {
    x: card.x,
    y: card.y,
    w,
    h: measured > 0 ? measured : estimateCardHeight(card),
  };
}

/**
 * Collision-safe bounding rect reserving full Detail-zoom height so layouts computed
 * at Abstract or Summary zoom never overlap when the user zooms in to Detail.
 */
export function getLayoutCardRect(card: Card, measuredHeights?: Map<string, number>): Rect {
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
  measuredHeights?: Map<string, number>,
  pad = 36
): boolean {
  return cards.some(other => {
    if (skipIds?.has(other.id)) return false;
    const b = getLayoutCardRect(other, measuredHeights);
    return x < b.x + b.w + pad && x + w + pad > b.x && y < b.y + b.h + pad && y + h + pad > b.y;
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
  for (let ring = 1; ring <= 30; ring += 1) {
    const radius = ring * 115;
    for (let k = 0; k < 16; k += 1) {
      const angle = (k / 16) * Math.PI * 2;
      const nx = Math.round(x + Math.cos(angle) * radius);
      const ny = Math.round(y + Math.sin(angle) * radius);
      if (!overlapsAny(nx, ny, w, h, cards, skipIds, measuredHeights)) {
        return [nx, ny];
      }
    }
  }
  // Guaranteed non-overlapping fallback to the right of all active cards
  const active = cards.filter(c => !skipIds?.has(c.id));
  const maxRight = active.reduce((mx, c) => {
    const r = getLayoutCardRect(c, measuredHeights);
    return Math.max(mx, r.x + r.w);
  }, x);
  return [Math.round(maxRight + 48), Math.round(y)];
}

/**
 * Places a sibling group (e.g., unfolded or stress-tested child cards) as one cohesive
 * vertical column to the right of the parent card, centered vertically on the parent.
 * Guarantees zero overlap with existing cards (falling back to individual free-spot placement
 * if the canvas is too dense for an intact column).
 */
export function computeSiblingColumnLayout(
  parent: Card,
  childHeights: number[],
  childWidth: number,
  existingCards: Card[],
  measuredHeights?: Map<string, number>
): { x: number; y: number }[] {
  const parentRect = getLayoutCardRect(parent, measuredHeights);
  const gapY = 32;
  const gapX = 96;
  const safeHeights = childHeights.map(h => Math.max(210, Math.round(h)));
  const totalH =
    safeHeights.reduce((sum, h) => sum + h, 0) + Math.max(0, safeHeights.length - 1) * gapY;

  const idealX = Math.round(parentRect.x + parentRect.w + gapX);
  const idealY = Math.round(parentRect.y + parentRect.h / 2 - totalH / 2);
  const colStep = childWidth + 48;
  const leftOfParentDx = -(parentRect.w + childWidth + gapX * 2);

  const offsets: [number, number][] = [
    [0, 0],
    [0, 140],
    [0, -140],
    [0, 280],
    [0, -280],
    [colStep, 0],
    [colStep, 160],
    [colStep, -160],
    [0, 440],
    [0, -440],
    [colStep * 2, 0],
    [colStep * 2, 180],
    [colStep * 2, -180],
    [leftOfParentDx, 0],
    [leftOfParentDx, 160],
    [leftOfParentDx, -160],
    [-(parentRect.w + gapX), parentRect.h + 48],
    [-(parentRect.w + gapX), -(totalH + 48)],
    [colStep * 3, 0],
    [colStep * 4, 0],
  ];

  for (const [dx, dy] of offsets) {
    const tx = idealX + dx;
    const ty = idealY + dy;
    if (!overlapsAny(tx, ty, childWidth, totalH, existingCards, undefined, measuredHeights)) {
      let cursorY = ty;
      return safeHeights.map(h => {
        const pos = { x: Math.round(tx), y: Math.round(cursorY) };
        cursorY += h + gapY;
        return pos;
      });
    }
  }

  // Dense canvas fallback: place each sibling cleanly with guaranteed non-overlapping free spots
  const occupied: Card[] = [...existingCards];
  const heightsWithSynthetic = new Map<string, number>(measuredHeights || []);
  const results: { x: number; y: number }[] = [];
  let cursorY = idealY;

  for (let i = 0; i < safeHeights.length; i += 1) {
    const h = safeHeights[i];
    const [fx, fy] = findFreeSpot(
      idealX,
      cursorY,
      childWidth,
      h,
      occupied,
      undefined,
      heightsWithSynthetic
    );
    results.push({ x: fx, y: fy });
    const synthId = `__sib_${i}`;
    heightsWithSynthetic.set(synthId, h);
    occupied.push({ ...parent, id: synthId, x: fx, y: fy, width: childWidth });
    cursorY = fy + h + gapY;
  }

  return results;
}

/**
 * Computes an organic edge-to-edge cubic Bézier SVG path between two card rects,
 * choosing smart side ports (right->left, left->right, bottom->top, top->bottom)
 * instead of harsh center-to-center straight diagonals.
 */
export function computeBezierEdge(
  from: Rect,
  to: Rect
): { path: string; x1: number; y1: number; x2: number; y2: number; mx: number; my: number } {
  const fcx = from.x + from.w / 2;
  const fcy = from.y + from.h / 2;
  const tcx = to.x + to.w / 2;
  const tcy = to.y + to.h / 2;
  const dx = tcx - fcx;
  const dy = tcy - fcy;

  let x1: number;
  let y1: number;
  let x2: number;
  let y2: number;
  let cx1: number;
  let cy1: number;
  let cx2: number;
  let cy2: number;

  if (Math.abs(dx) >= Math.abs(dy) * 0.6) {
    // Horizontal flow (e.g., parent -> right sibling column)
    if (dx >= 0) {
      x1 = from.x + from.w;
      y1 = fcy;
      x2 = to.x;
      y2 = tcy;
    } else {
      x1 = from.x;
      y1 = fcy;
      x2 = to.x + to.w;
      y2 = tcy;
    }
    const bend = Math.max(44, Math.min(180, Math.abs(x2 - x1) * 0.48));
    const dir = x2 >= x1 ? 1 : -1;
    cx1 = x1 + dir * bend;
    cy1 = y1;
    cx2 = x2 - dir * bend;
    cy2 = y2;
  } else {
    // Vertical flow
    if (dy >= 0) {
      x1 = fcx;
      y1 = from.y + from.h;
      x2 = tcx;
      y2 = to.y;
    } else {
      x1 = fcx;
      y1 = from.y;
      x2 = tcx;
      y2 = to.y + to.h;
    }
    const bend = Math.max(44, Math.min(160, Math.abs(y2 - y1) * 0.48));
    const dir = y2 >= y1 ? 1 : -1;
    cx1 = x1;
    cy1 = y1 + dir * bend;
    cx2 = x2;
    cy2 = y2 - dir * bend;
  }

  // Cubic Bézier midpoint at t = 0.5
  const mx = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
  const my = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;

  return {
    path: `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    x1,
    y1,
    x2,
    y2,
    mx,
    my,
  };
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
  measuredHeights?: Map<string, number>,
  extraBounds?: { x0: number; y0: number; x1: number; y1: number } | null,
  extraTopReserve = 0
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
  if (extraBounds) {
    x0 = Math.min(x0, extraBounds.x0);
    y0 = Math.min(y0, extraBounds.y0);
    x1 = Math.max(x1, extraBounds.x1);
    y1 = Math.max(y1, extraBounds.y1);
  }
  const topReserve = 78 + extraTopReserve;
  const bottomReserve = 56;
  const usableH = Math.max(220, viewportH - topReserve - bottomReserve);
  const S = clamp(
    Math.min(
      viewportW / Math.max(100, x1 - x0 + 120),
      usableH / Math.max(100, y1 - y0 + 140)
    ),
    0.15,
    1.15
  );
  const PX = viewportW / 2 - ((x0 + x1) / 2) * S;
  const PY = topReserve + usableH / 2 - ((y0 + y1) / 2) * S;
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
        positions.set(c.id, { x: Math.round(x0 + colIdx * (w + 42)), y: Math.round(y) });
        rowH = Math.max(rowH, getLayoutCardRect(c, measuredHeights).h);
      });
      y += Math.max(rowH, 220) + 48;
    }
    x0 += cols * (maxColW + 42) + 136;
  }

  return positions;
}

export type { AxisVisualData, QuadrantVisualData };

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

  const width = Math.max(1280, ordered.length * Math.round(DEFAULT_CARD_WIDTH * 0.9));
  const placed: Rect[] = [];
  const positions = new Map<string, { x: number; y: number }>();

  for (const item of ordered) {
    const r = getLayoutCardRect(item.card, measuredHeights);
    const x = Math.round(item.value * width);
    let y = 0;
    for (let guard = 0; guard < 60; guard += 1) {
      const hit = placed.find(
        p => x < p.x + p.w + 32 && x + r.w + 32 > p.x && y < p.y + p.h + 36 && y + r.h + 36 > p.y
      );
      if (!hit) break;
      y = Math.round(hit.y + hit.h + 36);
    }
    placed.push({ x, y, w: r.w, h: r.h });
    positions.set(item.card.id, { x, y });
  }

  return {
    positions,
    axis: { x0: 0, x1: width + DEFAULT_CARD_WIDTH, y: -64, low, high },
  };
}

/**
 * Expands an existing 2D quadrant frame smoothly if cards were dragged outside its bounds
 * while keeping the user's original midX/midY crosshair stable.
 */
export function expandQuadrantBounds(
  quadrant: QuadrantVisual,
  cards: Card[],
  measuredHeights?: Map<string, number>
): QuadrantVisual {
  let x0 = quadrant.x0;
  let x1 = quadrant.x1;
  let y0 = quadrant.y0;
  let y1 = quadrant.y1;
  for (const c of cards) {
    const r = getCardRect(c, measuredHeights);
    x0 = Math.min(x0, Math.round(r.x - 56));
    y0 = Math.min(y0, Math.round(r.y - 56));
    x1 = Math.max(x1, Math.round(r.x + r.w + 56));
    y1 = Math.max(y1, Math.round(r.y + r.h + 56));
  }
  if (x0 === quadrant.x0 && x1 === quadrant.x1 && y0 === quadrant.y0 && y1 === quadrant.y1) {
    return quadrant;
  }
  return { ...quadrant, x0, x1, y0, y1 };
}

export function computeQuadrantLayout(
  scores: { cardId: string; x: number; y: number }[],
  labels: { xLow: string; xHigh: string; yLow: string; yHigh: string },
  cards: Card[],
  measuredHeights?: Map<string, number>
): { positions: Map<string, { x: number; y: number }>; quadrant: QuadrantVisual } {
  const scoreMap = new Map(scores.map(s => [s.cardId, s]));
  const ordered = cards.map(card => {
    const s = scoreMap.get(card.id);
    return {
      card,
      sx: s ? clamp(s.x, 0, 1) : 0.5,
      sy: s ? clamp(s.y, 0, 1) : 0.5,
    };
  });

  const planeW = clamp(Math.max(1480, ordered.length * 270), 1480, 3400);
  const planeH = clamp(Math.max(920, ordered.length * 175), 920, 2400);
  const midX = Math.round(planeW / 2 + DEFAULT_CARD_WIDTH / 2);
  const midY = Math.round(planeH / 2 + 120);

  const placed: Rect[] = [];
  const positions = new Map<string, { x: number; y: number }>();

  const hitsPlaced = (x: number, y: number, w: number, h: number) =>
    placed.some(
      p => x < p.x + p.w + 34 && x + w + 34 > p.x && y < p.y + p.h + 34 && y + h + 34 > p.y
    );

  let minX = 0;
  let minY = 0;
  let maxX = planeW + DEFAULT_CARD_WIDTH;
  let maxY = planeH + 240;

  for (const item of ordered) {
    const r = getLayoutCardRect(item.card, measuredHeights);
    const idealX = Math.round(item.sx * planeW);
    const idealY = Math.round((1 - item.sy) * planeH);
    let chosenX = idealX;
    let chosenY = idealY;

    if (hitsPlaced(idealX, idealY, r.w, r.h)) {
      let found = false;
      for (let ring = 1; ring <= 28 && !found; ring += 1) {
        const radius = ring * 76;
        for (let k = 0; k < 16; k += 1) {
          const angle = (k / 16) * Math.PI * 2;
          const tx = Math.round(idealX + Math.cos(angle) * radius);
          const ty = Math.round(idealY + Math.sin(angle) * radius);
          if (!hitsPlaced(tx, ty, r.w, r.h)) {
            chosenX = tx;
            chosenY = ty;
            found = true;
            break;
          }
        }
      }
      if (!found) {
        chosenX = Math.round(maxX + 48);
        chosenY = idealY;
      }
    }

    placed.push({ x: chosenX, y: chosenY, w: r.w, h: r.h });
    positions.set(item.card.id, { x: chosenX, y: chosenY });
    minX = Math.min(minX, chosenX);
    minY = Math.min(minY, chosenY);
    maxX = Math.max(maxX, chosenX + r.w);
    maxY = Math.max(maxY, chosenY + r.h);
  }

  return {
    positions,
    quadrant: {
      x0: Math.round(minX - 64),
      x1: Math.round(maxX + 64),
      y0: Math.round(minY - 64),
      y1: Math.round(maxY + 64),
      midX,
      midY,
      xLow: labels.xLow,
      xHigh: labels.xHigh,
      yLow: labels.yLow,
      yHigh: labels.yHigh,
    },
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
    const r = getLayoutCardRect(c, measuredHeights);
    const [fx, fy] = findFreeSpot(c.x, c.y, r.w, r.h, placedCards, undefined, measuredHeights);
    positions.set(c.id, { x: fx, y: fy });
    placedCards.push({ ...c, x: fx, y: fy });
  }
  return positions;
}

/**
 * Non-destructive visual de-overlap resolver: when cards expand on zoom-in (e.g. Detail tier)
 * or open inline drawers and their actual rendered bounds collide, gently shifts overlapping
 * cards apart for rendering without mutating persisted `.semcanvas` coordinates.
 * Returns the original `cards` reference with zero allocations when no overlaps exist.
 */
export function resolveVisualOverlaps(
  cards: Card[],
  hiddenIds: Set<string>,
  measuredHeights?: Map<string, number>,
  skipIds?: Set<string>,
  pad = 22
): Card[] {
  if (cards.length < 2) return cards;

  const activeIndices: number[] = [];
  const rects: Rect[] = [];
  for (let i = 0; i < cards.length; i += 1) {
    const c = cards[i];
    if (hiddenIds.has(c.id) || skipIds?.has(c.id)) continue;
    activeIndices.push(i);
    rects.push(getCardRect(c, measuredHeights));
  }
  if (activeIndices.length < 2) return cards;

  // Fast path: check if any two visible cards actually collide (ignoring micro-touches < 2px)
  let hasCollision = false;
  for (let i = 0; i < rects.length && !hasCollision; i += 1) {
    const a = rects[i];
    for (let j = i + 1; j < rects.length; j += 1) {
      const b = rects[j];
      if (a.x < b.x + b.w - 2 && a.x + a.w > b.x + 2 && a.y < b.y + b.h - 2 && a.y + a.h > b.y + 2) {
        hasCollision = true;
        break;
      }
    }
  }
  if (!hasCollision) return cards;

  // Sort active items stably top-to-bottom, left-to-right so top/left anchors stay steady
  const order = activeIndices
    .map((origIdx, k) => ({
      origIdx,
      card: cards[origIdx],
      x: rects[k].x,
      y: rects[k].y,
      w: rects[k].w,
      h: rects[k].h,
    }))
    .sort((a, b) => a.y - b.y || a.x - b.x || a.card.id.localeCompare(b.card.id));

  for (let pass = 0; pass < 6; pass += 1) {
    let moved = false;
    for (let i = 0; i < order.length; i += 1) {
      const a = order[i];
      for (let j = i + 1; j < order.length; j += 1) {
        const b = order[j];
        const ox = Math.min(a.x + a.w + pad, b.x + b.w + pad) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.h + pad, b.y + b.h + pad) - Math.max(a.y, b.y);
        if (ox > 0 && oy > 0) {
          // Prefer pushing downward when cards are vertically stacked (typical Detail zoom expansion)
          const sameColumn = Math.abs(a.x - b.x) < Math.min(a.w, b.w) * 0.65;
          if (sameColumn || oy <= ox * 1.25) {
            b.y = Math.round(a.y + a.h + pad);
          } else {
            b.x = Math.round(a.x + a.w + pad);
          }
          moved = true;
        }
      }
    }
    if (!moved) break;
  }

  const out = [...cards];
  for (const item of order) {
    if (item.x !== item.card.x || item.y !== item.card.y) {
      out[item.origIdx] = { ...item.card, x: item.x, y: item.y };
    }
  }
  return out;
}

/**
 * Non-destructively tightens oversized vertical gaps between stacked cards when zoomed out
 * to the Abstract tier (where cards shrink to compact title pills). Preserves horizontal
 * column alignment, respects inter-group header clearance so adjacent groups never collide,
 * leaves intentionally distant clusters separate, and never mutates persisted card coordinates.
 */
export function compactAbstractVerticalGaps(
  cards: Card[],
  hiddenIds: Set<string>,
  measuredHeights?: Map<string, number>,
  skipIds?: Set<string>,
  targetGap = 28,
  maxCompactableGap = 440,
  interGroupGap = 0
): Card[] {
  if (cards.length < 2) return cards;

  const items: Array<{
    origIdx: number;
    card: Card;
    x: number;
    origY: number;
    y: number;
    w: number;
    h: number;
  }> = [];

  for (let i = 0; i < cards.length; i += 1) {
    const c = cards[i];
    if (hiddenIds.has(c.id) || skipIds?.has(c.id)) continue;
    const r = getCardRect(c, measuredHeights);
    items.push({
      origIdx: i,
      card: c,
      x: r.x,
      origY: r.y,
      y: r.y,
      w: r.w,
      h: r.h,
    });
  }
  if (items.length < 2) return cards;

  items.sort((a, b) => a.origY - b.origY || a.x - b.x || a.card.id.localeCompare(b.card.id));

  let changed = false;
  for (let i = 1; i < items.length; i += 1) {
    const cur = items[i];
    let blockingBottom = -Infinity;
    let requiredGap = targetGap;
    let nearestOrigGap = Infinity;
    let sharesContainer = false;

    for (let j = 0; j < i; j += 1) {
      const prev = items[j];
      const horizOverlap = prev.x < cur.x + cur.w + 16 && prev.x + prev.w + 16 > cur.x;
      if (!horizOverlap) continue;
      const origGap = cur.origY - (prev.origY + prev.h);
      if (origGap < 0) continue;
      const sameGroup = Boolean(cur.card.groupId && cur.card.groupId === prev.card.groupId);
      const sameTray = Boolean(
        !cur.card.groupId &&
          !prev.card.groupId &&
          cur.card.unfoldMeta?.parentCardId &&
          cur.card.unfoldMeta.parentCardId === prev.card.unfoldMeta?.parentCardId
      );
      const crossesGroupBoundary =
        interGroupGap > 0 && Boolean(cur.card.groupId || prev.card.groupId) && !sameGroup;
      const pairGap = crossesGroupBoundary ? Math.max(targetGap, interGroupGap) : targetGap;
      const placedBottom = prev.y + prev.h + pairGap;
      if (placedBottom > blockingBottom) {
        blockingBottom = placedBottom;
        requiredGap = pairGap;
      }
      if (origGap < nearestOrigGap) {
        nearestOrigGap = origGap;
        sharesContainer = sameGroup || sameTray;
      }
    }

    if (
      blockingBottom > -Infinity &&
      nearestOrigGap > requiredGap &&
      (sharesContainer || nearestOrigGap <= Math.max(maxCompactableGap, requiredGap + 180))
    ) {
      const nextY = Math.round(blockingBottom);
      if (nextY < cur.y) {
        cur.y = nextY;
        changed = true;
      }
    }
  }

  if (!changed) return cards;

  const out = [...cards];
  for (const item of items) {
    if (item.y !== item.card.y) {
      out[item.origIdx] = { ...item.card, y: item.y };
    }
  }
  return out;
}

/**
 * Non-destructively separates overlapping group containers (including their top header bars)
 * from each other and from ungrouped cards at any expanded zoom tier (Abstract, Summary, Detail).
 * Moves each group's member cards together so cluster cohesion stays intact.
 */
export function resolveGroupBoxOverlaps(
  cards: Card[],
  groups: Group[],
  hiddenIds: Set<string>,
  measuredHeights?: Map<string, number>,
  skipIds?: Set<string>,
  scale = 1,
  pad = 26
): Card[] {
  if (groups.length === 0 || cards.length < 2) return cards;

  const pillScale = clamp(1 / Math.max(scale, 0.2), 0.85, 1.8);
  const headerClearance = Math.ceil(40 * pillScale);
  const groupPad = 24;

  const cardIdxById = new Map<string, number>();
  cards.forEach((c, idx) => cardIdxById.set(c.id, idx));

  const assignedCardIds = new Set<string>();

  interface SpatialCluster {
    id: string;
    cardIndices: number[];
    x: number;
    y: number;
    w: number;
    h: number;
    dx: number;
    dy: number;
  }

  const clusters: SpatialCluster[] = [];

  for (const g of groups) {
    const memberIndices: number[] = [];
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const cid of g.cardIds) {
      if (hiddenIds.has(cid) || skipIds?.has(cid)) continue;
      const idx = cardIdxById.get(cid);
      if (idx === undefined) continue;
      assignedCardIds.add(cid);
      memberIndices.push(idx);
      const r = getCardRect(cards[idx], measuredHeights);
      x0 = Math.min(x0, r.x);
      y0 = Math.min(y0, r.y);
      x1 = Math.max(x1, r.x + r.w);
      y1 = Math.max(y1, r.y + r.h);
    }
    if (memberIndices.length === 0) continue;
    const bx = x0 - groupPad;
    const by = y0 - groupPad - headerClearance;
    clusters.push({
      id: `g:${g.id}`,
      cardIndices: memberIndices,
      x: bx,
      y: by,
      w: x1 - x0 + groupPad * 2,
      h: y1 - y0 + groupPad * 2 + headerClearance,
      dx: 0,
      dy: 0,
    });
  }

  for (let i = 0; i < cards.length; i += 1) {
    const c = cards[i];
    if (hiddenIds.has(c.id) || skipIds?.has(c.id) || assignedCardIds.has(c.id)) continue;
    const r = getCardRect(c, measuredHeights);
    clusters.push({
      id: `c:${c.id}`,
      cardIndices: [i],
      x: r.x,
      y: r.y,
      w: r.w,
      h: r.h,
      dx: 0,
      dy: 0,
    });
  }

  if (clusters.length < 2) return cards;

  // Fast path: check if any two clusters actually overlap
  let hasCollision = false;
  for (let i = 0; i < clusters.length && !hasCollision; i += 1) {
    const a = clusters[i];
    for (let j = i + 1; j < clusters.length; j += 1) {
      const b = clusters[j];
      if (a.x < b.x + b.w - 2 && a.x + a.w > b.x + 2 && a.y < b.y + b.h - 2 && a.y + a.h > b.y + 2) {
        hasCollision = true;
        break;
      }
    }
  }
  if (!hasCollision) return cards;

  clusters.sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));

  for (let pass = 0; pass < 8; pass += 1) {
    let moved = false;
    for (let i = 0; i < clusters.length; i += 1) {
      const a = clusters[i];
      for (let j = i + 1; j < clusters.length; j += 1) {
        const b = clusters[j];
        const ox = Math.min(a.x + a.w + pad, b.x + b.w + pad) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.h + pad, b.y + b.h + pad) - Math.max(a.y, b.y);
        if (ox > 0 && oy > 0) {
          const sameColumn = Math.abs(a.x - b.x) < Math.min(a.w, b.w) * 0.55;
          if (sameColumn || oy <= ox * 1.15) {
            const shiftY = Math.round(a.y + a.h + pad - b.y);
            b.y += shiftY;
            b.dy += shiftY;
          } else {
            const shiftX = Math.round(a.x + a.w + pad - b.x);
            b.x += shiftX;
            b.dx += shiftX;
          }
          moved = true;
        }
      }
    }
    if (!moved) break;
  }

  let anyMoved = false;
  for (const cl of clusters) {
    if (cl.dx !== 0 || cl.dy !== 0) {
      anyMoved = true;
      break;
    }
  }
  if (!anyMoved) return cards;

  const out = [...cards];
  for (const cl of clusters) {
    if (cl.dx === 0 && cl.dy === 0) continue;
    for (const idx of cl.cardIndices) {
      const c = out[idx];
      out[idx] = { ...c, x: Math.round(c.x + cl.dx), y: Math.round(c.y + cl.dy) };
    }
  }
  return out;
}

export function computeCollapsedGroupScale(scale: number): number {
  return clamp(0.75 / Math.max(scale, 0.15), 1, 2.35);
}

/**
 * Computes overlap-free world-space centers and scale for collapsed `.gn` group nodes
 * at zoomed-out scales (`< 0.50`, including mobile Fit), ensuring collapsed group cards
 * never collide with each other or with visible ungrouped cards.
 */
export function resolveCollapsedNodesLayout(
  groups: Group[],
  cards: Card[],
  hiddenIds: Set<string>,
  scale: number,
  measuredHeights?: Map<string, number>
): Map<string, { cx: number; cy: number; scale: number }> {
  const result = new Map<string, { cx: number; cy: number; scale: number }>();
  if (groups.length === 0) return result;

  const gnScale = computeCollapsedGroupScale(scale);
  const gnBaseW = 220;

  interface GnItem {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }

  const gnItems: GnItem[] = [];
  const groupedCardIds = new Set<string>();
  for (const g of groups) {
    const bbox = computeGroupBBox(g, cards, measuredHeights);
    if (!bbox) continue;
    for (const m of bbox.members) groupedCardIds.add(m.id);
    const overviewLines = g.overview ? Math.ceil(g.overview.length / 26) : 0;
    const baseH = 92 + overviewLines * 18 + (bbox.members.length >= 2 ? 36 : 0);
    const w = gnBaseW * gnScale;
    const h = baseH * gnScale;
    const cx = (bbox.x0 + bbox.x1) / 2;
    const cy = (bbox.y0 + bbox.y1) / 2;
    gnItems.push({ id: g.id, x: cx - w / 2, y: cy - h / 2, w, h });
  }

  const obstacles: Rect[] = [];
  for (const c of cards) {
    if (hiddenIds.has(c.id) || groupedCardIds.has(c.id)) continue;
    obstacles.push(getCardRect(c, measuredHeights));
  }

  const pad = Math.round(24 * gnScale);

  // Separate collapsed group nodes from each other and from visible ungrouped cards
  for (let pass = 0; pass < 12; pass += 1) {
    let moved = false;

    // 1. Group-vs-Group separation (symmetric push so clusters stay balanced)
    for (let i = 0; i < gnItems.length; i += 1) {
      const a = gnItems[i];
      for (let j = i + 1; j < gnItems.length; j += 1) {
        const b = gnItems[j];
        const ox = Math.min(a.x + a.w + pad, b.x + b.w + pad) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.h + pad, b.y + b.h + pad) - Math.max(a.y, b.y);
        if (ox > 0 && oy > 0) {
          const acx = a.x + a.w / 2;
          const acy = a.y + a.h / 2;
          const bcx = b.x + b.w / 2;
          const bcy = b.y + b.h / 2;
          if (ox <= oy) {
            const half = Math.ceil(ox / 2);
            if (acx <= bcx) {
              a.x -= half;
              b.x += half;
            } else {
              a.x += half;
              b.x -= half;
            }
          } else {
            const half = Math.ceil(oy / 2);
            if (acy <= bcy) {
              a.y -= half;
              b.y += half;
            } else {
              a.y += half;
              b.y -= half;
            }
          }
          moved = true;
        }
      }
    }

    // 2. Group-vs-Ungrouped-Card separation (push group node clear of ungrouped card)
    for (const g of gnItems) {
      for (const obs of obstacles) {
        const ox = Math.min(g.x + g.w + pad, obs.x + obs.w + pad) - Math.max(g.x, obs.x);
        const oy = Math.min(g.y + g.h + pad, obs.y + obs.h + pad) - Math.max(g.y, obs.y);
        if (ox > 0 && oy > 0) {
          const gcx = g.x + g.w / 2;
          const gcy = g.y + g.h / 2;
          const ocx = obs.x + obs.w / 2;
          const ocy = obs.y + obs.h / 2;
          if (ox <= oy) {
            g.x += gcx <= ocx ? -Math.ceil(ox) : Math.ceil(ox);
          } else {
            g.y += gcy <= ocy ? -Math.ceil(oy) : Math.ceil(oy);
          }
          moved = true;
        }
      }
    }

    if (!moved) break;
  }

  for (const item of gnItems) {
    result.set(item.id, {
      cx: Math.round(item.x + item.w / 2),
      cy: Math.round(item.y + item.h / 2),
      scale: gnScale,
    });
  }
  return result;
}
