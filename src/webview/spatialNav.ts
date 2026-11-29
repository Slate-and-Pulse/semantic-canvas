import { Card } from '../shared/schema';
import { getCardRect } from './layout';

export type NavDirection = 'up' | 'down' | 'left' | 'right';

/**
 * Finds the nearest visible card in the requested cardinal direction within a ±halfAngleDeg
 * directional cone (default ±45° / 90° total cone), preferring cards closer and better aligned
 * along the axis of movement.
 */
export function findDirectionalNeighbor(
  currentId: string,
  direction: NavDirection,
  cards: Card[],
  hiddenIds?: Set<string>,
  measuredHeights?: Map<string, number>,
  halfAngleDeg = 45
): string | null {
  const current = cards.find(c => c.id === currentId);
  if (!current) return null;

  const cr = getCardRect(current, measuredHeights);
  const cx = cr.x + cr.w / 2;
  const cy = cr.y + cr.h / 2;

  const dirVec: Record<NavDirection, [number, number]> = {
    right: [1, 0],
    left: [-1, 0],
    down: [0, 1],
    up: [0, -1],
  };
  const [ux, uy] = dirVec[direction];
  const maxAngleRad = (halfAngleDeg * Math.PI) / 180;
  const minCos = Math.cos(maxAngleRad);

  let bestId: string | null = null;
  let bestScore = Infinity;

  for (const cand of cards) {
    if (cand.id === currentId || hiddenIds?.has(cand.id)) continue;
    const r = getCardRect(cand, measuredHeights);
    const dx = r.x + r.w / 2 - cx;
    const dy = r.y + r.h / 2 - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) continue;

    const cosAngle = (dx * ux + dy * uy) / dist;
    if (cosAngle < minCos) continue;

    const angle = Math.acos(Math.max(-1, Math.min(1, cosAngle)));
    const score = dist * (1 + 0.35 * (angle / Math.max(0.01, maxAngleRad)));
    if (score < bestScore) {
      bestScore = score;
      bestId = cand.id;
    }
  }

  return bestId;
}
