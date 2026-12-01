import { h } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { buildContextDigest } from '../shared/contextBudget';
import { computeCardContentHash } from '../shared/hash';
import {
  applyBack,
  applyOriginals,
  applyPinchApart,
  applyUndoArrangement,
  createHistoryEntry,
  getBackLabelForCard,
  hasLayoutHistory,
} from '../shared/history';
import {
  ParsedAccentClassify,
  ParsedQuadrantScores,
  ParsedUnfoldItem,
  localFallbackAbstract,
  parseAbstractResult,
  parseAccentClassifyResult,
  parseAxisScoresResult,
  parseBridgeResult,
  parseContinueDraftResult,
  parseContradictionScanResult,
  parseDistillDocumentResult,
  parseDistillGroupResult,
  parseLensResult,
  parseMergeResult,
  parseQuadrantScoresResult,
  parseSpotlightResult,
  parseThemeClustersResult,
  parseThreadReplyResult,
  parseUnfoldResult,
  splitSentences,
  unwrapMarkdown,
} from '../shared/parsers';
import {
  CanvasContextDigest,
  abstractPrompt,
  accentClassifyPrompt,
  axisScorePrompt,
  bridgePrompt,
  cardThreadPrompt,
  continueDraftPrompt,
  contradictionScanPrompt,
  customLensPrompt,
  distillDocumentPrompt,
  distillGroupPrompt,
  groupOverviewPrompt,
  mergePrompt,
  quadrantScorePrompt,
  spotlightPrompt,
  synthesizeMarkdownPrompt,
  themeClusterPrompt,
  thumbSvgPrompt,
  unfoldPrompt,
} from '../shared/prompts';
import { HostConfigState, HostToWebviewMessage, QueueJobInfo } from '../shared/protocol';
import {
  CanvasDocument,
  CanvasView,
  CanvasViewKind,
  Card,
  CardAttributes,
  CardLensView,
  CardSource,
  DEFAULT_LENS_PRESETS,
  DEFAULT_VIEW_ID,
  Edge,
  Group,
  MergeIntent,
  SemanticAccent,
  UnfoldMode,
  buildDefaultViewFromCards,
  cloneDoc,
  createCard,
  createEmptyCanvas,
  createPart,
  ensureCanvasViews,
  generateId,
  normalizeLensPresets,
  parseCanvasDocument,
  resolveLensPresetId,
  serializeCanvas,
  syncActiveViewFromCards,
} from '../shared/schema';
import { fallbackGlyphSvg, sanitizeSvg, svgToDataUri } from '../shared/svg';
import {
  cancelAllLlmJobs,
  cancelLlmJob,
  loadSavedViewState,
  onHostMessage,
  onQueueStateChange,
  postToHost,
  requestLlm,
  requestStructuredLlm,
  saveViewState,
} from './bridge';
import { CameraController, CameraState, WorldBounds } from './camera';
import { AboutModal } from './components/AboutModal';
import { ActionPalette, PaletteAction } from './components/ActionPalette';
import { ArrangeBar } from './components/ArrangeBar';
import { CardView, PendingContinuation, PendingPreview } from './components/CardView';
import { CustomAxisSheet } from './components/CustomAxisSheet';
import { DemoSheet } from './components/DemoSheet';
import { EdgesLayer } from './components/EdgesLayer';
import { ExportSheet, SynthesisDestination, SynthesisFormat } from './components/ExportSheet';
import { FocusBreadcrumb } from './components/FocusBreadcrumb';
import { GoalPopover } from './components/GoalPopover';
import { HelpPopover } from './components/HelpPopover';
import { ImportSheet, ImportStrategy } from './components/ImportSheet';
import { JobQueuePill } from './components/JobQueuePill';
import { LensPicker } from './components/LensPicker';
import { MergeSheet } from './components/MergeSheet';
import { Minimap } from './components/Minimap';
import { QuadrantSheet } from './components/QuadrantSheet';
import { ReaderModal } from './components/ReaderModal';
import { SelectionBar } from './components/SelectionBar';
import { SpotlightBar } from './components/SpotlightBar';
import { ThreadDrawer, ThreadTurn } from './components/ThreadDrawer';
import { ViewTabsBar } from './components/ViewTabsBar';
import { DemoScenarioId, buildDemoCanvas } from './demos';
import { Icon } from './icons';
import { ParsedImportDoc, ParsedListItem, ParsedSection, parseDocumentIntoSections } from './importParser';
import {
  AxisVisual,
  COLLAPSE_ZOOM_THRESHOLD,
  DEFAULT_CARD_WIDTH,
  QuadrantVisual,
  clamp,
  computeAxisLayout,
  computeBezierEdge,
  computeFitViewport,
  computeGroupBBox,
  computeQuadrantLayout,
  computeSiblingColumnLayout,
  computeThemeLayout,
  computeTidyLayout,
  estimateCardHeight,
  expandQuadrantBounds,
  findFreeSpot,
  getCardRect,
  isGroupCollapsed,
  resolveVisualOverlaps,
  zoomLevel,
} from './layout';
import { LocalSearchIndex } from './searchIndex';
import { SpatialGridIndex } from './spatialIndex';
import { NavDirection, findDirectionalNeighbor } from './spatialNav';

type CanvasMode = 'edit' | 'arrange';

interface MergeSuggestion {
  id: string;
  fromId: string;
  toId: string;
  reason: string;
  variant: 'merge' | 'contradiction';
  tension?: string;
}

interface PendingMerge {
  sourceId: string;
  targetId: string;
  origin: { x: number; y: number } | null;
  initialSteer?: string;
  preferredIntent?: MergeIntent;
}

interface PullSelection {
  cardId: string;
  partIndex: number;
  start: number;
  end: number;
}

interface PendingImport {
  parsed: ParsedImportDoc;
  src: CardSource | null;
}

interface MarqueeBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface ArrangeBaseline {
  positions: Record<string, { x: number; y: number }>;
  groups: Group[];
  attributes: Record<string, CardAttributes | undefined>;
  axis: AxisVisual | null;
  quadrant: QuadrantVisual | null;
}

function buildCardsSignature(cards: { id: string; title: string; summary: string }[]): string {
  return cards.map(c => `${c.id}:${c.title}:${c.summary.slice(0, 80)}`).join('|');
}

function buildCanvasContextForCards(
  doc: CanvasDocument,
  focusCardIds: string[] = [],
  tokenBudget = 1200
): CanvasContextDigest {
  return buildContextDigest(doc, focusCardIds, tokenBudget);
}

const EDIT_TIPS = [
  'Tip: Drag one note onto another to Merge or Group — or Shift+Drag to select multiple notes.',
  'Tip: Import Markdown bullet or numbered lists to turn every item into its own note.',
  'Tip: Drag any group header — or an Unfolded tray header — to move the whole cluster.',
  'Tip: Save a 2D Quadrant as a New View to edit notes inside it without losing your Concept Map.',
  'Tip: Press Ctrl+K (Cmd+K) for the Action Palette, L to toggle links, or M for the Minimap.',
];

function formatLlmError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
  const msg =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message: unknown }).message)
      : String(err);

  if (code === 'NoPermissions') {
    return 'Model access was declined. Run "Semantic Canvas: Select Language Model" and allow access.';
  }
  if (code === 'NotFound' || code === 'no_model') {
    return 'No language model is available. Sign in to Copilot or select Demo mode.';
  }
  if (code === 'Blocked') {
    return 'The model blocked this request.';
  }
  if (code === 'cancelled') {
    return 'Request cancelled.';
  }
  if (err instanceof SyntaxError) {
    return 'The model reply was not valid JSON. Try Regenerate.';
  }
  return `Reasoning failed: ${msg}`;
}

function getParentIdOfDerivedCard(card: Card): string | null {
  if (card.unfoldMeta?.parentCardId) return card.unfoldMeta.parentCardId;
  if (card.lensMeta?.sourceCardIds?.length === 1) return card.lensMeta.sourceCardIds[0];
  return null;
}

function buildCanvasMarkdownExport(doc: CanvasDocument, subsetIds?: Set<string>): string {
  const activeCards = subsetIds
    ? doc.cards.filter(c => subsetIds.has(c.id))
    : doc.cards;
  const cardById = new Map(activeCards.map(c => [c.id, c]));
  const groupedIds = new Set<string>();
  const lines: string[] = ['# Semantic Canvas Notes', ''];

  const renderCard = (c: Card) => {
    lines.push(`### ${c.title || 'Untitled'}`);
    if (c.summary) {
      lines.push('', `> ${c.summary}`);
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
    if (g.overview) lines.push(g.overview, '');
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

  return lines.join('\n').trim() + '\n';
}

function serializeForSynthesis(doc: CanvasDocument, subsetIds?: Set<string>): string {
  const activeCards = subsetIds
    ? doc.cards.filter(c => subsetIds.has(c.id))
    : doc.cards;
  const activeSet = new Set(activeCards.map(c => c.id));
  const payload = {
    groups: doc.groups
      .map(g => ({
        label: g.label,
        overview: g.overview,
        cardIds: g.cardIds.filter(id => activeSet.has(id)),
      }))
      .filter(g => g.cardIds.length > 0),
    cards: activeCards.map(c => ({
      id: c.id,
      kind: c.kind,
      title: c.title,
      summary: c.summary,
      text: c.parts.map(p => p.text).join('\n\n').slice(0, 1500),
      source: c.source?.title || c.source?.uri || null,
      unresolved: c.mergeMeta?.unresolved || c.distillMeta?.unresolved || [],
      lenses: (c.lenses || []).map(l => ({ label: l.label, summary: l.summary })),
    })),
  };
  return JSON.stringify(payload, null, 2).slice(0, 18000);
}

export function App() {
  const [doc, setDoc] = useState<CanvasDocument>(() => createEmptyCanvas());
  const docRef = useRef<CanvasDocument>(doc);
  docRef.current = doc;

  const initialView = useMemo(() => loadSavedViewState() || { S: 0.75, PX: 0, PY: 0 }, []);
  const [view, setViewRaw] = useState<CameraState>(() => initialView);
  const viewRef = useRef<CameraState>(view);
  viewRef.current = view;
  const [level, setLevel] = useState<0 | 1 | 2>(() => zoomLevel(initialView.S));
  const [collapsed, setCollapsed] = useState<boolean>(() => isGroupCollapsed(initialView.S));
  const [viewportBounds, setViewportBounds] = useState<WorldBounds>(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const hVal = typeof window !== 'undefined' ? window.innerHeight : 800;
    return {
      x0: -initialView.PX / initialView.S,
      y0: -initialView.PY / initialView.S,
      x1: (w - initialView.PX) / initialView.S,
      y1: (hVal - initialView.PY) / initialView.S,
    };
  });

  const cameraRef = useRef<CameraController | null>(null);
  if (!cameraRef.current) {
    cameraRef.current = new CameraController(initialView, {
      onTierChange: (nextLevel, nextCollapsed, nextState) => {
        viewRef.current = nextState;
        setLevel(nextLevel);
        setCollapsed(nextCollapsed);
        setViewRaw(nextState);
        setViewportBounds(cameraRef.current!.getWorldBounds());
      },
      onViewportMove: (nextBounds, nextState) => {
        viewRef.current = nextState;
        setViewportBounds(nextBounds);
      },
      onSettle: nextState => {
        viewRef.current = nextState;
        setViewRaw(nextState);
        setViewportBounds(cameraRef.current!.getWorldBounds());
        saveViewState(nextState);
      },
    });
  }

  const setView = useCallback((nextOrUpdater: CameraState | ((prev: CameraState) => CameraState)) => {
    const cam = cameraRef.current!;
    const next =
      typeof nextOrUpdater === 'function' ? nextOrUpdater(cam.getState()) : nextOrUpdater;
    cam.setState(next, { immediate: true });
    viewRef.current = cam.getState();
    setLevel(cam.getLevel());
    setCollapsed(cam.isCollapsed());
    setViewRaw(cam.getState());
    setViewportBounds(cam.getWorldBounds());
  }, []);

  useEffect(() => {
    const cam = cameraRef.current;
    const onResize = () => {
      if (cam) setViewportBounds(cam.getWorldBounds());
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      cam?.dispose();
    };
  }, []);

  const [mode, setMode] = useState<CanvasMode>('edit');
  const modeRef = useRef<CanvasMode>(mode);
  modeRef.current = mode;
  const arrangeBaselineRef = useRef<ArrangeBaseline | null>(null);
  const [arrangeDirty, setArrangeDirty] = useState(false);
  const [arrangeExitPromptOpen, setArrangeExitPromptOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [minimapOpen, setMinimapOpen] = useState(false);
  const [queueState, setQueueState] = useState<{ running: QueueJobInfo[]; queued: QueueJobInfo[] }>({
    running: [],
    queued: [],
  });
  const [threadWholeCanvas, setThreadWholeCanvas] = useState(false);
  const [spotlightLatencyMs, setSpotlightLatencyMs] = useState<number | null>(null);
  const spatialIndexRef = useRef<SpatialGridIndex>(new SpatialGridIndex(512));
  const searchIndexRef = useRef<LocalSearchIndex>(new LocalSearchIndex());
  const worldElRef = useRef<HTMLDivElement | null>(null);

  const [hostConfig, setHostConfig] = useState<HostConfigState>({
    modelLabel: '',
    modelAvailable: false,
    isDemo: false,
    maxConcurrentRequests: 2,
    lensPresets: DEFAULT_LENS_PRESETS,
  });
  const hostConfigRef = useRef(hostConfig);
  hostConfigRef.current = hostConfig;

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const selectedIdsRef = useRef<Set<string>>(selectedIds);
  selectedIdsRef.current = selectedIds;
  const [marquee, setMarquee] = useState<MarqueeBox | null>(null);
  const [selLensOpen, setSelLensOpen] = useState(false);

  const [busyCards, setBusyCards] = useState<Record<string, boolean>>({});
  const [imgBusyCards, setImgBusyCards] = useState<Record<string, boolean>>({});
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [editingSummaryId, setEditingSummaryId] = useState<string | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [cardMenus, setCardMenus] = useState<
    Record<string, false | 'unfold' | 'parts' | 'lens' | 'more'>
  >({});
  const [activeLensIdx, setActiveLensIdx] = useState<Record<string, number>>({});
  const [pendingPreviews, setPendingPreviews] = useState<Record<string, PendingPreview>>({});
  const [pendingContinuations, setPendingContinuations] = useState<
    Record<string, PendingContinuation>
  >({});
  const [threadAnchorIds, setThreadAnchorIds] = useState<string[]>([]);
  const [threadTurns, setThreadTurns] = useState<ThreadTurn[]>([]);
  const [threadBusy, setThreadBusy] = useState(false);
  const [recentSpawnIds, setRecentSpawnIds] = useState<string[]>([]);
  const [highlightedSents, setHighlightedSents] = useState<Record<string, number | null>>({});
  const [zIndices, setZIndices] = useState<Record<string, number>>({});
  const zCounterRef = useRef(10);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [dropGroupId, setDropGroupId] = useState<string | null>(null);
  const [fileDropActive, setFileDropActive] = useState(false);
  const [glidingIds, setGlidingIds] = useState<Set<string>>(() => new Set());
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [shiftHeld, setShiftHeld] = useState(false);

  const [pendingMerge, setPendingMerge] = useState<PendingMerge | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [suggestions, setSuggestions] = useState<MergeSuggestion[]>([]);
  const [axis, setAxis] = useState<AxisVisual | null>(null);
  const axisRef = useRef<AxisVisual | null>(axis);
  axisRef.current = axis;
  const [quadrant, setQuadrant] = useState<QuadrantVisual | null>(null);
  const quadrantRef = useRef<QuadrantVisual | null>(quadrant);
  quadrantRef.current = quadrant;
  const [quadrantSheetOpen, setQuadrantSheetOpen] = useState(false);
  const [activeAccentCriterion, setActiveAccentCriterion] = useState<string | null>(null);
  const sessionAttrCacheRef = useRef<Map<string, ParsedQuadrantScores | ParsedAccentClassify>>(
    new Map()
  );
  const [pullSel, setPullSel] = useState<PullSelection | null>(null);

  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [expMenuOpen, setExpMenuOpen] = useState(false);
  const [exportSheetOpen, setExportSheetOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [demoSheetOpen, setDemoSheetOpen] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);
  const [readerCardId, setReaderCardId] = useState<string | null>(null);
  const logoUrl = useMemo(
    () => (typeof document !== 'undefined' ? document.getElementById('app')?.dataset.logo || '' : ''),
    []
  );
  const [customAxisOpen, setCustomAxisOpen] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [spotlightQuery, setSpotlightQuery] = useState('');
  const [spotlightMode, setSpotlightMode] = useState<'local' | 'semantic'>('local');
  const [spotlightBusy, setSpotlightBusy] = useState(false);
  const [semanticMatches, setSemanticMatches] = useState<Map<string, string>>(() => new Map());
  const [distillingGroupId, setDistillingGroupId] = useState<string | null>(null);
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [cfgOpen, setCfgOpen] = useState(false);
  const [hintHidden, setHintHidden] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastOn, setToastOn] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const measuredHeightsRef = useRef<Map<string, number>>(new Map());
  const [measureTick, setMeasureTick] = useState(0);
  const measureRafRef = useRef<number | null>(null);
  const revMapRef = useRef<Map<string, number>>(new Map());
  const groupOverviewBusyRef = useRef<Set<string>>(new Set());
  const loadedRef = useRef(false);
  const loadingDocRef = useRef(false);
  const lastPushedRef = useRef('');
  const viewRestoredRef = useRef(Boolean(initialView));
  const persistTimerRef = useRef<number | null>(null);

  const handleMeasureHeight = useCallback((id: string, hVal: number) => {
    if (hVal <= 0) return;
    const prev = measuredHeightsRef.current.get(id);
    if (prev !== hVal) {
      measuredHeightsRef.current.set(id, hVal);
      if (measureRafRef.current === null) {
        measureRafRef.current = window.requestAnimationFrame(() => {
          measureRafRef.current = null;
          setMeasureTick(t => t + 1);
        });
      }
    }
  }, []);

  const toast = useCallback((message: string) => {
    setToastMsg(message);
    setToastOn(true);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastOn(false), 4500);
  }, []);

  const schedulePersist = useCallback((nextDoc: CanvasDocument) => {
    if (loadingDocRef.current) return;
    if (persistTimerRef.current) window.clearTimeout(persistTimerRef.current);
    persistTimerRef.current = window.setTimeout(() => {
      const serialized = serializeCanvas(nextDoc);
      if (serialized === lastPushedRef.current) return;
      lastPushedRef.current = serialized;
      postToHost({ type: 'edit', text: serialized });
    }, 350);
  }, []);

  const updateDoc = useCallback(
    (updater: (prev: CanvasDocument) => CanvasDocument, options?: { persist?: boolean }) => {
      const shouldPersist = options?.persist !== false;
      setDoc(prev => {
        const next = updater(prev);
        if (next !== prev && next.views && next.views.length > 0 && modeRef.current === 'edit') {
          syncActiveViewFromCards(next);
        }
        docRef.current = next;
        if (shouldPersist) {
          setHasUnsaved(true);
          schedulePersist(next);
        }
        return next;
      });
    },
    [schedulePersist]
  );

  useEffect(() => onQueueStateChange(setQueueState), []);

  const handleSaveCanvas = useCallback(() => {
    if (persistTimerRef.current) {
      window.clearTimeout(persistTimerRef.current);
      persistTimerRef.current = null;
    }
    const serialized = serializeCanvas(docRef.current);
    lastPushedRef.current = serialized;
    postToHost({ type: 'save', text: serialized });
  }, []);

  const handleClearCanvas = useCallback(() => {
    setClearConfirmOpen(false);
    setExpMenuOpen(false);
    setSelectedIds(new Set());
    setPendingMerge(null);
    setPendingPreviews({});
    setPendingContinuations({});
    setThreadAnchorIds([]);
    setThreadTurns([]);
    setRecentSpawnIds([]);
    setSuggestions([]);
    setAxis(null);
    setQuadrant(null);
    setActiveAccentCriterion(null);
    updateDoc(prev => ({
      ...createEmptyCanvas(prev.canvasId),
    }));
    toast('Canvas cleared. Press Ctrl+Z to undo.');
  }, [toast, updateDoc]);

  const handleCopyMarkdown = useCallback(() => {
    setExpMenuOpen(false);
    if (docRef.current.cards.length === 0) {
      toast('Canvas is empty.');
      return;
    }
    const md = buildCanvasMarkdownExport(docRef.current);
    postToHost({ type: 'copyText', text: md });
    toast('Copied canvas as Markdown to clipboard.');
  }, [toast]);

  const handleExportJson = useCallback(() => {
    setExpMenuOpen(false);
    postToHost({ type: 'exportJson', text: serializeCanvas(docRef.current) });
  }, []);

  const handleSynthesizeToMarkdown = useCallback(
    async (
      format: SynthesisFormat,
      useSelection: boolean,
      customInstructions: string,
      destination: SynthesisDestination
    ) => {
      setExportBusy(true);
      try {
        const subset =
          useSelection && selectedIdsRef.current.size >= 2 ? selectedIdsRef.current : undefined;
        const serialized = serializeForSynthesis(docRef.current, subset);
        const prompt = synthesizeMarkdownPrompt(
          format,
          serialized,
          customInstructions,
          buildCanvasContextForCards(docRef.current)
        );
        const { promise } = requestLlm(prompt, 'smart');
        const raw = await promise;
        const md = unwrapMarkdown(raw);
        if (destination === 'file') {
          const slug = format.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          postToHost({ type: 'saveMarkdown', content: md, suggestedName: `${slug}.md` });
          toast('Choose where to save your synthesized Markdown file.');
        } else {
          postToHost({ type: 'openMarkdown', content: md });
          toast('Opened synthesized Markdown in a new editor tab.');
        }
        setExportSheetOpen(false);
      } catch (err) {
        toast(formatLlmError(err));
      } finally {
        setExportBusy(false);
      }
    },
    [toast]
  );

  const handleRemoveFromGroup = useCallback(
    (cardIds: string[]) => {
      if (cardIds.length === 0) return;
      const removeSet = new Set(cardIds);
      updateDoc(prev => {
        const next = cloneDoc(prev);
        for (const c of next.cards) {
          if (removeSet.has(c.id)) c.groupId = null;
        }
        next.groups = next.groups
          .map(g => ({ ...g, cardIds: g.cardIds.filter(id => !removeSet.has(id)) }))
          .filter(g => g.cardIds.length > 0);
        return next;
      });
      toast(
        cardIds.length === 1
          ? 'Removed card from group.'
          : `Removed ${cardIds.length} cards from groups.`
      );
    },
    [toast, updateDoc]
  );

  const handleRenameGroup = useCallback(
    (groupId: string, label: string) => {
      setEditingGroupId(null);
      const trimmed = label.trim();
      if (!trimmed) return;
      updateDoc(prev => {
        const next = cloneDoc(prev);
        const g = next.groups.find(x => x.id === groupId);
        if (g && g.label !== trimmed) {
          g.label = trimmed.slice(0, 60);
        }
        return next;
      });
    },
    [updateDoc]
  );

  const handleGroupCards = useCallback(
    (cardIds: string[], customLabel?: string, anchorPair?: { sourceId: string; targetId: string }) => {
      const uniqueIds = [...new Set(cardIds)];
      if (uniqueIds.length < 2) return;
      const idSet = new Set(uniqueIds);
      const cleanLabel = (customLabel || '').trim().slice(0, 60);

      let joinedExistingLabel: string | null = null;
      updateDoc(prev => {
        const next = cloneDoc(prev);
        // When grouping from drag-and-drop (source onto target), place source neatly beside target
        if (anchorPair) {
          const src = next.cards.find(c => c.id === anchorPair.sourceId);
          const tgt = next.cards.find(c => c.id === anchorPair.targetId);
          if (src && tgt) {
            const tgtRect = getCardRect(tgt, measuredHeightsRef.current);
            const srcRect = getCardRect(src, measuredHeightsRef.current);
            const [fx, fy] = findFreeSpot(
              tgtRect.x + tgtRect.w + 28,
              tgtRect.y,
              srcRect.w,
              srcRect.h,
              next.cards,
              new Set([src.id]),
              measuredHeightsRef.current
            );
            src.x = fx;
            src.y = fy;
          }
        }

        // If dragging onto a card that already belongs to a group (or vice versa) and no explicit new name was given, join that group
        let existingGroup: Group | undefined;
        if (anchorPair && !cleanLabel) {
          const tgtCard = next.cards.find(c => c.id === anchorPair.targetId);
          const srcCard = next.cards.find(c => c.id === anchorPair.sourceId);
          const preferredGid = tgtCard?.groupId || srcCard?.groupId || null;
          if (preferredGid) {
            existingGroup = next.groups.find(g => g.id === preferredGid);
          }
        }

        if (existingGroup) {
          joinedExistingLabel = existingGroup.label;
          for (const g of next.groups) {
            if (g.id !== existingGroup.id) {
              g.cardIds = g.cardIds.filter(id => !idSet.has(id));
            }
          }
          for (const id of uniqueIds) {
            if (!existingGroup.cardIds.includes(id)) existingGroup.cardIds.push(id);
            const c = next.cards.find(x => x.id === id);
            if (c) c.groupId = existingGroup.id;
          }
          next.groups = next.groups.filter(g => g.cardIds.length > 0);
        } else {
          for (const g of next.groups) {
            g.cardIds = g.cardIds.filter(id => !idSet.has(id));
          }
          next.groups = next.groups.filter(g => g.cardIds.length > 0);
          const newGroup: Group = {
            id: generateId('g'),
            label: cleanLabel || 'New Group',
            kind: 'theme',
            overview: '',
            cardIds: uniqueIds,
            source: null,
          };
          next.groups.push(newGroup);
          for (const c of next.cards) {
            if (idSet.has(c.id)) c.groupId = newGroup.id;
          }
        }
        return next;
      });
      setSelectedIds(new Set());
      if (joinedExistingLabel) {
        toast(`Added to group “${joinedExistingLabel}”.`);
      } else {
        toast(`Grouped ${uniqueIds.length} cards. Drag the group label to move or double-click to rename.`);
      }
    },
    [toast, updateDoc]
  );

  const handleCommitEditTitle = useCallback(
    (id: string, val: string) => {
      setEditingTitleId(null);
      const trimmed = val.trim();
      if (!trimmed) return;
      updateDoc(prev => {
        const next = cloneDoc(prev);
        const target = next.cards.find(c => c.id === id);
        if (target && trimmed !== target.title) {
          target.title = trimmed.slice(0, 80);
          target.heading = target.title;
        }
        return next;
      });
    },
    [updateDoc]
  );

  const handleCutEdge = useCallback(
    (edgeId: string) => {
      updateDoc(prev => {
        const next = cloneDoc(prev);
        const edge = next.edges.find(e => e.id === edgeId);
        if (!edge) return prev;
        next.edges = next.edges.filter(e => e.id !== edgeId);
        // Detach derived parent linkage on the target card so it becomes a standalone card
        const target = next.cards.find(c => c.id === edge.to);
        if (target) {
          if (target.unfoldMeta?.parentCardId === edge.from) {
            delete target.unfoldMeta;
          }
          if (target.lensMeta?.sourceCardIds?.includes(edge.from)) {
            target.lensMeta.sourceCardIds = target.lensMeta.sourceCardIds.filter(
              id => id !== edge.from
            );
          }
        }
        return next;
      });
      toast('Link cut.');
    },
    [toast, updateDoc]
  );

  const handleUnlinkCard = useCallback(
    (cardId: string) => {
      updateDoc(prev => {
        const next = cloneDoc(prev);
        next.edges = next.edges.filter(
          e => e.kind === 'import_hierarchy' || (e.from !== cardId && e.to !== cardId)
        );
        const card = next.cards.find(c => c.id === cardId);
        if (card) {
          delete card.unfoldMeta;
          if (card.lensMeta) card.lensMeta.sourceCardIds = [];
          card.branchCollapsed = false;
        }
        for (const other of next.cards) {
          if (other.unfoldMeta?.parentCardId === cardId) delete other.unfoldMeta;
          if (other.lensMeta?.sourceCardIds?.includes(cardId)) {
            other.lensMeta.sourceCardIds = other.lensMeta.sourceCardIds.filter(id => id !== cardId);
          }
        }
        return next;
      });
      toast('Card unlinked from connected cards.');
    },
    [toast, updateDoc]
  );

  /* ---------------- Phase 3: Bridge, Distill Group, Spotlight, Contradiction Scan ---------------- */
  const handleBridgeCards = useCallback(
    async (fromId: string, toId: string) => {
      const fromCard = docRef.current.cards.find(c => c.id === fromId);
      const toCard = docRef.current.cards.find(c => c.id === toId);
      if (!fromCard || !toCard) return;

      toast('Finding missing link…');
      setSelectedIds(new Set());
      try {
        const prompt = bridgePrompt(
          {
            id: fromCard.id,
            title: fromCard.title,
            text: fromCard.parts.map(p => p.text).join('\n'),
          },
          {
            id: toCard.id,
            title: toCard.title,
            text: toCard.parts.map(p => p.text).join('\n'),
          },
          undefined,
          buildCanvasContextForCards(docRef.current, [fromId, toId])
        );
        const parsed = await requestStructuredLlm({
          prompt,
          tier: 'smart',
          label: 'Bridge cards',
          schemaHint: '{"title":"...","summary":"...","body":"...","relation":"..."}',
          parse: parseBridgeResult,
        });

        const curFrom = docRef.current.cards.find(c => c.id === fromId);
        const curTo = docRef.current.cards.find(c => c.id === toId);
        if (!curFrom || !curTo) return;

        const rA = getCardRect(curFrom, measuredHeightsRef.current);
        const rB = getCardRect(curTo, measuredHeightsRef.current);
        const bridgeW = 360;
        const part = createPart(parsed.body);
        const estH = estimateCardHeight({ width: bridgeW, parts: [part] });
        const midX = (rA.x + rA.w / 2 + rB.x + rB.w / 2) / 2 - bridgeW / 2;
        const midY = (rA.y + rA.h / 2 + rB.y + rB.h / 2) / 2 - estH / 2;
        const [fx, fy] = findFreeSpot(
          midX,
          midY,
          bridgeW,
          estH,
          docRef.current.cards,
          undefined,
          measuredHeightsRef.current
        );

        const bridgeCard = createCard({
          kind: 'bridge',
          x: fx,
          y: fy,
          width: bridgeW,
          title: parsed.title,
          summary: parsed.summary,
          status: 'ready',
          parts: [part],
          bridgeMeta: {
            fromCardId: fromId,
            toCardId: toId,
            relation: parsed.relation,
          },
        });
        const edge1: Edge = {
          id: generateId('e'),
          from: fromId,
          to: bridgeCard.id,
          kind: 'bridge',
          style: 'dashed',
          label: parsed.relation,
        };
        const edge2: Edge = {
          id: generateId('e'),
          from: bridgeCard.id,
          to: toId,
          kind: 'bridge',
          style: 'dashed',
          label: parsed.relation,
        };
        const entry = createHistoryEntry({
          op: 'bridge',
          targetIds: [bridgeCard.id],
          createdIds: { cards: [bridgeCard.id], edges: [edge1.id, edge2.id] },
        });

        updateDoc(prev => {
          const next = cloneDoc(prev);
          next.cards.push(bridgeCard);
          next.edges.push(edge1, edge2);
          next.history.push(entry);
          return next;
        });
        setRecentSpawnIds([bridgeCard.id]);
        toast(`Bridged with “${parsed.title}”.`);
      } catch (err) {
        toast(formatLlmError(err));
      }
    },
    [toast, updateDoc]
  );

  const handleDistillGroup = useCallback(
    async (groupId: string) => {
      const group = docRef.current.groups.find(g => g.id === groupId);
      if (!group || distillingGroupId) return;
      const memberSet = new Set(group.cardIds);
      const members = docRef.current.cards.filter(c => memberSet.has(c.id));
      if (members.length === 0) return;

      setDistillingGroupId(groupId);
      toast(`Distilling “${group.label}”…`);
      try {
        const cardInputs = members.map(m => ({
          id: m.id,
          partId: m.parts[0]?.id || generateId('p'),
          title: m.title,
          text: m.parts.map(p => p.text).join('\n'),
        }));
        const allParts = members.flatMap(m => m.parts.map(p => structuredClone(p)));
        const validPartIds = allParts.map(p => p.id);
        const prompt = distillGroupPrompt(
          group.label,
          cardInputs,
          buildCanvasContextForCards(docRef.current, members.map(m => m.id))
        );
        const parsed = await requestStructuredLlm({
          prompt,
          tier: 'smart',
          label: `Distill: ${group.label}`,
          schemaHint: '{"title":"...","summary":"...","themes":[],"unresolved":[],"attributions":[]}',
          parse: raw => parseDistillGroupResult(raw, validPartIds),
        });

        const curGroup = docRef.current.groups.find(g => g.id === groupId);
        if (!curGroup) return;
        const curMemberSet = new Set(curGroup.cardIds);
        const curMembers = docRef.current.cards.filter(c => curMemberSet.has(c.id));
        const bbox = computeGroupBBox(curGroup, docRef.current.cards, measuredHeightsRef.current);
        const cx = bbox ? Math.round((bbox.x0 + bbox.x1) / 2 - DEFAULT_CARD_WIDTH / 2) : curMembers[0]?.x || 0;
        const cy = bbox ? Math.round((bbox.y0 + bbox.y1) / 2 - 90) : curMembers[0]?.y || 0;

        const distilledCard = createCard({
          kind: 'distilled',
          x: cx,
          y: cy,
          width: DEFAULT_CARD_WIDTH,
          title: parsed.title,
          summary: parsed.summary,
          status: 'ready',
          parts: allParts,
          source: curGroup.source,
          distillMeta: {
            sourceGroupId: curGroup.id,
            sourceGroupLabel: curGroup.label,
            sourceCardIds: curMembers.map(m => m.id),
            themes: parsed.themes,
            unresolved: parsed.unresolved,
            attributions: parsed.attributions,
          },
        });

        const replacedEdges = docRef.current.edges.filter(
          e => curMemberSet.has(e.from) || curMemberSet.has(e.to)
        );
        const entry = createHistoryEntry({
          op: 'distill_group',
          targetIds: [distilledCard.id],
          createdIds: { cards: [distilledCard.id] },
          snapshot: {
            replacedCards: curMembers,
            replacedGroups: [curGroup],
            replacedEdges,
          },
        });

        updateDoc(prev => {
          const next = cloneDoc(prev);
          next.cards = next.cards.filter(c => !curMemberSet.has(c.id));
          next.cards.push(distilledCard);
          next.groups = next.groups.filter(g => g.id !== groupId);
          next.edges = next.edges.filter(
            e => !curMemberSet.has(e.from) && !curMemberSet.has(e.to)
          );
          next.history.push(entry);
          return next;
        });
        toast(`Distilled “${curGroup.label}” into 1 card. Click Expand group to restore.`);
      } catch (err) {
        toast(formatLlmError(err));
      } finally {
        setDistillingGroupId(null);
      }
    },
    [distillingGroupId, toast, updateDoc]
  );

  const handleRunSemanticSpotlight = useCallback(async () => {
    const q = spotlightQuery.trim();
    if (!q) return;
    const list = docRef.current.cards.slice(0, 40);
    if (list.length === 0) return;

    setSpotlightBusy(true);
    try {
      const prompt = spotlightPrompt(
        q,
        list.map(c => ({ id: c.id, title: c.title, summary: c.summary })),
        buildCanvasContextForCards(docRef.current)
      );
      const matches = await requestStructuredLlm({
        prompt,
        tier: 'fast',
        label: 'Semantic spotlight',
        schemaHint: '{"matches":[{"cardId":"c_1","score":0.85,"reason":"..."}]}',
        parse: raw => parseSpotlightResult(raw, list.map(c => c.id)),
      });
      const nextMap = new Map<string, string>();
      for (const m of matches) nextMap.set(m.cardId, m.reason);
      setSemanticMatches(nextMap);
      setSpotlightMode('semantic');
      if (matches.length === 0) {
        toast('No semantic matches found for that query.');
      }
    } catch (err) {
      toast(formatLlmError(err));
    } finally {
      setSpotlightBusy(false);
    }
  }, [spotlightQuery, toast]);

  const handleContradictionScan = useCallback(async () => {
    setOrgMenuOpen(false);
    const list = docRef.current.cards
      .filter(c => !collapsedBranchHiddenIdsRef.current.has(c.id))
      .slice(0, 40);
    if (list.length < 2) {
      toast('Add at least two cards to scan for contradictions.');
      return;
    }
    toast('Scanning for contradictions…');
    try {
      const prompt = contradictionScanPrompt(
        list.map(c => ({ id: c.id, title: c.title, summary: c.summary })),
        buildCanvasContextForCards(docRef.current)
      );
      const found = await requestStructuredLlm({
        prompt,
        tier: 'smart',
        label: 'Contradiction scan',
        schemaHint: '{"contradictions":[{"cardIds":["c_1","c_2"],"tension":"...","reason":"..."}]}',
        parse: raw => parseContradictionScanResult(raw, list.map(c => c.id)),
      });
      if (found.length === 0) {
        toast('No substantive contradictions detected.');
        return;
      }
      setSuggestions(
        found.map(f => ({
          id: generateId('con'),
          fromId: f.cardIds[0],
          toId: f.cardIds[1],
          reason: f.reason,
          tension: f.tension,
          variant: 'contradiction',
        }))
      );
      toast(`Found ${found.length} ${found.length === 1 ? 'tension' : 'tensions'} across cards.`);
    } catch (err) {
      toast(formatLlmError(err));
    }
  }, [toast]);

  const triggerGlide = useCallback((ids: string[]) => {
    setGlidingIds(new Set(ids));
    window.setTimeout(() => setGlidingIds(new Set()), 600);
  }, []);

  // Compute hidden cards from collapsed groups AND persisted collapsed child branches
  const { branchChildCounts, collapsedBranchHiddenIds } = useMemo(() => {
    const counts = new Map<string, number>();
    const childrenByParent = new Map<string, string[]>();
    for (const c of doc.cards) {
      const pid = getParentIdOfDerivedCard(c);
      if (!pid) continue;
      counts.set(pid, (counts.get(pid) || 0) + 1);
      const list = childrenByParent.get(pid) || [];
      list.push(c.id);
      childrenByParent.set(pid, list);
    }

    const hidden = new Set<string>();
    const queue: string[] = [];
    for (const c of doc.cards) {
      if (c.branchCollapsed) {
        const kids = childrenByParent.get(c.id) || [];
        queue.push(...kids);
      }
    }
    while (queue.length > 0) {
      const id = queue.shift()!;
      if (hidden.has(id)) continue;
      hidden.add(id);
      const grandkids = childrenByParent.get(id) || [];
      queue.push(...grandkids);
    }

    return { branchChildCounts: counts, collapsedBranchHiddenIds: hidden };
  }, [doc.cards]);

  const collapsedBranchHiddenIdsRef = useRef<Set<string>>(collapsedBranchHiddenIds);
  collapsedBranchHiddenIdsRef.current = collapsedBranchHiddenIds;

  const fitAll = useCallback((targetCards?: Card[]) => {
    const hidden = collapsedBranchHiddenIdsRef.current;
    const list = (targetCards ?? docRef.current.cards).filter(c => !hidden.has(c.id));
    const q = !targetCards ? quadrantRef.current : null;
    const ax = !targetCards ? axisRef.current : null;
    const extraBounds = q
      ? { x0: q.x0 - 30, y0: q.y0 - 110, x1: q.x1 + 30, y1: q.y1 + 85 }
      : ax
        ? { x0: ax.x0 - 20, y0: ax.y - 60, x1: ax.x1 + 20, y1: ax.y + 40 }
        : null;
    const hasTopSubbar =
      modeRef.current === 'arrange' ||
      (docRef.current.views && docRef.current.views.length > 1) ||
      Boolean(q) ||
      Boolean(ax);
    const fitted = computeFitViewport(
      list,
      window.innerWidth,
      window.innerHeight,
      measuredHeightsRef.current,
      extraBounds,
      hasTopSubbar ? 56 : 0
    );
    if (fitted) setView(fitted);
  }, []);

  const handleLoadDemo = useCallback(
    (scenarioId: DemoScenarioId) => {
      const demoDoc = buildDemoCanvas(scenarioId, docRef.current.canvasId);
      setDemoSheetOpen(false);
      setHelpOpen(false);
      setSelectedIds(new Set());
      setPendingMerge(null);
      setPendingPreviews({});
      setRecentSpawnIds([]);
      setSuggestions([]);
      setAxis(null);
      setQuadrant(null);
      setActiveAccentCriterion(null);
      setMode('edit');
      arrangeBaselineRef.current = null;
      setArrangeDirty(false);
      updateDoc(() => demoDoc);
      window.setTimeout(() => fitAll(demoDoc.cards), 40);
      toast(
        scenarioId === 'tasks'
          ? 'Loaded Task Backlog demo. Try Arrange → 2D Quadrant (Effort × Impact)!'
          : 'Loaded Conceptual Problem demo. Try flipping Lenses or dragging cards together!'
      );
    },
    [fitAll, toast, updateDoc]
  );

  /* ---------------- Edit Mode <-> Arrange Mode & Saved Spatial Views ---------------- */
  const activeSavedView = useMemo(() => {
    if (doc.views && doc.views.length > 0) {
      return doc.views.find(v => v.id === doc.activeViewId) || doc.views[0];
    }
    return null;
  }, [doc.activeViewId, doc.views]);

  const effectiveViews = useMemo(() => {
    if (doc.views && doc.views.length > 0) return doc.views;
    return [buildDefaultViewFromCards(doc.cards)];
  }, [doc.cards, doc.views]);

  const activeViewId = activeSavedView?.id || DEFAULT_VIEW_ID;
  const hideLinks = Boolean(activeSavedView?.hideLinks);
  const overlayVisible = activeSavedView ? activeSavedView.showOverlay !== false : true;

  const suggestedArrangeViewName = useMemo(() => {
    if (quadrant) {
      const xPart = quadrant.xHigh.replace(/^(High|More)\s+/i, '').trim() || quadrant.xHigh;
      const yPart = quadrant.yHigh.replace(/^(High|More)\s+/i, '').trim() || quadrant.yHigh;
      return `${xPart} × ${yPart}`.slice(0, 48);
    }
    if (axis) {
      return `${axis.low} ↔ ${axis.high}`.slice(0, 48);
    }
    if (activeAccentCriterion) {
      return `Color: ${activeAccentCriterion}`.slice(0, 48);
    }
    if (doc.groups.length > 0) {
      return 'Theme Groups';
    }
    return `View ${effectiveViews.length + 1}`;
  }, [activeAccentCriterion, axis, doc.groups.length, effectiveViews.length, quadrant]);

  const enterArrangeMode = useCallback(() => {
    if (modeRef.current === 'arrange') return;
    arrangeBaselineRef.current = {
      positions: Object.fromEntries(docRef.current.cards.map(c => [c.id, { x: c.x, y: c.y }])),
      groups: structuredClone(docRef.current.groups),
      attributes: Object.fromEntries(
        docRef.current.cards.map(c => [
          c.id,
          c.attributes ? structuredClone(c.attributes) : undefined,
        ])
      ),
      axis: axisRef.current,
      quadrant: quadrantRef.current,
    };
    setArrangeDirty(false);
    setArrangeExitPromptOpen(false);
    setSelectedIds(new Set());
    setSelLensOpen(false);
    setPendingMerge(null);
    setOrgMenuOpen(false);
    setMode('arrange');
  }, []);

  const cancelArrangeMode = useCallback(() => {
    const base = arrangeBaselineRef.current;
    arrangeBaselineRef.current = null;
    setArrangeExitPromptOpen(false);
    if (base && arrangeDirty) {
      triggerGlide(docRef.current.cards.map(c => c.id));
      updateDoc(
        prev => {
          const next = cloneDoc(prev);
          const cardToGroup = new Map<string, string>();
          for (const g of base.groups) {
            for (const cid of g.cardIds) cardToGroup.set(cid, g.id);
          }
          for (const c of next.cards) {
            const pos = base.positions[c.id];
            if (pos) {
              c.x = pos.x;
              c.y = pos.y;
            }
            c.groupId = cardToGroup.get(c.id) ?? null;
            if (c.id in base.attributes) {
              const prevAttr = base.attributes[c.id];
              if (prevAttr) c.attributes = structuredClone(prevAttr);
              else delete c.attributes;
            }
          }
          next.groups = structuredClone(base.groups);
          return next;
        },
        { persist: false }
      );
      setAxis(base.axis);
      setQuadrant(base.quadrant);
      setActiveAccentCriterion(null);
    }
    setArrangeDirty(false);
    setMode('edit');
  }, [arrangeDirty, triggerGlide, updateDoc]);

  const requestExitArrangeMode = useCallback(() => {
    if (modeRef.current !== 'arrange') return;
    if (!arrangeDirty) {
      cancelArrangeMode();
      return;
    }
    setArrangeExitPromptOpen(true);
  }, [arrangeDirty, cancelArrangeMode]);

  const applyArrangeMode = useCallback(() => {
    const base = arrangeBaselineRef.current;
    arrangeBaselineRef.current = null;
    setArrangeExitPromptOpen(false);
    const curAxis = axisRef.current;
    const curQuad = quadrantRef.current;
    if (base && arrangeDirty) {
      const entry = createHistoryEntry({
        op: 'layout',
        targetIds: docRef.current.cards.map(c => c.id),
        createdIds: { groups: docRef.current.groups.map(g => g.id) },
        snapshot: {
          previousPositions: base.positions,
          replacedGroups: base.groups,
          previousAttributes: base.attributes,
        },
      });
      updateDoc(prev => {
        const next = cloneDoc(prev);
        next.history.push(entry);
        // Persist quadrant/axis overlay on the active view so Edit Mode & reloads retain it
        if (curQuad || curAxis || (next.views && next.views.length > 0)) {
          const activeV = ensureCanvasViews(next);
          activeV.axis = curAxis ? structuredClone(curAxis) : null;
          activeV.quadrant = curQuad ? structuredClone(curQuad) : null;
          activeV.kind = curQuad ? 'quadrant' : curAxis ? 'axis' : activeV.kind;
          activeV.showOverlay = true;
          syncActiveViewFromCards(next);
        }
        return next;
      });
      toast('Arrangement applied — you can edit cards here freely.');
    }
    setArrangeDirty(false);
    setMode('edit');
  }, [arrangeDirty, toast, updateDoc]);

  const saveArrangeAsNewView = useCallback(
    (customName?: string) => {
      const base = arrangeBaselineRef.current;
      arrangeBaselineRef.current = null;
      setArrangeExitPromptOpen(false);
      const curAxis = axisRef.current;
      const curQuad = quadrantRef.current;
      const viewName = (customName || suggestedArrangeViewName).trim().slice(0, 60) || 'Saved View';
      const kind: CanvasViewKind = curQuad
        ? 'quadrant'
        : curAxis
          ? 'axis'
          : docRef.current.groups.length > 0
            ? 'themes'
            : 'freeform';

      updateDoc(prev => {
        const next = cloneDoc(prev);
        // Preserve the original active view's pre-Arrange baseline coordinates/overlay
        const prevActive = ensureCanvasViews(next);
        if (base) {
          prevActive.positions = structuredClone(base.positions);
          const baseAccents: Record<string, SemanticAccent> = {};
          const baseRoles: Record<string, string> = {};
          for (const [cid, attr] of Object.entries(base.attributes)) {
            if (attr?.accent) baseAccents[cid] = attr.accent;
            if (attr?.role) baseRoles[cid] = attr.role;
          }
          if (Object.keys(baseAccents).length > 0) prevActive.accents = baseAccents;
          else delete prevActive.accents;
          if (Object.keys(baseRoles).length > 0) prevActive.roles = baseRoles;
          else delete prevActive.roles;
          prevActive.axis = base.axis ? structuredClone(base.axis) : null;
          prevActive.quadrant = base.quadrant ? structuredClone(base.quadrant) : null;
        }

        const newPositions: Record<string, { x: number; y: number }> = {};
        const newAccents: Record<string, SemanticAccent> = {};
        const newRoles: Record<string, string> = {};
        for (const c of next.cards) {
          newPositions[c.id] = { x: Math.round(c.x), y: Math.round(c.y) };
          if (c.attributes?.accent) newAccents[c.id] = c.attributes.accent;
          if (c.attributes?.role) newRoles[c.id] = c.attributes.role;
        }

        const newView: CanvasView = {
          id: generateId('view'),
          name: viewName,
          kind,
          positions: newPositions,
          ...(Object.keys(newAccents).length > 0 ? { accents: newAccents } : {}),
          ...(Object.keys(newRoles).length > 0 ? { roles: newRoles } : {}),
          ...(curAxis ? { axis: structuredClone(curAxis) } : {}),
          ...(curQuad ? { quadrant: structuredClone(curQuad) } : {}),
          showOverlay: true,
        };
        next.views!.push(newView);
        next.activeViewId = newView.id;
        return next;
      });

      setArrangeDirty(false);
      setMode('edit');
      toast(`Saved “${viewName}” view — edit cards freely or switch views anytime.`);
    },
    [suggestedArrangeViewName, toast, updateDoc]
  );

  const handleSelectView = useCallback(
    (targetViewId: string) => {
      if (modeRef.current === 'arrange') return;
      const curDoc = docRef.current;
      const targetView = curDoc.views?.find(v => v.id === targetViewId);
      if (!targetView || targetView.id === curDoc.activeViewId) return;

      triggerGlide(curDoc.cards.map(c => c.id));
      updateDoc(prev => {
        const next = cloneDoc(prev);
        syncActiveViewFromCards(next);
        const tv = next.views?.find(v => v.id === targetViewId);
        if (!tv) return prev;
        next.activeViewId = tv.id;
        for (const c of next.cards) {
          const pos = tv.positions[c.id];
          if (pos) {
            c.x = Math.round(pos.x);
            c.y = Math.round(pos.y);
          }
          const nextAcc = tv.accents?.[c.id];
          const nextRole = tv.roles?.[c.id];
          if (nextAcc || nextRole) {
            c.attributes = {
              ...(c.attributes || {}),
              ...(nextAcc ? { accent: nextAcc } : {}),
              ...(nextRole ? { role: nextRole } : {}),
            };
            if (!nextAcc) delete c.attributes.accent;
            if (!nextRole) delete c.attributes.role;
          } else if (c.attributes) {
            delete c.attributes.accent;
            delete c.attributes.role;
            if (!c.attributes.scores || Object.keys(c.attributes.scores).length === 0) {
              delete c.attributes;
            }
          }
        }
        return next;
      });
      setAxis(targetView.axis ?? null);
      setQuadrant(targetView.quadrant ?? null);
      window.setTimeout(() => fitAll(docRef.current.cards), 40);
    },
    [fitAll, triggerGlide, updateDoc]
  );

  const handleCreateView = useCallback(() => {
    const newName = `View ${(docRef.current.views?.length || 1) + 1}`;
    updateDoc(prev => {
      const next = cloneDoc(prev);
      ensureCanvasViews(next);
      syncActiveViewFromCards(next);
      const copy = buildDefaultViewFromCards(next.cards, newName);
      copy.id = generateId('view');
      next.views!.push(copy);
      next.activeViewId = copy.id;
      return next;
    });
    setAxis(null);
    setQuadrant(null);
    toast(`Created spatial view “${newName}”.`);
  }, [toast, updateDoc]);

  const handleDuplicateView = useCallback(
    (sourceViewId: string) => {
      updateDoc(prev => {
        const next = cloneDoc(prev);
        ensureCanvasViews(next);
        syncActiveViewFromCards(next);
        const src = next.views!.find(v => v.id === sourceViewId);
        if (!src) return prev;
        const dup: CanvasView = {
          ...structuredClone(src),
          id: generateId('view'),
          name: `${src.name} (copy)`.slice(0, 60),
        };
        next.views!.push(dup);
        next.activeViewId = dup.id;
        return next;
      });
      toast('Duplicated spatial view.');
    },
    [toast, updateDoc]
  );

  const handleRenameView = useCallback(
    (viewId: string, name: string) => {
      const clean = name.trim().slice(0, 60);
      if (!clean) return;
      updateDoc(prev => {
        const next = cloneDoc(prev);
        ensureCanvasViews(next);
        const v = next.views!.find(x => x.id === viewId);
        if (v) v.name = clean;
        return next;
      });
    },
    [updateDoc]
  );

  const handleDeleteView = useCallback(
    (viewId: string) => {
      const curViews = docRef.current.views || [];
      if (curViews.length <= 1) return;
      const remaining = curViews.filter(v => v.id !== viewId);
      const fallback = remaining[0];
      const deletingActive = docRef.current.activeViewId === viewId;
      if (deletingActive) {
        triggerGlide(docRef.current.cards.map(c => c.id));
      }
      updateDoc(prev => {
        const next = cloneDoc(prev);
        if (!next.views || next.views.length <= 1) return prev;
        next.views = next.views.filter(v => v.id !== viewId);
        if (next.activeViewId === viewId) {
          const target = next.views[0];
          next.activeViewId = target.id;
          for (const c of next.cards) {
            const pos = target.positions[c.id];
            if (pos) {
              c.x = Math.round(pos.x);
              c.y = Math.round(pos.y);
            }
          }
        }
        return next;
      });
      if (deletingActive && fallback) {
        setAxis(fallback.axis ?? null);
        setQuadrant(fallback.quadrant ?? null);
      }
      toast('Deleted view.');
    },
    [toast, triggerGlide, updateDoc]
  );

  const handleToggleViewOverlay = useCallback(() => {
    updateDoc(prev => {
      const next = cloneDoc(prev);
      const activeV = ensureCanvasViews(next);
      activeV.showOverlay = activeV.showOverlay === false ? true : false;
      return next;
    });
  }, [updateDoc]);

  const handleToggleHideLinks = useCallback(() => {
    let nextHidden = false;
    updateDoc(prev => {
      const next = cloneDoc(prev);
      const activeV = ensureCanvasViews(next);
      nextHidden = !activeV.hideLinks;
      activeV.hideLinks = nextHidden ? true : undefined;
      return next;
    });
    toast(nextHidden ? 'Links and bridges hidden (press L to show).' : 'Links and bridges shown.');
  }, [toast, updateDoc]);

  /* ---------------- Core LLM Reasoning ---------------- */
  const thinkCard = useCallback(
    async (cardId: string, force = false) => {
      const card = docRef.current.cards.find(c => c.id === cardId);
      if (!card) return;
      if (card.summaryPinned && !force) return;
      const joinedProse = card.parts.map(p => p.text).join('').trim();
      if (!joinedProse) return;

      const contentHash = computeCardContentHash(card, docRef.current.goal);
      if (!force && card.sourceHash === contentHash && card.status === 'ready' && card.title && card.summary) {
        return;
      }

      const rev = (revMapRef.current.get(cardId) || 0) + 1;
      revMapRef.current.set(cardId, rev);
      setBusyCards(prev => ({ ...prev, [cardId]: true }));

      try {
        const isMulti = card.parts.length > 1;
        const intent: MergeIntent = card.mergeMeta?.intent || 'synthesize';
        const ctx = buildCanvasContextForCards(docRef.current, [cardId], isMulti ? 2400 : 1200);
        const prompt = isMulti
          ? mergePrompt(card.parts, intent, card.mergeMeta?.steer, ctx)
          : abstractPrompt(card.parts[0] || createPart(''), ctx);

        if (isMulti) {
          const parsed = await requestStructuredLlm({
            prompt,
            tier: 'smart',
            label: `Merge: ${card.title || 'notes'}`,
            schemaHint: '{"title":"...","summary":"...","themes":[],"agreements":[],"divergences":[],"unresolved":[],"attributions":[]}',
            parse: raw => parseMergeResult(raw, card.parts.map(p => p.id)),
          });
          if (revMapRef.current.get(cardId) !== rev) return;
          if (!docRef.current.cards.some(c => c.id === cardId)) return;
          updateDoc(prev => {
            const next = cloneDoc(prev);
            const target = next.cards.find(c => c.id === cardId);
            if (!target) return prev;
            target.title = target.heading || parsed.title;
            target.summary = parsed.summary;
            target.summaryPinned = false;
            target.status = 'ready';
            target.lazy = false;
            target.sourceHash = contentHash;
            target.mergeMeta = {
              intent,
              ...(target.mergeMeta?.steer ? { steer: target.mergeMeta.steer } : {}),
              themes: parsed.themes,
              agreements: parsed.agreements,
              divergences: parsed.divergences,
              unresolved: parsed.unresolved,
              attributions: parsed.attributions,
            };
            return next;
          });
        } else {
          const parsed = await requestStructuredLlm({
            prompt,
            tier: 'fast',
            label: `Abstract: ${card.title || 'note'}`,
            schemaHint: '{"title":"2 to 5 word title","summary":"One sharp sentence."}',
            parse: parseAbstractResult,
          });
          if (revMapRef.current.get(cardId) !== rev) return;
          if (!docRef.current.cards.some(c => c.id === cardId)) return;
          updateDoc(prev => {
            const next = cloneDoc(prev);
            const target = next.cards.find(c => c.id === cardId);
            if (!target) return prev;
            target.title = target.heading || parsed.title;
            target.summary = parsed.summary;
            target.summaryPinned = false;
            target.status = 'ready';
            target.lazy = false;
            target.sourceHash = contentHash;
            return next;
          });
        }
      } catch (err) {
        if (revMapRef.current.get(cardId) !== rev) return;
        toast(formatLlmError(err));
        const fb = localFallbackAbstract(card.parts);
        updateDoc(prev => {
          const next = cloneDoc(prev);
          const target = next.cards.find(c => c.id === cardId);
          if (!target) return prev;
          target.title = target.heading || fb.title;
          target.summary = fb.summary;
          target.status = 'offline';
          target.lazy = false;
          return next;
        });
      } finally {
        if (revMapRef.current.get(cardId) === rev) {
          setBusyCards(prev => {
            const copy = { ...prev };
            delete copy[cardId];
            return copy;
          });
        }
      }
    },
    [toast, updateDoc]
  );

  // Lazy abstraction of visible imported cards & collapsed group overviews
  const lazyScan = useCallback(() => {
    const cfg = hostConfigRef.current;
    if (!cfg.modelAvailable) return;
    const v = viewRef.current;
    const L = zoomLevel(v.S);

    if (isGroupCollapsed(v.S)) {
      for (const g of docRef.current.groups) {
        if (g.overview || groupOverviewBusyRef.current.has(g.id)) continue;
        const memberSet = new Set(g.cardIds);
        const members = docRef.current.cards.filter(c => memberSet.has(c.id));
        if (members.length === 0) continue;
        groupOverviewBusyRef.current.add(g.id);
        const prompt = groupOverviewPrompt(
          g.label,
          members.map(m => ({ id: m.id, title: m.title, summary: m.summary })),
          buildCanvasContextForCards(docRef.current)
        );
        void requestLlm(prompt, 'fast')
          .promise.then(raw => {
            const parsed = parseAbstractResult(raw);
            updateDoc(prev => {
              const next = cloneDoc(prev);
              const target = next.groups.find(x => x.id === g.id);
              if (target) target.overview = parsed.summary;
              return next;
            });
          })
          .catch(() => {})
          .finally(() => {
            groupOverviewBusyRef.current.delete(g.id);
          });
      }
      return;
    }

    if (L === 0) return;

    for (const c of docRef.current.cards) {
      if (!c.lazy || collapsedBranchHiddenIds.has(c.id)) continue;
      const sx = c.x * v.S + v.PX;
      const sy = c.y * v.S + v.PY;
      const sw = (c.width || DEFAULT_CARD_WIDTH) * v.S;
      if (sx + sw < 0 || sy + 160 * v.S < 0 || sx > window.innerWidth || sy > window.innerHeight) {
        continue;
      }
      updateDoc(prev => {
        const next = cloneDoc(prev);
        const target = next.cards.find(x => x.id === c.id);
        if (target) target.lazy = false;
        return next;
      });
      void thinkCard(c.id);
    }
  }, [collapsedBranchHiddenIds, thinkCard, updateDoc]);

  useEffect(() => {
    const timer = window.setTimeout(lazyScan, 250);
    return () => window.clearTimeout(timer);
  }, [view, hostConfig.modelAvailable, lazyScan]);

  useEffect(() => {
    const id = window.setInterval(() => saveViewState(viewRef.current), 1500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (hintHidden) return;
    const id = window.setInterval(() => {
      if (modeRef.current === 'edit') {
        setTipIndex(i => (i + 1) % EDIT_TIPS.length);
      }
    }, 12000);
    return () => window.clearInterval(id);
  }, [hintHidden]);

  /* ---------------- Capture & Optical Import ---------------- */
  const addExternalNote = useCallback(
    (text: string, src: CardSource | null) => {
      const v = viewRef.current;
      const cx = (window.innerWidth / 2 - v.PX) / v.S;
      const cy = (window.innerHeight / 2 - v.PY) / v.S;
      const part = createPart(text, src);
      const [fx, fy] = findFreeSpot(
        cx - DEFAULT_CARD_WIDTH / 2,
        cy - 80,
        DEFAULT_CARD_WIDTH,
        estimateCardHeight({ width: DEFAULT_CARD_WIDTH, parts: [part] }),
        docRef.current.cards,
        undefined,
        measuredHeightsRef.current
      );
      const fb = localFallbackAbstract([part]);
      const card = createCard({
        x: fx,
        y: fy,
        width: DEFAULT_CARD_WIDTH,
        title: fb.title,
        summary: fb.summary,
        status: 'pending',
        parts: [part],
        source: src,
      });
      updateDoc(prev => {
        const next = cloneDoc(prev);
        next.cards.push(card);
        return next;
      });
      void thinkCard(card.id);
    },
    [thinkCard, updateDoc]
  );

  const stageExternalImport = useCallback(
    (raw: string, src: CardSource | null, name: string) => {
      if (!raw || !raw.trim()) {
        toast('Nothing to import.');
        return;
      }
      const parsed = parseDocumentIntoSections(raw, name);
      if (parsed.sections.length === 0) {
        toast('Could not find any text to import.');
        return;
      }
      setPendingImport({ parsed, src });
    },
    [toast]
  );

  const executeImport = useCallback(
    async (
      strategy: ImportStrategy,
      selectedSections: ParsedSection[],
      selectedListItems: ParsedListItem[] = []
    ) => {
      if (!pendingImport) return;
      const { parsed, src } = pendingImport;
      const existing = docRef.current.cards;
      const x0 = existing.length
        ? Math.max(...existing.map(c => c.x + (c.width || DEFAULT_CARD_WIDTH))) + 140
        : 0;
      const y0 = existing.length ? Math.min(...existing.map(c => c.y)) : 0;

      if (strategy === 'single') {
        const part = createPart(parsed.rawText.slice(0, 12000), src);
        const fb = localFallbackAbstract([part]);
        const card = createCard({
          x: x0,
          y: y0,
          width: DEFAULT_CARD_WIDTH,
          title: parsed.title,
          heading: parsed.title,
          summary: fb.summary,
          status: 'pending',
          parts: [part],
          source: src,
        });
        const entry = createHistoryEntry({
          op: 'import',
          targetIds: [card.id],
          createdIds: { cards: [card.id] },
        });
        updateDoc(prev => {
          const next = cloneDoc(prev);
          next.cards.push(card);
          next.history.push(entry);
          return next;
        });
        setPendingImport(null);
        void thinkCard(card.id);
        window.setTimeout(() => fitAll(docRef.current.cards), 30);
        toast(`Imported “${parsed.title}” as 1 card. Use Lenses or Unfold to explore it.`);
        return;
      }

      if (strategy === 'distill') {
        setImportBusy(true);
        try {
          const prompt = distillDocumentPrompt(
            parsed.title,
            parsed.rawText,
            6,
            buildCanvasContextForCards(docRef.current)
          );
          const { promise } = requestLlm(prompt, 'smart');
          const raw = await promise;
          const distilled = parseDistillDocumentResult(raw);

          const groupId = generateId('g');
          const cardW = 380;
          const cols = distilled.concepts.length > 4 ? 3 : 2;
          const createdCards: Card[] = [];
          let y = y0;

          for (let i = 0; i < distilled.concepts.length; i += cols) {
            const row = distilled.concepts.slice(i, i + cols);
            let rowH = 0;
            row.forEach((concept, colIdx) => {
              const part = createPart(concept.text, src);
              const c = createCard({
                x: x0 + colIdx * (cardW + 32),
                y,
                width: cardW,
                groupId,
                title: concept.title,
                summary: concept.summary,
                status: 'ready',
                parts: [part],
                source: src,
              });
              createdCards.push(c);
              rowH = Math.max(rowH, estimateCardHeight(c));
            });
            y += Math.round(rowH + 36);
          }

          const group: Group = {
            id: groupId,
            label: distilled.documentTitle || parsed.title,
            kind: 'import',
            overview: distilled.overview,
            cardIds: createdCards.map(c => c.id),
            source: src,
          };
          const entry = createHistoryEntry({
            op: 'import',
            targetIds: createdCards.map(c => c.id),
            createdIds: { cards: createdCards.map(c => c.id), groups: [group.id] },
          });

          updateDoc(prev => {
            const next = cloneDoc(prev);
            next.cards.push(...createdCards);
            next.groups.push(group);
            next.history.push(entry);
            return next;
          });
          setPendingImport(null);
          setRecentSpawnIds(createdCards.map(c => c.id));
          window.setTimeout(() => fitAll(docRef.current.cards), 30);
          toast(`Distilled “${group.label}” into ${createdCards.length} concept cards.`);
        } catch (err) {
          toast(formatLlmError(err));
        } finally {
          setImportBusy(false);
        }
        return;
      }

      if (strategy === 'list') {
        const chosenItems =
          selectedListItems.length > 0 ? selectedListItems : parsed.listItems.slice(0, 24);
        if (chosenItems.length === 0) return;

        // Bucket items by heading label (preserving document order) so multi-section task lists become clean groups
        const bucketOrder: string[] = [];
        const buckets = new Map<string, ParsedListItem[]>();
        for (const item of chosenItems) {
          const label = item.groupLabel || parsed.title || 'Imported List';
          if (!buckets.has(label)) {
            bucketOrder.push(label);
            buckets.set(label, []);
          }
          buckets.get(label)!.push(item);
        }

        const cardW = 360;
        const createdCards: Card[] = [];
        const createdGroups: Group[] = [];
        let groupX = x0;

        for (const label of bucketOrder) {
          const items = buckets.get(label)!;
          const groupId = generateId('g');
          const cols = bucketOrder.length > 1 ? (items.length > 4 ? 2 : 1) : items.length > 6 ? 3 : 2;
          const groupCardIds: string[] = [];
          let y = y0;

          for (let i = 0; i < items.length; i += cols) {
            const row = items.slice(i, i + cols);
            let rowH = 0;
            row.forEach((item, colIdx) => {
              const part = createPart(item.text, src);
              const firstSentence = splitSentences(item.text).slice(0, 2).join(' ').slice(0, 180);
              const attrs: CardAttributes | undefined =
                typeof item.checked === 'boolean'
                  ? {
                      accent: item.checked ? 'teal' : 'blue',
                      role: item.checked ? 'Done' : 'To Do',
                    }
                  : undefined;
              const c = createCard({
                x: groupX + colIdx * (cardW + 28),
                y,
                width: cardW,
                groupId,
                title: item.title,
                heading: item.title,
                summary: firstSentence || item.text.slice(0, 160),
                status: 'ready',
                attributes: attrs,
                parts: [part],
                source: src,
              });
              createdCards.push(c);
              groupCardIds.push(c.id);
              rowH = Math.max(rowH, estimateCardHeight(c));
            });
            y += Math.round(rowH + 34);
          }

          createdGroups.push({
            id: groupId,
            label,
            kind: 'import',
            overview: `${items.length} ${items.length === 1 ? 'item' : 'items'} imported from ${parsed.title}.`,
            cardIds: groupCardIds,
            source: src,
          });
          groupX += cols * (cardW + 28) + 96;
        }

        const entry = createHistoryEntry({
          op: 'import',
          targetIds: createdCards.map(c => c.id),
          createdIds: {
            cards: createdCards.map(c => c.id),
            groups: createdGroups.map(g => g.id),
          },
        });

        updateDoc(prev => {
          const next = cloneDoc(prev);
          next.cards.push(...createdCards);
          next.groups.push(...createdGroups);
          next.history.push(entry);
          return next;
        });
        setPendingImport(null);
        setRecentSpawnIds(createdCards.map(c => c.id));
        window.setTimeout(() => fitAll(docRef.current.cards), 30);
        toast(
          `Imported ${createdCards.length} list ${createdCards.length === 1 ? 'item' : 'items'} into ${createdGroups.length} ${createdGroups.length === 1 ? 'group' : 'groups'}.`
        );
        return;
      }

      // strategy === 'outline': tidy numbered reading-order group with ZERO spiderweb lines
      const chosen = selectedSections.length > 0 ? selectedSections : parsed.sections.slice(0, 8);
      const groupId = generateId('g');
      const cardW = 380;
      const cols = chosen.length > 6 ? 3 : 2;
      const createdCards: Card[] = [];
      let y = y0;

      for (let i = 0; i < chosen.length; i += cols) {
        const row = chosen.slice(i, i + cols);
        let rowH = 0;
        row.forEach((sec, colIdx) => {
          const sum = splitSentences(sec.text).slice(0, 2).join(' ').slice(0, 180);
          const part = createPart(sec.text, src);
          const c = createCard({
            x: x0 + colIdx * (cardW + 32),
            y,
            width: cardW,
            groupId,
            title: sec.title,
            heading: sec.title,
            summary: sum || sec.text.slice(0, 160),
            status: 'offline',
            lazy: true,
            parts: [part],
            source: src,
          });
          createdCards.push(c);
          rowH = Math.max(rowH, estimateCardHeight(c));
        });
        y += Math.round(rowH + 36);
      }

      const group: Group = {
        id: groupId,
        label: parsed.title,
        kind: 'import',
        overview: '',
        cardIds: createdCards.map(c => c.id),
        source: src,
      };
      const entry = createHistoryEntry({
        op: 'import',
        targetIds: createdCards.map(c => c.id),
        createdIds: { cards: createdCards.map(c => c.id), groups: [group.id] },
      });

      updateDoc(prev => {
        const next = cloneDoc(prev);
        next.cards.push(...createdCards);
        next.groups.push(group);
        next.history.push(entry);
        return next;
      });
      setPendingImport(null);
      setRecentSpawnIds(createdCards.map(c => c.id));
      window.setTimeout(() => fitAll(docRef.current.cards), 30);
      toast(`Imported ${createdCards.length} outline sections. Zoom in to abstract them.`);
    },
    [fitAll, pendingImport, thinkCard, toast, updateDoc]
  );

  /* ---------------- Host Messages (mount-only: ready sent strictly ONCE) ---------------- */
  const hostHandlersRef = useRef({
    addExternalNote,
    fitAll,
    stageExternalImport,
    thinkCard,
    toast,
  });
  hostHandlersRef.current = {
    addExternalNote,
    fitAll,
    stageExternalImport,
    thinkCard,
    toast,
  };

  useEffect(() => {
    const unsub = onHostMessage((msg: HostToWebviewMessage) => {
      const handlers = hostHandlersRef.current;
      if (msg.type === 'load') {
        const parsed = parseCanvasDocument(msg.text);
        if (!parsed.ok) {
          handlers.toast(parsed.error);
          return;
        }
        loadingDocRef.current = true;
        if (persistTimerRef.current) {
          window.clearTimeout(persistTimerRef.current);
          persistTimerRef.current = null;
        }
        setDoc(parsed.doc);
        docRef.current = parsed.doc;
        lastPushedRef.current = serializeCanvas(parsed.doc);
        setHasUnsaved(false);
        setPendingMerge(null);
        setPendingPreviews({});
        setSuggestions([]);
        const loadedActiveView =
          parsed.doc.views && parsed.doc.views.length > 0
            ? parsed.doc.views.find(v => v.id === parsed.doc.activeViewId) || parsed.doc.views[0]
            : null;
        setAxis(loadedActiveView?.axis ?? null);
        setQuadrant(loadedActiveView?.quadrant ?? null);
        setActiveAccentCriterion(null);
        setSelectedIds(new Set());
        loadingDocRef.current = false;
        if (parsed.warnings && parsed.warnings.length > 0) {
          handlers.toast(parsed.warnings.join(' '));
        }

        if (!loadedRef.current) {
          loadedRef.current = true;
          if (!viewRestoredRef.current && parsed.doc.cards.length > 0) {
            window.setTimeout(() => handlers.fitAll(parsed.doc.cards), 30);
          }
        }
        for (const c of parsed.doc.cards) {
          if (!c.lazy && c.status === 'pending') {
            void handlers.thinkCard(c.id);
          }
        }
      } else if (msg.type === 'saved') {
        setHasUnsaved(false);
        handlers.toast('Saved.');
      } else if (msg.type === 'config') {
        const normalizedCfg: HostConfigState = {
          ...msg.config,
          lensPresets: normalizeLensPresets(msg.config.lensPresets, 7),
        };
        setHostConfig(normalizedCfg);
        hostConfigRef.current = normalizedCfg;
      } else if (msg.type === 'addNote') {
        handlers.addExternalNote(msg.text, msg.src);
      } else if (msg.type === 'importText') {
        handlers.stageExternalImport(msg.text, msg.src, msg.name);
      } else if (msg.type === 'triggerSynthesize') {
        setExportSheetOpen(true);
      }
    });

    postToHost({ type: 'ready' });
    return unsub;
  }, []);

  // Selectionchange listener for Pull Out inside Detail textareas
  useEffect(() => {
    const onSelChange = () => {
      const el = document.activeElement as HTMLTextAreaElement | null;
      if (
        el &&
        el.tagName === 'TEXTAREA' &&
        !el.dataset.s &&
        el.dataset.cardId &&
        el.selectionEnd > el.selectionStart &&
        el.value.slice(el.selectionStart, el.selectionEnd).trim().length > 2
      ) {
        setPullSel({
          cardId: el.dataset.cardId,
          partIndex: Number(el.dataset.i || 0),
          start: el.selectionStart,
          end: el.selectionEnd,
        });
      } else {
        setPullSel(null);
      }
    };
    document.addEventListener('selectionchange', onSelChange);
    return () => document.removeEventListener('selectionchange', onSelChange);
  }, []);

  /* ---------------- Card CRUD & Optical Operations ---------------- */
  const addBlankNote = useCallback(
    (worldPos?: { x: number; y: number }) => {
      if (modeRef.current === 'arrange') return;
      const v = viewRef.current;
      const cx = worldPos ? worldPos.x : (window.innerWidth / 2 - v.PX) / v.S;
      const cy = worldPos ? worldPos.y : (window.innerHeight / 2 - v.PY) / v.S;
      const part = createPart('');
      const [fx, fy] = findFreeSpot(
        cx - DEFAULT_CARD_WIDTH / 2,
        cy - 70,
        DEFAULT_CARD_WIDTH,
        220,
        docRef.current.cards,
        undefined,
        measuredHeightsRef.current
      );
      const card = createCard({
        x: fx,
        y: fy,
        width: DEFAULT_CARD_WIDTH,
        title: 'New note',
        summary: '',
        status: 'ready',
        parts: [part],
      });
      updateDoc(prev => {
        const next = cloneDoc(prev);
        next.cards.push(card);
        return next;
      });
      const nextScale = v.S < 1.55 ? 1.6 : v.S;
      setView({
        S: nextScale,
        PX: window.innerWidth / 2 - (card.x + DEFAULT_CARD_WIDTH / 2) * nextScale,
        PY: window.innerHeight / 2 - (card.y + 70) * nextScale,
      });
      window.setTimeout(() => {
        const ta = document.querySelector<HTMLTextAreaElement>(
          `textarea[data-card-id="${card.id}"]`
        );
        if (ta) {
          ta.focus();
        }
      }, 30);
    },
    [setView, updateDoc]
  );

  const handleDuplicateCards = useCallback(
    (cardIds: string[]) => {
      if (cardIds.length === 0 || modeRef.current === 'arrange') return;
      const idSet = new Set(cardIds);
      const originals = docRef.current.cards.filter(c => idSet.has(c.id));
      if (originals.length === 0) return;

      const created: Card[] = originals.map(orig =>
        createCard({
          x: Math.round(orig.x + 36),
          y: Math.round(orig.y + 36),
          width: orig.width || DEFAULT_CARD_WIDTH,
          title: orig.title,
          heading: orig.heading,
          summary: orig.summary,
          summaryPinned: orig.summaryPinned,
          status: orig.status,
          attributes: orig.attributes ? { ...orig.attributes } : undefined,
          parts: orig.parts.map(p => createPart(p.text, p.source ? { ...p.source } : null)),
          source: orig.source ? { ...orig.source } : null,
        })
      );

      updateDoc(prev => {
        const next = cloneDoc(prev);
        next.cards.push(...created);
        return next;
      });
      setSelectedIds(new Set(created.map(c => c.id)));
      toast(`Duplicated ${created.length} ${created.length === 1 ? 'note' : 'notes'}.`);
    },
    [toast, updateDoc]
  );

  const handleLinkCards = useCallback(
    (fromId: string, toId: string, label?: string) => {
      if (!fromId || !toId || fromId === toId) return;
      const cleanLabel = (label || '').trim().slice(0, 48);
      let created = false;
      updateDoc(prev => {
        const next = cloneDoc(prev);
        const already = next.edges.some(
          e =>
            (e.from === fromId && e.to === toId) || (e.from === toId && e.to === fromId)
        );
        if (already) return prev;
        next.edges.push({
          id: generateId('e'),
          from: fromId,
          to: toId,
          kind: 'manual',
          style: 'solid',
          ...(cleanLabel ? { label: cleanLabel } : {}),
        });
        created = true;
        return next;
      });
      setPendingMerge(null);
      if (created) {
        toast(cleanLabel ? `Linked notes (“${cleanLabel}”).` : 'Linked notes.');
      } else {
        toast('Those notes are already linked.');
      }
    },
    [toast, updateDoc]
  );

  const handleSetCardAccent = useCallback(
    (cardIds: string[], accent: SemanticAccent | null) => {
      if (cardIds.length === 0) return;
      const idSet = new Set(cardIds);
      updateDoc(prev => {
        const next = cloneDoc(prev);
        for (const c of next.cards) {
          if (!idSet.has(c.id)) continue;
          if (accent) {
            c.attributes = { ...(c.attributes || {}), accent };
          } else if (c.attributes) {
            const copy = { ...c.attributes };
            delete copy.accent;
            if (Object.keys(copy).length === 0) delete c.attributes;
            else c.attributes = copy;
          }
        }
        return next;
      });
    },
    [updateDoc]
  );

  const handleAddCardToGroup = useCallback(
    (cardId: string, groupId: string) => {
      let targetLabel = '';
      updateDoc(prev => {
        const next = cloneDoc(prev);
        const targetGroup = next.groups.find(g => g.id === groupId);
        const card = next.cards.find(c => c.id === cardId);
        if (!targetGroup || !card || card.groupId === groupId) return prev;
        targetLabel = targetGroup.label;
        for (const g of next.groups) {
          if (g.id !== groupId) {
            g.cardIds = g.cardIds.filter(id => id !== cardId);
          }
        }
        if (!targetGroup.cardIds.includes(cardId)) {
          targetGroup.cardIds.push(cardId);
        }
        card.groupId = groupId;
        next.groups = next.groups.filter(g => g.cardIds.length > 0);
        return next;
      });
      if (targetLabel) {
        toast(`Added to group “${targetLabel}”.`);
      }
    },
    [toast, updateDoc]
  );

  const deleteCards = useCallback(
    (idsToDelete: string[]) => {
      if (idsToDelete.length === 0) return;
      const delSet = new Set(idsToDelete);
      updateDoc(prev => {
        const next = cloneDoc(prev);
        next.cards = next.cards.filter(c => !delSet.has(c.id));
        next.edges = next.edges.filter(e => !delSet.has(e.from) && !delSet.has(e.to));
        next.groups = next.groups
          .map(g => ({ ...g, cardIds: g.cardIds.filter(id => !delSet.has(id)) }))
          .filter(g => g.cardIds.length > 0);
        return next;
      });
      setSelectedIds(prev => {
        const next = new Set(prev);
        for (const id of delSet) next.delete(id);
        return next;
      });
      setRecentSpawnIds(prev => prev.filter(id => !delSet.has(id)));
    },
    [updateDoc]
  );

  const focusCardInView = useCallback(
    (card: Card) => {
      const cam = cameraRef.current;
      if (!cam) return;
      const bounds = cam.getWorldBounds();
      const r = getCardRect(card, measuredHeightsRef.current);
      const margin = 40;
      const inside =
        r.x >= bounds.x0 + margin &&
        r.x + r.w <= bounds.x1 - margin &&
        r.y >= bounds.y0 + margin &&
        r.y + r.h <= bounds.y1 - margin;
      if (!inside) {
        const s = cam.getState().S;
        setView({
          S: s,
          PX: window.innerWidth / 2 - (r.x + r.w / 2) * s,
          PY: window.innerHeight / 2 - (r.y + r.h / 2) * s,
        });
      }
    },
    [setView]
  );

  // Keyboard shortcuts (Ctrl/Cmd+K, Arrow/hjkl spatial nav, Tab lens cycle, Enter/Shift+Enter, L, M, /, ?, N, F/0, Esc, Delete)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      const inInput =
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        handleSaveCanvas();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setPaletteOpen(o => !o);
        return;
      }

      if (!inInput && (e.metaKey || e.ctrlKey)) {
        const lower = e.key.toLowerCase();
        if (lower === 'a' && modeRef.current === 'edit') {
          e.preventDefault();
          const visibleIds = docRef.current.cards
            .filter(c => !collapsedBranchHiddenIds.has(c.id))
            .map(c => c.id);
          setSelectedIds(new Set(visibleIds));
          return;
        }
        if (lower === 'd' && modeRef.current === 'edit' && selectedIdsRef.current.size > 0) {
          e.preventDefault();
          handleDuplicateCards([...selectedIdsRef.current]);
          return;
        }
        if (lower === 'z') {
          e.preventDefault();
          postToHost({ type: e.shiftKey ? 'redo' : 'undo' });
          return;
        }
        if (lower === 'y') {
          e.preventDefault();
          postToHost({ type: 'redo' });
          return;
        }
      }

      if (e.key === 'Escape') {
        if (paletteOpen) {
          setPaletteOpen(false);
          return;
        }
        if (aboutOpen) {
          setAboutOpen(false);
          return;
        }
        if (demoSheetOpen) {
          setDemoSheetOpen(false);
          return;
        }
        if (helpOpen) {
          setHelpOpen(false);
          return;
        }
        if (goalOpen) {
          setGoalOpen(false);
          return;
        }
        if (customAxisOpen) {
          setCustomAxisOpen(false);
          return;
        }
        if (quadrantSheetOpen) {
          setQuadrantSheetOpen(false);
          return;
        }
        if (spotlightOpen) {
          setSpotlightOpen(false);
          setSpotlightQuery('');
          setSpotlightMode('local');
          setSemanticMatches(new Map());
          return;
        }
        if (readerCardId) {
          setReaderCardId(null);
          return;
        }
        if (threadAnchorIds.length > 0) {
          setThreadAnchorIds([]);
          setThreadWholeCanvas(false);
          return;
        }
        if (clearConfirmOpen) {
          setClearConfirmOpen(false);
          return;
        }
        if (exportSheetOpen) {
          setExportSheetOpen(false);
          return;
        }
        if (pendingImport) {
          setPendingImport(null);
          return;
        }
        if (pendingMerge) {
          setPendingMerge(null);
          return;
        }
        if (Object.keys(pendingPreviews).length > 0) {
          setPendingPreviews({});
          return;
        }
        if (selLensOpen) {
          setSelLensOpen(false);
          return;
        }
        if (inInput && active) {
          active.blur();
          return;
        }
        if (modeRef.current === 'arrange') {
          if (arrangeExitPromptOpen) {
            setArrangeExitPromptOpen(false);
          } else {
            requestExitArrangeMode();
          }
          return;
        }
        setOrgMenuOpen(false);
        setExpMenuOpen(false);
        setCfgOpen(false);
        setCardMenus({});
        setSelectedIds(new Set());
        return;
      }

      if (inInput || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        setSpotlightOpen(true);
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setHelpOpen(o => !o);
        return;
      }

      if (e.key === 'l' || e.key === 'L') {
        if (e.key === 'l' && selectedIdsRef.current.size === 1) {
          // Allow hjkl right-navigation when a card is selected
        } else {
          e.preventDefault();
          handleToggleHideLinks();
          return;
        }
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setMinimapOpen(o => !o);
        return;
      }

      // Directional spatial focus (Arrow keys or hjkl) when a card is selected
      const dirMap: Record<string, NavDirection> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        k: 'up',
        j: 'down',
        h: 'left',
        l: 'right',
      };
      const navDir = dirMap[e.key];
      if (navDir && modeRef.current === 'edit' && selectedIdsRef.current.size === 1) {
        const curId = [...selectedIdsRef.current][0];
        const nextId = findDirectionalNeighbor(
          curId,
          navDir,
          docRef.current.cards,
          collapsedBranchHiddenIds,
          measuredHeightsRef.current,
          45
        );
        if (nextId) {
          e.preventDefault();
          setSelectedIds(new Set([nextId]));
          const target = docRef.current.cards.find(c => c.id === nextId);
          if (target) focusCardInView(target);
          return;
        }
      }

      // Tab / Shift+Tab cycles cached in-place Persona Lenses on the focused card
      if (e.key === 'Tab' && modeRef.current === 'edit' && selectedIdsRef.current.size === 1) {
        const curId = [...selectedIdsRef.current][0];
        const card = docRef.current.cards.find(c => c.id === curId);
        if (card?.lenses && card.lenses.length > 0) {
          e.preventDefault();
          const totalSlides = card.lenses.length + 1;
          setActiveLensIdx(prev => {
            const cur = prev[curId] ?? 0;
            const nextIdx = e.shiftKey
              ? (cur - 1 + totalSlides) % totalSlides
              : (cur + 1) % totalSlides;
            return { ...prev, [curId]: nextIdx };
          });
          return;
        }
      }

      // Enter focuses inline Detail editing; Shift+Enter opens Comfortable Reader
      if (e.key === 'Enter' && modeRef.current === 'edit' && selectedIdsRef.current.size === 1) {
        const curId = [...selectedIdsRef.current][0];
        const card = docRef.current.cards.find(c => c.id === curId);
        if (card) {
          e.preventDefault();
          if (e.shiftKey) {
            setReaderCardId(curId);
          } else {
            const curS = cameraRef.current?.getState().S ?? viewRef.current.S;
            const nextS = curS < 1.56 ? 1.62 : curS;
            const r = getCardRect(card, measuredHeightsRef.current);
            setView({
              S: nextS,
              PX: window.innerWidth / 2 - (r.x + r.w / 2) * nextS,
              PY: window.innerHeight / 2 - (r.y + r.h / 2) * nextS,
            });
            window.setTimeout(() => {
              const ta = document.querySelector<HTMLTextAreaElement>(
                `textarea[data-card-id="${curId}"]`
              );
              ta?.focus();
            }, 40);
          }
          return;
        }
      }

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        addBlankNote();
      } else if (e.key === 'f' || e.key === 'F' || e.key === '0') {
        e.preventDefault();
        fitAll();
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        modeRef.current === 'edit' &&
        selectedIdsRef.current.size > 0
      ) {
        e.preventDefault();
        deleteCards([...selectedIdsRef.current]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    aboutOpen,
    addBlankNote,
    arrangeExitPromptOpen,
    clearConfirmOpen,
    collapsedBranchHiddenIds,
    customAxisOpen,
    deleteCards,
    demoSheetOpen,
    exportSheetOpen,
    fitAll,
    focusCardInView,
    goalOpen,
    handleDuplicateCards,
    handleSaveCanvas,
    handleToggleHideLinks,
    helpOpen,
    paletteOpen,
    pendingImport,
    pendingMerge,
    pendingPreviews,
    quadrantSheetOpen,
    readerCardId,
    requestExitArrangeMode,
    selLensOpen,
    setView,
    spotlightOpen,
    threadAnchorIds.length,
  ]);

  // Direct smart Ctrl/Cmd+V paste onto canvas (URL -> fetch & import, list/long text -> ImportSheet, short text -> instant note)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (modeRef.current !== 'edit') return;
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.isContentEditable)
      ) {
        return;
      }
      if (
        pendingImport ||
        pendingMerge ||
        readerCardId ||
        exportSheetOpen ||
        paletteOpen ||
        goalOpen
      ) {
        return;
      }
      const raw = (e.clipboardData?.getData('text/plain') || '').trim();
      if (!raw) return;
      e.preventDefault();

      if (/^https?:\/\/\S+$/i.test(raw) && !raw.includes('\n')) {
        postToHost({ type: 'importUrl', url: raw });
        toast('Fetching pasted URL…');
        return;
      }

      const parsed = parseDocumentIntoSections(raw, 'Clipboard');
      const src: CardSource = { type: 'clipboard', uri: 'clipboard://', title: 'Clipboard' };

      if (parsed.listItems.length >= 2 || raw.length > 340 || parsed.sections.length >= 2) {
        setPendingImport({ parsed, src });
        return;
      }

      const v = viewRef.current;
      const cx = (window.innerWidth / 2 - v.PX) / v.S;
      const cy = (window.innerHeight / 2 - v.PY) / v.S;
      const part = createPart(raw, src);
      const fb = localFallbackAbstract([part]);
      const [fx, fy] = findFreeSpot(
        cx - DEFAULT_CARD_WIDTH / 2,
        cy - 80,
        DEFAULT_CARD_WIDTH,
        220,
        docRef.current.cards,
        undefined,
        measuredHeightsRef.current
      );
      const card = createCard({
        x: fx,
        y: fy,
        width: DEFAULT_CARD_WIDTH,
        title: fb.title,
        summary: fb.summary,
        status: 'pending',
        parts: [part],
        source: src,
      });
      updateDoc(prev => {
        const next = cloneDoc(prev);
        next.cards.push(card);
        return next;
      });
      setSelectedIds(new Set([card.id]));
      void thinkCard(card.id);
      toast('Pasted note onto canvas.');
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [
    exportSheetOpen,
    goalOpen,
    paletteOpen,
    pendingImport,
    pendingMerge,
    readerCardId,
    thinkCard,
    toast,
    updateDoc,
  ]);

  /* ---------------- In-Place Optical Lens Carousel (Single & Multi-Card) ---------------- */
  const applyLensToCards = useCallback(
    async (cardIds: string[], presetId: string | null, label: string, promptText: string) => {
      setSelLensOpen(false);
      setCardMenus(prev => {
        const next = { ...prev };
        for (const id of cardIds) next[id] = false;
        return next;
      });

      const runOne = async (cardId: string) => {
        const card = docRef.current.cards.find(c => c.id === cardId);
        if (!card) return;
        const resolvedPreset = resolveLensPresetId(presetId);
        const lensHash = computeCardContentHash(card, docRef.current.goal, promptText);
        const cachedIdx = (card.lenses || []).findIndex(
          l =>
            ((resolvedPreset && resolveLensPresetId(l.presetId) === resolvedPreset) ||
              (!presetId && l.prompt === promptText)) &&
            l.sourceHash === lensHash
        );
        if (cachedIdx >= 0) {
          setActiveLensIdx(prev => ({ ...prev, [cardId]: cachedIdx + 1 }));
          return;
        }
        setBusyCards(prev => ({ ...prev, [cardId]: true }));
        try {
          const prompt = customLensPrompt(
            promptText,
            [{ id: card.id, title: card.title, text: card.parts.map(p => p.text).join('\n') }],
            buildCanvasContextForCards(docRef.current, [cardId], 2000)
          );
          const parsed = await requestStructuredLlm({
            prompt,
            tier: 'smart',
            label: `Lens: ${label}`,
            schemaHint: '{"title":"...","summary":"...","body":"...","keyPoints":["..."]}',
            parse: parseLensResult,
          });

          let targetSlideIndex = 1;
          updateDoc(prev => {
            const next = cloneDoc(prev);
            const target = next.cards.find(c => c.id === cardId);
            if (!target) return prev;
            const lenses = target.lenses ? [...target.lenses] : [];
            const existingIdx = lenses.findIndex(
              l =>
                (resolvedPreset && resolveLensPresetId(l.presetId) === resolvedPreset) ||
                (!presetId && l.prompt === promptText)
            );
            const viewObj: CardLensView = {
              id: existingIdx >= 0 ? lenses[existingIdx].id : generateId('ln'),
              presetId,
              label,
              prompt: promptText,
              title: parsed.title,
              summary: parsed.summary,
              body: parsed.body,
              sourceHash: lensHash,
              ...(parsed.keyPoints.length > 0 ? { keyPoints: parsed.keyPoints } : {}),
            };
            if (existingIdx >= 0) {
              lenses[existingIdx] = viewObj;
              targetSlideIndex = existingIdx + 1;
            } else {
              lenses.push(viewObj);
              targetSlideIndex = lenses.length;
            }
            target.lenses = lenses;
            return next;
          });
          setActiveLensIdx(prev => ({ ...prev, [cardId]: targetSlideIndex }));
        } catch (err) {
          toast(formatLlmError(err));
        } finally {
          setBusyCards(prev => {
            const copy = { ...prev };
            delete copy[cardId];
            return copy;
          });
        }
      };

      // Fires concurrently through host concurrency queue
      await Promise.all(cardIds.map(id => runOne(id)));
    },
    [toast, updateDoc]
  );

  const handleDetachLens = useCallback(
    (cardId: string, lensIndex: number) => {
      const card = docRef.current.cards.find(c => c.id === cardId);
      const lens = card?.lenses?.[lensIndex];
      if (!card || !lens) return;

      const partText =
        lens.body +
        (lens.keyPoints?.length ? '\n\n' + lens.keyPoints.map(k => `- ${k}`).join('\n') : '');
      const part = createPart(partText, card.source);
      const childW = 360;
      const [pos] = computeSiblingColumnLayout(
        card,
        [estimateCardHeight({ width: childW, parts: [part] })],
        childW,
        docRef.current.cards,
        measuredHeightsRef.current
      );
      const child = createCard({
        kind: 'lens',
        x: pos.x,
        y: pos.y,
        width: childW,
        title: lens.title,
        summary: lens.summary,
        status: 'ready',
        parts: [part],
        lensMeta: {
          presetId: lens.presetId,
          prompt: lens.prompt,
          sourceCardIds: [card.id],
        },
      });
      const edge: Edge = {
        id: generateId('e'),
        from: card.id,
        to: child.id,
        kind: 'lens',
        style: 'dashed',
        label: lens.label,
      };
      const entry = createHistoryEntry({
        op: 'lens',
        targetIds: [card.id, child.id],
        createdIds: { cards: [child.id], edges: [edge.id] },
      });

      updateDoc(prev => {
        const next = cloneDoc(prev);
        const parent = next.cards.find(c => c.id === card.id);
        if (parent) parent.branchCollapsed = false;
        next.cards.push(child);
        next.edges.push(edge);
        next.history.push(entry);
        return next;
      });
      setRecentSpawnIds([child.id]);
      toast(`Pulled out “${lens.label}” as a linked card.`);
    },
    [toast, updateDoc]
  );

  /* ---------------- Preview-and-Pick Unfold & Stress-Test ---------------- */
  const handleStartUnfold = useCallback(
    async (cardId: string, modeArg: UnfoldMode, count = 3) => {
      const card = docRef.current.cards.find(c => c.id === cardId);
      if (!card || busyCards[cardId]) return;
      setCardMenus(prev => ({ ...prev, [cardId]: false }));
      setBusyCards(prev => ({ ...prev, [cardId]: true }));

      try {
        const prompt = unfoldPrompt(
          card.parts,
          modeArg,
          count,
          buildCanvasContextForCards(docRef.current, [cardId])
        );
        const items = await requestStructuredLlm({
          prompt,
          tier: 'smart',
          label: modeArg === 'stress_test' ? 'Stress-Test' : `Unfold (${modeArg})`,
          schemaHint: '[{"title":"...","kind":"claim","text":"..."}]',
          parse: raw => parseUnfoldResult(raw, modeArg === 'parts' ? count : 6),
        });
        if (!docRef.current.cards.some(c => c.id === cardId)) return;
        setPendingPreviews(prev => ({ ...prev, [cardId]: { mode: modeArg, items } }));
      } catch (err) {
        toast(formatLlmError(err));
      } finally {
        setBusyCards(prev => {
          const copy = { ...prev };
          delete copy[cardId];
          return copy;
        });
      }
    },
    [busyCards, toast]
  );

  const handlePlacePreviewItems = useCallback(
    (cardId: string, modeArg: UnfoldMode, selectedItems: ParsedUnfoldItem[]) => {
      setPendingPreviews(prev => {
        const copy = { ...prev };
        delete copy[cardId];
        return copy;
      });
      const parent = docRef.current.cards.find(c => c.id === cardId);
      if (!parent || selectedItems.length === 0) return;

      const childW = 360;
      const partsPerChild = selectedItems.map(it => createPart(it.text));
      const estHeights = partsPerChild.map(p => estimateCardHeight({ width: childW, parts: [p] }));
      const positions = computeSiblingColumnLayout(
        parent,
        estHeights,
        childW,
        docRef.current.cards,
        measuredHeightsRef.current
      );

      const createdCards: Card[] = [];
      const createdEdges: Edge[] = [];
      selectedItems.forEach((item, idx) => {
        const child = createCard({
          kind: modeArg === 'stress_test' ? 'stress_test' : 'unfold',
          x: positions[idx].x,
          y: positions[idx].y,
          width: childW,
          title: item.title,
          summary: item.text,
          status: 'ready',
          parts: [partsPerChild[idx]],
          unfoldMeta: {
            parentCardId: cardId,
            mode: modeArg,
            itemKind: item.kind,
            ...(item.kind === 'question' ? { openQuestions: [item.text] } : {}),
          },
        });
        createdCards.push(child);
        createdEdges.push({
          id: generateId('e'),
          from: cardId,
          to: child.id,
          kind: modeArg === 'stress_test' ? 'stress_test' : 'unfold',
          style: 'dashed',
        });
      });

      const entry = createHistoryEntry({
        op: modeArg === 'stress_test' ? 'stress_test' : 'unfold',
        targetIds: [cardId, ...createdCards.map(c => c.id)],
        createdIds: {
          cards: createdCards.map(c => c.id),
          edges: createdEdges.map(e => e.id),
        },
      });

      updateDoc(prev => {
        const next = cloneDoc(prev);
        const p = next.cards.find(c => c.id === cardId);
        if (p) p.branchCollapsed = false;
        next.cards.push(...createdCards);
        next.edges.push(...createdEdges);
        next.history.push(entry);
        return next;
      });
      setRecentSpawnIds(createdCards.map(c => c.id));
    },
    [updateDoc]
  );

  /* ---------------- Continue Draft & Ask / Debate Thread ---------------- */
  const handleContinueDraft = useCallback(
    async (cardId: string) => {
      const card = docRef.current.cards.find(c => c.id === cardId);
      if (!card || busyCards[cardId]) return;
      setCardMenus(prev => ({ ...prev, [cardId]: false }));
      setBusyCards(prev => ({ ...prev, [cardId]: true }));
      try {
        const prompt = continueDraftPrompt(
          {
            title: card.title,
            summary: card.summary,
            text: card.parts.map(p => p.text).join('\n\n'),
          },
          undefined,
          buildCanvasContextForCards(docRef.current, [cardId])
        );
        const { promise } = requestLlm(prompt, 'smart');
        const raw = await promise;
        const parsed = parseContinueDraftResult(raw);
        if (!docRef.current.cards.some(c => c.id === cardId)) return;
        setPendingContinuations(prev => ({ ...prev, [cardId]: parsed }));
      } catch (err) {
        toast(formatLlmError(err));
      } finally {
        setBusyCards(prev => {
          const copy = { ...prev };
          delete copy[cardId];
          return copy;
        });
      }
    },
    [busyCards, toast]
  );

  const handleAcceptContinuation = useCallback(
    (cardId: string, modeArg: 'append' | 'replace') => {
      const pending = pendingContinuations[cardId];
      if (!pending) return;
      setPendingContinuations(prev => {
        const copy = { ...prev };
        delete copy[cardId];
        return copy;
      });
      updateDoc(prev => {
        const next = cloneDoc(prev);
        const target = next.cards.find(c => c.id === cardId);
        if (!target) return prev;
        if (target.parts.length === 0) {
          target.parts.push(createPart(pending.continuation, target.source));
        } else if (modeArg === 'replace') {
          target.parts = [createPart(pending.continuation, target.source)];
        } else {
          const last = target.parts[target.parts.length - 1];
          const base = last.text.trimEnd();
          last.text = base ? `${base}\n\n${pending.continuation}` : pending.continuation;
        }
        return next;
      });
      void thinkCard(cardId);
      toast(modeArg === 'replace' ? 'Replaced draft text.' : 'Appended continuation to card.');
    },
    [pendingContinuations, thinkCard, toast, updateDoc]
  );

  const handleOpenThread = useCallback((cardIds: string[], wholeCanvas = false) => {
    const valid = cardIds.filter(id => docRef.current.cards.some(c => c.id === id));
    if (valid.length === 0) return;
    setSelLensOpen(false);
    setCardMenus({});
    setThreadWholeCanvas(wholeCanvas);
    setThreadAnchorIds(prev => {
      const same = prev.length === valid.length && prev.every((id, i) => id === valid[i]);
      if (!same) setThreadTurns([]);
      return valid;
    });
  }, []);

  const handleOpenToolbarThread = useCallback(() => {
    if (docRef.current.cards.length === 0) {
      toast('Add at least one card first.');
      return;
    }
    if (selectedIdsRef.current.size > 0) {
      handleOpenThread([...selectedIdsRef.current], false);
    } else {
      handleOpenThread(docRef.current.cards.slice(0, 12).map(c => c.id), true);
    }
  }, [handleOpenThread, toast]);

  const handleSendThreadMessage = useCallback(
    async (message: string) => {
      const clean = message.trim();
      if (!clean || threadBusy || threadAnchorIds.length === 0) return;
      const anchors = threadAnchorIds
        .map(id => docRef.current.cards.find(c => c.id === id))
        .filter((c): c is Card => Boolean(c));
      if (anchors.length === 0) return;

      const userTurn: ThreadTurn = { id: generateId('tm'), role: 'user', text: clean };
      const priorHistory = threadTurns.map(t => ({ role: t.role, text: t.text }));
      setThreadTurns(prev => [...prev, userTurn]);
      setThreadBusy(true);

      try {
        const prompt = cardThreadPrompt(
          anchors.map(c => ({
            id: c.id,
            title: c.title,
            text: c.parts.map(p => p.text).join('\n\n'),
          })),
          priorHistory,
          clean,
          buildCanvasContextForCards(docRef.current, anchors.map(a => a.id))
        );
        const parsed = await requestStructuredLlm({
          prompt,
          tier: 'smart',
          label: 'Ask & Debate',
          schemaHint: '{"reply":"...","suggestedTitle":"...","suggestedSummary":"...","followUps":[]}',
          parse: parseThreadReplyResult,
        });
        const assistantTurn: ThreadTurn = {
          id: generateId('tm'),
          role: 'assistant',
          text: parsed.reply,
          suggestedTitle: parsed.suggestedTitle,
          suggestedSummary: parsed.suggestedSummary,
          followUps: parsed.followUps,
        };
        setThreadTurns(prev => [...prev, assistantTurn]);
      } catch (err) {
        toast(formatLlmError(err));
      } finally {
        setThreadBusy(false);
      }
    },
    [threadAnchorIds, threadBusy, threadTurns, toast]
  );

  const handleSpawnCardFromThread = useCallback(
    (turn: ThreadTurn) => {
      const anchor = docRef.current.cards.find(c => c.id === threadAnchorIds[0]);
      if (!anchor) return;
      const part = createPart(turn.text, anchor.source);
      const childW = 380;
      const estH = Math.max(185, estimateCardHeight({ width: childW, parts: [part] }));
      const [pos] = computeSiblingColumnLayout(
        anchor,
        [estH],
        childW,
        docRef.current.cards,
        measuredHeightsRef.current
      );
      const child = createCard({
        kind: 'lens',
        x: pos.x,
        y: pos.y,
        width: childW,
        title: turn.suggestedTitle || 'Follow-Up Insight',
        summary: turn.suggestedSummary || splitSentences(turn.text)[0] || turn.text.slice(0, 180),
        status: 'ready',
        parts: [part],
        lensMeta: {
          presetId: null,
          prompt: 'Follow-up thread',
          sourceCardIds: [...threadAnchorIds],
        },
      });
      const edges: Edge[] = threadAnchorIds
        .filter(id => docRef.current.cards.some(c => c.id === id))
        .map(fromId => ({
          id: generateId('e'),
          from: fromId,
          to: child.id,
          kind: 'lens' as const,
          style: 'dashed' as const,
          label: 'follow-up',
        }));
      const entry = createHistoryEntry({
        op: 'lens',
        targetIds: [...threadAnchorIds, child.id],
        createdIds: { cards: [child.id], edges: edges.map(e => e.id) },
      });
      updateDoc(prev => {
        const next = cloneDoc(prev);
        const parent = next.cards.find(c => c.id === anchor.id);
        if (parent) parent.branchCollapsed = false;
        next.cards.push(child);
        next.edges.push(...edges);
        next.history.push(entry);
        return next;
      });
      setRecentSpawnIds([child.id]);
      toast(`Spawned “${child.title}” onto the board.`);
    },
    [threadAnchorIds, toast, updateDoc]
  );

  const handleAppendFromThread = useCallback(
    (turn: ThreadTurn) => {
      if (threadAnchorIds.length !== 1) return;
      const cardId = threadAnchorIds[0];
      updateDoc(prev => {
        const next = cloneDoc(prev);
        const target = next.cards.find(c => c.id === cardId);
        if (!target) return prev;
        if (target.parts.length === 0) {
          target.parts.push(createPart(turn.text, target.source));
        } else {
          const last = target.parts[target.parts.length - 1];
          const base = last.text.trimEnd();
          last.text = base ? `${base}\n\n${turn.text}` : turn.text;
        }
        return next;
      });
      void thinkCard(cardId);
      toast('Appended reply to card.');
    },
    [thinkCard, threadAnchorIds, toast, updateDoc]
  );

  const handleToggleBranchCollapse = useCallback(
    (cardId: string) => {
      updateDoc(prev => {
        const next = cloneDoc(prev);
        const card = next.cards.find(c => c.id === cardId);
        if (card) {
          card.branchCollapsed = !card.branchCollapsed;
        }
        return next;
      });
    },
    [updateDoc]
  );

  /* ---------------- Merge, Image, Back, Originals, Pull Out ---------------- */
  const performMerge = useCallback(
    (sourceId: string, targetId: string, intent: MergeIntent, steer: string) => {
      const source = docRef.current.cards.find(c => c.id === sourceId);
      const target = docRef.current.cards.find(c => c.id === targetId);
      if (!source || !target) return;

      const combinedParts = [...target.parts, ...source.parts].map(p => structuredClone(p));
      const fb = localFallbackAbstract(combinedParts);
      const mergedCard = createCard({
        kind: 'merged',
        x: target.x,
        y: target.y,
        width: target.width || DEFAULT_CARD_WIDTH,
        groupId: target.groupId,
        title: fb.title,
        summary: fb.summary,
        status: 'pending',
        parts: combinedParts,
        mergeMeta: {
          intent,
          ...(steer.trim() ? { steer: steer.trim() } : {}),
        },
      });

      const replacedEdges = docRef.current.edges.filter(
        e => e.from === sourceId || e.to === sourceId || e.from === targetId || e.to === targetId
      );
      const entry = createHistoryEntry({
        op: 'merge',
        targetIds: [mergedCard.id],
        createdIds: { cards: [mergedCard.id] },
        snapshot: {
          replacedCards: [source, target],
          replacedEdges,
        },
      });

      updateDoc(prev => {
        const next = cloneDoc(prev);
        next.cards = next.cards.filter(c => c.id !== sourceId && c.id !== targetId);
        next.cards.push(mergedCard);
        next.edges = next.edges.filter(
          e => e.from !== sourceId && e.to !== sourceId && e.from !== targetId && e.to !== targetId
        );
        next.groups = next.groups
          .map(g => {
            const had = g.cardIds.includes(sourceId) || g.cardIds.includes(targetId);
            const filtered = g.cardIds.filter(id => id !== sourceId && id !== targetId);
            if (had && mergedCard.groupId === g.id) filtered.push(mergedCard.id);
            return { ...g, cardIds: filtered };
          })
          .filter(g => g.cardIds.length > 0);
        next.history.push(entry);
        return next;
      });
      setSelectedIds(new Set());
      void thinkCard(mergedCard.id);
    },
    [thinkCard, updateDoc]
  );

  const handleConfirmMerge = useCallback(
    (intent: MergeIntent, steer: string) => {
      if (!pendingMerge) return;
      const { sourceId, targetId } = pendingMerge;
      setPendingMerge(null);
      performMerge(sourceId, targetId, intent, steer);
    },
    [pendingMerge, performMerge]
  );

  const handleGroupFromMerge = useCallback(
    (groupName: string) => {
      if (!pendingMerge) return;
      const { sourceId, targetId } = pendingMerge;
      setPendingMerge(null);
      handleGroupCards([targetId, sourceId], groupName, { sourceId, targetId });
    },
    [handleGroupCards, pendingMerge]
  );

  const handleCancelMerge = useCallback(() => {
    if (!pendingMerge) return;
    const { sourceId, origin } = pendingMerge;
    setPendingMerge(null);
    if (origin) {
      triggerGlide([sourceId]);
      updateDoc(prev => {
        const next = cloneDoc(prev);
        const c = next.cards.find(x => x.id === sourceId);
        if (c) {
          c.x = Math.round(origin.x);
          c.y = Math.round(origin.y);
        }
        return next;
      });
    }
  }, [pendingMerge, triggerGlide, updateDoc]);

  const handleGenerateImage = useCallback(
    async (cardId: string) => {
      const card = docRef.current.cards.find(c => c.id === cardId);
      if (!card || imgBusyCards[cardId]) return;
      setImgBusyCards(prev => ({ ...prev, [cardId]: true }));
      try {
        const prompt = thumbSvgPrompt(card.title || 'Note', card.parts.map(p => p.text).join(' '));
        const { promise } = requestLlm(prompt, 'smart');
        const raw = await promise;
        const clean = sanitizeSvg(raw);
        const uri = svgToDataUri(clean);
        updateDoc(prev => {
          const next = cloneDoc(prev);
          const target = next.cards.find(c => c.id === cardId);
          if (target) target.svg = uri;
          return next;
        });
      } catch (err) {
        toast(formatLlmError(err));
        const fallbackUri = svgToDataUri(fallbackGlyphSvg(card.title || card.id));
        updateDoc(prev => {
          const next = cloneDoc(prev);
          const target = next.cards.find(c => c.id === cardId);
          if (target) target.svg = fallbackUri;
          return next;
        });
      } finally {
        setImgBusyCards(prev => {
          const copy = { ...prev };
          delete copy[cardId];
          return copy;
        });
      }
    },
    [imgBusyCards, toast, updateDoc]
  );

  const handleBack = useCallback(
    (cardId: string) => {
      const res = applyBack(docRef.current, cardId);
      if (!res) return;
      updateDoc(() => res.doc);
    },
    [updateDoc]
  );

  const handleOriginals = useCallback(
    (cardId: string) => {
      const res = applyOriginals(docRef.current, cardId);
      if (res.stepsUndone === 0) return;
      updateDoc(() => res.doc);
    },
    [updateDoc]
  );

  const handleFlattenToCleanNote = useCallback(
    (cardId: string, lensIdx: number) => {
      const card = docRef.current.cards.find(c => c.id === cardId);
      if (!card) return;
      const activeLens = lensIdx > 0 ? card.lenses?.[lensIdx - 1] || null : null;

      const cleanTitle = activeLens ? activeLens.title : card.title;
      const cleanSummary = activeLens ? activeLens.summary : card.summary;
      const cleanText = activeLens
        ? [
            activeLens.body,
            ...(activeLens.keyPoints?.length
              ? ['', ...activeLens.keyPoints.map(k => `- ${k}`)]
              : []),
          ]
            .filter(Boolean)
            .join('\n')
        : card.parts.length > 1
          ? [card.summary, '', ...card.parts.map(p => p.text.trim())]
              .filter(Boolean)
              .join('\n\n')
          : card.parts[0]?.text || card.summary || '';

      const cleanCard = createCard({
        id: card.id,
        kind: 'note',
        x: card.x,
        y: card.y,
        width: card.width || DEFAULT_CARD_WIDTH,
        groupId: card.groupId,
        title: cleanTitle,
        summary: cleanSummary,
        summaryPinned: card.summaryPinned || Boolean(activeLens),
        status: 'ready',
        parts: [createPart(cleanText, card.source)],
        source: card.source,
        svg: card.svg,
      });

      updateDoc(prev => {
        const next = cloneDoc(prev);
        next.cards = next.cards.map(c => (c.id === cardId ? cleanCard : c));
        // Sever semantic edges connected to this card
        next.edges = next.edges.filter(
          e => e.kind === 'import_hierarchy' || (e.from !== cardId && e.to !== cardId)
        );
        // Strip history entries owned by this card so Back / Originals disappear cleanly
        next.history = next.history.filter(
          h =>
            h.op === 'layout' ||
            (!h.targetIds.includes(cardId) && !h.createdIds.cards.includes(cardId))
        );
        return next;
      });
      setActiveLensIdx(prev => ({ ...prev, [cardId]: 0 }));
      setHighlightedSents(prev => ({ ...prev, [cardId]: null }));
      toast('Saved as a clean standalone note (Ctrl+Z to undo).');
    },
    [toast, updateDoc]
  );

  const handlePullOut = useCallback(() => {
    if (!pullSel) return;
    const { cardId, partIndex, start, end } = pullSel;
    setPullSel(null);
    const card = docRef.current.cards.find(c => c.id === cardId);
    if (!card || !card.parts[partIndex]) return;

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    const full = card.parts[partIndex].text;
    const pulledText = full.slice(start, end).trim();
    const rest = (full.slice(0, start).trimEnd() + ' ' + full.slice(end).trimStart()).trim();
    if (!pulledText) return;

    const originalSnap = structuredClone(card);
    const newPart = createPart(pulledText, card.parts[partIndex].source);
    const childW = 360;
    const [pos] = computeSiblingColumnLayout(
      card,
      [estimateCardHeight({ width: childW, parts: [newPart] })],
      childW,
      docRef.current.cards,
      measuredHeightsRef.current
    );
    const fb = localFallbackAbstract([newPart]);
    const pulledCard = createCard({
      x: pos.x,
      y: pos.y,
      width: childW,
      title: fb.title,
      summary: fb.summary,
      status: 'pending',
      parts: [newPart],
      source: card.source,
    });

    const createdEdges: Edge[] = [];
    const willKeepParent = rest.length > 0 || card.parts.length > 1;
    if (willKeepParent) {
      createdEdges.push({
        id: generateId('e'),
        from: cardId,
        to: pulledCard.id,
        kind: 'pull_out',
        style: 'dashed',
      });
    }

    const entry = createHistoryEntry({
      op: 'pull_out',
      targetIds: willKeepParent ? [cardId, pulledCard.id] : [pulledCard.id],
      createdIds: {
        cards: [pulledCard.id],
        edges: createdEdges.map(e => e.id),
      },
      snapshot: { replacedCards: [originalSnap] },
    });

    updateDoc(prev => {
      const next = cloneDoc(prev);
      const target = next.cards.find(c => c.id === cardId);
      if (target) {
        if (rest) target.parts[partIndex].text = rest;
        else target.parts.splice(partIndex, 1);
        if (target.parts.length === 0) {
          next.cards = next.cards.filter(c => c.id !== cardId);
        }
      }
      next.cards.push(pulledCard);
      next.edges.push(...createdEdges);
      next.history.push(entry);
      return next;
    });

    if (willKeepParent) void thinkCard(cardId);
    void thinkCard(pulledCard.id);
    toast('Pulled out. Back restores the original card.');
  }, [pullSel, thinkCard, toast, updateDoc]);

  /* ---------------- Organize & Arrange Layouts ---------------- */
  const handleOrganize = useCallback(
    async (
      op: 'themes' | 'concrete' | 'horizon' | 'cause' | 'custom_axis' | 'suggest' | 'tidy' | 'undo',
      isPreviewOnly = false,
      customLabels?: { low: string; high: string }
    ) => {
      setOrgMenuOpen(false);
      const visibleCards = docRef.current.cards.filter(c => !collapsedBranchHiddenIds.has(c.id));
      const list = visibleCards.slice(0, 40);

      if (op === 'undo') {
        const reverted = applyUndoArrangement(docRef.current);
        if (!reverted) {
          toast('Nothing to undo.');
          return;
        }
        triggerGlide(reverted.cards.map(c => c.id));
        setAxis(null);
        setQuadrant(null);
        setActiveAccentCriterion(null);
        setSuggestions([]);
        updateDoc(() => reverted);
        window.setTimeout(() => fitAll(reverted.cards), 30);
        toast('Arrangement undone.');
        return;
      }

      if (op === 'tidy') {
        if (list.length === 0) return;
        const previousPositions = Object.fromEntries(
          docRef.current.cards.map(c => [c.id, { x: c.x, y: c.y }])
        );
        const positions = computeTidyLayout(list, measuredHeightsRef.current);
        triggerGlide(list.map(c => c.id));
        updateDoc(
          prev => {
            const next = cloneDoc(prev);
            for (const c of next.cards) {
              const p = positions.get(c.id);
              if (p) {
                c.x = p.x;
                c.y = p.y;
              }
            }
            if (!isPreviewOnly) {
              next.history.push(
                createHistoryEntry({
                  op: 'layout',
                  targetIds: list.map(c => c.id),
                  snapshot: { previousPositions },
                })
              );
            }
            return next;
          },
          { persist: !isPreviewOnly }
        );
        if (isPreviewOnly) setArrangeDirty(true);
        else toast('Overlaps resolved. Undo arrangement reverts it.');
        return;
      }

      if (list.length < 2) {
        toast('Add at least two cards first.');
        return;
      }

      toast('Organizing…');
      const cardBriefs = list.map(c => ({ id: c.id, title: c.title, summary: c.summary }));
      const validIds = list.map(c => c.id);

      try {
        if (op === 'themes' || op === 'suggest') {
          const prompt = themeClusterPrompt(cardBriefs, buildCanvasContextForCards(docRef.current));
          const parsed = await requestStructuredLlm({
            prompt,
            tier: 'fast',
            label: op === 'suggest' ? 'Suggest merges' : 'Group by theme',
            schemaHint: '{"clusters":[{"label":"...","cardIds":["c_1"]}],"merge":[]}',
            parse: raw => parseThemeClustersResult(raw, validIds),
          });

          if (op === 'suggest') {
            setSuggestions(
              parsed.suggestions.map(s => ({
                id: generateId('sug'),
                fromId: s.cardIds[0],
                toId: s.cardIds[1],
                reason: s.reason,
                variant: 'merge',
              }))
            );
            if (parsed.suggestions.length === 0) {
              toast('No merge worth suggesting right now.');
            }
            return;
          }

          const previousPositions = Object.fromEntries(
            docRef.current.cards.map(c => [c.id, { x: c.x, y: c.y }])
          );
          const previousGroups = structuredClone(docRef.current.groups);
          const positions = computeThemeLayout(parsed.clusters, list, measuredHeightsRef.current);
          const newGroups: Group[] = parsed.clusters.map(cl => ({
            id: generateId('g'),
            label: cl.label,
            kind: 'theme',
            overview: '',
            cardIds: cl.cardIds,
            source: null,
          }));

          setAxis(null);
          setQuadrant(null);
          setSuggestions([]);
          triggerGlide(list.map(c => c.id));
          updateDoc(
            prev => {
              const next = cloneDoc(prev);
              const cardToGroup = new Map<string, string>();
              for (const g of newGroups) {
                for (const id of g.cardIds) cardToGroup.set(id, g.id);
              }
              for (const c of next.cards) {
                const p = positions.get(c.id);
                if (p) {
                  c.x = p.x;
                  c.y = p.y;
                }
                c.groupId = cardToGroup.get(c.id) ?? null;
              }
              next.groups = newGroups;
              if (!isPreviewOnly) {
                next.history.push(
                  createHistoryEntry({
                    op: 'layout',
                    targetIds: validIds,
                    createdIds: { groups: newGroups.map(g => g.id) },
                    snapshot: { previousPositions, replacedGroups: previousGroups },
                  })
                );
              }
              return next;
            },
            { persist: !isPreviewOnly }
          );
          if (isPreviewOnly) setArrangeDirty(true);
          window.setTimeout(() => fitAll(docRef.current.cards), 40);
          return;
        }

        const [lowLabel, highLabel] =
          op === 'custom_axis' && customLabels
            ? [customLabels.low, customLabels.high]
            : op === 'concrete'
              ? ['Abstract', 'Concrete']
              : op === 'horizon'
                ? ['Short-term', 'Long-term']
                : ['Cause', 'Effect'];
        const prompt = axisScorePrompt(
          cardBriefs,
          lowLabel,
          highLabel,
          buildCanvasContextForCards(docRef.current)
        );
        const parsed = await requestStructuredLlm({
          prompt,
          tier: 'fast',
          label: `Axis: ${lowLabel} ↔ ${highLabel}`,
          schemaHint: '{"low":"...","high":"...","scores":[{"cardId":"c_1","value":0.5}]}',
          parse: raw => parseAxisScoresResult(raw, validIds),
        });
        const { positions, axis: nextAxis } = computeAxisLayout(
          parsed.scores,
          parsed.low,
          parsed.high,
          list,
          measuredHeightsRef.current
        );
        const previousPositions = Object.fromEntries(
          docRef.current.cards.map(c => [c.id, { x: c.x, y: c.y }])
        );
        const previousGroups = structuredClone(docRef.current.groups);

        setAxis(nextAxis);
        setQuadrant(null);
        setSuggestions([]);
        triggerGlide(list.map(c => c.id));
        updateDoc(
          prev => {
            const next = cloneDoc(prev);
            for (const c of next.cards) {
              const p = positions.get(c.id);
              if (p) {
                c.x = p.x;
                c.y = p.y;
              }
              c.groupId = null;
            }
            next.groups = [];
            if (!isPreviewOnly) {
              next.history.push(
                createHistoryEntry({
                  op: 'layout',
                  targetIds: validIds,
                  snapshot: { previousPositions, replacedGroups: previousGroups },
                })
              );
            }
            return next;
          },
          { persist: !isPreviewOnly }
        );
        if (isPreviewOnly) setArrangeDirty(true);
        window.setTimeout(() => fitAll(docRef.current.cards), 40);
      } catch (err) {
        toast(formatLlmError(err));
      }
    },
    [collapsedBranchHiddenIds, fitAll, toast, triggerGlide, updateDoc]
  );

  const handleArrangeQuadrant = useCallback(
    async (
      xLow: string,
      xHigh: string,
      yLow: string,
      yHigh: string,
      isPreviewOnly = false
    ) => {
      setOrgMenuOpen(false);
      const visibleCards = docRef.current.cards.filter(c => !collapsedBranchHiddenIds.has(c.id));
      const list = visibleCards.slice(0, 40);
      if (list.length < 2) {
        toast('Add at least two cards first.');
        return;
      }

      const cardBriefs = list.map(c => ({ id: c.id, title: c.title, summary: c.summary }));
      const validIds = list.map(c => c.id);
      const goalKey = (docRef.current.goal || '').trim().toLowerCase();
      const cacheKey = `quad:${xLow.toLowerCase()}|${xHigh.toLowerCase()}|${yLow.toLowerCase()}|${yHigh.toLowerCase()}:${goalKey}:${buildCardsSignature(cardBriefs)}`;

      try {
        let parsed = sessionAttrCacheRef.current.get(cacheKey) as ParsedQuadrantScores | undefined;
        if (!parsed) {
          toast('Mapping cards across 2D quadrant…');
          const prompt = quadrantScorePrompt(
            cardBriefs,
            xLow,
            xHigh,
            yLow,
            yHigh,
            buildCanvasContextForCards(docRef.current)
          );
          parsed = await requestStructuredLlm({
            prompt,
            tier: 'fast',
            label: `2D Quadrant: ${xHigh} × ${yHigh}`,
            schemaHint: '{"xLow":"...","xHigh":"...","yLow":"...","yHigh":"...","scores":[{"cardId":"c_1","x":0.5,"y":0.5}]}',
            parse: raw => parseQuadrantScoresResult(raw, validIds),
          });
          sessionAttrCacheRef.current.set(cacheKey, parsed);
        }

        const { positions, quadrant: nextQuadrant } = computeQuadrantLayout(
          parsed.scores,
          {
            xLow: parsed.xLow,
            xHigh: parsed.xHigh,
            yLow: parsed.yLow,
            yHigh: parsed.yHigh,
          },
          list,
          measuredHeightsRef.current
        );
        const scoreById = new Map(parsed.scores.map(s => [s.cardId, s]));
        const previousPositions = Object.fromEntries(
          docRef.current.cards.map(c => [c.id, { x: c.x, y: c.y }])
        );
        const previousGroups = structuredClone(docRef.current.groups);
        const previousAttributes = Object.fromEntries(
          docRef.current.cards.map(c => [
            c.id,
            c.attributes ? structuredClone(c.attributes) : undefined,
          ])
        );

        setAxis(null);
        setQuadrant(nextQuadrant);
        setSuggestions([]);
        triggerGlide(list.map(c => c.id));
        const xKey = `${parsed.xLow}→${parsed.xHigh}`;
        const yKey = `${parsed.yLow}→${parsed.yHigh}`;

        updateDoc(
          prev => {
            const next = cloneDoc(prev);
            for (const c of next.cards) {
              const p = positions.get(c.id);
              if (p) {
                c.x = p.x;
                c.y = p.y;
              }
              c.groupId = null;
              const s = scoreById.get(c.id);
              if (s) {
                c.attributes = {
                  ...(c.attributes || {}),
                  scores: {
                    ...(c.attributes?.scores || {}),
                    [xKey]: s.x,
                    [yKey]: s.y,
                  },
                };
              }
            }
            next.groups = [];
            if (!isPreviewOnly) {
              next.history.push(
                createHistoryEntry({
                  op: 'layout',
                  targetIds: validIds,
                  snapshot: {
                    previousPositions,
                    replacedGroups: previousGroups,
                    previousAttributes,
                  },
                })
              );
            }
            return next;
          },
          { persist: !isPreviewOnly }
        );
        if (isPreviewOnly) setArrangeDirty(true);
        else toast('2D Quadrant applied. Undo arrangement reverts it.');
        window.setTimeout(() => fitAll(docRef.current.cards), 40);
      } catch (err) {
        toast(formatLlmError(err));
      }
    },
    [collapsedBranchHiddenIds, fitAll, toast, triggerGlide, updateDoc]
  );

  const handleArrangeAccents = useCallback(
    async (criterion: string, isPreviewOnly = false) => {
      const cleanCrit = criterion.trim();
      if (!cleanCrit) return;
      const visibleCards = docRef.current.cards.filter(c => !collapsedBranchHiddenIds.has(c.id));
      const list = visibleCards.slice(0, 40);
      if (list.length === 0) {
        toast('Add cards first to color-code them.');
        return;
      }

      const cardBriefs = list.map(c => ({ id: c.id, title: c.title, summary: c.summary }));
      const validIds = list.map(c => c.id);
      const goalKey = (docRef.current.goal || '').trim().toLowerCase();
      const cacheKey = `accent:${cleanCrit.toLowerCase()}:${goalKey}:${buildCardsSignature(cardBriefs)}`;

      try {
        let parsed = sessionAttrCacheRef.current.get(cacheKey) as ParsedAccentClassify | undefined;
        if (!parsed) {
          toast(`Coloring cards by ${cleanCrit}…`);
          const prompt = accentClassifyPrompt(
            cardBriefs,
            cleanCrit,
            buildCanvasContextForCards(docRef.current)
          );
          parsed = await requestStructuredLlm({
            prompt,
            tier: 'fast',
            label: `Color: ${cleanCrit}`,
            schemaHint: '{"criterion":"...","items":[{"cardId":"c_1","accent":"blue","tag":"Claim"}]}',
            parse: raw => parseAccentClassifyResult(raw, validIds),
          });
          sessionAttrCacheRef.current.set(cacheKey, parsed);
        }

        const itemById = new Map(parsed.items.map(i => [i.cardId, i]));
        const previousPositions = Object.fromEntries(
          docRef.current.cards.map(c => [c.id, { x: c.x, y: c.y }])
        );
        const previousAttributes = Object.fromEntries(
          docRef.current.cards.map(c => [
            c.id,
            c.attributes ? structuredClone(c.attributes) : undefined,
          ])
        );

        setActiveAccentCriterion(cleanCrit);
        updateDoc(
          prev => {
            const next = cloneDoc(prev);
            for (const c of next.cards) {
              const hit = itemById.get(c.id);
              if (hit) {
                c.attributes = {
                  ...(c.attributes || {}),
                  accent: hit.accent,
                  ...(hit.tag ? { role: hit.tag } : {}),
                };
              }
            }
            if (!isPreviewOnly) {
              next.history.push(
                createHistoryEntry({
                  op: 'layout',
                  targetIds: validIds,
                  snapshot: { previousPositions, previousAttributes },
                })
              );
            }
            return next;
          },
          { persist: !isPreviewOnly }
        );
        if (isPreviewOnly) setArrangeDirty(true);
        else toast(`Applied ${cleanCrit} color accents.`);
      } catch (err) {
        toast(formatLlmError(err));
      }
    },
    [collapsedBranchHiddenIds, toast, updateDoc]
  );

  const handleClearAccents = useCallback(
    (isPreviewOnly = false) => {
      const previousPositions = Object.fromEntries(
        docRef.current.cards.map(c => [c.id, { x: c.x, y: c.y }])
      );
      const previousAttributes = Object.fromEntries(
        docRef.current.cards.map(c => [
          c.id,
          c.attributes ? structuredClone(c.attributes) : undefined,
        ])
      );
      setActiveAccentCriterion(null);
      updateDoc(
        prev => {
          const next = cloneDoc(prev);
          for (const c of next.cards) {
            if (c.attributes) {
              delete c.attributes.accent;
              delete c.attributes.role;
              if (!c.attributes.scores || Object.keys(c.attributes.scores).length === 0) {
                delete c.attributes;
              }
            }
          }
          if (!isPreviewOnly) {
            next.history.push(
              createHistoryEntry({
                op: 'layout',
                targetIds: next.cards.map(c => c.id),
                snapshot: { previousPositions, previousAttributes },
              })
            );
          }
          return next;
        },
        { persist: !isPreviewOnly }
      );
      if (isPreviewOnly) setArrangeDirty(true);
      else toast('Cleared semantic color accents.');
    },
    [toast, updateDoc]
  );

  useEffect(() => {
    const isEditable = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.isContentEditable);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift' && !isEditable(e.target)) {
        setShiftHeld(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setShiftHeld(false);
      }
    };
    const onBlur = () => setShiftHeld(false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  /* ---------------- Pointer Interactions (Pan, Zoom, Drag, Marquee, Pinch) ---------------- */
  const pointersRef = useRef<Map<number, { x: number; y: number; cardId?: string }>>(new Map());
  const dragStateRef = useRef<{
    cardId: string;
    ox: number;
    oy: number;
    x0: number;
    y0: number;
    sx: number;
    sy: number;
    moved: boolean;
    shiftOrMeta: boolean;
    targetId: string | null;
    dropGroupId: string | null;
    multiOrigins: { id: string; x: number; y: number }[] | null;
  } | null>(null);
  const panStateRef = useRef<{ x: number; y: number } | null>(null);
  const resizeStateRef = useRef<{ cardId: string; startX: number; startW: number } | null>(null);
  const marqueeRef = useRef<{ x0: number; y0: number } | null>(null);
  const groupDragRef = useRef<{
    groupId: string;
    isCollapsedNode: boolean;
    wx: number;
    wy: number;
    sx: number;
    sy: number;
    moved: boolean;
    origins: { id: string; x: number; y: number }[];
  } | null>(null);
  const pinchStateRef = useRef<{ dist: number; scale: number; cardId: string | null } | null>(null);
  const viewElRef = useRef<HTMLDivElement | null>(null);

  const screenToWorld = (sx: number, sy: number): [number, number] => {
    const v = viewRef.current;
    return [(sx - v.PX) / v.S, (sy - v.PY) / v.S];
  };

  const findOverlappingTarget = (dragId: string, wx: number, wy: number): string | null => {
    const skip = new Set<string>(collapsedBranchHiddenIds);
    skip.add(dragId);
    return spatialIndexRef.current.hitTestPoint(wx, wy, skip);
  };

  const findOverlappingGroup = (dragId: string, wx: number, wy: number): string | null => {
    if (isGroupCollapsed(viewRef.current.S)) return null;
    const dragged = docRef.current.cards.find(c => c.id === dragId);
    for (const g of docRef.current.groups) {
      if (dragged?.groupId === g.id) continue;
      const otherMembers = g.cardIds.filter(
        id => id !== dragId && !collapsedBranchHiddenIds.has(id)
      );
      if (otherMembers.length === 0) continue;
      const bbox = computeGroupBBox(
        { ...g, cardIds: otherMembers },
        docRef.current.cards,
        measuredHeightsRef.current
      );
      if (!bbox) continue;
      if (wx >= bbox.x0 - 22 && wx <= bbox.x1 + 22 && wy >= bbox.y0 - 22 && wy <= bbox.y1 + 22) {
        return g.id;
      }
    }
    return null;
  };

  const zoomAt = useCallback((factor: number, sx: number, sy: number) => {
    cameraRef.current?.zoomAt(factor, sx, sy);
  }, []);

  const handleCardPointerDown = useCallback((e: PointerEvent, card: Card) => {
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        'textarea,input,label,button,a,.ss,.preview-drawer,.lens-picker,.selectable,.resize-edge'
      )
    ) {
      return;
    }
    setOrgMenuOpen(false);
    setExpMenuOpen(false);
    setCfgOpen(false);
    setHelpOpen(false);
    setGoalOpen(false);

    zCounterRef.current += 1;
    setZIndices(prev => ({ ...prev, [card.id]: zCounterRef.current }));

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY, cardId: card.id });

    if (pointersRef.current.size === 2) {
      try {
        viewElRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer already released
      }
      dragStateRef.current = null;
      setDraggingId(null);
      panStateRef.current = null;
      const [p, q] = [...pointersRef.current.values()];
      const sameMerged =
        p.cardId &&
        p.cardId === q.cardId &&
        (docRef.current.cards.find(c => c.id === p.cardId)?.parts.length || 0) > 1
          ? p.cardId
          : null;
      pinchStateRef.current = {
        dist: Math.hypot(p.x - q.x, p.y - q.y),
        scale: viewRef.current.S,
        cardId: sameMerged,
      };
      return;
    }

    const [wx, wy] = screenToWorld(e.clientX, e.clientY);
    const curSel = selectedIdsRef.current;
    const isMultiDrag = curSel.size >= 2 && curSel.has(card.id);
    const multiOrigins = isMultiDrag
      ? docRef.current.cards
          .filter(c => curSel.has(c.id))
          .map(c => ({ id: c.id, x: c.x, y: c.y }))
      : null;

    if (isMultiDrag && multiOrigins) {
      zCounterRef.current += 1;
      const topZ = zCounterRef.current;
      setZIndices(prev => {
        const next = { ...prev };
        for (const o of multiOrigins) next[o.id] = topZ;
        return next;
      });
    }

    dragStateRef.current = {
      cardId: card.id,
      ox: wx - card.x,
      oy: wy - card.y,
      x0: card.x,
      y0: card.y,
      sx: e.clientX,
      sy: e.clientY,
      moved: false,
      shiftOrMeta: e.shiftKey || e.metaKey || e.ctrlKey,
      targetId: null,
      dropGroupId: null,
      multiOrigins,
    };
    e.stopPropagation();
  }, []);

  const handleResizePointerDown = useCallback((e: PointerEvent, card: Card) => {
    if (modeRef.current === 'arrange') return;
    e.stopPropagation();
    e.preventDefault();
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    viewElRef.current?.setPointerCapture(e.pointerId);
    resizeStateRef.current = {
      cardId: card.id,
      startX: e.clientX,
      startW: card.width || DEFAULT_CARD_WIDTH,
    };
  }, []);

  const handleGroupPointerDown = useCallback(
    (e: PointerEvent, group: Group, isCollapsedNode = true) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input,button')) return;
      setOrgMenuOpen(false);
      setExpMenuOpen(false);
      setCfgOpen(false);
      setHelpOpen(false);
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const [wx, wy] = screenToWorld(e.clientX, e.clientY);
      const idSet = new Set(group.cardIds);
      const origins = docRef.current.cards
        .filter(c => idSet.has(c.id))
        .map(c => ({ id: c.id, x: c.x, y: c.y }));
      groupDragRef.current = {
        groupId: group.id,
        isCollapsedNode,
        wx,
        wy,
        sx: e.clientX,
        sy: e.clientY,
        moved: false,
        origins,
      };
      e.stopPropagation();
    },
    []
  );

  const handleSiblingTrayPointerDown = useCallback(
    (e: PointerEvent, parentId: string, cardIds: string[]) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input,button')) return;
      setOrgMenuOpen(false);
      setExpMenuOpen(false);
      setCfgOpen(false);
      setHelpOpen(false);
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const [wx, wy] = screenToWorld(e.clientX, e.clientY);
      const idSet = new Set(cardIds);
      const origins = docRef.current.cards
        .filter(c => idSet.has(c.id))
        .map(c => ({ id: c.id, x: c.x, y: c.y }));
      groupDragRef.current = {
        groupId: `tray:${parentId}`,
        isCollapsedNode: false,
        wx,
        wy,
        sx: e.clientX,
        sy: e.clientY,
        moved: false,
        origins,
      };
      e.stopPropagation();
    },
    []
  );

  const handleViewPointerDown = useCallback((e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('textarea,input,button,a,.ss,.card,.gn,.sug,.group-drag-handle')) return;
    setOrgMenuOpen(false);
    setExpMenuOpen(false);
    setCfgOpen(false);
    setHelpOpen(false);
    setGoalOpen(false);
    setSelLensOpen(false);

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    viewElRef.current?.setPointerCapture(e.pointerId);

    if (pointersRef.current.size === 2) {
      panStateRef.current = null;
      marqueeRef.current = null;
      setMarquee(null);
      const [p, q] = [...pointersRef.current.values()];
      pinchStateRef.current = {
        dist: Math.hypot(p.x - q.x, p.y - q.y),
        scale: viewRef.current.S,
        cardId: null,
      };
      return;
    }

    if (e.shiftKey && modeRef.current === 'edit') {
      marqueeRef.current = { x0: e.clientX, y0: e.clientY };
      setMarquee({ x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY });
      return;
    }

    setSelectedIds(new Set());
    const v = viewRef.current;
    panStateRef.current = { x: e.clientX - v.PX, y: e.clientY - v.PY };
  }, []);

  const handleViewPointerMove = useCallback(
    (e: PointerEvent) => {
      if (!pointersRef.current.has(e.pointerId)) return;
      const prevPtr = pointersRef.current.get(e.pointerId)!;
      pointersRef.current.set(e.pointerId, { ...prevPtr, x: e.clientX, y: e.clientY });

      if (pinchStateRef.current && pointersRef.current.size === 2) {
        const [p, q] = [...pointersRef.current.values()];
        const dist = Math.hypot(p.x - q.x, p.y - q.y);
        if (pinchStateRef.current.cardId) {
          if (dist > pinchStateRef.current.dist * 1.5) {
            const cid = pinchStateRef.current.cardId;
            pinchStateRef.current = null;
            const res = applyPinchApart(docRef.current, cid);
            if (res) {
              updateDoc(() => res.doc);
              toast('Pulled apart into the original cards.');
            }
          }
          return;
        }
        const nextScale = clamp((pinchStateRef.current.scale * dist) / pinchStateRef.current.dist, 0.15, 4);
        zoomAt(nextScale / viewRef.current.S, (p.x + q.x) / 2, (p.y + q.y) / 2);
        return;
      }

      if (resizeStateRef.current) {
        const rs = resizeStateRef.current;
        const deltaWorld = (e.clientX - rs.startX) / viewRef.current.S;
        const nextW = Math.round(clamp(rs.startW + deltaWorld, 220, 720));
        updateDoc(prev => {
          const next = cloneDoc(prev);
          const target = next.cards.find(c => c.id === rs.cardId);
          if (target) target.width = nextW;
          return next;
        });
        return;
      }

      if (marqueeRef.current) {
        const m0 = marqueeRef.current;
        const box = {
          x0: Math.min(m0.x0, e.clientX),
          y0: Math.min(m0.y0, e.clientY),
          x1: Math.max(m0.x0, e.clientX),
          y1: Math.max(m0.y0, e.clientY),
        };
        setMarquee(box);
        const [wx0, wy0] = screenToWorld(box.x0, box.y0);
        const [wx1, wy1] = screenToWorld(box.x1, box.y1);
        const hits = spatialIndexRef.current.queryRect(wx0, wy0, wx1, wy1, 0);
        const nextSel = new Set<string>();
        for (const cid of hits) {
          if (!collapsedBranchHiddenIds.has(cid)) nextSel.add(cid);
        }
        setSelectedIds(nextSel);
        return;
      }

      if (dragStateRef.current) {
        const d = dragStateRef.current;
        if (modeRef.current === 'arrange') return;
        if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 4) {
          d.moved = true;
          setDraggingId(d.cardId);
          try {
            viewElRef.current?.setPointerCapture(e.pointerId);
          } catch {
            // Ignore if pointer capture unavailable
          }
        }
        if (!d.moved) return;
        const [wx, wy] = screenToWorld(e.clientX, e.clientY);
        const nx = Math.round(wx - d.ox);
        const ny = Math.round(wy - d.oy);
        const dx = nx - d.x0;
        const dy = ny - d.y0;
        updateDoc(prev => {
          const next = cloneDoc(prev);
          if (d.multiOrigins) {
            for (const o of d.multiOrigins) {
              const c = next.cards.find(x => x.id === o.id);
              if (c) {
                c.x = o.x + dx;
                c.y = o.y + dy;
              }
            }
          } else {
            const card = next.cards.find(c => c.id === d.cardId);
            if (card) {
              card.x = nx;
              card.y = ny;
            }
          }
          if (quadrantRef.current) {
            const expanded = expandQuadrantBounds(
              quadrantRef.current,
              next.cards,
              measuredHeightsRef.current
            );
            if (expanded !== quadrantRef.current) {
              quadrantRef.current = expanded;
              setQuadrant(expanded);
              if (next.views && next.views.length > 0) {
                const av = ensureCanvasViews(next);
                av.quadrant = expanded;
              }
            }
          }
          return next;
        });
        if (d.multiOrigins) {
          d.targetId = null;
          d.dropGroupId = null;
          setDropTargetId(null);
          setDropGroupId(null);
        } else {
          const hit = findOverlappingTarget(d.cardId, wx, wy);
          d.targetId = hit;
          setDropTargetId(hit);
          const grpHit = hit ? null : findOverlappingGroup(d.cardId, wx, wy);
          d.dropGroupId = grpHit;
          setDropGroupId(grpHit);
        }
        return;
      }

      if (groupDragRef.current) {
        const gd = groupDragRef.current;
        const [wx, wy] = screenToWorld(e.clientX, e.clientY);
        if (!gd.moved && Math.hypot(e.clientX - gd.sx, e.clientY - gd.sy) > 6) {
          gd.moved = true;
          try {
            viewElRef.current?.setPointerCapture(e.pointerId);
          } catch {
            // Ignore if pointer capture unavailable
          }
        }
        if (gd.moved) {
          const dx = wx - gd.wx;
          const dy = wy - gd.wy;
          updateDoc(
            prev => {
              const next = cloneDoc(prev);
              for (const o of gd.origins) {
                const c = next.cards.find(x => x.id === o.id);
                if (c) {
                  c.x = Math.round(o.x + dx);
                  c.y = Math.round(o.y + dy);
                }
              }
              return next;
            },
            { persist: modeRef.current === 'edit' }
          );
        }
        return;
      }

      if (panStateRef.current) {
        const ps = panStateRef.current;
        cameraRef.current?.panTo(e.clientX - ps.x, e.clientY - ps.y);
      }
    },
    [collapsedBranchHiddenIds, toast, updateDoc, zoomAt]
  );

  const handleViewPointerUp = useCallback((e: PointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStateRef.current = null;

    if (resizeStateRef.current) {
      resizeStateRef.current = null;
    }

    if (marqueeRef.current) {
      marqueeRef.current = null;
      setMarquee(null);
    }

    if (dragStateRef.current) {
      const d = dragStateRef.current;
      dragStateRef.current = null;
      setDraggingId(null);
      setDropTargetId(null);
      setDropGroupId(null);
      if (!d.moved) {
        // Click selection toggle
        if (d.shiftOrMeta) {
          setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(d.cardId)) next.delete(d.cardId);
            else next.add(d.cardId);
            return next;
          });
        } else {
          setSelectedIds(new Set([d.cardId]));
        }
      } else if (d.targetId) {
        setPendingMerge({ sourceId: d.cardId, targetId: d.targetId, origin: { x: d.x0, y: d.y0 } });
      } else if (d.dropGroupId) {
        handleAddCardToGroup(d.cardId, d.dropGroupId);
      }
    }

    if (groupDragRef.current) {
      const gd = groupDragRef.current;
      groupDragRef.current = null;
      if (!gd.moved && gd.isCollapsedNode) {
        const g = docRef.current.groups.find(x => x.id === gd.groupId);
        if (g) {
          const bbox = computeGroupBBox(g, docRef.current.cards, measuredHeightsRef.current);
          if (bbox) {
            const S = clamp(
              Math.min(
                window.innerWidth / (bbox.x1 - bbox.x0 + 80),
                window.innerHeight / (bbox.y1 - bbox.y0 + 160)
              ),
              COLLAPSE_ZOOM_THRESHOLD + 0.08,
              1
            );
            setView({
              S,
              PX: window.innerWidth / 2 - ((bbox.x0 + bbox.x1) / 2) * S,
              PY: window.innerHeight / 2 - ((bbox.y0 + bbox.y1) / 2) * S,
            });
          }
        }
      }
    }

    panStateRef.current = null;
  }, []);

  const handleWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX, e.clientY);
    },
    [zoomAt]
  );

  // Attach imperative CameraController to DOM elements
  useEffect(() => {
    cameraRef.current?.attach({
      worldEl: worldElRef.current,
      viewEl: viewElRef.current,
    });
  }, []);

  // Test hook for Playwright harness
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__SC__ = {
      getDoc: () => docRef.current,
      getView: () => cameraRef.current?.getState() ?? viewRef.current,
      setView: (v: { S: number; PX: number; PY: number }) => setView(v),
      getLevel: () => cameraRef.current?.getLevel() ?? level,
      getMode: () => modeRef.current,
      setMode: (m: CanvasMode) => (m === 'arrange' ? enterArrangeMode() : cancelArrangeMode()),
      getSelectedIds: () => [...selectedIdsRef.current],
      selectCards: (ids: string[]) => setSelectedIds(new Set(ids)),
      organize: (
        op: 'themes' | 'concrete' | 'horizon' | 'cause' | 'custom_axis' | 'suggest' | 'tidy' | 'undo',
        customLabels?: { low: string; high: string }
      ) => handleOrganize(op, modeRef.current === 'arrange', customLabels),
      arrangeQuadrant: (xLow: string, xHigh: string, yLow: string, yHigh: string) =>
        handleArrangeQuadrant(xLow, xHigh, yLow, yHigh, modeRef.current === 'arrange'),
      arrangeAccents: (criterion: string) =>
        handleArrangeAccents(criterion, modeRef.current === 'arrange'),
      saveArrangeAsNewView: (name?: string) => saveArrangeAsNewView(name),
      selectView: (viewId: string) => handleSelectView(viewId),
      toggleHideLinks: () => handleToggleHideLinks(),
      openPalette: () => setPaletteOpen(true),
      setMinimapOpen: (open: boolean) => setMinimapOpen(open),
      distillGroup: (groupId: string) => handleDistillGroup(groupId),
      bridgeCards: (a: string, b: string) => handleBridgeCards(a, b),
      contradictionScan: () => handleContradictionScan(),
      originals: (cardId: string) => handleOriginals(cardId),
      think: (cardId: string, force?: boolean) => thinkCard(cardId, force),
      isGroupCollapsed: () => cameraRef.current?.isCollapsed() ?? collapsed,
      getHostConfig: () => hostConfigRef.current,
    };
  }, [
    cancelArrangeMode,
    collapsed,
    enterArrangeMode,
    handleArrangeAccents,
    handleArrangeQuadrant,
    handleBridgeCards,
    handleContradictionScan,
    handleDistillGroup,
    handleOrganize,
    handleOriginals,
    handleSelectView,
    handleToggleHideLinks,
    level,
    saveArrangeAsNewView,
    setView,
    thinkCard,
  ]);

  // Synchronize 2D spatial grid index & local search index when cards/groups/heights change
  useMemo(() => {
    spatialIndexRef.current.rebuild(doc.cards, measuredHeightsRef.current);
  }, [doc.cards, measureTick]);

  useMemo(() => {
    searchIndexRef.current.rebuild(doc.cards, doc.groups);
  }, [doc.cards, doc.groups]);

  const hiddenCardIds = useMemo(() => {
    const s = new Set<string>(collapsedBranchHiddenIds);
    if (collapsed) {
      for (const g of doc.groups) {
        for (const id of g.cardIds) s.add(id);
      }
    }
    return s;
  }, [collapsed, collapsedBranchHiddenIds, doc.groups]);

  // Viewport culling with 250px overscan; always retain actively interacted cards
  const visibleCardIds = useMemo(() => {
    if (doc.cards.length <= 24) {
      return new Set(doc.cards.map(c => c.id));
    }
    const vis = spatialIndexRef.current.queryViewport(viewportBounds, 250);
    if (draggingId) vis.add(draggingId);
    if (editingTitleId) vis.add(editingTitleId);
    if (editingSummaryId) vis.add(editingSummaryId);
    for (const id of selectedIds) vis.add(id);
    for (const id of recentSpawnIds) vis.add(id);
    for (const [id, m] of Object.entries(cardMenus)) {
      if (m) vis.add(id);
    }
    for (const id of Object.keys(pendingPreviews)) vis.add(id);
    for (const id of Object.keys(pendingContinuations)) vis.add(id);
    return vis;
  }, [
    cardMenus,
    doc.cards,
    draggingId,
    editingSummaryId,
    editingTitleId,
    pendingContinuations,
    pendingPreviews,
    recentSpawnIds,
    selectedIds,
    viewportBounds,
  ]);

  // Compute Spotlight match set (< 10ms local BM25/prefix/fuzzy OR semantic LLM matches)
  const spotlightMatchIds = useMemo(() => {
    const q = spotlightQuery.trim();
    if (!spotlightOpen || !q) {
      setSpotlightLatencyMs(null);
      return null;
    }
    if (spotlightMode === 'semantic') {
      return new Set<string>(semanticMatches.keys());
    }
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const hits = searchIndexRef.current.search(q);
    const elapsed = typeof performance !== 'undefined' ? performance.now() - t0 : 0;
    setSpotlightLatencyMs(elapsed);
    return new Set<string>(hits.map(h => h.cardId));
  }, [doc.cards, doc.groups, semanticMatches, spotlightMode, spotlightOpen, spotlightQuery]);

  const contradictionCardIds = useMemo(() => {
    const s = new Set<string>();
    for (const sug of suggestions) {
      if (sug.variant === 'contradiction') {
        s.add(sug.fromId);
        s.add(sug.toId);
      }
    }
    return s;
  }, [suggestions]);

  // Focus Breadcrumb card when zoomed into Detail tier
  const focusBreadcrumbTarget = useMemo(() => {
    if (level !== 2 || doc.cards.length === 0) return null;
    if (selectedIds.size === 1) {
      const id = [...selectedIds][0];
      const found = doc.cards.find(c => c.id === id);
      if (found) return found;
    }
    const cx = (viewportBounds.x0 + viewportBounds.x1) / 2;
    const cy = (viewportBounds.y0 + viewportBounds.y1) / 2;
    let nearest: Card | null = null;
    let bestDist = Infinity;
    for (const c of doc.cards) {
      if (hiddenCardIds.has(c.id)) continue;
      const r = getCardRect(c, measuredHeightsRef.current);
      const d = Math.hypot(r.x + r.w / 2 - cx, r.y + r.h / 2 - cy);
      if (d < bestDist) {
        bestDist = d;
        nearest = c;
      }
    }
    return nearest;
  }, [doc.cards, hiddenCardIds, level, selectedIds, viewportBounds]);

  // Context-aware Canvas Action Palette actions (Ctrl+K / Cmd+K)
  const paletteActions = useMemo<PaletteAction[]>(() => {
    const acts: PaletteAction[] = [];
    const selList = [...selectedIds]
      .map(id => doc.cards.find(c => c.id === id))
      .filter((c): c is Card => Boolean(c));

    if (selList.length === 1) {
      const c = selList[0];
      acts.push(
        {
          id: 'sel-ask',
          label: `Ask & Debate “${c.title || 'Note'}”`,
          section: 'Selection',
          icon: 'chat',
          run: () => handleOpenThread([c.id], false),
        },
        {
          id: 'sel-reader',
          label: 'Open Comfortable Reader',
          section: 'Selection',
          shortcut: 'Shift+Enter',
          icon: 'read',
          run: () => setReaderCardId(c.id),
        },
        {
          id: 'sel-unfold',
          label: 'Unfold into Atomic Parts',
          section: 'Selection',
          icon: 'unfold',
          run: () => void handleStartUnfold(c.id, 'parts', 3),
        },
        {
          id: 'sel-stress',
          label: 'Stress-Test Card',
          section: 'Selection',
          icon: 'stress',
          run: () => void handleStartUnfold(c.id, 'stress_test'),
        }
      );
      for (const preset of hostConfig.lensPresets.slice(0, 4)) {
        acts.push({
          id: `lens-${preset.id}`,
          label: `Lens: ${preset.label}`,
          section: 'Lenses',
          hint: preset.bestFor,
          icon: 'lens',
          run: () => void applyLensToCards([c.id], preset.id, preset.label, preset.prompt),
        });
      }
    } else if (selList.length >= 2) {
      const ids = selList.map(c => c.id);
      acts.push(
        {
          id: 'multi-ask',
          label: `Ask & Debate (${ids.length} cards)`,
          section: 'Selection',
          icon: 'chat',
          run: () => handleOpenThread(ids, false),
        },
        {
          id: 'multi-group',
          label: `Group ${ids.length} Selected Cards`,
          section: 'Selection',
          icon: 'themes',
          run: () => handleGroupCards(ids),
        },
        {
          id: 'multi-synth',
          label: `Synthesize ${ids.length} Cards to Markdown`,
          section: 'Selection',
          icon: 'sparkle',
          run: () => setExportSheetOpen(true),
        }
      );
      if (ids.length === 2) {
        acts.push(
          {
            id: 'multi-bridge',
            label: 'Bridge Selected Cards',
            section: 'Selection',
            icon: 'bridge',
            run: () => void handleBridgeCards(ids[0], ids[1]),
          },
          {
            id: 'multi-merge',
            label: 'Merge / Compare / Resolve',
            section: 'Selection',
            icon: 'merge',
            run: () => setPendingMerge({ sourceId: ids[0], targetId: ids[1], origin: null }),
          }
        );
      }
      for (const preset of hostConfig.lensPresets.slice(0, 4)) {
        acts.push({
          id: `multi-lens-${preset.id}`,
          label: `Apply Lens: ${preset.label}`,
          section: 'Lenses',
          icon: 'lens',
          run: () => void applyLensToCards(ids, preset.id, preset.label, preset.prompt),
        });
      }
    }

    for (const v of effectiveViews) {
      if (v.id === activeViewId) continue;
      acts.push({
        id: `view-${v.id}`,
        label: `Switch View: ${v.name}`,
        section: 'Views',
        icon: v.kind === 'quadrant' ? 'quadrant' : v.kind === 'axis' ? 'axis' : 'layers',
        run: () => handleSelectView(v.id),
      });
    }

    acts.push(
      {
        id: 'canvas-ask',
        label: 'Ask & Debate Entire Canvas',
        section: 'Canvas',
        icon: 'chat',
        run: handleOpenToolbarThread,
      },
      {
        id: 'canvas-synth',
        label: 'Synthesize Canvas to Markdown',
        section: 'Canvas',
        icon: 'sparkle',
        run: () => setExportSheetOpen(true),
      },
      {
        id: 'canvas-quadrant',
        label: 'Arrange in 2D Quadrant…',
        section: 'Canvas',
        icon: 'quadrant',
        run: () => {
          enterArrangeMode();
          setQuadrantSheetOpen(true);
        },
      },
      {
        id: 'canvas-links',
        label: hideLinks ? 'Show All Links & Bridges' : 'Hide All Links & Bridges',
        section: 'Canvas',
        shortcut: 'L',
        icon: hideLinks ? 'link' : 'linksOff',
        run: handleToggleHideLinks,
      },
      {
        id: 'canvas-minimap',
        label: minimapOpen ? 'Hide Semantic Minimap' : 'Show Semantic Minimap',
        section: 'Canvas',
        shortcut: 'M',
        icon: 'map',
        run: () => setMinimapOpen(o => !o),
      },
      {
        id: 'canvas-spotlight',
        label: 'Open Spotlight Search',
        section: 'Canvas',
        shortcut: '/',
        icon: 'search',
        run: () => setSpotlightOpen(true),
      },
      {
        id: 'canvas-goal',
        label: 'Set Canvas Goal & Context',
        section: 'Canvas',
        icon: 'target',
        run: () => setGoalOpen(true),
      },
      {
        id: 'canvas-contradictions',
        label: 'Scan for Contradictions',
        section: 'Canvas',
        icon: 'alert',
        run: () => void handleContradictionScan(),
      },
      {
        id: 'canvas-new-note',
        label: 'Create New Note Card',
        section: 'Canvas',
        shortcut: 'N',
        icon: 'plus',
        run: addBlankNote,
      },
      {
        id: 'canvas-fit',
        label: 'Fit All Cards in View',
        section: 'Canvas',
        shortcut: 'F',
        icon: 'org',
        run: () => fitAll(),
      }
    );
    return acts;
  }, [
    activeViewId,
    addBlankNote,
    applyLensToCards,
    doc.cards,
    effectiveViews,
    enterArrangeMode,
    fitAll,
    handleBridgeCards,
    handleContradictionScan,
    handleGroupCards,
    handleOpenThread,
    handleOpenToolbarThread,
    handleSelectView,
    handleStartUnfold,
    handleToggleHideLinks,
    hideLinks,
    hostConfig.lensPresets,
    minimapOpen,
    selectedIds,
  ]);

  const groupLabelById = useMemo(
    () => new Map(doc.groups.map(g => [g.id, g.label])),
    [doc.groups]
  );

  const linkedCardIds = useMemo(() => {
    const s = new Set<string>();
    for (const e of doc.edges) {
      if (e.kind === 'import_hierarchy') continue;
      s.add(e.from);
      s.add(e.to);
    }
    return s;
  }, [doc.edges]);

  const backLabelById = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const c of doc.cards) {
      map.set(c.id, getBackLabelForCard(doc, c.id));
    }
    return map;
  }, [doc]);

  const hasAnyAccents = useMemo(
    () => doc.cards.some(c => Boolean(c.attributes?.accent || c.attributes?.role)),
    [doc.cards]
  );

  const mergeSource = pendingMerge
    ? doc.cards.find(c => c.id === pendingMerge.sourceId) || null
    : null;
  const mergeTarget = pendingMerge
    ? doc.cards.find(c => c.id === pendingMerge.targetId) || null
    : null;

  // Non-destructive live de-overlap when cards expand on zoom-in (e.g. Detail tier) or open inline drawers
  const displayCards = useMemo(() => {
    // Skip visual de-overlap during active drag (single or multi-selection) so cards glide smoothly
    const skip = new Set<string>();
    if (draggingId) {
      skip.add(draggingId);
      if (selectedIds.size >= 2 && selectedIds.has(draggingId)) {
        for (const sid of selectedIds) skip.add(sid);
      }
    }
    if (dropTargetId) skip.add(dropTargetId);
    if (pendingMerge) {
      skip.add(pendingMerge.sourceId);
      skip.add(pendingMerge.targetId);
    }
    // Keep 60+ card canvases super fast by running live de-overlap on visible cards only
    if (doc.cards.length > 60) {
      return doc.cards;
    }
    return resolveVisualOverlaps(
      doc.cards,
      hiddenCardIds,
      measuredHeightsRef.current,
      skip,
      24
    );
  }, [doc.cards, draggingId, dropTargetId, hiddenCardIds, measureTick, pendingMerge, selectedIds]);

  const unfoldedTrays = useMemo(() => {
    const byId = new Map(displayCards.map(c => [c.id, c]));
    const map = new Map<string, Card[]>();
    for (const c of displayCards) {
      if (hiddenCardIds.has(c.id)) continue;
      const parentId = c.unfoldMeta?.parentCardId;
      if (!parentId || !byId.has(parentId)) continue;
      const list = map.get(parentId) || [];
      list.push(c);
      map.set(parentId, list);
    }
    const result: {
      parentId: string;
      parentTitle: string;
      isStressTest: boolean;
      siblings: Card[];
      x0: number;
      y0: number;
      x1: number;
      y1: number;
    }[] = [];
    for (const [parentId, siblings] of map.entries()) {
      if (siblings.length < 2) continue;
      // Skip tray header if all siblings already belong to the same named Group (avoids duplicate header)
      const firstGid = siblings[0].groupId;
      if (firstGid && siblings.every(s => s.groupId === firstGid)) continue;
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const s of siblings) {
        const r = getCardRect(s, measuredHeightsRef.current);
        x0 = Math.min(x0, r.x);
        y0 = Math.min(y0, r.y);
        x1 = Math.max(x1, r.x + r.w);
        y1 = Math.max(y1, r.y + r.h);
      }
      const parentCard = byId.get(parentId);
      const isStressTest = siblings.every(s => s.unfoldMeta?.mode === 'stress_test');
      result.push({
        parentId,
        parentTitle: parentCard?.title || 'Note',
        isStressTest,
        siblings,
        x0,
        y0,
        x1,
        y1,
      });
    }
    return result;
  }, [displayCards, hiddenCardIds, measureTick]);

  const dotStep = Math.max(14, 28 * view.S);
  const isEmptyCanvas = doc.cards.length === 0;
  const isShiftSelectMode = shiftHeld && mode === 'edit' && !isEmptyCanvas;
  const viewClass = [
    view.S < 0.35 ? 'dots-hidden' : '',
    isEmptyCanvas ? 'empty-canvas' : '',
    isShiftSelectMode ? 'shift-mode' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <div
        id="view"
        ref={viewElRef}
        class={viewClass || undefined}
        style={{
          backgroundSize: `${dotStep}px ${dotStep}px`,
          backgroundPosition: `${view.PX}px ${view.PY}px`,
          '--dot-step': `${dotStep}px`,
          '--dot-x': `${view.PX}px`,
          '--dot-y': `${view.PY}px`,
        }}
        onWheel={e => handleWheel(e as unknown as WheelEvent)}
        onPointerDown={e => handleViewPointerDown(e as unknown as PointerEvent)}
        onPointerMove={e => handleViewPointerMove(e as unknown as PointerEvent)}
        onPointerUp={e => handleViewPointerUp(e as unknown as PointerEvent)}
        onPointerCancel={e => handleViewPointerUp(e as unknown as PointerEvent)}
        onDblClick={e => {
          if (modeRef.current !== 'edit') return;
          const target = e.target as HTMLElement | null;
          if (target?.closest('.card,.gn,.sug,.group-bar,button,input,textarea')) return;
          const [wx, wy] = screenToWorld(e.clientX, e.clientY);
          addBlankNote({ x: wx, y: wy });
        }}
        onDragOver={e => {
          if (modeRef.current !== 'edit') return;
          if (e.dataTransfer?.types?.includes('Files')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            setFileDropActive(true);
          }
        }}
        onDragLeave={e => {
          if (e.target === e.currentTarget) setFileDropActive(false);
        }}
        onDrop={e => {
          setFileDropActive(false);
          if (modeRef.current !== 'edit') return;
          const file = e.dataTransfer?.files?.[0];
          if (!file) return;
          e.preventDefault();
          void file.text().then(text => {
            if (!text.trim()) return;
            const name = file.name.replace(/\.[^.]+$/, '') || 'Dropped File';
            const parsed = parseDocumentIntoSections(text, name);
            setPendingImport({
              parsed,
              src: { type: 'clipboard', uri: `dropped://${file.name}`, title: file.name },
            });
          });
        }}
      >
        <div
          id="world"
          ref={worldElRef}
          style={{ transform: `translate3d(${view.PX}px, ${view.PY}px, 0) scale(${view.S})` }}
        >
          <EdgesLayer
            cards={displayCards}
            groups={doc.groups}
            edges={doc.edges}
            suggestions={suggestions}
            axis={overlayVisible ? axis : null}
            quadrant={overlayVisible ? quadrant : null}
            scale={view.S}
            collapsed={collapsed}
            viewportBounds={viewportBounds}
            hideLinks={hideLinks}
            hoveredCardId={hoveredCardId}
            dropGroupId={dropGroupId}
            selectedIds={selectedIds}
            hiddenCardIds={hiddenCardIds}
            measuredHeights={measuredHeightsRef.current}
            isArrangeMode={mode === 'arrange'}
            onCutEdge={handleCutEdge}
          />

          {/* Draggable & renameable header handle + Distill Group pill on expanded group boxes */}
          {!collapsed &&
            doc.groups.map(g => {
              const visibleMembers = g.cardIds.filter(id => !hiddenCardIds.has(id));
              if (visibleMembers.length === 0) return null;
              const bbox = computeGroupBBox(
                { ...g, cardIds: visibleMembers },
                displayCards,
                measuredHeightsRef.current
              );
              if (!bbox) return null;
              const pillScale = clamp(1 / view.S, 0.85, 1.8);
              const boxWidth = bbox.x1 - bbox.x0 + 44;
              return (
                <div
                  key={`ghd-${g.id}`}
                  class="group-bar"
                  style={{
                    left: `${bbox.x0 - 22}px`,
                    top: `${bbox.y0 - 26}px`,
                    width: `${(boxWidth / pillScale).toFixed(1)}px`,
                    transform: `translateY(-100%) scale(${pillScale.toFixed(3)})`,
                  }}
                >
                  <div
                    class="group-drag-handle"
                    data-group-drag={g.id}
                    title="Drag to move group. Double-click title to rename."
                    onPointerDown={e =>
                      handleGroupPointerDown(e as unknown as PointerEvent, g, false)
                    }
                    onDblClick={e => {
                      if (mode !== 'edit') return;
                      e.stopPropagation();
                      setEditingGroupId(g.id);
                    }}
                  >
                    <Icon name="grip" size={13} />
                    {editingGroupId === g.id ? (
                      <input
                        class="group-rename-inp"
                        data-group-rename={g.id}
                        defaultValue={g.label}
                        autoFocus
                        onPointerDown={e => e.stopPropagation()}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            if (e.isComposing || e.keyCode === 229) return;
                            e.preventDefault();
                            e.currentTarget.blur();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setEditingGroupId(null);
                          }
                        }}
                        onBlur={e => handleRenameGroup(g.id, e.currentTarget.value)}
                      />
                    ) : (
                      <span class="group-drag-label">{g.label}</span>
                    )}
                    <span class="group-drag-count">{visibleMembers.length}</span>
                  </div>
                  {mode === 'edit' && visibleMembers.length >= 2 && (
                    <button
                      type="button"
                      class="group-distill-btn"
                      data-distill-group={g.id}
                      disabled={distillingGroupId === g.id}
                      onPointerDown={e => e.stopPropagation()}
                      onClick={() => void handleDistillGroup(g.id)}
                    >
                      <Icon name="distill" size={12} />
                      {distillingGroupId === g.id ? (
                        <span>Distilling…</span>
                      ) : (
                        <>
                          <span>Distill</span>
                          <Icon name="arrowRight" size={12} />
                          <span>Card</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}

          {/* Draggable header handle on Unfolded / Stress-Test sibling trays */}
          {!collapsed &&
            unfoldedTrays.map(tray => {
              const pillScale = clamp(1 / view.S, 0.85, 1.8);
              const trayWidth = tray.x1 - tray.x0 + 28;
              const trayLabel = `${tray.isStressTest ? 'Stress-Test' : 'Unfolded'}: ${tray.parentTitle}`;
              const siblingIds = tray.siblings.map(s => s.id);
              return (
                <div
                  key={`tray-hd-${tray.parentId}`}
                  class="group-bar sib-tray-bar"
                  style={{
                    left: `${tray.x0 - 14}px`,
                    top: `${tray.y0 - 18}px`,
                    width: `${(trayWidth / pillScale).toFixed(1)}px`,
                    transform: `translateY(-100%) scale(${pillScale.toFixed(3)})`,
                  }}
                >
                  <div
                    class="group-drag-handle sib-tray-handle"
                    data-tray-drag={tray.parentId}
                    title={`Drag to move all ${tray.siblings.length} unfolded notes together`}
                    onPointerDown={e =>
                      handleSiblingTrayPointerDown(
                        e as unknown as PointerEvent,
                        tray.parentId,
                        siblingIds
                      )
                    }
                  >
                    <Icon name="grip" size={13} />
                    <span class="group-drag-label">{trayLabel}</span>
                    <span class="group-drag-count">{tray.siblings.length}</span>
                  </div>
                  {mode === 'edit' && (
                    <button
                      type="button"
                      class="sib-tray-promote-btn"
                      data-tray-promote={tray.parentId}
                      title="Convert these unfolded notes into a renameable, distillable group"
                      onPointerDown={e => e.stopPropagation()}
                      onClick={() => handleGroupCards(siblingIds, trayLabel.slice(0, 56))}
                    >
                      <Icon name="themes" size={12} />
                      <span>Make group</span>
                    </button>
                  )}
                </div>
              );
            })}

          {collapsed &&
            doc.groups.map(g => {
              const bbox = computeGroupBBox(g, displayCards, measuredHeightsRef.current);
              if (!bbox) return null;
              return (
                <div
                  key={g.id}
                  class="gn"
                  style={{
                    left: `${(bbox.x0 + bbox.x1) / 2}px`,
                    top: `${(bbox.y0 + bbox.y1) / 2}px`,
                    transform: `translate(-50%, -50%) scale(${clamp(0.9 / view.S, 1, 4).toFixed(3)})`,
                  }}
                  onPointerDown={e => handleGroupPointerDown(e as unknown as PointerEvent, g, true)}
                >
                  <b>{g.label}</b>
                  <small>
                    {bbox.members.length} {bbox.members.length === 1 ? 'note' : 'notes'}
                  </small>
                  {g.overview && <p>{g.overview}</p>}
                  {mode === 'edit' && bbox.members.length >= 2 && (
                    <button
                      type="button"
                      class="gn-distill"
                      data-distill-group={g.id}
                      onPointerDown={e => e.stopPropagation()}
                      onClick={() => void handleDistillGroup(g.id)}
                    >
                      <Icon name="distill" size={11} />
                      <span>Distill</span>
                      <Icon name="arrowRight" size={11} />
                      <span>Card</span>
                    </button>
                  )}
                </div>
              );
            })}

          {displayCards.map(card => {
            if (!visibleCardIds.has(card.id)) return null;
            const hasActiveDrawer = Boolean(
              cardMenus[card.id] ||
                pendingPreviews[card.id] ||
                pendingContinuations[card.id] ||
                editingTitleId === card.id ||
                editingSummaryId === card.id
            );
            const cardZ = hasActiveDrawer
              ? Math.max(zIndices[card.id] || 1, zCounterRef.current + 100)
              : zIndices[card.id] || 1;
            return (
              <CardView
                key={card.id}
                card={card}
                level={level}
                scale={view.S}
                zIndex={cardZ}
              isArrangeMode={mode === 'arrange'}
              isSelected={selectedIds.has(card.id)}
              isBusy={Boolean(busyCards[card.id])}
              isImageBusy={Boolean(imgBusyCards[card.id])}
              isDragging={
                draggingId === card.id ||
                Boolean(
                  draggingId &&
                    selectedIds.size >= 2 &&
                    selectedIds.has(draggingId) &&
                    selectedIds.has(card.id)
                )
              }
              isDropTarget={
                dropTargetId === card.id ||
                pendingMerge?.sourceId === card.id ||
                pendingMerge?.targetId === card.id
              }
              isGliding={glidingIds.has(card.id)}
              isHidden={hiddenCardIds.has(card.id)}
              isDimmed={Boolean(spotlightMatchIds && !spotlightMatchIds.has(card.id))}
              isSpotlightHit={Boolean(spotlightMatchIds && spotlightMatchIds.has(card.id))}
              spotlightReason={
                spotlightMode === 'semantic' && spotlightMatchIds?.has(card.id)
                  ? semanticMatches.get(card.id)
                  : undefined
              }
              isEditingTitle={editingTitleId === card.id}
              isEditingSummary={editingSummaryId === card.id}
              activeMenu={cardMenus[card.id] || false}
              activeLensIndex={activeLensIdx[card.id] ?? 0}
              lensPresets={hostConfig.lensPresets}
              pendingPreview={pendingPreviews[card.id] || null}
              pendingContinuation={pendingContinuations[card.id] || null}
              branchChildCount={branchChildCounts.get(card.id) || 0}
              groupLabel={card.groupId ? groupLabelById.get(card.groupId) || null : null}
              hasSemanticLinks={linkedCardIds.has(card.id)}
              highlightedSentence={highlightedSents[card.id] ?? null}
              backLabel={backLabelById.get(card.id) ?? null}
              onMeasureHeight={handleMeasureHeight}
              onHoverChange={setHoveredCardId}
              onCardPointerDown={handleCardPointerDown}
              onResizePointerDown={handleResizePointerDown}
              onOpenReader={id => setReaderCardId(id)}
              onCopyText={text => {
                postToHost({ type: 'copyText', text });
                toast('Copied to clipboard.');
              }}
              onOpenSource={c => {
                if (c.source) postToHost({ type: 'open', src: c.source });
              }}
              onRemoveFromGroup={id => handleRemoveFromGroup([id])}
              onUnlinkCard={handleUnlinkCard}
              onToggleSentence={(id, k) =>
                setHighlightedSents(prev => ({ ...prev, [id]: prev[id] === k ? null : k }))
              }
              onStartEditTitle={id => setEditingTitleId(id)}
              onCommitEditTitle={handleCommitEditTitle}
              onCancelEditTitle={() => setEditingTitleId(null)}
              onStartEditSummary={id => setEditingSummaryId(id)}
              onCommitEditSummary={(id, val) => {
                setEditingSummaryId(null);
                const trimmed = val.trim();
                if (!trimmed) return;
                updateDoc(prev => {
                  const next = cloneDoc(prev);
                  const target = next.cards.find(c => c.id === id);
                  if (target && trimmed !== target.summary) {
                    target.summary = trimmed;
                    target.summaryPinned = true;
                    target.status = 'ready';
                    if (target.mergeMeta) target.mergeMeta.attributions = [];
                  }
                  return next;
                });
              }}
              onRegenerate={id => void thinkCard(id, true)}
              onDelete={id => deleteCards([id])}
              onToggleMenu={(id, menuName) =>
                setCardMenus(prev => ({
                  ...prev,
                  [id]: prev[id] === menuName ? false : menuName,
                }))
              }
              onSelectUnfoldMode={(id, modeArg, count) => {
                if (modeArg === 'parts' && !count) {
                  setCardMenus(prev => ({ ...prev, [id]: 'parts' }));
                  return;
                }
                void handleStartUnfold(id, modeArg, count);
              }}
              onPlacePreviewItems={handlePlacePreviewItems}
              onDismissPreview={id =>
                setPendingPreviews(prev => {
                  const copy = { ...prev };
                  delete copy[id];
                  return copy;
                })
              }
              onContinueDraft={id => void handleContinueDraft(id)}
              onAcceptContinuation={handleAcceptContinuation}
              onDismissContinuation={id =>
                setPendingContinuations(prev => {
                  const copy = { ...prev };
                  delete copy[id];
                  return copy;
                })
              }
              onOpenThread={id => handleOpenThread([id])}
              onApplyLens={(id, presetId, label, promptText) =>
                void applyLensToCards([id], presetId, label, promptText)
              }
              onSetActiveLensIndex={(id, idx) =>
                setActiveLensIdx(prev => ({ ...prev, [id]: idx }))
              }
              onDetachLens={handleDetachLens}
              onToggleBranchCollapse={handleToggleBranchCollapse}
              onGenerateImage={id => void handleGenerateImage(id)}
              onSetAccent={(id, acc) => handleSetCardAccent([id], acc)}
              onBack={handleBack}
              onOriginals={handleOriginals}
              onFlattenToCleanNote={handleFlattenToCleanNote}
              onPartTextChange={(id, partIdx, text) => {
                updateDoc(prev => {
                  const next = cloneDoc(prev);
                  const target = next.cards.find(c => c.id === id);
                  if (target?.parts[partIdx]) target.parts[partIdx].text = text;
                  return next;
                });
              }}
              onPartTextBlur={id => void thinkCard(id)}
            />
            );
          })}

          {/* Redesigned Suggest Merge & Contradiction Scan Popover Cards */}
          {suggestions.map(sug => {
            const a = doc.cards.find(c => c.id === sug.fromId);
            const b = doc.cards.find(c => c.id === sug.toId);
            if (!a || !b || hiddenCardIds.has(a.id) || hiddenCardIds.has(b.id)) return null;
            const curve = computeBezierEdge(
              getCardRect(a, measuredHeightsRef.current),
              getCardRect(b, measuredHeightsRef.current)
            );
            const isConflict = sug.variant === 'contradiction';
            return (
              <div
                key={sug.id}
                class={`sug${isConflict ? ' contradiction' : ''}`}
                data-sug-variant={sug.variant}
                style={{
                  left: `${curve.mx}px`,
                  top: `${curve.my}px`,
                  transform: `translate(-50%, -50%) scale(${clamp(1 / view.S, 0.85, 1.8).toFixed(3)})`,
                }}
                onPointerDown={e => e.stopPropagation()}
              >
                <div class="sug-title">
                  {isConflict ? `Tension: ${sug.tension || 'Conflict'}` : 'Suggested merge'}
                </div>
                <div class="sug-reason">{sug.reason}</div>
                <div class="sug-actions">
                  <button
                    type="button"
                    class="dismiss"
                    onClick={() => setSuggestions(prev => prev.filter(x => x.id !== sug.id))}
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    data-sug-action="1"
                    onClick={() => {
                      setSuggestions(prev => prev.filter(x => x.id !== sug.id));
                      setPendingMerge({
                        sourceId: sug.fromId,
                        targetId: sug.toId,
                        origin: null,
                        preferredIntent: isConflict ? 'resolve' : 'synthesize',
                        initialSteer: isConflict ? sug.reason : '',
                      });
                    }}
                  >
                    <Icon name={isConflict ? 'resolve' : 'merge'} size={13} />{' '}
                    {isConflict ? 'Resolve' : 'Merge'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {fileDropActive && (
        <div class="file-drop-overlay" aria-live="polite">
          <div class="file-drop-card">
            <Icon name="import" size={26} />
            <strong>Drop file to import onto canvas</strong>
            <span>Markdown lists, articles, HTML, or plain text</span>
          </div>
        </div>
      )}

      {marquee && (
        <div
          class="marquee"
          style={{
            left: `${marquee.x0}px`,
            top: `${marquee.y0}px`,
            width: `${marquee.x1 - marquee.x0}px`,
            height: `${marquee.y1 - marquee.y0}px`,
          }}
        />
      )}

      {doc.cards.length === 0 && (
        <div id="empty">
          {logoUrl && <img class="empty-logo" src={logoUrl} alt="Semantic Canvas logo" />}
          <h2>Semantic Canvas</h2>
          <p class="empty-lead">
            Zoom out to see the big picture - zoom in to write full prose. Think spatially with your
            notes without leaving VS Code.
          </p>
          <div class="empty-uses">
            <div class="empty-use">
              <b>Unpack &amp; challenge</b>
              <span>Reframe notes with 9 lenses, unfold clusters &amp; debate assumptions</span>
            </div>
            <div class="empty-use">
              <b>Arrange &amp; prioritize</b>
              <span>Plot notes on 2D quadrants, add color accents &amp; save spatial views</span>
            </div>
            <div class="empty-use">
              <b>Import &amp; synthesize</b>
              <span>Turn Markdown lists or URLs into cards, then synthesize clean docs</span>
            </div>
          </div>
          <div class="eb">
            <button id="e1" type="button" onClick={() => addBlankNote()}>
              + Note
            </button>
            <button id="e2" type="button" onClick={() => postToHost({ type: 'import' })}>
              Import…
            </button>
            <button
              id="e3"
              class="btn-demo"
              type="button"
              onClick={() => setDemoSheetOpen(true)}
            >
              <Icon name="play" size={13} /> Show demo…
            </button>
          </div>
        </div>
      )}

      {/* Top Toolbar with Brand Logo + Prominent Edit | Arrange Mode Switch */}
      <div id="bar">
        {logoUrl && (
          <button
            id="brand-btn"
            class="brand-btn"
            type="button"
            title="About Semantic Canvas"
            onClick={() => {
              setAboutOpen(true);
              setCfgOpen(false);
              setOrgMenuOpen(false);
              setExpMenuOpen(false);
            }}
          >
            <img src={logoUrl} alt="Semantic Canvas" />
          </button>
        )}
        <div class="mode-switch" role="tablist" aria-label="Canvas mode">
          <button
            type="button"
            role="tab"
            data-mode="edit"
            aria-selected={mode === 'edit'}
            class={mode === 'edit' ? 'active' : undefined}
            onClick={requestExitArrangeMode}
          >
            Edit
          </button>
          <button
            type="button"
            role="tab"
            data-mode="arrange"
            aria-selected={mode === 'arrange'}
            class={mode === 'arrange' ? 'active' : undefined}
            onClick={enterArrangeMode}
          >
            Arrange
          </button>
        </div>

        {mode === 'edit' && !isEmptyCanvas && (
          <button
            id="org"
            type="button"
            title="Discover & Organize (suggest merges, scan contradictions, tidy & layouts)"
            onClick={() => {
              setOrgMenuOpen(o => !o);
              setCfgOpen(false);
              setExpMenuOpen(false);
              setHelpOpen(false);
            }}
          >
            <Icon name="org" />
          </button>
        )}
        {!isEmptyCanvas && (
          <button id="fit" type="button" onClick={() => fitAll()} title="Fit all notes in view (F)">
            Fit
          </button>
        )}
        {!isEmptyCanvas && (
          <button
            id="links-toggle-btn"
            type="button"
            class={hideLinks ? 'active-top-btn' : undefined}
            title={hideLinks ? 'Show all links & bridges (L)' : 'Hide all links & bridges (L)'}
            aria-label={hideLinks ? 'Show all links & bridges' : 'Hide all links & bridges'}
            aria-pressed={hideLinks}
            onClick={handleToggleHideLinks}
          >
            <Icon name={hideLinks ? 'eyeOff' : 'eye'} size={14} />
          </button>
        )}
        {!isEmptyCanvas && (
          <button
            id="spot-btn"
            type="button"
            title="Spotlight search — instant filter & AI search (/)"
            onClick={() => setSpotlightOpen(o => !o)}
          >
            <Icon name="search" />
          </button>
        )}
        {mode === 'edit' && (
          <button id="add" type="button" onClick={() => addBlankNote()} title="Create a new note (N)">
            + Note
          </button>
        )}
        {mode === 'edit' && (
          <button
            id="imb"
            type="button"
            title="Import Markdown list, file, URL, editor, or clipboard"
            onClick={() => postToHost({ type: 'import' })}
          >
            <Icon name="import" />
          </button>
        )}
        <div class="hint" id="hint">
          {!hintHidden && !isEmptyCanvas && (
            <div class="hint-pill">
              <button
                type="button"
                class="hint-text"
                data-hint-next="1"
                title="Click for next tip"
                onClick={() => setTipIndex(i => (i + 1) % EDIT_TIPS.length)}
              >
                {mode === 'arrange'
                  ? 'Arrange Mode: preview 2D quadrants & color accents safely — Save as New View, Apply, or Discard.'
                  : EDIT_TIPS[tipIndex]}
              </button>
              <button
                type="button"
                class="hint-dismiss"
                aria-label="Hide tips"
                title="Hide tip bar (press ? anytime for shortcuts)"
                onClick={() => setHintHidden(true)}
              >
                <Icon name="x" size={12} />
              </button>
            </div>
          )}
        </div>
        <JobQueuePill
          running={queueState.running}
          queued={queueState.queued}
          onCancelJob={cancelLlmJob}
          onCancelAll={cancelAllLlmJobs}
        />
        <button
          id="goal-btn"
          type="button"
          class={`goal-btn${doc.goal?.trim() ? ' has-goal' : ''}${goalOpen ? ' active-top-btn' : ''}`}
          title={doc.goal?.trim() ? `Canvas Goal: ${doc.goal.trim()}` : 'Set a Canvas Goal / Context for AI'}
          onClick={() => {
            setGoalOpen(o => !o);
            setOrgMenuOpen(false);
            setExpMenuOpen(false);
            setCfgOpen(false);
            setHelpOpen(false);
          }}
        >
          <Icon name="target" size={14} />
          <span>{doc.goal?.trim() ? doc.goal.trim() : 'Goal…'}</span>
        </button>
        {mode === 'edit' && !isEmptyCanvas && (
          <button
            id="ask-btn"
            type="button"
            title="Ask & Debate selected notes or the entire canvas"
            onClick={handleOpenToolbarThread}
          >
            <Icon name="chat" size={14} />
            <span>Ask</span>
          </button>
        )}
        {!isEmptyCanvas && (
          <button
            id="synth-btn"
            type="button"
            title="Synthesize canvas or selected notes into Markdown"
            onClick={() => {
              setExpMenuOpen(false);
              setOrgMenuOpen(false);
              setExportSheetOpen(true);
            }}
          >
            <Icon name="sparkle" size={14} />
            <span>Synthesize</span>
          </button>
        )}
        <div class="bar-sep" aria-hidden="true" />
        <button
          id="save-btn"
          type="button"
          aria-label="Save canvas"
          title="Save canvas (Ctrl+S)"
          onClick={handleSaveCanvas}
        >
          <Icon name="save" />
          {hasUnsaved && <span class="unsaved-dot" title="Unsaved changes" />}
        </button>
        <button
          id="exp-btn"
          type="button"
          aria-label="Export, share, or clear canvas"
          title="Export, share, or clear canvas"
          onClick={() => {
            setExpMenuOpen(o => !o);
            setOrgMenuOpen(false);
            setCfgOpen(false);
            setHelpOpen(false);
          }}
        >
          <Icon name="share" />
        </button>
        <button
          id="palette-btn"
          type="button"
          title="Canvas Action Palette (Ctrl+K / Cmd+K)"
          class={paletteOpen ? 'active-top-btn' : undefined}
          onClick={() => setPaletteOpen(o => !o)}
        >
          <Icon name="command" size={14} />
        </button>
        <button
          id="help-btn"
          type="button"
          title="Guide, shortcuts & interactive demos (?)"
          class={helpOpen ? 'active-top-btn' : undefined}
          onClick={() => {
            setHelpOpen(o => !o);
            setOrgMenuOpen(false);
            setExpMenuOpen(false);
            setCfgOpen(false);
          }}
        >
          <Icon name="help" />
        </button>
        <button
          id="gear"
          type="button"
          title="Model settings"
          onClick={() => {
            setCfgOpen(o => !o);
            setOrgMenuOpen(false);
            setExpMenuOpen(false);
            setHelpOpen(false);
          }}
        >
          <Icon name="gear" />
          {!hostConfig.modelAvailable && '!'}
        </button>
      </div>

      {expMenuOpen && (
        <div id="expm" onPointerDown={e => e.stopPropagation()}>
          <button
            type="button"
            data-exp="synthesize"
            disabled={isEmptyCanvas}
            onClick={() => {
              setExpMenuOpen(false);
              setExportSheetOpen(true);
            }}
          >
            <Icon name="sparkle" /> Synthesize to Markdown…
          </button>
          <button
            type="button"
            data-exp="copy-md"
            disabled={isEmptyCanvas}
            onClick={handleCopyMarkdown}
          >
            <Icon name="copy" /> Copy as Markdown
          </button>
          <button type="button" data-exp="json" onClick={handleExportJson}>
            <Icon name="doc" /> Export .semcanvas copy…
          </button>
          {mode === 'edit' && !isEmptyCanvas && (
            <>
              <div class="expm-sep" aria-hidden="true" />
              <button
                type="button"
                id="clear-btn"
                class="expm-danger"
                data-exp="clear"
                onClick={() => {
                  setExpMenuOpen(false);
                  setClearConfirmOpen(true);
                }}
              >
                <Icon name="trash" /> Clear entire canvas…
              </button>
            </>
          )}
        </div>
      )}

      {mode === 'edit' && (effectiveViews.length > 1 || Boolean(axis) || Boolean(quadrant)) && (
        <ViewTabsBar
          views={effectiveViews}
          activeViewId={activeViewId}
          hasOverlay={Boolean(axis || quadrant)}
          overlayVisible={overlayVisible}
          overlayLabel={
            quadrant
              ? `Quadrant: ${quadrant.xHigh} × ${quadrant.yHigh}`
              : axis
                ? `Axis: ${axis.low} ↔ ${axis.high}`
                : undefined
          }
          onSelectView={handleSelectView}
          onCreateView={handleCreateView}
          onDuplicateView={handleDuplicateView}
          onRenameView={handleRenameView}
          onDeleteView={handleDeleteView}
          onToggleOverlay={handleToggleViewOverlay}
        />
      )}

      {mode === 'edit' && level === 2 && focusBreadcrumbTarget && (
        <FocusBreadcrumb
          viewName={activeSavedView?.name || 'Concept Map'}
          groupLabel={
            focusBreadcrumbTarget.groupId
              ? groupLabelById.get(focusBreadcrumbTarget.groupId) || null
              : null
          }
          cardTitle={focusBreadcrumbTarget.title || 'Note'}
          onZoomToCanvas={() => fitAll()}
          onZoomToGroup={
            focusBreadcrumbTarget.groupId
              ? () => {
                  const g = doc.groups.find(x => x.id === focusBreadcrumbTarget.groupId);
                  if (!g) return;
                  const members = doc.cards.filter(c => g.cardIds.includes(c.id));
                  if (members.length > 0) fitAll(members);
                }
              : undefined
          }
        />
      )}

      {spotlightOpen && (
        <SpotlightBar
          query={spotlightQuery}
          mode={spotlightMode}
          busy={spotlightBusy}
          matchCount={spotlightMatchIds ? spotlightMatchIds.size : doc.cards.length}
          totalCount={doc.cards.length}
          latencyMs={spotlightLatencyMs}
          onQueryChange={q => {
            setSpotlightQuery(q);
            setSpotlightMode('local');
            setSemanticMatches(new Map());
          }}
          onRunSemantic={() => void handleRunSemanticSpotlight()}
          onFocusMatches={() => {
            if (!spotlightMatchIds) return;
            const matching = doc.cards.filter(c => spotlightMatchIds.has(c.id));
            if (matching.length > 0) fitAll(matching);
          }}
          onClose={() => {
            setSpotlightOpen(false);
            setSpotlightQuery('');
            setSpotlightMode('local');
            setSemanticMatches(new Map());
          }}
        />
      )}

      {mode === 'arrange' && (
        <ArrangeBar
          hasChanges={arrangeDirty}
          hasAccents={hasAnyAccents}
          activeAccentCriterion={activeAccentCriterion}
          suggestedViewName={suggestedArrangeViewName}
          exitPromptOpen={arrangeExitPromptOpen}
          onRunLayout={layoutOp => void handleOrganize(layoutOp, true)}
          onOpenCustomAxis={() => setCustomAxisOpen(true)}
          onOpenQuadrant={() => setQuadrantSheetOpen(true)}
          onApplyAccent={criterion => void handleArrangeAccents(criterion, true)}
          onClearAccents={() => handleClearAccents(true)}
          onSaveAsNewView={name => saveArrangeAsNewView(name)}
          onApply={applyArrangeMode}
          onCancel={cancelArrangeMode}
          onDismissExitPrompt={() => setArrangeExitPromptOpen(false)}
        />
      )}

      {orgMenuOpen && mode === 'edit' && (
        <div id="orgm" onPointerDown={e => e.stopPropagation()}>
          <div class="orgm-section-hd">Discover &amp; Tidy</div>
          <button
            type="button"
            data-o="suggest"
            title="Find pairs of notes worth synthesizing or comparing"
            onClick={() => void handleOrganize('suggest')}
          >
            <Icon name="merge" /> Suggest merges
          </button>
          <button
            type="button"
            data-o="contradictions"
            title="Scan the canvas for conflicting claims or tensions"
            onClick={() => void handleContradictionScan()}
          >
            <Icon name="alert" /> Contradiction scan
          </button>
          <button
            type="button"
            data-o="tidy"
            title="Space out overlapping notes cleanly without changing groups"
            onClick={() => void handleOrganize('tidy')}
          >
            <Icon name="org" /> Resolve overlaps
          </button>
          {hasLayoutHistory(doc) && (
            <button type="button" data-o="undo" onClick={() => void handleOrganize('undo')}>
              <Icon name="back" /> Undo arrangement
            </button>
          )}
          <div class="orgm-section-hd">Quick Layouts (or use Arrange Mode to preview)</div>
          <button
            type="button"
            data-o="themes"
            title="Cluster related notes into labeled theme groups"
            onClick={() => void handleOrganize('themes')}
          >
            <Icon name="themes" /> Group by theme
          </button>
          <button
            type="button"
            data-o="concrete"
            title="Order notes along an Abstract ↔ Concrete spectrum"
            onClick={() => void handleOrganize('concrete')}
          >
            <Icon name="axis" /> <span>Abstract vs Concrete</span>
          </button>
          <button
            type="button"
            data-o="horizon"
            title="Order notes along a Short-term ↔ Long-term spectrum"
            onClick={() => void handleOrganize('horizon')}
          >
            <Icon name="axis" /> <span>Short-term vs Long-term</span>
          </button>
          <button
            type="button"
            data-o="custom-axis"
            title="Order notes along any two custom endpoints"
            onClick={() => {
              setOrgMenuOpen(false);
              setCustomAxisOpen(true);
            }}
          >
            <Icon name="axis" /> Custom axis…
          </button>
          <button
            type="button"
            data-o="quadrant"
            title="Plot notes across two independent axes (e.g. Effort × Impact)"
            onClick={() => {
              setOrgMenuOpen(false);
              setQuadrantSheetOpen(true);
            }}
          >
            <Icon name="quadrant" /> 2D Quadrant…
          </button>
        </div>
      )}

      {cfgOpen && (
        <div id="cfg">
          <p id="pn">
            {hostConfig.modelAvailable
              ? hostConfig.isDemo
                ? 'Running in built-in Demo / Offline Mock mode.'
                : `Reasoning runs on ${hostConfig.modelLabel}.`
              : 'No language model found. Sign in to GitHub Copilot or switch to Demo mode.'}
          </p>
          <div class="cfg-actions">
            <button id="pick" type="button" onClick={() => postToHost({ type: 'pickModel' })}>
              Select language model…
            </button>
            <button
              id="about-btn"
              class="btn-secondary"
              type="button"
              onClick={() => {
                setCfgOpen(false);
                setAboutOpen(true);
              }}
            >
              About…
            </button>
          </div>
        </div>
      )}

      {mode === 'edit' && selectedIds.size >= 2 && !pendingMerge && (
        <SelectionBar
          count={selectedIds.size}
          hasGroupedCards={[...selectedIds].some(
            id => Boolean(doc.cards.find(c => c.id === id)?.groupId)
          )}
          onOpenLenses={() => setSelLensOpen(o => !o)}
          onOpenThread={() => handleOpenThread([...selectedIds])}
          onLinkTwo={
            selectedIds.size === 2
              ? () => {
                  const [a, b] = [...selectedIds];
                  handleLinkCards(a, b);
                }
              : undefined
          }
          onBridgeTwo={
            selectedIds.size === 2
              ? () => {
                  const [a, b] = [...selectedIds];
                  void handleBridgeCards(a, b);
                }
              : undefined
          }
          onMergeTwo={
            selectedIds.size === 2
              ? () => {
                  const [a, b] = [...selectedIds];
                  setPendingMerge({ sourceId: a, targetId: b, origin: null });
                }
              : undefined
          }
          onSetAccent={acc => handleSetCardAccent([...selectedIds], acc)}
          onGroupSelected={() => handleGroupCards([...selectedIds])}
          onSynthesize={() => setExportSheetOpen(true)}
          onUngroupSelected={() => handleRemoveFromGroup([...selectedIds])}
          onDeleteSelected={() => deleteCards([...selectedIds])}
          onClear={() => {
            setSelectedIds(new Set());
            setSelLensOpen(false);
          }}
        />
      )}

      {selLensOpen && selectedIds.size >= 2 && (
        <div class="sel-lens-popover" onPointerDown={e => e.stopPropagation()}>
          <LensPicker
            presets={hostConfig.lensPresets}
            onPick={(presetId, label, promptText) =>
              void applyLensToCards([...selectedIds], presetId, label, promptText)
            }
            onClose={() => setSelLensOpen(false)}
          />
        </div>
      )}

      {recentSpawnIds.length > 0 && !pendingMerge && (
        <div
          class={`dismiss-banner${mode === 'edit' && selectedIds.size >= 2 ? ' banner-lifted' : ''}`}
          id="dismiss-banner"
        >
          <span>
            Placed {recentSpawnIds.length} new {recentSpawnIds.length === 1 ? 'card' : 'cards'}
          </span>
          <button
            type="button"
            data-dismiss-all="1"
            onClick={() => {
              deleteCards(recentSpawnIds);
              setRecentSpawnIds([]);
              toast('Dismissed newly placed cards.');
            }}
          >
            Dismiss all
          </button>
          <button type="button" onClick={() => setRecentSpawnIds([])} aria-label="Keep">
            Keep
          </button>
        </div>
      )}

      {mergeSource && mergeTarget && (
        <MergeSheet
          source={mergeSource}
          target={mergeTarget}
          initialSteer={pendingMerge?.initialSteer}
          preferredIntent={pendingMerge?.preferredIntent}
          onConfirm={handleConfirmMerge}
          onGroup={handleGroupFromMerge}
          onLink={lbl =>
            pendingMerge && handleLinkCards(pendingMerge.sourceId, pendingMerge.targetId, lbl)
          }
          onCancel={handleCancelMerge}
        />
      )}

      {customAxisOpen && (
        <CustomAxisSheet
          onConfirm={(low, high) => {
            setCustomAxisOpen(false);
            void handleOrganize('custom_axis', mode === 'arrange', { low, high });
          }}
          onCancel={() => setCustomAxisOpen(false)}
        />
      )}

      {quadrantSheetOpen && (
        <QuadrantSheet
          onConfirm={(xLow, xHigh, yLow, yHigh) => {
            setQuadrantSheetOpen(false);
            void handleArrangeQuadrant(xLow, xHigh, yLow, yHigh, mode === 'arrange');
          }}
          onCancel={() => setQuadrantSheetOpen(false)}
        />
      )}

      {pendingImport && (
        <ImportSheet
          parsed={pendingImport.parsed}
          busy={importBusy}
          onConfirm={(strategy, chosen, chosenList) =>
            void executeImport(strategy, chosen, chosenList)
          }
          onCancel={() => setPendingImport(null)}
        />
      )}

      {goalOpen && (
        <GoalPopover
          goal={doc.goal || ''}
          unlockedCardCount={doc.cards.filter(c => !c.summaryPinned && !c.lazy).length}
          onSave={nextGoal => {
            const cleaned = nextGoal.trim().slice(0, 600);
            updateDoc(prev => {
              const next = cloneDoc(prev);
              if (cleaned) next.goal = cleaned;
              else delete next.goal;
              return next;
            });
            setGoalOpen(false);
            toast(cleaned ? 'Canvas goal saved for upcoming AI operations.' : 'Canvas goal cleared.');
          }}
          onRefreshUnlocked={nextGoal => {
            const cleaned = nextGoal.trim().slice(0, 600);
            const targetIds = docRef.current.cards
              .filter(c => !c.summaryPinned && !c.lazy)
              .map(c => c.id);
            updateDoc(prev => {
              const next = cloneDoc(prev);
              if (cleaned) next.goal = cleaned;
              else delete next.goal;
              return next;
            });
            setGoalOpen(false);
            if (targetIds.length > 0) {
              toast(`Re-abstracting ${targetIds.length} unlocked ${targetIds.length === 1 ? 'card' : 'cards'}…`);
              for (const id of targetIds) void thinkCard(id, true);
            }
          }}
          onClose={() => setGoalOpen(false)}
        />
      )}

      {helpOpen && (
        <HelpPopover
          onOpenDemo={() => {
            setHelpOpen(false);
            setDemoSheetOpen(true);
          }}
          onOpenAbout={() => {
            setHelpOpen(false);
            setAboutOpen(true);
          }}
          onClose={() => setHelpOpen(false)}
        />
      )}

      {demoSheetOpen && (
        <DemoSheet
          hasExistingCards={doc.cards.length > 0}
          onSelect={handleLoadDemo}
          onCancel={() => setDemoSheetOpen(false)}
        />
      )}

      {aboutOpen && (
        <AboutModal
          logoUrl={logoUrl}
          hostConfig={hostConfig}
          onClose={() => setAboutOpen(false)}
        />
      )}

      {readerCardId &&
        (() => {
          const readerCard = doc.cards.find(c => c.id === readerCardId);
          if (!readerCard) return null;
          return (
            <ReaderModal
              key={readerCard.id}
              card={readerCard}
              activeLensIndex={activeLensIdx[readerCard.id] ?? 0}
              onSelectLensIndex={idx =>
                setActiveLensIdx(prev => ({ ...prev, [readerCard.id]: idx }))
              }
              onOpenSource={c => {
                if (c.source) postToHost({ type: 'open', src: c.source });
              }}
              onCopyText={text => {
                postToHost({ type: 'copyText', text });
                toast('Copied to clipboard.');
              }}
              onTitleCommit={handleCommitEditTitle}
              onContinueDraft={id => void handleContinueDraft(id)}
              onOpenThread={id => handleOpenThread([id])}
              onPartTextChange={(id, partIdx, text) => {
                updateDoc(prev => {
                  const next = cloneDoc(prev);
                  const target = next.cards.find(c => c.id === id);
                  if (target?.parts[partIdx]) target.parts[partIdx].text = text;
                  return next;
                });
              }}
              onPartTextBlur={id => void thinkCard(id)}
              onClose={() => setReaderCardId(null)}
            />
          );
        })()}

      {exportSheetOpen && (
        <ExportSheet
          totalCards={doc.cards.length}
          selectedCount={selectedIds.size}
          busy={exportBusy}
          onSynthesize={(fmt, useSel, custom, dest) =>
            void handleSynthesizeToMarkdown(fmt, useSel, custom, dest)
          }
          onClose={() => setExportSheetOpen(false)}
        />
      )}

      {threadAnchorIds.length > 0 &&
        (() => {
          const anchors = threadAnchorIds
            .map(id => doc.cards.find(c => c.id === id))
            .filter((c): c is Card => Boolean(c));
          if (anchors.length === 0) return null;
          return (
            <ThreadDrawer
              anchorCards={anchors}
              isWholeCanvas={threadWholeCanvas}
              turns={threadTurns}
              busy={threadBusy}
              onSend={msg => void handleSendThreadMessage(msg)}
              onSpawnCard={handleSpawnCardFromThread}
              onAppendToCard={anchors.length === 1 && !threadWholeCanvas ? handleAppendFromThread : undefined}
              onCopyText={text => {
                postToHost({ type: 'copyText', text });
                toast('Copied to clipboard.');
              }}
              onClear={() => setThreadTurns([])}
              onClose={() => {
                setThreadAnchorIds([]);
                setThreadWholeCanvas(false);
              }}
            />
          );
        })()}

      {clearConfirmOpen && (
        <div class="sheet-backdrop" onPointerDown={e => e.stopPropagation()}>
          <div class="confirm-sheet" id="clear-confirm" role="dialog" aria-label="Clear canvas">
            <h3>Clear entire canvas?</h3>
            <p>
              This removes all {doc.cards.length} {doc.cards.length === 1 ? 'card' : 'cards'} from
              this canvas. You can still restore everything with VS Code undo (Ctrl+Z).
            </p>
            <div class="import-sheet-footer">
              <button
                type="button"
                class="btn-ghost"
                onClick={() => setClearConfirmOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                class="btn-danger"
                data-clear-confirm="1"
                onClick={handleClearCanvas}
              >
                Clear Canvas
              </button>
            </div>
          </div>
        </div>
      )}

      {pullSel && (
        <button
          id="pull"
          type="button"
          onPointerDown={e => {
            e.preventDefault();
            handlePullOut();
          }}
        >
          <Icon name="cut" /> Pull out
        </button>
      )}

      {paletteOpen && (
        <ActionPalette
          actions={paletteActions}
          selectionSummary={
            selectedIds.size === 1
              ? doc.cards.find(c => selectedIds.has(c.id))?.title || '1 card'
              : selectedIds.size >= 2
                ? `${selectedIds.size} selected cards`
                : undefined
          }
          onClose={() => setPaletteOpen(false)}
        />
      )}

      {minimapOpen && doc.cards.length > 0 && (
        <Minimap
          cards={doc.cards}
          groups={doc.groups}
          viewportBounds={viewportBounds}
          alertCardIds={contradictionCardIds}
          selectedIds={selectedIds}
          measuredHeights={measuredHeightsRef.current}
          onNavigateToWorld={(wx, wy) => {
            const s = cameraRef.current?.getState().S ?? viewRef.current.S;
            setView({
              S: s,
              PX: window.innerWidth / 2 - wx * s,
              PY: window.innerHeight / 2 - wy * s,
            });
          }}
          onClose={() => setMinimapOpen(false)}
        />
      )}

      <div
        id="toast"
        class={
          [
            toastOn ? 'on' : '',
            mode === 'edit' && selectedIds.size >= 2 && !pendingMerge ? 'toast-lifted' : '',
          ]
            .filter(Boolean)
            .join(' ') || undefined
        }
      >
        {toastMsg}
      </div>

      {mode === 'edit' && !isEmptyCanvas && (
        <div
          id="shift-hint"
          class={isShiftSelectMode ? 'shift-active' : undefined}
          title="Hold Shift + Drag on canvas to box-select, or Shift + Click notes to add/remove. Drag any selected note to move all selected notes together."
        >
          <kbd>Shift</kbd>
          <span>
            {isShiftSelectMode
              ? selectedIds.size >= 2
                ? `Multi-select active · drag canvas to box-select or drag to move ${selectedIds.size} notes`
                : 'Multi-select active · drag canvas to box-select or click notes to toggle'
              : selectedIds.size >= 2
                ? `Drag any selected note to move all ${selectedIds.size} together · hold Shift to add/remove`
                : 'Hold to multi-select & move notes together'}
          </span>
        </div>
      )}

      <div id="zb" title="Optical zoom — switch between Abstract titles, Summaries, and Detail prose">
        <button
          id="minimap-btn"
          type="button"
          class={minimapOpen ? 'active' : undefined}
          aria-label="Toggle Semantic Minimap (M)"
          title="Toggle Semantic Minimap (M)"
          onClick={() => setMinimapOpen(o => !o)}
        >
          <Icon name="map" size={13} />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          onClick={() => zoomAt(0.82, window.innerWidth / 2, window.innerHeight / 2)}
        >
          &minus;
        </button>
        <input
          id="zs"
          type="range"
          min="-1.9"
          max="1.39"
          step="0.01"
          value={Math.log(view.S)}
          onInput={e => {
            const targetScale = Math.exp(Number(e.currentTarget.value));
            zoomAt(targetScale / viewRef.current.S, window.innerWidth / 2, window.innerHeight / 2);
          }}
        />
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          onClick={() => zoomAt(1.22, window.innerWidth / 2, window.innerHeight / 2)}
        >
          +
        </button>
        <div class="zoom-tiers" role="group" aria-label="Optical zoom tiers">
          {([
            [0, 'Abstract', 0.56, 'Abstract tier: scan concept titles & collapsed groups'],
            [1, 'Summary', 0.92, 'Summary tier: read one-sentence summaries & lenses'],
            [2, 'Detail', 1.72, 'Detail tier: read & edit full prose inline'],
          ] as const).map(([tierIdx, tierLabel, targetScale, tip]) => (
            <button
              key={tierLabel}
              type="button"
              id={level === tierIdx ? 'lv' : undefined}
              data-zoom-tier={tierLabel.toLowerCase()}
              class={`zoom-tier-btn${level === tierIdx ? ' active' : ''}`}
              title={tip}
              onClick={() =>
                zoomAt(targetScale / viewRef.current.S, window.innerWidth / 2, window.innerHeight / 2)
              }
            >
              {tierLabel}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

void h;
