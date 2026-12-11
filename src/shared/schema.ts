import { CustomPersona, normalizePersonaList } from './personas';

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
  sourceHash?: string;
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
  /** Content hash of (body + goal) when abstract/summary was generated */
  sourceHash?: string;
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
  | 'lens'
  | 'manual';

export type EdgeStyle = 'solid' | 'dashed';

export interface Edge {
  id: string;
  from: string;
  to: string;
  kind: EdgeKind;
  style: EdgeStyle;
  label?: string;
}

export interface AxisVisualData {
  x0: number;
  x1: number;
  y: number;
  low: string;
  high: string;
}

export interface QuadrantVisualData {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  midX: number;
  midY: number;
  xLow: string;
  xHigh: string;
  yLow: string;
  yHigh: string;
}

export type CanvasViewKind = 'freeform' | 'axis' | 'quadrant' | 'themes';

export interface CanvasView {
  id: string;
  name: string;
  kind: CanvasViewKind;
  positions: Record<string, { x: number; y: number }>;
  accents?: Record<string, SemanticAccent>;
  roles?: Record<string, string>;
  axis?: AxisVisualData | null;
  quadrant?: QuadrantVisualData | null;
  showOverlay?: boolean;
  hideLinks?: boolean;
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

export type PresentationTargetType = 'overview' | 'card' | 'group' | 'view';
export type PresentationZoomTier = 'abstract' | 'summary' | 'detail';

export interface PresentationStop {
  id: string;
  title: string;
  targetType: PresentationTargetType;
  targetId?: string;
  viewId?: string;
  zoomTier?: PresentationZoomTier;
  note?: string;
}

export interface CanvasDocument {
  schemaVersion: typeof SCHEMA_VERSION;
  canvasId: string;
  goal?: string;
  cards: Card[];
  groups: Group[];
  edges: Edge[];
  views?: CanvasView[];
  activeViewId?: string;
  boardLenses?: CustomPersona[];
  presentationStops?: PresentationStop[];
  history: HistoryEntry[];
}

export interface LensPreset {
  id: string;
  label: string;
  prompt: string;
  bestFor?: string;
}

export const CORE_PERSONA_LENS_IDS = new Set([
  'curious-9yo',
  'skeptical-reviewer',
  'thoughtful-contrarian',
  'outside-reader',
]);

export const LEGACY_LENS_ALIASES: Record<string, string> = {
  why: 'curious-9yo',
  first_principles: 'curious-9yo',
  skeptical_reviewer: 'skeptical-reviewer',
  reverse: 'thoughtful-contrarian',
  non_technical: 'outside-reader',
  'non-technical': 'outside-reader',
  end_user_friction: 'outside-reader',
  spec_readiness: 'strict-editor',
  operational_risks: 'seasoned-practitioner',
  second_order: 'systems-thinker',
};

export function resolveLensPresetId(id: string | null | undefined): string | null {
  if (!id) return null;
  return LEGACY_LENS_ALIASES[id] ?? id;
}

/**
 * Normalizes lens presets coming from VS Code settings or host config:
 * if they match the stale pre-0.2.2 default roster (all legacy IDs), seamlessly upgrades
 * them to the current 9-lens default roster while preserving custom user-defined presets.
 */
export function normalizeLensPresets(raw: LensPreset[] | undefined, minLegacyCount = 1): LensPreset[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_LENS_PRESETS;
  const valid = raw.filter(
    p => p && typeof p.id === 'string' && typeof p.label === 'string' && typeof p.prompt === 'string'
  );
  if (valid.length === 0) return DEFAULT_LENS_PRESETS;
  if (valid.length >= minLegacyCount && valid.every(p => p.id in LEGACY_LENS_ALIASES)) {
    return DEFAULT_LENS_PRESETS;
  }
  return valid;
}

export const DEFAULT_LENS_PRESETS: LensPreset[] = [
  {
    id: 'curious-9yo',
    label: 'Curious 9-Year-Old',
    prompt:
      'Adopt the analytical habit of a relentlessly curious 9-year-old asking "why does that have to be true?" repeatedly. Strip away sophistication, jargon, and inherited conventions to expose the root cause, deeper purpose, or shaky foundation underneath. Write in clear, grounded prose — never talk like a cartoon child.',
    bestFor: 'Uncovering first principles, root causes, and shaky assumptions',
  },
  {
    id: 'skeptical-reviewer',
    label: 'Skeptical Reviewer',
    prompt:
      'Adopt the analytical habit of a skeptical domain expert reviewing a claim. Accept the premise temporarily, then stress-test the reasoning: flag weak evidence, unstated assumptions, logical leaps, and the strongest objection.',
    bestFor: 'Stress-testing claims, proposals, research, and strategy memos',
  },
  {
    id: 'thoughtful-contrarian',
    label: 'Thoughtful Contrarian',
    prompt:
      'Step outside the framing and build the strongest, most charitable case for the opposite conclusion. What evidence, mechanism, or priority makes the contrarian position compelling?',
    bestFor: 'Challenging assumptions, exploring inversions, and red-teaming',
  },
  {
    id: 'outside-reader',
    label: 'Outside Reader',
    prompt:
      'Read as an intelligent person from another discipline. Flag insider jargon, missing context, and steps that only make sense if the reader already agrees; clarify the core takeaway and why it matters.',
    bestFor: 'Executive briefs, cross-disciplinary clarity, and eliminating blind spots',
  },
  {
    id: 'patient-teacher',
    label: 'Patient Teacher',
    prompt:
      'Translate dense or abstract notes into an intuitive mental model, everyday analogy, or concrete example that makes the underlying mechanism click immediately.',
    bestFor: 'Learning complex topics, clarifying mechanisms, and teaching',
  },
  {
    id: 'strict-editor',
    label: 'Strict Editor',
    prompt:
      'Strip away hedging, filler, ambiguity, and repetition down to the sharpest core claim. Call out vague statements, missing definitions, or underspecified criteria directly.',
    bestFor: 'Tightening bloated notes, specs, and hazy drafts',
  },
  {
    id: 'seasoned-practitioner',
    label: 'Seasoned Practitioner',
    prompt:
      'Test this idea against reality: identify operational friction, hidden constraints, edge cases, resource bottlenecks, and the most likely ways it breaks in actual execution.',
    bestFor: 'Project plans, architectures, rollout strategies, and real-world feasibility',
  },
  {
    id: 'systems-thinker',
    label: 'Systems Thinker',
    prompt:
      'Zoom out to trace dependencies, feedback loops, incentives, and unintended second-order effects 6 to 12 months downstream if this succeeds as described.',
    bestFor: 'Policy, architecture, complex dynamics, and long-term planning',
  },
  {
    id: 'future-historian',
    label: 'Future Historian',
    prompt:
      'Evaluate this idea from 5 to 10 years in the future. Separate durable structural substance that will still matter from short-term noise, hype, or temporary constraints.',
    bestFor: 'Long-term bets, strategic prioritization, and separating signal from noise',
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
  sourceHash?: string;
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
  if (params.sourceHash) card.sourceHash = params.sourceHash;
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

export const DEFAULT_VIEW_ID = 'view-default';

export function buildDefaultViewFromCards(cards: Card[], name = 'Concept Map'): CanvasView {
  const positions: Record<string, { x: number; y: number }> = {};
  const accents: Record<string, SemanticAccent> = {};
  const roles: Record<string, string> = {};
  for (const c of cards) {
    positions[c.id] = { x: Math.round(c.x), y: Math.round(c.y) };
    if (c.attributes?.accent) accents[c.id] = c.attributes.accent;
    if (c.attributes?.role) roles[c.id] = c.attributes.role;
  }
  return {
    id: DEFAULT_VIEW_ID,
    name,
    kind: 'freeform',
    positions,
    ...(Object.keys(accents).length > 0 ? { accents } : {}),
    ...(Object.keys(roles).length > 0 ? { roles } : {}),
  };
}

/**
 * Ensures doc.views has at least one view and activeViewId points to an existing view.
 * Mutates a cloned doc cleanly (callers should cloneDoc first if needed).
 */
export function ensureCanvasViews(doc: CanvasDocument): CanvasView {
  if (!doc.views || doc.views.length === 0) {
    const def = buildDefaultViewFromCards(doc.cards);
    doc.views = [def];
    doc.activeViewId = def.id;
    return def;
  }
  let active = doc.views.find(v => v.id === doc.activeViewId);
  if (!active) {
    active = doc.views[0];
    doc.activeViewId = active.id;
  }
  return active;
}

/**
 * Synchronizes the currently active view's positions/accents/roles from doc.cards,
 * and ensures inactive views retain coordinates (assigning fallback coordinates for new cards).
 */
export function syncActiveViewFromCards(doc: CanvasDocument): void {
  if (!doc.views || doc.views.length === 0) return;
  const active = ensureCanvasViews(doc);
  const activeIds = new Set(doc.cards.map(c => c.id));
  const nextPositions: Record<string, { x: number; y: number }> = {};
  const nextAccents: Record<string, SemanticAccent> = {};
  const nextRoles: Record<string, string> = {};

  for (const c of doc.cards) {
    nextPositions[c.id] = { x: Math.round(c.x), y: Math.round(c.y) };
    if (c.attributes?.accent) nextAccents[c.id] = c.attributes.accent;
    if (c.attributes?.role) nextRoles[c.id] = c.attributes.role;
  }
  active.positions = nextPositions;
  if (Object.keys(nextAccents).length > 0) active.accents = nextAccents;
  else delete active.accents;
  if (Object.keys(nextRoles).length > 0) active.roles = nextRoles;
  else delete active.roles;

  // Prune deleted cards and assign clean fallback positions for brand-new cards in inactive views
  for (const v of doc.views) {
    if (v.id === active.id) continue;
    for (const cid of Object.keys(v.positions)) {
      if (!activeIds.has(cid)) delete v.positions[cid];
    }
    if (v.accents) {
      for (const cid of Object.keys(v.accents)) {
        if (!activeIds.has(cid)) delete v.accents[cid];
      }
      if (Object.keys(v.accents).length === 0) delete v.accents;
    }
    if (v.roles) {
      for (const cid of Object.keys(v.roles)) {
        if (!activeIds.has(cid)) delete v.roles[cid];
      }
      if (Object.keys(v.roles).length === 0) delete v.roles;
    }
    // Give any newly created card a non-colliding fallback position in this inactive view
    let maxRight = 0;
    for (const pos of Object.values(v.positions)) {
      maxRight = Math.max(maxRight, pos.x);
    }
    let offsetIdx = 0;
    for (const c of doc.cards) {
      if (!v.positions[c.id]) {
        const parentId = c.unfoldMeta?.parentCardId || c.lensMeta?.sourceCardIds?.[0];
        const parentPos = parentId ? v.positions[parentId] : undefined;
        if (parentPos) {
          v.positions[c.id] = {
            x: Math.round(parentPos.x + 310),
            y: Math.round(parentPos.y + offsetIdx * 190),
          };
        } else {
          v.positions[c.id] = {
            x: Math.round(maxRight > 0 ? maxRight + 310 : c.x),
            y: Math.round(offsetIdx * 200),
          };
        }
        offsetIdx += 1;
      }
    }
  }
}

export type ParseDocumentResult =
  | { ok: true; doc: CanvasDocument; warnings?: string[] }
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

  const warnings: string[] = [];
  const rawCards = Array.isArray(obj.cards) ? (obj.cards as Card[]).map(normalizeCard) : [];
  // Deduplicate card IDs if corrupted
  const seenCardIds = new Set<string>();
  const cards: Card[] = [];
  for (const c of rawCards) {
    if (seenCardIds.has(c.id)) {
      warnings.push(`Skipped duplicate card ID "${c.id}".`);
      continue;
    }
    seenCardIds.add(c.id);
    cards.push(c);
  }

  const rawGroups = Array.isArray(obj.groups) ? (obj.groups as Group[]).map(normalizeGroup) : [];
  let droppedGroupRefs = 0;
  const groups: Group[] = [];
  for (const g of rawGroups) {
    const validIds = g.cardIds.filter(id => seenCardIds.has(id));
    droppedGroupRefs += g.cardIds.length - validIds.length;
    if (validIds.length > 0) {
      groups.push({ ...g, cardIds: validIds });
    }
  }
  if (droppedGroupRefs > 0) {
    warnings.push(`Cleaned up ${droppedGroupRefs} dangling group reference${droppedGroupRefs === 1 ? '' : 's'}.`);
  }

  // Reconcile card.groupId with valid groups
  const validGroupIds = new Set(groups.map(g => g.id));
  for (const c of cards) {
    if (c.groupId && !validGroupIds.has(c.groupId)) {
      c.groupId = null;
    }
  }

  const rawEdges = Array.isArray(obj.edges) ? (obj.edges as Edge[]).map(normalizeEdge) : [];
  const edges = rawEdges.filter(e => seenCardIds.has(e.from) && seenCardIds.has(e.to));
  const droppedEdges = rawEdges.length - edges.length;
  if (droppedEdges > 0) {
    warnings.push(`Cleaned up ${droppedEdges} dangling link${droppedEdges === 1 ? '' : 's'}.`);
  }

  const history = Array.isArray(obj.history) ? (obj.history as HistoryEntry[]) : [];
  const canvasId =
    typeof obj.canvasId === 'string' && obj.canvasId.trim()
      ? obj.canvasId.trim()
      : generateId('cv');
  const goal =
    typeof obj.goal === 'string' && obj.goal.trim() ? obj.goal.trim().slice(0, 600) : undefined;

  const views = Array.isArray(obj.views)
    ? (obj.views as CanvasView[])
        .map(v => normalizeView(v, seenCardIds))
        .filter((v): v is CanvasView => Boolean(v))
    : undefined;
  const activeViewId =
    typeof obj.activeViewId === 'string' && views?.some(v => v.id === obj.activeViewId)
      ? obj.activeViewId
      : views && views.length > 0
        ? views[0].id
        : undefined;

  const boardLenses = Array.isArray(obj.boardLenses)
    ? normalizePersonaList(obj.boardLenses, 'board').map(p => ({ ...p, scope: 'board' as const }))
    : undefined;
  const presentationStops = Array.isArray(obj.presentationStops)
    ? normalizePresentationStops(
        obj.presentationStops,
        seenCardIds,
        validGroupIds,
        new Set((views || []).map(v => v.id))
      )
    : undefined;

  return {
    ok: true,
    doc: {
      schemaVersion: SCHEMA_VERSION,
      canvasId,
      ...(goal ? { goal } : {}),
      cards,
      groups,
      edges,
      ...(views && views.length > 0 ? { views, activeViewId } : {}),
      ...(boardLenses && boardLenses.length > 0 ? { boardLenses } : {}),
      ...(presentationStops && presentationStops.length > 0 ? { presentationStops } : {}),
      history,
    },
    ...(warnings.length > 0 ? { warnings } : {}),
  };
}

function normalizePresentationStops(
  raw: unknown,
  validCardIds: Set<string>,
  validGroupIds: Set<string>,
  validViewIds: Set<string>
): PresentationStop[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: PresentationStop[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const r = item as Record<string, unknown>;
    const id =
      typeof r.id === 'string' && r.id.trim() ? r.id.trim().slice(0, 64) : generateId('stop');
    if (seen.has(id)) continue;
    const targetType: PresentationTargetType =
      r.targetType === 'card' ||
      r.targetType === 'group' ||
      r.targetType === 'view' ||
      r.targetType === 'overview'
        ? r.targetType
        : 'overview';
    const targetId = typeof r.targetId === 'string' && r.targetId.trim() ? r.targetId.trim() : undefined;
    if (targetType === 'card' && (!targetId || !validCardIds.has(targetId))) continue;
    if (targetType === 'group' && (!targetId || !validGroupIds.has(targetId))) continue;
    if (targetType === 'view' && targetId && validViewIds.size > 0 && !validViewIds.has(targetId)) {
      continue;
    }
    const viewId =
      typeof r.viewId === 'string' && r.viewId.trim() && (validViewIds.size === 0 || validViewIds.has(r.viewId.trim()))
        ? r.viewId.trim()
        : undefined;
    const zoomTier: PresentationZoomTier | undefined =
      r.zoomTier === 'abstract' || r.zoomTier === 'summary' || r.zoomTier === 'detail'
        ? r.zoomTier
        : undefined;
    const title =
      typeof r.title === 'string' && r.title.trim() ? r.title.trim().slice(0, 80) : 'Walkthrough Stop';
    const note =
      typeof r.note === 'string' && r.note.trim() ? r.note.trim().slice(0, 280) : undefined;
    seen.add(id);
    out.push({
      id,
      title,
      targetType,
      ...(targetId ? { targetId } : {}),
      ...(viewId ? { viewId } : {}),
      ...(zoomTier ? { zoomTier } : {}),
      ...(note ? { note } : {}),
    });
  }
  return out;
}

/**
 * Auto-generates an executive walkthrough path across the current board:
 * Overview -> Themes/Groups (or key cards) -> Saved 2D Quadrants / Axes.
 */
export function buildAutoPresentationStops(doc: CanvasDocument): PresentationStop[] {
  const stops: PresentationStop[] = [];
  const defaultViewId = doc.views?.[0]?.id;
  stops.push({
    id: generateId('stop'),
    title: 'Big Picture Overview',
    targetType: 'overview',
    ...(defaultViewId ? { viewId: defaultViewId } : {}),
    zoomTier: 'abstract',
    ...(doc.goal ? { note: doc.goal.slice(0, 220) } : {}),
  });

  if (doc.groups.length > 0) {
    for (const g of doc.groups.slice(0, 6)) {
      stops.push({
        id: generateId('stop'),
        title: g.label,
        targetType: 'group',
        targetId: g.id,
        ...(defaultViewId ? { viewId: defaultViewId } : {}),
        zoomTier: 'summary',
        ...(g.overview ? { note: g.overview.slice(0, 220) } : {}),
      });
    }
  } else {
    for (const c of doc.cards.slice(0, 5)) {
      stops.push({
        id: generateId('stop'),
        title: c.title || 'Card',
        targetType: 'card',
        targetId: c.id,
        ...(defaultViewId ? { viewId: defaultViewId } : {}),
        zoomTier: 'detail',
        ...(c.summary ? { note: c.summary.slice(0, 220) } : {}),
      });
    }
  }

  for (const v of doc.views || []) {
    if (v.kind === 'quadrant' || v.kind === 'axis') {
      stops.push({
        id: generateId('stop'),
        title: v.name,
        targetType: 'view',
        targetId: v.id,
        viewId: v.id,
        zoomTier: 'summary',
        note: v.quadrant
          ? `${v.quadrant.xLow} -> ${v.quadrant.xHigh} vs ${v.quadrant.yLow} -> ${v.quadrant.yHigh}`
          : v.axis
            ? `${v.axis.low} <-> ${v.axis.high}`
            : undefined,
      });
    }
  }

  return stops;
}

function normalizeAxisVisual(a: unknown): AxisVisualData | null {
  if (!a || typeof a !== 'object') return null;
  const o = a as Record<string, unknown>;
  if (
    !Number.isFinite(Number(o.x0)) ||
    !Number.isFinite(Number(o.x1)) ||
    !Number.isFinite(Number(o.y))
  ) {
    return null;
  }
  return {
    x0: Math.round(Number(o.x0)),
    x1: Math.round(Number(o.x1)),
    y: Math.round(Number(o.y)),
    low: typeof o.low === 'string' ? o.low.slice(0, 60) : 'Low',
    high: typeof o.high === 'string' ? o.high.slice(0, 60) : 'High',
  };
}

function normalizeQuadrantVisual(q: unknown): QuadrantVisualData | null {
  if (!q || typeof q !== 'object') return null;
  const o = q as Record<string, unknown>;
  const nums = [o.x0, o.x1, o.y0, o.y1, o.midX, o.midY].map(Number);
  if (nums.some(n => !Number.isFinite(n))) return null;
  return {
    x0: Math.round(nums[0]),
    x1: Math.round(nums[1]),
    y0: Math.round(nums[2]),
    y1: Math.round(nums[3]),
    midX: Math.round(nums[4]),
    midY: Math.round(nums[5]),
    xLow: typeof o.xLow === 'string' ? o.xLow.slice(0, 60) : 'Low X',
    xHigh: typeof o.xHigh === 'string' ? o.xHigh.slice(0, 60) : 'High X',
    yLow: typeof o.yLow === 'string' ? o.yLow.slice(0, 60) : 'Low Y',
    yHigh: typeof o.yHigh === 'string' ? o.yHigh.slice(0, 60) : 'High Y',
  };
}

function normalizeView(v: CanvasView, validCardIds: Set<string>): CanvasView | null {
  if (!v || typeof v !== 'object') return null;
  const id = typeof v.id === 'string' && v.id.trim() ? v.id.trim().slice(0, 64) : generateId('view');
  const name = typeof v.name === 'string' && v.name.trim() ? v.name.trim().slice(0, 60) : 'View';
  const kind: CanvasViewKind =
    v.kind === 'axis' || v.kind === 'quadrant' || v.kind === 'themes' ? v.kind : 'freeform';

  const positions: Record<string, { x: number; y: number }> = {};
  if (v.positions && typeof v.positions === 'object') {
    for (const cid of Object.keys(v.positions).sort()) {
      if (!validCardIds.has(cid)) continue;
      const p = v.positions[cid];
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
        positions[cid] = { x: Math.round(p.x), y: Math.round(p.y) };
      }
    }
  }

  const accents: Record<string, SemanticAccent> = {};
  if (v.accents && typeof v.accents === 'object') {
    for (const cid of Object.keys(v.accents).sort()) {
      if (!validCardIds.has(cid)) continue;
      const acc = v.accents[cid];
      if (typeof acc === 'string' && (SEMANTIC_ACCENTS as readonly string[]).includes(acc)) {
        accents[cid] = acc as SemanticAccent;
      }
    }
  }

  const roles: Record<string, string> = {};
  if (v.roles && typeof v.roles === 'object') {
    for (const cid of Object.keys(v.roles).sort()) {
      if (!validCardIds.has(cid)) continue;
      const role = v.roles[cid];
      if (typeof role === 'string' && role.trim()) {
        roles[cid] = role.trim().slice(0, 32);
      }
    }
  }

  const axis = normalizeAxisVisual(v.axis);
  const quadrant = normalizeQuadrantVisual(v.quadrant);

  const out: CanvasView = {
    id,
    name,
    kind,
    positions,
  };
  if (Object.keys(accents).length > 0) out.accents = accents;
  if (Object.keys(roles).length > 0) out.roles = roles;
  if (axis) out.axis = axis;
  if (quadrant) out.quadrant = quadrant;
  if (v.showOverlay === false) out.showOverlay = false;
  if (v.hideLinks === true) out.hideLinks = true;
  return out;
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
    sourceHash: typeof c.sourceHash === 'string' && c.sourceHash ? c.sourceHash : undefined,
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
 * - filters out dangling edges / empty groups / stale view card coordinates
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

  const cleanViews = doc.views
    ?.map(v => normalizeView(v, activeCardIds))
    .filter((v): v is CanvasView => Boolean(v));
  const shouldEmitViews =
    Boolean(cleanViews && cleanViews.length > 0) &&
    (cleanViews!.length > 1 ||
      Boolean(cleanViews![0].axis) ||
      Boolean(cleanViews![0].quadrant) ||
      Boolean(cleanViews![0].hideLinks) ||
      cleanViews![0].kind !== 'freeform' ||
      cleanViews![0].name !== 'Concept Map');

  const cleanBoardLenses = Array.isArray(doc.boardLenses)
    ? normalizePersonaList(doc.boardLenses, 'board').map(p => ({ ...p, scope: 'board' as const }))
    : [];
  const cleanStops = Array.isArray(doc.presentationStops)
    ? normalizePresentationStops(
        doc.presentationStops,
        activeCardIds,
        new Set(cleanGroups.map(g => g.id)),
        new Set((cleanViews || []).map(v => v.id))
      )
    : [];

  const cleanGoal = doc.goal?.trim().slice(0, 600);
  const out: CanvasDocument = {
    schemaVersion: SCHEMA_VERSION,
    canvasId: doc.canvasId,
    ...(cleanGoal ? { goal: cleanGoal } : {}),
    cards: sortedCards,
    groups: cleanGroups,
    edges: cleanEdges,
    ...(shouldEmitViews && cleanViews
      ? {
          views: cleanViews,
          activeViewId: cleanViews.some(v => v.id === doc.activeViewId)
            ? doc.activeViewId
            : cleanViews[0].id,
        }
      : {}),
    ...(cleanBoardLenses.length > 0 ? { boardLenses: cleanBoardLenses } : {}),
    ...(cleanStops.length > 0 ? { presentationStops: cleanStops } : {}),
    history: doc.history,
  };
  return JSON.stringify(out, null, 2) + '\n';
}

export function cloneDoc(doc: CanvasDocument): CanvasDocument {
  return structuredClone(doc);
}
