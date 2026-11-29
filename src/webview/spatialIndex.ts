import { Card } from '../shared/schema';
import { WorldBounds } from './camera';
import { Rect, getCardRect } from './layout';

/**
 * Lightweight 2D fixed-cell spatial grid hash for O(visible) viewport culling,
 * marquee selection, and full-canvas drag hit-testing with zero dependencies.
 */
export class SpatialGridIndex {
  private readonly cellSize: number;
  private cells = new Map<string, string[]>();
  private rects = new Map<string, Rect>();

  constructor(cellSize = 512) {
    this.cellSize = cellSize;
  }

  rebuild(cards: Card[], measuredHeights?: Map<string, number>): void {
    this.cells.clear();
    this.rects.clear();
    const cs = this.cellSize;
    for (const card of cards) {
      const r = getCardRect(card, measuredHeights);
      this.rects.set(card.id, r);
      const cx0 = Math.floor(r.x / cs);
      const cy0 = Math.floor(r.y / cs);
      const cx1 = Math.floor((r.x + r.w) / cs);
      const cy1 = Math.floor((r.y + r.h) / cs);
      for (let cx = cx0; cx <= cx1; cx += 1) {
        for (let cy = cy0; cy <= cy1; cy += 1) {
          const key = `${cx}:${cy}`;
          let bucket = this.cells.get(key);
          if (!bucket) {
            bucket = [];
            this.cells.set(key, bucket);
          }
          bucket.push(card.id);
        }
      }
    }
  }

  getRect(cardId: string): Rect | undefined {
    return this.rects.get(cardId);
  }

  queryRect(x0: number, y0: number, x1: number, y1: number, overscan = 0): Set<string> {
    const minX = Math.min(x0, x1) - overscan;
    const maxX = Math.max(x0, x1) + overscan;
    const minY = Math.min(y0, y1) - overscan;
    const maxY = Math.max(y0, y1) + overscan;
    const cs = this.cellSize;
    const cx0 = Math.floor(minX / cs);
    const cy0 = Math.floor(minY / cs);
    const cx1 = Math.floor(maxX / cs);
    const cy1 = Math.floor(maxY / cs);

    const hits = new Set<string>();
    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cy = cy0; cy <= cy1; cy += 1) {
        const bucket = this.cells.get(`${cx}:${cy}`);
        if (!bucket) continue;
        for (const id of bucket) {
          if (hits.has(id)) continue;
          const r = this.rects.get(id);
          if (!r) continue;
          if (r.x + r.w >= minX && r.x <= maxX && r.y + r.h >= minY && r.y <= maxY) {
            hits.add(id);
          }
        }
      }
    }
    return hits;
  }

  queryViewport(bounds: WorldBounds, overscan = 250): Set<string> {
    return this.queryRect(bounds.x0, bounds.y0, bounds.x1, bounds.y1, overscan);
  }

  hitTestPoint(wx: number, wy: number, skipIds?: Set<string>): string | null {
    const cs = this.cellSize;
    const key = `${Math.floor(wx / cs)}:${Math.floor(wy / cs)}`;
    const bucket = this.cells.get(key);
    if (!bucket) return null;
    for (const id of bucket) {
      if (skipIds?.has(id)) continue;
      const r = this.rects.get(id);
      if (r && wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.y + r.h) {
        return id;
      }
    }
    return null;
  }
}

export function rectIntersectsBounds(r: Rect, b: WorldBounds, overscan = 250): boolean {
  return (
    r.x + r.w >= b.x0 - overscan &&
    r.x <= b.x1 + overscan &&
    r.y + r.h >= b.y0 - overscan &&
    r.y <= b.y1 + overscan
  );
}

/**
 * Returns true if either endpoint rect intersects the overscan bounds OR the bounding box
 * spanned by both endpoints crosses through the viewport rectangle (so long links crossing
 * the screen remain visible).
 */
export function edgeIntersectsViewport(
  from: Rect,
  to: Rect,
  bounds: WorldBounds,
  overscan = 250
): boolean {
  if (rectIntersectsBounds(from, bounds, overscan) || rectIntersectsBounds(to, bounds, overscan)) {
    return true;
  }
  const ex0 = Math.min(from.x, to.x);
  const ey0 = Math.min(from.y, to.y);
  const ex1 = Math.max(from.x + from.w, to.x + to.w);
  const ey1 = Math.max(from.y + from.h, to.y + to.h);
  return (
    ex1 >= bounds.x0 - overscan &&
    ex0 <= bounds.x1 + overscan &&
    ey1 >= bounds.y0 - overscan &&
    ey0 <= bounds.y1 + overscan
  );
}
