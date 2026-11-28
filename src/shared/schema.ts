export const SCHEMA_VERSION = 2 as const;

export type CardKind =
  | 'note'
  | 'merged'
  | 'distilled'
  | 'bridge'
  | 'lens'
  | 'unfold'
  | 'stress_test';

export type CardStatus = 'ready' | 'pending' | 'offline';

export type MergeIntent = 'synthesize' | 'compare' | 'resolve';

export type UnfoldMode = 'parts' | 'logic' | 'terms' | 'examples' | 'stress_test';

export interface CardSource {
  type: 'file' | 'url' | 'clipboard';
  uri: string;
  range?: { startLine: number; endLine: number };
  title?: string;
}

export interface CardPart {
  id: string;
  text: string;
  source?: CardSource | null;
}

export interface CardLensView {
  id: string;
  presetId: string | null;
  label: string;
  prompt: string;
  title: string;
  summary: string;
  body: string;
  keyPoints?: string[];
}

export const SEMANTIC_ACCENTS = [
  'blue',
  'teal',
  'amber',
  'rose',
  'purple',
  'neutral',
] as const;

export type SemanticAccent = (typeof SEMANTIC_ACCENTS)[number];

export interface CardAttributes {
  role?: string;
  accent?: SemanticAccent;
  scores?: Record<string, number>;
}

export interface SentenceAttribution {
  sentenceIndex: number;
  partIds: string[];
}

export interface MergeMeta {
  intent: MergeIntent;
  steer?: string;
  themes?: string[];
  agreements?: string[];
  divergences?: string[];
  unresolved?: string[];
  attributions?: SentenceAttribution[];
}

export interface BridgeMeta {
  fromCardId: string;
  toCardId: string;
  relation: string;
}

export interface LensMeta {
  prompt: string;
  presetId: string | null;
  sourceCardIds: string[];
}

export interface DistillMeta {
  sourceGroupId: string;
  sourceGroupLabel: string;
  sourceCardIds: string[];
  themes?: string[];
  unresolved?: string[];
  attributions?: SentenceAttribution[];
}

export interface UnfoldMeta {
  parentCardId: string;
  mode: UnfoldMode;
  itemKind?: string;
  openQuestions?: string[];
}

export interface Card {
  id: string;
  kind: CardKind;
  x: number;
  y: number;
  width?: number;
  groupId: string | null;
  title: string;
  summary: string;
  summaryPinned: boolean;
  status: CardStatus;
  parts: CardPart[];
  source: CardSource | null;
  svg: string | null;
  lenses?: CardLensView[];
  attributes?: CardAttributes;
  /** Persisted UI state: true when this parent card's derived child branch is tucked in */
  branchCollapsed?: boolean;
  /** True when a card was imported lazily and has not yet been abstracted */
  lazy?: boolean;
  /** Preserved heading title for imported sections */
  heading?: string;
  mergeMeta?: MergeMeta;
  bridgeMeta?: BridgeMeta;
  lensMeta?: LensMeta;
  distillMeta?: DistillMeta;
  unfoldMeta?: UnfoldMeta;
}

export type GroupKind = 'theme' | 'import';

export interface Group {
  id: string;
  label: string;
  kind: GroupKind;
  overview: string;
  cardIds: string[];
  source: CardSource | null;
}

export type EdgeKind =
  | 'import_hierarchy'
  | 'pull_out'
  | 'unfold'
  | 'stress_test'
  | 'bridge'
  | 'lens';

export type EdgeStyle = 'solid' | 'dashed';

export interface Edge {
  id: string;
  from: string;
  to: string;
  kind: EdgeKind;
  style: EdgeStyle;
  label?: string;
}

export type HistoryOp =
  | 'merge'
  | 'bridge'
  | 'lens'
  | 'distill_group'
  | 'unfold'
  | 'stress_test'
  | 'pull_out'
  | 'import'
  | 'layout';

export interface HistorySnapshot {
  replacedCards: Card[];
  replacedGroups: Group[];
  replacedEdges: Edge[];
  previousPositions: Record<string, { x: number; y: number }>;
  previousAttributes?: Record<string, CardAttributes | undefined>;
}

export interface HistoryEntry {
  id: string;
  timestamp: string;
  op: HistoryOp;
  targetIds: string[];
  createdIds: {
    cards: string[];
    groups: string[];
    edges: string[];
  };
  snapshot: HistorySnapshot;
}

export interface CanvasDocument {
  schemaVersion: typeof SCHEMA_VERSION;
  canvasId: string;
  goal?: string;
  cards: Card[];
  groups: Group[];
  edges: Edge[];
  history: HistoryEntry[];
}

export interface LensPreset {
  id: string;
  label: string;
  prompt: string;
  bestFor?: string;
}

export const DEFAULT_LENS_PRESETS: LensPreset[] = [
  {
    id: 'why',
    label: 'Why?',
    prompt:
      'Ask "Why?" recursively (root cause & purpose): what deeper motivation, underlying need, or systemic driver explains why this idea exists and why it matters?',
    bestFor: 'Uncovering root causes, deeper purpose, and underlying motivations',
  },
  {
    id: 'reverse',
    label: 'Reverse',
    prompt:
      'Produce the strongest opposing, inverted, or contrarian statement to this idea. What is the most compelling argument that the opposite is true?',
    bestFor: 'Challenging assumptions, exploring inversions, red-teaming',
  },
  {
    id: 'operational_risks',
    label: 'Operational Risks',
    prompt:
      'What are the operational risks, hidden dependencies, or ways this could fail in practice?',
    bestFor: 'Project plans, product specs, rollout strategies',
  },
  {
    id: 'non_technical',
    label: 'Non-Technical Reader',
    prompt:
      "Reframe this from a non-technical reader's view: what is the core takeaway, why does it matter, and what jargon can be cut?",
    bestFor: 'Executive briefs, stakeholder updates, essays',
  },
  {
    id: 'spec_readiness',
    label: 'Spec Readiness',
    prompt:
      'Evaluate this as an implementation handoff: what is ambiguous, underspecified, or missing a concrete acceptance criterion?',
    bestFor: 'Turning brainstorms into software or process specs',
  },
  {
    id: 'skeptical_reviewer',
    label: 'Skeptical Reviewer',
    prompt:
      'Read this as a skeptical domain expert. Which claims lack evidence, what assumptions are unstated, and what is the strongest objection?',
    bestFor: 'Research synthesis, RFCs, strategy memos',
  },
  {
    id: 'end_user_friction',
    label: 'End-User Friction',
    prompt:
      "View this strictly through the end user's experience: what friction does it add or remove, and what is likely to confuse them?",
    bestFor: 'UX copy, onboarding flows, feature proposals',
  },
  {
    id: 'first_principles',
    label: 'First-Principles Core',
    prompt:
      'Strip away conventions and framing. What is the simplest irreducible truth or constraint underneath this?',
    bestFor: 'Clarifying bloated notes or tangled debates',
  },
  {
    id: 'second_order',
    label: 'Second-Order Effects',
    prompt:
      'Assume this succeeds as described. What unintended consequences or downstream shifts follow 6–12 months later?',
    bestFor: 'Policy, architecture, and long-term planning',
  },
];

let idSeq = 0;

export function generateId(prefix: string): string {
  idSeq += 1;
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}${idSeq.toString(36)}${rand}`;
}

export function createEmptyCanvas(canvasId?: string): CanvasDocument {
  return {
    schemaVersion: SCHEMA_VERSION,
    canvasId: canvasId || generateId('cv'),
    cards: [],
    groups: [],
    edges: [],
    history: [],
  };
}

export function createPart(text: string, source?: CardSource | null, id?: string): CardPart {
  const part: CardPart = {
    id: id || generateId('p'),
    text,
  };
  if (source) {
    part.source = source;
  }
  return part;
}

export function createCard(params: {
  id?: string;
  kind?: CardKind;
  x: number;
  y: number;
  width?: number;
  groupId?: string | null;
  title?: string;
  summary?: string;
  summaryPinned?: boolean;
  status?: CardStatus;
  parts: CardPart[];
  source?: CardSource | null;
  svg?: string | null;
  lazy?: boolean;
  heading?: string;
  lenses?: CardLensView[];
  attributes?: CardAttributes;
  branchCollapsed?: boolean;
  mergeMeta?: MergeMeta;
  bridgeMeta?: BridgeMeta;
  lensMeta?: LensMeta;
  distillMeta?: DistillMeta;
  unfoldMeta?: UnfoldMeta;
}): Card {
  const card: Card = {
    id: params.id || generateId('c'),
    kind: params.kind ?? 'note',
    x: Math.round(params.x),
    y: Math.round(params.y),
    groupId: params.groupId ?? null,
    title: params.title ?? '',
    summary: params.summary ?? '',
    summaryPinned: params.summaryPinned ?? false,
    status: params.status ?? 'pending',
    parts: params.parts,
    source: params.source ?? null,
    svg: params.svg ?? null,
  };
  if (params.width !== undefined) card.width = Math.round(params.width);
  if (params.lenses?.length) card.lenses = params.lenses;
  if (params.attributes) card.attributes = params.attributes;
  if (params.branchCollapsed) card.branchCollapsed = true;
  if (params.lazy) card.lazy = true;
  if (params.heading) card.heading = params.heading;
  if (params.mergeMeta) card.mergeMeta = params.mergeMeta;
  if (params.bridgeMeta) card.bridgeMeta = params.bridgeMeta;
  if (params.lensMeta) card.lensMeta = params.lensMeta;
  if (params.distillMeta) card.distillMeta = params.distillMeta;
  if (params.unfoldMeta) card.unfoldMeta = params.unfoldMeta;
  return card;
}

export type ParseDocumentResult =
  | { ok: true; doc: CanvasDocument }
  | { ok: false; error: string; unsupportedVersion?: number };

export function parseCanvasDocument(raw: string): ParseDocumentResult {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { ok: true, doc: createEmptyCanvas() };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'This .semcanvas file is not valid JSON.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Invalid .semcanvas structure: root must be a JSON object.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.schemaVersion !== SCHEMA_VERSION) {
    const legacyV =
      typeof obj.schemaVersion === 'number'
        ? obj.schemaVersion
        : typeof obj.v === 'number'
          ? obj.v
          : undefined;
    if (legacyV !== undefined) {
      return {
        ok: false,
        unsupportedVersion: legacyV,
        error: `Unsupported .semcanvas schema version (${legacyV}). Semantic Canvas requires schemaVersion: ${SCHEMA_VERSION}.`,
      };
    }
    return {
      ok: false,
      error: `Missing schemaVersion. Semantic Canvas requires schemaVersion: ${SCHEMA_VERSION}.`,
    };
  }

  const cards = Array.isArray(obj.cards) ? (obj.cards as Card[]).map(normalizeCard) : [];
  const groups = Array.isArray(obj.groups) ? (obj.groups as Group[]).map(normalizeGroup) : [];
  const edges = Array.isArray(obj.edges) ? (obj.edges as Edge[]).map(normalizeEdge) : [];
  const history = Array.isArray(obj.history) ? (obj.history as HistoryEntry[]) : [];
  const canvasId =
    typeof obj.canvasId === 'string' && obj.canvasId.trim()
      ? obj.canvasId.trim()
      : generateId('cv');
  const goal =
    typeof obj.goal === 'string' && obj.goal.trim() ? obj.goal.trim().slice(0, 600) : undefined;

  return {
    ok: true,
    doc: {
      schemaVersion: SCHEMA_VERSION,
      canvasId,
      ...(goal ? { goal } : {}),
      cards,
      groups,
      edges,
      history,
    },
  };
}

function normalizeAttributes(a: CardAttributes | undefined): CardAttributes | undefined {
  if (!a || typeof a !== 'object') return undefined;
  const out: CardAttributes = {};
  if (typeof a.role === 'string' && a.role.trim()) {
    out.role = a.role.trim().slice(0, 32);
  }
  if (typeof a.accent === 'string' && (SEMANTIC_ACCENTS as readonly string[]).includes(a.accent)) {
    out.accent = a.accent as SemanticAccent;
  }
  if (a.scores && typeof a.scores === 'object' && !Array.isArray(a.scores)) {
    const cleanScores: Record<string, number> = {};
    for (const [k, v] of Object.entries(a.scores)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        cleanScores[k.slice(0, 48)] = Number(Math.max(0, Math.min(1, v)).toFixed(3));
      }
    }
    if (Object.keys(cleanScores).length > 0) {
      out.scores = cleanScores;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeCard(c: Card): Card {
  const parts: CardPart[] = Array.isArray(c.parts)
    ? c.parts.map(p => ({
        id: typeof p.id === 'string' && p.id ? p.id : generateId('p'),
        text: typeof p.text === 'string' ? p.text : String(p.text ?? ''),
        ...(p.source ? { source: p.source } : {}),
      }))
    : [];

  return createCard({
    id: typeof c.id === 'string' && c.id ? c.id : generateId('c'),
    kind: c.kind || 'note',
    x: Number.isFinite(c.x) ? Math.round(c.x) : 0,
    y: Number.isFinite(c.y) ? Math.round(c.y) : 0,
    width: typeof c.width === 'number' && Number.isFinite(c.width) ? Math.round(c.width) : undefined,
    groupId: typeof c.groupId === 'string' ? c.groupId : null,
    title: typeof c.title === 'string' ? c.title : '',
    summary: typeof c.summary === 'string' ? c.summary : '',
    summaryPinned: Boolean(c.summaryPinned),
    status: c.status === 'ready' || c.status === 'pending' || c.status === 'offline' ? c.status : 'ready',
    parts,
    source: c.source ?? null,
    svg: typeof c.svg === 'string' ? c.svg : null,
    lenses: Array.isArray(c.lenses) ? c.lenses : undefined,
    attributes: normalizeAttributes(c.attributes),
    branchCollapsed: Boolean(c.branchCollapsed),
    lazy: Boolean(c.lazy),
    heading: typeof c.heading === 'string' ? c.heading : undefined,
    mergeMeta: c.mergeMeta,
    bridgeMeta: c.bridgeMeta,
    lensMeta: c.lensMeta,
    distillMeta: c.distillMeta,
    unfoldMeta: c.unfoldMeta,
  });
}

function normalizeGroup(g: Group): Group {
  return {
    id: typeof g.id === 'string' && g.id ? g.id : generateId('g'),
    label: typeof g.label === 'string' ? g.label : 'Group',
    kind: g.kind === 'import' ? 'import' : 'theme',
    overview: typeof g.overview === 'string' ? g.overview : '',
    cardIds: Array.isArray(g.cardIds) ? g.cardIds.filter(x => typeof x === 'string') : [],
    source: g.source ?? null,
  };
}

function normalizeEdge(e: Edge): Edge {
  return {
    id: typeof e.id === 'string' && e.id ? e.id : generateId('e'),
    from: String(e.from || ''),
    to: String(e.to || ''),
    kind: e.kind || 'unfold',
    style: e.style === 'solid' ? 'solid' : 'dashed',
    ...(e.label ? { label: String(e.label) } : {}),
  };
}

/**
 * Git-diffable canonical serializer:
 * - 2-space pretty-printed JSON with trailing newline
 * - integer (x, y) coordinates
 * - cards sorted stably by id
 * - filters out dangling edges / empty groups
 */
export function serializeCanvas(doc: CanvasDocument): string {
  const activeCardIds = new Set(doc.cards.map(c => c.id));
  const sortedCards = doc.cards
    .map(normalizeCard)
    .sort((a, b) => a.id.localeCompare(b.id));

  const cleanGroups = doc.groups
    .map(g => ({
      ...normalizeGroup(g),
      cardIds: g.cardIds.filter(id => activeCardIds.has(id)),
    }))
    .filter(g => g.cardIds.length > 0);

  const cleanEdges = doc.edges
    .map(normalizeEdge)
    .filter(e => activeCardIds.has(e.from) && activeCardIds.has(e.to));

  const cleanGoal = doc.goal?.trim().slice(0, 600);
  const out: CanvasDocument = {
    schemaVersion: SCHEMA_VERSION,
    canvasId: doc.canvasId,
    ...(cleanGoal ? { goal: cleanGoal } : {}),
    cards: sortedCards,
    groups: cleanGroups,
    edges: cleanEdges,
    history: doc.history,
  };
  return JSON.stringify(out, null, 2) + '\n';
}

export function cloneDoc(doc: CanvasDocument): CanvasDocument {
  return structuredClone(doc);
}
