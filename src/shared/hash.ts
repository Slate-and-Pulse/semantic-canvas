import { Card } from './schema';

/**
 * Fast, deterministic 64-bit FNV-1a content hash returned as a 16-char lowercase hex string.
 * Used for content-addressed caching of summaries, lenses, and scoring artifacts.
 */
export function fnv1a64Hex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x050c5d1f;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch & 0xff;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (ch >>> 8) ^ (ch & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  const a = (h1 >>> 0).toString(16).padStart(8, '0');
  const b = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${a}${b}`;
}

export function cardBodyText(card: Pick<Card, 'parts'>): string {
  return card.parts.map(p => p.text).join('\n\n').trim();
}

export function computeContentHash(body: string, goal?: string, extra?: string): string {
  const normalizedBody = String(body || '').trim();
  const normalizedGoal = String(goal || '').trim();
  const normalizedExtra = String(extra || '').trim();
  return fnv1a64Hex(`${normalizedBody}\u0000${normalizedGoal}\u0000${normalizedExtra}`);
}

export function computeCardContentHash(
  card: Pick<Card, 'parts'>,
  goal?: string,
  extra?: string
): string {
  return computeContentHash(cardBodyText(card), goal, extra);
}
