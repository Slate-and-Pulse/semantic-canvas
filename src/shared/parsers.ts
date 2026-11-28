import { CardPart, SEMANTIC_ACCENTS, SemanticAccent, SentenceAttribution } from './schema';

const STOP_WORDS = new Set(
  'the and for with are was were its this that from not but they their them than then can has have had will more most into per when which who how why what also very been being would could should about over under only some such these those there here your you our out all any each other while after before because between'.split(
    ' '
  )
);

export function splitSentences(text: string): string[] {
  return (text.match(/[^.!?]+[.!?]*/g) || []).map(s => s.trim()).filter(Boolean);
}

export function localFallbackAbstract(parts: CardPart[]): {
  title: string;
  summary: string;
  themes: string[];
} {
  const counts: Record<string, number> = {};
  const inParts: Record<string, Set<string>> = {};
  for (const p of parts) {
    const words = p.text.toLowerCase().match(/[a-zà-ÿ]{4,}/g) || [];
    for (const w of words) {
      if (STOP_WORDS.has(w)) continue;
      counts[w] = (counts[w] || 0) + 1;
      if (!inParts[w]) inParts[w] = new Set();
      inParts[w].add(p.id);
    }
  }
  const ranked = Object.keys(counts)
    .map(w => ({ w, shared: inParts[w].size > 1, score: counts[w] * inParts[w].size }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const rawTitle = ranked
    .slice(0, 2)
    .map(x => x.w)
    .join(' ');
  const title = rawTitle ? rawTitle[0].toUpperCase() + rawTitle.slice(1) : 'Note';
  const summary =
    parts
      .map(p => splitSentences(p.text)[0] || p.text.slice(0, 120))
      .filter(Boolean)
      .join(' ')
      .slice(0, 260) || 'Empty note.';
  const themes = ranked.filter(x => x.shared).map(x => x.w);
  return { title, summary, themes };
}

/**
 * Strips accidental markdown fences and extracts the first balanced JSON object or array,
 * properly respecting JSON string literals and escape sequences.
 */
export function extractBalancedJson(raw: string): string {
  let s = String(raw || '').trim();
  // Strip outer markdown fence if present
  const fenced = s.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?\s*```$/i);
  if (fenced) {
    s = fenced[1].trim();
  }

  const startObj = s.indexOf('{');
  const startArr = s.indexOf('[');
  let start = -1;
  if (startObj >= 0 && startArr >= 0) start = Math.min(startObj, startArr);
  else start = Math.max(startObj, startArr);

  if (start < 0) return s;

  const openChar = s[start];
  const closeChar = openChar === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < s.length; i += 1) {
    const ch = s[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === openChar) {
      depth += 1;
    } else if (ch === closeChar) {
      depth -= 1;
      if (depth === 0) {
        return s.slice(start, i + 1);
      }
    }
  }
  return s.slice(start);
}

export function parseModelJson<T>(raw: string, validate: (data: unknown) => T): T {
  const jsonStr = extractBalancedJson(raw);
  const parsed: unknown = JSON.parse(jsonStr);
  return validate(parsed);
}

function asNonEmptyString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function asStringArray(val: unknown, maxItems: number, maxLen = 80): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map(x => x.trim().slice(0, maxLen))
    .slice(0, maxItems);
}

function parseAttributions(val: unknown, validPartIds: Set<string>): SentenceAttribution[] {
  if (!Array.isArray(val)) return [];
  const out: SentenceAttribution[] = [];
  for (const item of val) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const sentenceIndex =
      typeof obj.sentenceIndex === 'number' && Number.isInteger(obj.sentenceIndex) && obj.sentenceIndex >= 0
        ? obj.sentenceIndex
        : -1;
    if (sentenceIndex < 0) continue;
    const partIds = Array.isArray(obj.partIds)
      ? obj.partIds.filter((id): id is string => typeof id === 'string' && validPartIds.has(id))
      : [];
    if (partIds.length > 0) {
      out.push({ sentenceIndex, partIds });
    }
  }
  return out;
}

export interface ParsedAbstract {
  title: string;
  summary: string;
}

export function parseAbstractResult(raw: string): ParsedAbstract {
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for abstract result.');
    }
    const obj = data as Record<string, unknown>;
    const title = asNonEmptyString(obj.title ?? obj.label, 60);
    const summary = asNonEmptyString(obj.summary, 600);
    if (!title || !summary) {
      throw new Error('Abstract result missing title or summary.');
    }
    return { title, summary };
  });
}

export interface ParsedMerge {
  title: string;
  summary: string;
  themes: string[];
  agreements: string[];
  divergences: string[];
  unresolved: string[];
  attributions: SentenceAttribution[];
}

export function parseMergeResult(raw: string, validPartIds: string[]): ParsedMerge {
  const validSet = new Set(validPartIds);
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for merge result.');
    }
    const obj = data as Record<string, unknown>;
    const title = asNonEmptyString(obj.title ?? obj.label, 60);
    const summary = asNonEmptyString(obj.summary, 900);
    if (!title || !summary) {
      throw new Error('Merge result missing title or summary.');
    }
    const themes = asStringArray(obj.themes ?? obj.shared, 4, 48);
    const agreements = asStringArray(obj.agreements, 4, 60);
    const divergences = asStringArray(obj.divergences ?? obj.tension, 4, 60);
    const unresolved = asStringArray(obj.unresolved, 4, 140);
    const attributions = parseAttributions(obj.attributions, validSet);
    return { title, summary, themes, agreements, divergences, unresolved, attributions };
  });
}

export interface ParsedUnfoldItem {
  title: string;
  kind: string;
  text: string;
}

export function parseUnfoldResult(raw: string, maxItems = 6): ParsedUnfoldItem[] {
  return parseModelJson(raw, data => {
    const arr = Array.isArray(data)
      ? data
      : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>).items)
        ? ((data as Record<string, unknown>).items as unknown[])
        : null;
    if (!arr) {
      throw new Error('Expected JSON array for unfold result.');
    }
    const items = arr
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map(x => ({
        title: asNonEmptyString(x.title ?? x.label, 48),
        kind: asNonEmptyString(x.kind, 24) || 'claim',
        text: asNonEmptyString(x.text, 500),
      }))
      .filter(x => x.title && x.text)
      .slice(0, maxItems);
    if (items.length < 1) {
      throw new Error('Model returned too few unfolded ideas.');
    }
    return items;
  });
}

export interface ParsedLens {
  title: string;
  summary: string;
  body: string;
  keyPoints: string[];
}

export function parseLensResult(raw: string): ParsedLens {
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for lens result.');
    }
    const obj = data as Record<string, unknown>;
    const title = asNonEmptyString(obj.title ?? obj.label, 60);
    const summary = asNonEmptyString(obj.summary, 600);
    const body = asNonEmptyString(obj.body ?? obj.text, 2000) || summary;
    if (!title || !summary) {
      throw new Error('Lens result missing title or summary.');
    }
    const keyPoints = asStringArray(obj.keyPoints, 5, 160);
    return { title, summary, body, keyPoints };
  });
}

export interface ParsedBridge {
  title: string;
  summary: string;
  body: string;
  relation: string;
}

export function parseBridgeResult(raw: string): ParsedBridge {
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for bridge result.');
    }
    const obj = data as Record<string, unknown>;
    const title = asNonEmptyString(obj.title, 60);
    const summary = asNonEmptyString(obj.summary, 600);
    const relation = asNonEmptyString(obj.relation, 40);
    if (!title || !summary || !relation) {
      throw new Error('Bridge result missing title, summary, or relation.');
    }
    const body = asNonEmptyString(obj.body, 2000) || summary;
    return { title, summary, body, relation };
  });
}

export interface ParsedDistillGroup {
  title: string;
  summary: string;
  themes: string[];
  unresolved: string[];
  attributions: SentenceAttribution[];
}

export function parseDistillGroupResult(raw: string, validPartIds: string[]): ParsedDistillGroup {
  const validSet = new Set(validPartIds);
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for distill group result.');
    }
    const obj = data as Record<string, unknown>;
    const title = asNonEmptyString(obj.title, 60);
    const summary = asNonEmptyString(obj.summary, 1000);
    if (!title || !summary) {
      throw new Error('Distill group result missing title or summary.');
    }
    return {
      title,
      summary,
      themes: asStringArray(obj.themes, 5, 48),
      unresolved: asStringArray(obj.unresolved, 5, 160),
      attributions: parseAttributions(obj.attributions, validSet),
    };
  });
}

export interface ParsedThemeClusters {
  clusters: { label: string; cardIds: string[] }[];
  suggestions: { cardIds: [string, string]; reason: string }[];
}

export function parseThemeClustersResult(raw: string, validCardIds: string[]): ParsedThemeClusters {
  const validSet = new Set(validCardIds);
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for clusters result.');
    }
    const obj = data as Record<string, unknown>;
    const rawClusters = Array.isArray(obj.clusters) ? obj.clusters : [];
    const seen = new Set<string>();
    const clusters: { label: string; cardIds: string[] }[] = [];

    for (const c of rawClusters) {
      if (!c || typeof c !== 'object') continue;
      const co = c as Record<string, unknown>;
      const label = asNonEmptyString(co.label, 48) || 'Theme';
      const ids = Array.isArray(co.cardIds ?? co.ids)
        ? ((co.cardIds ?? co.ids) as unknown[])
            .map(id => (typeof id === 'number' ? validCardIds[id] : String(id)))
            .filter((id): id is string => Boolean(id && validSet.has(id) && !seen.has(id)))
        : [];
      for (const id of ids) seen.add(id);
      if (ids.length > 0) clusters.push({ label, cardIds: ids });
    }

    const leftovers = validCardIds.filter(id => !seen.has(id));
    if (leftovers.length > 0) {
      clusters.push({ label: 'Other', cardIds: leftovers });
    }

    const rawMerge = Array.isArray(obj.merge) ? obj.merge : [];
    const suggestions: { cardIds: [string, string]; reason: string }[] = [];
    for (const m of rawMerge) {
      if (!m || typeof m !== 'object') continue;
      const mo = m as Record<string, unknown>;
      const rawIds = Array.isArray(mo.cardIds ?? mo.ids) ? ((mo.cardIds ?? mo.ids) as unknown[]) : [];
      if (rawIds.length < 2) continue;
      const a = typeof rawIds[0] === 'number' ? validCardIds[rawIds[0]] : String(rawIds[0]);
      const b = typeof rawIds[1] === 'number' ? validCardIds[rawIds[1]] : String(rawIds[1]);
      const reason = asNonEmptyString(mo.reason, 160);
      if (a && b && a !== b && validSet.has(a) && validSet.has(b) && reason) {
        suggestions.push({ cardIds: [a, b], reason });
      }
      if (suggestions.length >= 3) break;
    }

    return { clusters, suggestions };
  });
}

export interface ParsedAxisScores {
  low: string;
  high: string;
  scores: { cardId: string; value: number }[];
}

export function parseAxisScoresResult(raw: string, validCardIds: string[]): ParsedAxisScores {
  const validSet = new Set(validCardIds);
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for axis scores.');
    }
    const obj = data as Record<string, unknown>;
    const low = asNonEmptyString(obj.low, 40) || 'Low';
    const high = asNonEmptyString(obj.high, 40) || 'High';
    const rawScores = Array.isArray(obj.scores) ? obj.scores : [];
    const scores: { cardId: string; value: number }[] = [];
    for (const s of rawScores) {
      if (!s || typeof s !== 'object') continue;
      const so = s as Record<string, unknown>;
      const rawId = so.cardId ?? so.id;
      const cardId = typeof rawId === 'number' ? validCardIds[rawId] : String(rawId ?? '');
      const v = Number(so.value ?? so.v);
      if (cardId && validSet.has(cardId) && Number.isFinite(v)) {
        scores.push({ cardId, value: Math.max(0, Math.min(1, v)) });
      }
    }
    return { low, high, scores };
  });
}

export interface ParsedQuadrantScores {
  xLow: string;
  xHigh: string;
  yLow: string;
  yHigh: string;
  scores: { cardId: string; x: number; y: number }[];
}

export function parseQuadrantScoresResult(
  raw: string,
  validCardIds: string[]
): ParsedQuadrantScores {
  const validSet = new Set(validCardIds);
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for quadrant scores.');
    }
    const obj = data as Record<string, unknown>;
    const xLow = asNonEmptyString(obj.xLow, 40) || 'Low X';
    const xHigh = asNonEmptyString(obj.xHigh, 40) || 'High X';
    const yLow = asNonEmptyString(obj.yLow, 40) || 'Low Y';
    const yHigh = asNonEmptyString(obj.yHigh, 40) || 'High Y';
    const rawScores = Array.isArray(obj.scores) ? obj.scores : [];
    const seen = new Set<string>();
    const scores: { cardId: string; x: number; y: number }[] = [];
    for (const s of rawScores) {
      if (!s || typeof s !== 'object') continue;
      const so = s as Record<string, unknown>;
      const rawId = so.cardId ?? so.id;
      const cardId = typeof rawId === 'number' ? validCardIds[rawId] : String(rawId ?? '');
      const x = Number(so.x);
      const y = Number(so.y);
      if (cardId && validSet.has(cardId) && !seen.has(cardId) && Number.isFinite(x) && Number.isFinite(y)) {
        seen.add(cardId);
        scores.push({
          cardId,
          x: Math.max(0, Math.min(1, x)),
          y: Math.max(0, Math.min(1, y)),
        });
      }
    }
    return { xLow, xHigh, yLow, yHigh, scores };
  });
}

export interface ParsedAccentItem {
  cardId: string;
  accent: SemanticAccent;
  tag: string;
}

export interface ParsedAccentClassify {
  criterion: string;
  items: ParsedAccentItem[];
}

export function parseAccentClassifyResult(
  raw: string,
  validCardIds: string[]
): ParsedAccentClassify {
  const validSet = new Set(validCardIds);
  const accentAllow = new Set<string>(SEMANTIC_ACCENTS);
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for accent classification.');
    }
    const obj = data as Record<string, unknown>;
    const criterion = asNonEmptyString(obj.criterion, 80) || 'Semantic Accent';
    const rawItems = Array.isArray(obj.items) ? obj.items : [];
    const seen = new Set<string>();
    const items: ParsedAccentItem[] = [];
    for (const item of rawItems) {
      if (!item || typeof item !== 'object') continue;
      const io = item as Record<string, unknown>;
      const rawId = io.cardId ?? io.id;
      const cardId = typeof rawId === 'number' ? validCardIds[rawId] : String(rawId ?? '');
      if (!cardId || !validSet.has(cardId) || seen.has(cardId)) continue;
      seen.add(cardId);
      const rawAccent = String(io.accent || 'neutral').toLowerCase().trim();
      const accent: SemanticAccent = accentAllow.has(rawAccent)
        ? (rawAccent as SemanticAccent)
        : 'neutral';
      const tag = asNonEmptyString(io.tag ?? io.role, 28);
      items.push({ cardId, accent, tag });
    }
    return { criterion, items };
  });
}

export function unwrapMarkdown(raw: string): string {
  const trimmed = String(raw || '').trim();
  const outer = trimmed.match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/i);
  const content = outer ? outer[1].trim() : trimmed;
  if (!content) {
    throw new Error('Model returned empty Markdown.');
  }
  return content;
}

export interface ParsedDistilledDocument {
  documentTitle: string;
  overview: string;
  concepts: { title: string; summary: string; text: string }[];
}

export function parseDistillDocumentResult(raw: string): ParsedDistilledDocument {
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for distilled document.');
    }
    const obj = data as Record<string, unknown>;
    const documentTitle = asNonEmptyString(obj.documentTitle ?? obj.title, 80) || 'Imported Article';
    const overview = asNonEmptyString(obj.overview, 600);
    const rawConcepts = Array.isArray(obj.concepts) ? obj.concepts : [];
    const concepts = rawConcepts
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map(x => {
        const title = asNonEmptyString(x.title ?? x.label, 60);
        const summary = asNonEmptyString(x.summary, 400);
        const text = asNonEmptyString(x.text ?? x.body, 2200) || summary;
        return { title, summary, text };
      })
      .filter(x => x.title && x.summary)
      .slice(0, 10);
    if (concepts.length === 0) {
      throw new Error('Distilled document returned no concepts.');
    }
    return { documentTitle, overview, concepts };
  });
}

export interface ParsedSpotlightMatch {
  cardId: string;
  score: number;
  reason: string;
}

export function parseSpotlightResult(
  raw: string,
  validCardIds: string[]
): ParsedSpotlightMatch[] {
  const validSet = new Set(validCardIds);
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for spotlight result.');
    }
    const obj = data as Record<string, unknown>;
    const rawMatches = Array.isArray(obj.matches) ? obj.matches : [];
    const seen = new Set<string>();
    const out: ParsedSpotlightMatch[] = [];
    for (const m of rawMatches) {
      if (!m || typeof m !== 'object') continue;
      const mo = m as Record<string, unknown>;
      const rawId = mo.cardId ?? mo.id;
      const cardId = typeof rawId === 'number' ? validCardIds[rawId] : String(rawId ?? '');
      const score = Number(mo.score ?? 0);
      if (!cardId || !validSet.has(cardId) || seen.has(cardId) || !Number.isFinite(score) || score < 0.4) {
        continue;
      }
      seen.add(cardId);
      out.push({
        cardId,
        score: Math.max(0, Math.min(1, score)),
        reason: asNonEmptyString(mo.reason, 120),
      });
    }
    return out.sort((a, b) => b.score - a.score);
  });
}

export interface ParsedContinueDraft {
  continuation: string;
  rationale: string;
}

export function parseContinueDraftResult(raw: string): ParsedContinueDraft {
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for continuation result.');
    }
    const obj = data as Record<string, unknown>;
    const continuation = asNonEmptyString(obj.continuation ?? obj.text, 4000);
    if (!continuation) {
      throw new Error('Continuation result missing text.');
    }
    const rationale = asNonEmptyString(obj.rationale, 120);
    return { continuation, rationale };
  });
}

export interface ParsedThreadReply {
  reply: string;
  suggestedTitle: string;
  suggestedSummary: string;
  followUps: string[];
}

export function parseThreadReplyResult(raw: string): ParsedThreadReply {
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for thread reply.');
    }
    const obj = data as Record<string, unknown>;
    const reply = asNonEmptyString(obj.reply ?? obj.text, 4000);
    if (!reply) {
      throw new Error('Thread reply missing text.');
    }
    const suggestedTitle = asNonEmptyString(obj.suggestedTitle ?? obj.title, 60) || 'Follow-Up Insight';
    const suggestedSummary =
      asNonEmptyString(obj.suggestedSummary ?? obj.summary, 400) ||
      splitSentences(reply)[0] ||
      reply.slice(0, 180);
    const followUps = asStringArray(obj.followUps, 3, 90);
    return { reply, suggestedTitle, suggestedSummary, followUps };
  });
}

export interface ParsedContradiction {
  cardIds: [string, string];
  tension: string;
  reason: string;
}

export function parseContradictionScanResult(
  raw: string,
  validCardIds: string[]
): ParsedContradiction[] {
  const validSet = new Set(validCardIds);
  return parseModelJson(raw, data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Expected JSON object for contradiction scan result.');
    }
    const obj = data as Record<string, unknown>;
    const rawList = Array.isArray(obj.contradictions) ? obj.contradictions : [];
    const out: ParsedContradiction[] = [];
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      const io = item as Record<string, unknown>;
      const ids = Array.isArray(io.cardIds ?? io.ids) ? ((io.cardIds ?? io.ids) as unknown[]) : [];
      if (ids.length < 2) continue;
      const a = typeof ids[0] === 'number' ? validCardIds[ids[0]] : String(ids[0]);
      const b = typeof ids[1] === 'number' ? validCardIds[ids[1]] : String(ids[1]);
      const tension = asNonEmptyString(io.tension, 48) || 'Tension';
      const reason = asNonEmptyString(io.reason, 200);
      if (a && b && a !== b && validSet.has(a) && validSet.has(b) && reason) {
        out.push({ cardIds: [a, b], tension, reason });
      }
      if (out.length >= 3) break;
    }
    return out;
  });
}
