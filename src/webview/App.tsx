import { h } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { BrandKit } from '../shared/brandKits';
import {
  applyBack,
  applyOriginals,
  createHistoryEntry,
  getBackLabelForCard,
  hasLayoutHistory,
} from '../shared/history';
import { FREE_PRESENTATION_STOP_LIMIT } from '../shared/license';
import {
  localFallbackAbstract,
  parseDistillDocumentResult,
  splitSentences,
} from '../shared/parsers';
import {
  CustomPersona,
  buildPersonaLensPrompt,
  persistedPromptForPersona,
} from '../shared/personas';
import { PlaybookDefinition } from '../shared/playbooks';
import { distillDocumentPrompt } from '../shared/prompts';
import {
  HostConfigState,
  HostToWebviewMessage,
  QueueJobInfo,
  WebShellAction,
} from '../shared/protocol';
import { ThemeId, getThemePreset, normalizeThemeId } from '../shared/themes';
import {
  CanvasDocument,
  CanvasView,
  CanvasViewKind,
  Card,
  CardAttributes,
  CardSource,
  DEFAULT_LENS_PRESETS,
  DEFAULT_VIEW_ID,
  Edge,
  Group,
  PresentationStop,
  SemanticAccent,
  buildAutoPresentationStops,
  buildDefaultViewFromCards,
  cloneDoc,
  createCard,
  createEmptyCanvas,
  createPart,
  ensureCanvasViews,
  generateId,
  normalizeLensPresets,
  parseCanvasDocument,
  serializeCanvas,
  syncActiveViewFromCards,
} from '../shared/schema';
import {
  cancelAllLlmJobs,
  cancelLlmJob,
  loadSavedViewState,
  onHostMessage,
  onQueueStateChange,
  postToHost,
  requestLlm,
  requestValidateProLicense,
  saveViewState,
} from './bridge';
import { CameraController, CameraState, WorldBounds } from './camera';
import {
  ArrangeBaseline,
  CanvasMode,
  EDIT_TIPS,
  MergeSuggestion,
  PendingImport,
  PendingMerge,
  PullSelection,
  ToastAction,
  buildCanvasContextForCards,
  buildCanvasMarkdownExport,
  formatLlmError,
  getParentIdOfDerivedCard,
  isMissingModelError,
} from './canvasHelpers';
import { AboutModal } from './components/AboutModal';
import { ActionPalette, PaletteAction } from './components/ActionPalette';
import { ArrangeBar } from './components/ArrangeBar';
import { CardView, PendingContinuation, PendingPreview } from './components/CardView';
import { CustomAxisSheet } from './components/CustomAxisSheet';
import { DemoSheet } from './components/DemoSheet';
import { EdgesLayer } from './components/EdgesLayer';
import { ExportSheet } from './components/ExportSheet';
import { FocusBreadcrumb } from './components/FocusBreadcrumb';
import { GoalPopover } from './components/GoalPopover';
import { HelpPopover } from './components/HelpPopover';
import { HtmlExportModal, HtmlExportRequest } from './components/HtmlExportModal';
import { ImportSheet, ImportStrategy } from './components/ImportSheet';
import { ImportSourceModal } from './components/ImportSourceModal';
import { LensPicker } from './components/LensPicker';
import { MergeSheet } from './components/MergeSheet';
import { Minimap } from './components/Minimap';
import { PersonasModal } from './components/PersonasModal';
import { PlaybookProgress, PlaybooksModal } from './components/PlaybooksModal';
import { PresentationBar } from './components/PresentationBar';
import { ProLicenseModal } from './components/ProLicenseModal';
import { QuadrantSheet } from './components/QuadrantSheet';
import { ReaderModal } from './components/ReaderModal';
import { SelectionBar } from './components/SelectionBar';
import { SpotlightBar } from './components/SpotlightBar';
import { ThreadDrawer, ThreadTurn } from './components/ThreadDrawer';
import { TopToolbar } from './components/TopToolbar';
import { ViewTabsBar } from './components/ViewTabsBar';
import { VisualGuideModal } from './components/VisualGuideModal';
import { DemoScenarioId, buildDemoCanvas } from './demos';
import { Icon } from './icons';
import { fmtMod } from './shortcuts';
import { ParsedListItem, ParsedSection, parseDocumentIntoSections } from './importParser';
import {
  AxisVisual,
  DEFAULT_CARD_WIDTH,
  QuadrantVisual,
  clamp,
  compactAbstractVerticalGaps,
  computeBezierEdge,
  computeFitViewport,
  computeGroupBBox,
  computeSiblingColumnLayout,
  estimateCardHeight,
  findFreeSpot,
  getCardRect,
  isGroupCollapsed,
  resolveCollapsedNodesLayout,
  resolveGroupBoxOverlaps,
  resolveVisualOverlaps,
  zoomLevel,
} from './layout';
import { useAiOperations } from './hooks/useAiOperations';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { usePointerInteractions } from './hooks/usePointerInteractions';
import { LocalSearchIndex } from './searchIndex';
import { SpatialGridIndex } from './spatialIndex';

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
  const [importSourceOpen, setImportSourceOpen] = useState(false);
  const [minimapOpen, setMinimapOpen] = useState(false);
  const [proModalOpen, setProModalOpen] = useState(false);
  const [proHighlightFeature, setProHighlightFeature] = useState<string | null>(null);
  const [playbooksOpen, setPlaybooksOpen] = useState(false);
  const [playbookProgress, setPlaybookProgress] = useState<PlaybookProgress | null>(null);
  const playbookCancelRef = useRef(false);
  const [personasOpen, setPersonasOpen] = useState(false);
  const [htmlExportOpen, setHtmlExportOpen] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [presentIndex, setPresentIndex] = useState(0);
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
    theme: 'auto',
  });
  const hostConfigRef = useRef(hostConfig);
  hostConfigRef.current = hostConfig;

  // Apply selected theme preset to :root and sync <meta name="color-scheme">
  useEffect(() => {
    const activeTheme = normalizeThemeId(hostConfig.theme);
    const root = document.documentElement;
    if (activeTheme === 'auto') {
      delete root.dataset.theme;
    } else {
      root.dataset.theme = activeTheme;
    }
    const preset = getThemePreset(activeTheme);
    const schemeContent = preset.scheme === 'auto' ? 'light dark' : preset.scheme;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'color-scheme';
      document.head.appendChild(meta);
    }
    meta.content = schemeContent;
  }, [hostConfig.theme]);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const selectedIdsRef = useRef<Set<string>>(selectedIds);
  selectedIdsRef.current = selectedIds;
  const [selLensOpen, setSelLensOpen] = useState(false);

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
  const [recentSpawnIds, setRecentSpawnIds] = useState<string[]>([]);
  const [highlightedSents, setHighlightedSents] = useState<Record<string, number | null>>({});

  const [fileDropActive, setFileDropActive] = useState(false);
  const [glidingIds, setGlidingIds] = useState<Set<string>>(() => new Set());
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);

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
  const [pullSel, setPullSel] = useState<PullSelection | null>(null);

  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [exportSheetOpen, setExportSheetOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [visualGuideOpen, setVisualGuideOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [demoSheetOpen, setDemoSheetOpen] = useState(false);
  const [demoWelcomePrompt, setDemoWelcomePrompt] = useState(false);
  const isReadOnly = Boolean(hostConfig.readOnly || hostConfig.hostKind === 'viewer');
  const isReadOnlyRef = useRef(isReadOnly);
  isReadOnlyRef.current = isReadOnly;
  const isWebHost = hostConfig.hostKind === 'web';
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
  const [semanticMatches, setSemanticMatches] = useState<Map<string, string>>(() => new Map());
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [hintHidden, setHintHidden] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastAction, setToastAction] = useState<ToastAction | null>(null);
  const [toastOn, setToastOn] = useState(false);
  const toastPausedRef = useRef(false);
  const toastDurationRef = useRef(4500);

  const toastTimerRef = useRef<number | null>(null);
  const measuredHeightsRef = useRef<Map<string, number>>(new Map());
  const [measureTick, setMeasureTick] = useState(0);
  const measureRafRef = useRef<number | null>(null);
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

  const scheduleToastDismiss = useCallback((ms: number) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      if (!toastPausedRef.current) {
        setToastOn(false);
      }
    }, ms);
  }, []);

  const toast = useCallback(
    (message: string, action?: ToastAction) => {
      const duration = action ? 6500 : 4500;
      toastDurationRef.current = duration;
      setToastMsg(message);
      setToastAction(action ?? null);
      setToastOn(true);
      scheduleToastDismiss(duration);
    },
    [scheduleToastDismiss]
  );

  const toastLlmError = useCallback(
    (err: unknown) => {
      const kind = hostConfigRef.current.hostKind;
      const msg = formatLlmError(err, kind);
      if (isMissingModelError(err)) {
        toast(msg, {
          label: kind === 'web' ? 'Connect AI' : 'Select model',
          onClick: () =>
            postToHost({ type: kind === 'web' ? 'configureProvider' : 'pickModel' }),
        });
      } else {
        toast(msg);
      }
    },
    [toast]
  );

  const schedulePersist = useCallback((nextDoc: CanvasDocument) => {
    if (loadingDocRef.current || isReadOnlyRef.current) return;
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
      const shouldPersist = options?.persist !== false && !isReadOnlyRef.current;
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
    const prevSnap = cloneDoc(docRef.current);
    const prevAxis = axisRef.current;
    const prevQuadrant = quadrantRef.current;
    setClearConfirmOpen(false);
    setMoreMenuOpen(false);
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
    toast(`Canvas cleared (${fmtMod('Z')} to undo).`, {
      label: 'Undo',
      onClick: () => {
        updateDoc(() => prevSnap);
        setAxis(prevAxis);
        setQuadrant(prevQuadrant);
        toast('Restored cleared canvas.');
      },
    });
  }, [toast, updateDoc]);

  const handleCopyMarkdown = useCallback(() => {
    setMoreMenuOpen(false);
    if (docRef.current.cards.length === 0) {
      toast('Canvas is empty.');
      return;
    }
    const md = buildCanvasMarkdownExport(docRef.current);
    postToHost({ type: 'copyText', text: md });
    toast('Copied canvas as Markdown to clipboard.');
  }, [toast]);

  const handleExportJson = useCallback(() => {
    setMoreMenuOpen(false);
    postToHost({ type: 'exportJson', text: serializeCanvas(docRef.current) });
  }, []);

  const openProModal = useCallback((feature?: string) => {
    setMoreMenuOpen(false);
    setOrgMenuOpen(false);
    setHelpOpen(false);
    setProHighlightFeature(feature || null);
    setProModalOpen(true);
  }, []);

  const handleExportHtml = useCallback(() => {
    setMoreMenuOpen(false);
    if (docRef.current.cards.length === 0) {
      toast('Add at least one card before exporting Interactive HTML.');
      return;
    }
    setHtmlExportOpen(true);
  }, [toast]);

  const handleExecuteHtmlExport = useCallback((req: HtmlExportRequest) => {
    postToHost({
      type: 'exportHtml',
      text: serializeCanvas(docRef.current),
      title: req.title,
      theme: req.theme,
      brand: req.brand,
      password: req.password,
      watermarkPreview: req.watermarkPreview,
    });
  }, []);

  const handleWebAction = useCallback((action: WebShellAction) => {
    setMoreMenuOpen(false);
    setOrgMenuOpen(false);
    setHelpOpen(false);
    postToHost({ type: 'webAction', action });
  }, []);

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

  /* ---------------- AI Operations (Abstract, Lenses, Unfold, Thread, Merge, Organize, Arrange) ---------------- */
  const {
    busyCards,
    imgBusyCards,
    exportBusy,
    spotlightBusy,
    distillingGroupId,
    threadBusy,
    thinkCard,
    lazyScan,
    handleSynthesizeToMarkdown,
    handleBridgeCards,
    handleDistillGroup,
    handleRunSemanticSpotlight,
    handleContradictionScan,
    applyLensToCards,
    handleDetachLens,
    handleStartUnfold,
    handlePlacePreviewItems,
    handleContinueDraft,
    handleAcceptContinuation,
    handleOpenThread,
    handleOpenToolbarThread,
    handleSendThreadMessage,
    handleSpawnCardFromThread,
    handleAppendFromThread,
    handleConfirmMerge,
    handleGenerateImage,
    handleOrganize,
    handleArrangeQuadrant,
    handleArrangeAccents,
    handleClearAccents,
  } = useAiOperations({
    docRef,
    viewRef,
    selectedIdsRef,
    hostConfigRef,
    measuredHeightsRef,
    collapsedBranchHiddenIdsRef,
    collapsedBranchHiddenIds,
    spotlightQuery,
    threadAnchorIds,
    threadTurns,
    pendingMerge,
    pendingContinuations,
    updateDoc,
    toast,
    triggerGlide,
    fitAll,
    setSelectedIds,
    setSuggestions,
    setAxis,
    setQuadrant,
    setActiveAccentCriterion,
    setArrangeDirty,
    setOrgMenuOpen,
    setSpotlightMode,
    setSemanticMatches,
    setExportSheetOpen,
    setActiveLensIdx,
    setSelLensOpen,
    setCardMenus,
    setPendingPreviews,
    setPendingContinuations,
    setRecentSpawnIds,
    setThreadAnchorIds,
    setThreadWholeCanvas,
    setThreadTurns,
    setPendingMerge,
  });

  const handleLoadDemo = useCallback(
    (scenarioId: DemoScenarioId) => {
      const hadExisting = docRef.current.cards.length > 0;
      const prevSnap = hadExisting ? cloneDoc(docRef.current) : null;
      const prevAxis = axisRef.current;
      const prevQuadrant = quadrantRef.current;
      const demoDoc = buildDemoCanvas(scenarioId, docRef.current.canvasId);
      const activeDemoView =
        demoDoc.views?.find(v => v.id === demoDoc.activeViewId) || demoDoc.views?.[0] || null;
      setDemoSheetOpen(false);
      setDemoWelcomePrompt(false);
      setHelpOpen(false);
      setSelectedIds(new Set());
      setPendingMerge(null);
      setPendingPreviews({});
      setRecentSpawnIds([]);
      setSuggestions([]);
      setAxis(activeDemoView?.axis ?? null);
      setQuadrant(activeDemoView?.quadrant ?? null);
      setActiveAccentCriterion(null);
      setMode('edit');
      arrangeBaselineRef.current = null;
      setArrangeDirty(false);
      updateDoc(() => demoDoc);
      window.setTimeout(() => fitAll(demoDoc.cards), 40);
      const toastByScenario: Record<DemoScenarioId, string> = {
        tasks: 'Loaded Opening a Neighborhood Bakery (9 tasks). Click “Effort × Impact” in the view bar to map tasks onto the 2D grid!',
        architecture: 'Loaded Designing an Online Store App. Flip 4 Lenses on Catalog, drag the Stress-Test tray, or switch to “Quick Launch ↔ Long-Term Scale”!',
        campaign: 'Loaded Retail Beverage Launch Plan. Flip Shelf Story & Pricing Lenses or switch to “Reach × Confidence”!',
      };
      if (prevSnap) {
        toast(toastByScenario[scenarioId], {
          label: 'Undo',
          onClick: () => {
            updateDoc(() => prevSnap);
            setAxis(prevAxis);
            setQuadrant(prevQuadrant);
            window.setTimeout(() => fitAll(prevSnap.cards), 40);
            toast('Restored your previous canvas.');
          },
        });
      } else {
        toast(toastByScenario[scenarioId]);
      }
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
  const [gridLinksVisible, setGridLinksVisible] = useState<Record<string, boolean>>({});
  const isSpatialGridView = Boolean(quadrant || axis);
  const hideLinks = isSpatialGridView
    ? Boolean(activeSavedView?.hideLinks)
    : Boolean(activeSavedView?.hideLinks);
  const focusOnlyLinks = isSpatialGridView && !hideLinks && !gridLinksVisible[activeViewId];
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
      toast('Arrangement applied - you can edit cards here freely.');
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
      toast(`Saved “${viewName}” view - edit cards freely or switch views anytime.`);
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

  const isPro = Boolean(hostConfig.proLicense);
  const allCustomPersonas = useMemo<CustomPersona[]>(
    () => [...(hostConfig.personalPersonas || []), ...(doc.boardLenses || [])],
    [hostConfig.personalPersonas, doc.boardLenses]
  );

  const handleApplyCustomPersona = useCallback(
    (cardIds: string[], persona: CustomPersona) => {
      void applyLensToCards(
        cardIds,
        persona.id,
        persona.name,
        buildPersonaLensPrompt(persona),
        {
          writingSample: persona.writingSample,
          persistedPrompt: persistedPromptForPersona(persona),
        }
      );
    },
    [applyLensToCards]
  );

  const handleCancelPlaybook = useCallback(() => {
    playbookCancelRef.current = true;
    cancelAllLlmJobs();
    setPlaybookProgress(null);
    toast('Playbook cancelled.');
  }, [toast]);

  const handleRunPlaybook = useCallback(
    async (pb: PlaybookDefinition) => {
      if (pb.proOnly && !Boolean(hostConfigRef.current.proLicense)) {
        setPlaybooksOpen(false);
        openProModal(`Playbook: ${pb.name}`);
        return;
      }
      if (docRef.current.cards.length < pb.minCards) {
        toast(`Add at least ${pb.minCards} cards to run "${pb.name}".`);
        return;
      }
      playbookCancelRef.current = false;
      try {
        for (let i = 0; i < pb.steps.length; i += 1) {
          if (playbookCancelRef.current) return;
          const step = pb.steps[i];
          setPlaybookProgress({
            playbookName: pb.name,
            stepIndex: i,
            totalSteps: pb.steps.length,
            stepLabel: step.label,
          });
          if (step.kind === 'cluster-themes') {
            await handleOrganize('themes');
          } else if (step.kind === 'quadrant-view' && step.quadrant) {
            await handleArrangeQuadrant(
              step.quadrant.xLow,
              step.quadrant.xHigh,
              step.quadrant.yLow,
              step.quadrant.yHigh,
              false
            );
          } else if (step.kind === 'accent-classify' && step.accentCriterion) {
            await handleArrangeAccents(step.accentCriterion, false);
          } else if (step.kind === 'contradiction-scan') {
            await handleContradictionScan();
          } else if (step.kind === 'apply-lens' && step.lensPresetId) {
            const preset =
              hostConfigRef.current.lensPresets.find(p => p.id === step.lensPresetId) ||
              DEFAULT_LENS_PRESETS.find(p => p.id === step.lensPresetId);
            if (preset) {
              const chosen = [...selectedIdsRef.current];
              const targetIds =
                chosen.length > 0
                  ? chosen.slice(0, step.lensMaxCards || 2)
                  : docRef.current.cards.slice(0, step.lensMaxCards || 2).map(c => c.id);
              if (targetIds.length > 0) {
                await applyLensToCards(targetIds, preset.id, preset.label, preset.prompt);
              }
            }
          } else if (step.kind === 'synthesize-brief') {
            const fmt =
              step.synthesisFormat === 'spec'
                ? 'Software Specification'
                : step.synthesisFormat === 'brief'
                  ? 'Executive Brief'
                  : 'Structured Document';
            await handleSynthesizeToMarkdown(fmt, false, '', 'tab');
          }
        }
        if (!playbookCancelRef.current) {
          setPlaybooksOpen(false);
          toast(`Completed playbook "${pb.name}".`);
        }
      } finally {
        setPlaybookProgress(null);
      }
    },
    [
      applyLensToCards,
      handleArrangeAccents,
      handleArrangeQuadrant,
      handleContradictionScan,
      handleOrganize,
      handleSynthesizeToMarkdown,
      openProModal,
      toast,
    ]
  );

  const goToPresentationStop = useCallback(
    (index: number, stopsOverride?: PresentationStop[]) => {
      const stops = stopsOverride ?? docRef.current.presentationStops ?? [];
      if (stops.length === 0) return;
      const clamped = Math.max(0, Math.min(stops.length - 1, index));
      setPresentIndex(clamped);
      const stop = stops[clamped];
      if (!stop) return;

      if (stop.viewId && docRef.current.views?.some(v => v.id === stop.viewId)) {
        handleSelectView(stop.viewId);
      } else if (stop.targetType === 'view' && stop.targetId) {
        handleSelectView(stop.targetId);
      }

      window.setTimeout(() => {
        const cur = docRef.current;
        let targets: Card[] = cur.cards;
        if (stop.targetType === 'card' && stop.targetId) {
          const hit = cur.cards.find(c => c.id === stop.targetId);
          if (hit) targets = [hit];
        } else if (stop.targetType === 'group' && stop.targetId) {
          const g = cur.groups.find(gr => gr.id === stop.targetId);
          if (g) {
            const members = cur.cards.filter(c => g.cardIds.includes(c.id));
            if (members.length > 0) targets = members;
          }
        }
        fitAll(targets);
        if (stop.zoomTier && cameraRef.current) {
          const desiredS =
            stop.zoomTier === 'abstract' ? 0.56 : stop.zoomTier === 'detail' ? 1.62 : 1.02;
          const v = viewRef.current;
          const cx = window.innerWidth / 2;
          const cy = window.innerHeight / 2;
          const wx = (cx - v.PX) / v.S;
          const wy = (cy - v.PY) / v.S;
          const nextView = { S: desiredS, PX: cx - wx * desiredS, PY: cy - wy * desiredS };
          cameraRef.current.setState(nextView);
        }
      }, 60);
    },
    [fitAll, handleSelectView]
  );

  const handleAutoGenerateStops = useCallback(() => {
    const generated = buildAutoPresentationStops(docRef.current);
    const capped = isPro ? generated : generated.slice(0, FREE_PRESENTATION_STOP_LIMIT);
    updateDoc(prev => ({ ...cloneDoc(prev), presentationStops: capped }));
    goToPresentationStop(0, capped);
    toast(
      !isPro && generated.length > FREE_PRESENTATION_STOP_LIMIT
        ? `Built ${capped.length}-stop Free preview walkthrough (unlock unlimited stops in Pro).`
        : `Built ${capped.length}-stop guided walkthrough.`
    );
  }, [goToPresentationStop, isPro, toast, updateDoc]);

  const handleTogglePresent = useCallback(() => {
    setMoreMenuOpen(false);
    if (presenting) {
      setPresenting(false);
      return;
    }
    const existing = docRef.current.presentationStops || [];
    setPresenting(true);
    if (existing.length > 0) {
      goToPresentationStop(0, existing);
    } else if (!hostConfigRef.current.readOnly && docRef.current.cards.length > 0) {
      const generated = buildAutoPresentationStops(docRef.current);
      const capped = Boolean(hostConfigRef.current.proLicense)
        ? generated
        : generated.slice(0, FREE_PRESENTATION_STOP_LIMIT);
      updateDoc(prev => ({ ...cloneDoc(prev), presentationStops: capped }));
      goToPresentationStop(0, capped);
    }
  }, [goToPresentationStop, presenting, updateDoc]);

  const handleAddCurrentStop = useCallback(() => {
    const cur = docRef.current;
    const sel = [...selectedIdsRef.current];
    const currentLevel = zoomLevel(viewRef.current.S);
    const zoomTier = currentLevel === 0 ? 'abstract' : currentLevel === 2 ? 'detail' : 'summary';
    let stop: PresentationStop;
    if (sel.length === 1) {
      const card = cur.cards.find(c => c.id === sel[0]);
      stop = {
        id: generateId('stop'),
        title: card?.title || 'Card Stop',
        targetType: 'card',
        targetId: card?.id,
        viewId: cur.activeViewId,
        zoomTier,
        note: card?.summary || undefined,
      };
    } else {
      const activeView = cur.views?.find(v => v.id === cur.activeViewId);
      stop = {
        id: generateId('stop'),
        title: activeView?.name || 'Board Overview',
        targetType: activeView ? 'view' : 'overview',
        targetId: activeView?.id,
        viewId: activeView?.id,
        zoomTier,
      };
    }
    const nextStops = [...(cur.presentationStops || []), stop];
    updateDoc(prev => ({ ...cloneDoc(prev), presentationStops: nextStops }));
    setPresentIndex(nextStops.length - 1);
    toast(`Added stop "${stop.title}"`);
  }, [toast, updateDoc]);

  const handleUpdateStopNote = useCallback(
    (index: number, note: string) => {
      updateDoc(prev => {
        const next = cloneDoc(prev);
        if (!next.presentationStops?.[index]) return prev;
        next.presentationStops[index].note = note.slice(0, 280);
        return next;
      });
    },
    [updateDoc]
  );

  const handleRemoveStop = useCallback(
    (index: number) => {
      const nextStops = (docRef.current.presentationStops || []).filter((_, i) => i !== index);
      updateDoc(prev => ({ ...cloneDoc(prev), presentationStops: nextStops }));
      const nextIdx = Math.max(0, Math.min(nextStops.length - 1, index));
      setPresentIndex(nextIdx);
      if (nextStops.length > 0) goToPresentationStop(nextIdx, nextStops);
    },
    [goToPresentationStop, updateDoc]
  );

  const handleMoveStop = useCallback(
    (index: number, delta: -1 | 1) => {
      const stops = [...(docRef.current.presentationStops || [])];
      const nextIdx = index + delta;
      if (nextIdx < 0 || nextIdx >= stops.length) return;
      [stops[index], stops[nextIdx]] = [stops[nextIdx], stops[index]];
      updateDoc(prev => ({ ...cloneDoc(prev), presentationStops: stops }));
      setPresentIndex(nextIdx);
    },
    [updateDoc]
  );

  const handleToggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }, []);

  // Keyboard navigation while Presentation Mode is active
  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        goToPresentationStop(presentIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToPresentationStop(presentIndex - 1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setPresenting(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goToPresentationStop, presentIndex, presenting]);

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
    if (isSpatialGridView) {
      const nextShowAll = !gridLinksVisible[activeViewId];
      setGridLinksVisible(prev => ({ ...prev, [activeViewId]: nextShowAll }));
      if (activeSavedView?.hideLinks) {
        updateDoc(prev => {
          const next = cloneDoc(prev);
          const activeV = ensureCanvasViews(next);
          activeV.hideLinks = undefined;
          return next;
        });
      }
      toast(
        nextShowAll
          ? 'All links shown on grid (press L for focus-only).'
          : 'Grid links set to focus-only (hover or select a card to see its links).'
      );
      return;
    }
    let nextHidden = false;
    updateDoc(prev => {
      const next = cloneDoc(prev);
      const activeV = ensureCanvasViews(next);
      nextHidden = !activeV.hideLinks;
      activeV.hideLinks = nextHidden ? true : undefined;
      return next;
    });
    toast(nextHidden ? 'Links and bridges hidden (press L to show).' : 'Links and bridges shown.');
  }, [activeSavedView?.hideLinks, activeViewId, gridLinksVisible, isSpatialGridView, toast, updateDoc]);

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
          toastLlmError(err);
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
          if ((!viewRestoredRef.current || msg.fitView) && parsed.doc.cards.length > 0) {
            window.setTimeout(() => handlers.fitAll(parsed.doc.cards), 30);
          }
        } else if (msg.fitView && parsed.doc.cards.length > 0) {
          window.setTimeout(() => handlers.fitAll(parsed.doc.cards), 30);
        }
        if (!isReadOnlyRef.current) {
          for (const c of parsed.doc.cards) {
            if (!c.lazy && c.status === 'pending') {
              void handlers.thinkCard(c.id);
            }
          }
        }
      } else if (msg.type === 'saved') {
        setHasUnsaved(false);
        handlers.toast('Saved.');
      } else if (msg.type === 'config') {
        const normalizedCfg: HostConfigState = {
          ...msg.config,
          lensPresets: normalizeLensPresets(msg.config.lensPresets, 7),
          theme: normalizeThemeId(msg.config.theme ?? hostConfigRef.current.theme),
        };
        setHostConfig(normalizedCfg);
        hostConfigRef.current = normalizedCfg;
        isReadOnlyRef.current = Boolean(normalizedCfg.readOnly || normalizedCfg.hostKind === 'viewer');
      } else if (msg.type === 'addNote') {
        handlers.addExternalNote(msg.text, msg.src);
      } else if (msg.type === 'importText') {
        handlers.stageExternalImport(msg.text, msg.src, msg.name);
      } else if (msg.type === 'triggerSynthesize') {
        setExportSheetOpen(true);
      } else if (msg.type === 'openDemoPicker') {
        setDemoWelcomePrompt(Boolean(msg.welcome));
        setDemoSheetOpen(true);
      } else if (msg.type === 'notify') {
        handlers.toast(msg.message);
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
        title: 'New card',
        summary: '',
        status: 'ready',
        parts: [part],
      });
      updateDoc(prev => {
        const next = cloneDoc(prev);
        next.cards.push(card);
        return next;
      });
      const isCompactViewport = window.innerWidth <= 720;
      if (isCompactViewport) {
        // Fit the card neatly inside narrow/mobile screens and open the responsive Reader editor
        const fitScale = clamp((window.innerWidth - 32) / DEFAULT_CARD_WIDTH, 0.55, 1.0);
        setView({
          S: fitScale,
          PX: window.innerWidth / 2 - (card.x + DEFAULT_CARD_WIDTH / 2) * fitScale,
          PY: window.innerHeight / 2 - (card.y + 70) * fitScale,
        });
        setReaderCardId(card.id);
        window.setTimeout(() => {
          const ta = document.querySelector<HTMLTextAreaElement>(
            '#reader-sheet textarea[data-reader-part="0"]'
          );
          if (ta) ta.focus();
        }, 40);
      } else {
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
      }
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
      toast(`Duplicated ${created.length} ${created.length === 1 ? 'card' : 'cards'}.`);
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
        toast(cleanLabel ? `Linked cards (“${cleanLabel}”).` : 'Linked cards.');
      } else {
        toast('Those cards are already linked.');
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
    (idsToDelete: string[], silent = false) => {
      if (idsToDelete.length === 0) return;
      const delSet = new Set(idsToDelete);
      const prevSnap = cloneDoc(docRef.current);
      const removedCount = prevSnap.cards.filter(c => delSet.has(c.id)).length;
      if (removedCount === 0) return;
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
      if (!silent) {
        toast(
          `Deleted ${removedCount} ${removedCount === 1 ? 'card' : 'cards'}.`,
          {
            label: 'Undo',
            onClick: () => {
              updateDoc(() => prevSnap);
              toast(`Restored ${removedCount} ${removedCount === 1 ? 'card' : 'cards'}.`);
            },
          }
        );
      }
    },
    [toast, updateDoc]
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

  const zoomByFactor = useCallback(
    (factor: number, sx: number, sy: number) => {
      cameraRef.current?.zoomAt(factor, sx, sy);
    },
    []
  );

  // Keyboard shortcuts, Shift modifier tracking & direct smart Ctrl/Cmd+V paste
  const { shiftHeld } = useKeyboardShortcuts({
    docRef,
    modeRef,
    readOnly: isReadOnly,
    selectedIdsRef,
    viewRef,
    cameraRef,
    measuredHeightsRef,
    collapsedBranchHiddenIds,
    paletteOpen,
    aboutOpen,
    visualGuideOpen,
    demoSheetOpen,
    importSourceOpen,
    helpOpen,
    goalOpen,
    customAxisOpen,
    quadrantSheetOpen,
    spotlightOpen,
    readerCardId,
    threadAnchorCount: threadAnchorIds.length,
    clearConfirmOpen,
    exportSheetOpen,
    pendingImport,
    pendingMerge,
    pendingPreviews,
    selLensOpen,
    arrangeExitPromptOpen,
    setPaletteOpen,
    setAboutOpen,
    setVisualGuideOpen,
    setDemoSheetOpen,
    setImportSourceOpen,
    setHelpOpen,
    setGoalOpen,
    setCustomAxisOpen,
    setQuadrantSheetOpen,
    setSpotlightOpen,
    setSpotlightQuery,
    setSpotlightMode,
    setSemanticMatches,
    setReaderCardId,
    setThreadAnchorIds,
    setThreadWholeCanvas,
    setClearConfirmOpen,
    setExportSheetOpen,
    setPendingImport,
    setPendingMerge,
    setPendingPreviews,
    setSelLensOpen,
    setArrangeExitPromptOpen,
    setOrgMenuOpen,
    setMoreMenuOpen,
    setCardMenus,
    setSelectedIds,
    setMinimapOpen,
    setActiveLensIdx,
    setView,
    zoomAt: zoomByFactor,
    updateDoc,
    toast,
    handleSaveCanvas,
    handleDuplicateCards,
    requestExitArrangeMode,
    handleToggleHideLinks,
    focusCardInView,
    addBlankNote,
    fitAll,
    deleteCards,
    thinkCard,
  });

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

  /* ---------------- Merge Helpers, Back, Originals, Pull Out ---------------- */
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
      toast(`Saved as a clean standalone card (${fmtMod('Z')} to undo).`);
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

  /* ---------------- Pointer Interactions (Pan, Zoom, Drag, Marquee, Pinch) ---------------- */
  const closeToolbarMenus = useCallback((includeSelLens = false) => {
    setOrgMenuOpen(false);
    setMoreMenuOpen(false);
    setHelpOpen(false);
    setGoalOpen(false);
    if (includeSelLens) setSelLensOpen(false);
  }, []);

  const {
    viewElRef,
    zCounterRef,
    zIndices,
    draggingId,
    dropTargetId,
    dropGroupId,
    marquee,
    screenToWorld,
    zoomAt,
    handleCardPointerDown,
    handleResizePointerDown,
    handleGroupPointerDown,
    handleSiblingTrayPointerDown,
    handleViewPointerDown,
    handleViewPointerMove,
    handleViewPointerUp,
    handleWheel,
  } = usePointerInteractions({
    docRef,
    modeRef,
    readOnly: isReadOnly,
    selectedIdsRef,
    viewRef,
    cameraRef,
    measuredHeightsRef,
    spatialIndexRef,
    quadrantRef,
    collapsedBranchHiddenIds,
    setView,
    setQuadrant,
    setSelectedIds,
    setPendingMerge,
    closeToolbarMenus,
    updateDoc,
    handleAddCardToGroup,
    toast,
  });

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

  // In 2D Quadrant and 1D Axis views, card positions encode axes rather than group clusters.
  // Suppressing group bounding boxes, floating Distill pills, and group-collapse blobs prevents
  // tangled overlapping rectangles and keeps every card clickable across the quadrant/axis.
  const showGroupContainers = !quadrant && !axis;
  const effectiveCollapsed = collapsed && showGroupContainers;

  const hiddenCardIds = useMemo(() => {
    const s = new Set<string>(collapsedBranchHiddenIds);
    if (effectiveCollapsed) {
      for (const g of doc.groups) {
        for (const id of g.cardIds) s.add(id);
      }
    }
    return s;
  }, [collapsedBranchHiddenIds, doc.groups, effectiveCollapsed]);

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
      acts.push({
        id: 'sel-reader',
        label: 'Open Card Editor & Reader',
        section: 'Selection',
        shortcut: 'Shift+Enter',
        icon: 'read',
        run: () => setReaderCardId(c.id),
      });
      if (!isReadOnly) {
        acts.push(
          {
            id: 'sel-ask',
            label: `Ask & Debate “${c.title || 'Card'}”`,
            section: 'Selection',
            icon: 'chat',
            run: () => handleOpenThread([c.id], false),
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
      }
    } else if (!isReadOnly && selList.length >= 2) {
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

    if (!isReadOnly) {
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
          id: 'canvas-export-html',
          label: 'Export Interactive HTML…',
          section: 'Canvas',
          hint: 'Self-contained offline viewer',
          icon: 'share',
          run: handleExportHtml,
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
        }
      );
    }
    acts.push(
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
        id: 'canvas-fit',
        label: 'Fit All Cards in View',
        section: 'Canvas',
        shortcut: 'F',
        icon: 'org',
        run: () => fitAll(),
      }
    );
    if (!isReadOnly) {
      acts.push(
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
          label: 'Create New Card',
          section: 'Canvas',
          shortcut: 'N',
          icon: 'plus',
          run: addBlankNote,
        },
        {
          id: 'canvas-visual-guide',
          label: 'Open Visual Guide',
          section: 'Canvas',
          hint: '7 schematic diagrams',
          icon: 'read',
          run: () => setVisualGuideOpen(true),
        },
        {
          id: 'canvas-playbooks',
          label: 'Run Multi-Step Playbook',
          section: 'Canvas',
          hint: '1-click workflows',
          icon: 'sparkle',
          run: () => setPlaybooksOpen(true),
        },
        {
          id: 'canvas-personas',
          label: 'Manage My Personas',
          section: 'Lenses',
          hint: 'Custom stakeholder lenses',
          icon: 'lens',
          run: () => setPersonasOpen(true),
        },
        {
          id: 'canvas-present',
          label: presenting ? 'Exit Presentation Mode' : 'Present (Walkthrough Mode)',
          section: 'Views',
          hint: 'Guided camera stops',
          icon: 'quadrant',
          run: handleTogglePresent,
        },
        {
          id: 'canvas-pro',
          label: isPro ? 'Manage Semantic Canvas Pro License' : 'Unlock Semantic Canvas Pro',
          section: 'Canvas',
          icon: 'sparkle',
          run: () => openProModal(),
        }
      );
    }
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
    handleExportHtml,
    handleGroupCards,
    handleOpenThread,
    handleOpenToolbarThread,
    handleSelectView,
    handleStartUnfold,
    handleToggleHideLinks,
    hideLinks,
    hostConfig.lensPresets,
    isReadOnly,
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

  const layoutScaleBucket = Math.round(view.S * 20) / 20;

  // Non-destructive live de-overlap when cards expand on zoom-in (e.g. Detail tier) or open inline drawers,
  // plus group-aware header & container spacing across Abstract, Summary, and Detail zoom tiers.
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
    // Keep 60+ card canvases super fast by running live adaptive spacing on visible cards only
    if (doc.cards.length > 60) {
      return doc.cards;
    }
    const pillScale = clamp(1 / Math.max(layoutScaleBucket, 0.2), 0.85, 1.8);
    const interGroupGap =
      showGroupContainers && !effectiveCollapsed && doc.groups.length > 0
        ? Math.round(52 + 42 * pillScale)
        : 0;
    const baseCards =
      level === 0 && !quadrant && !axis && !draggingId && !dropTargetId && !pendingMerge
        ? compactAbstractVerticalGaps(
            doc.cards,
            hiddenCardIds,
            measuredHeightsRef.current,
            skip,
            28,
            440,
            interGroupGap
          )
        : doc.cards;
    const cardResolved = resolveVisualOverlaps(
      baseCards,
      hiddenCardIds,
      measuredHeightsRef.current,
      skip,
      24
    );
    if (
      showGroupContainers &&
      !effectiveCollapsed &&
      doc.groups.length > 0 &&
      !draggingId &&
      !dropTargetId &&
      !pendingMerge
    ) {
      return resolveGroupBoxOverlaps(
        cardResolved,
        doc.groups,
        hiddenCardIds,
        measuredHeightsRef.current,
        skip,
        layoutScaleBucket,
        26
      );
    }
    return cardResolved;
  }, [
    axis,
    doc.cards,
    doc.groups,
    draggingId,
    dropTargetId,
    effectiveCollapsed,
    hiddenCardIds,
    layoutScaleBucket,
    level,
    measureTick,
    pendingMerge,
    quadrant,
    selectedIds,
    showGroupContainers,
  ]);

  const collapsedNodesLayout = useMemo(() => {
    if (!effectiveCollapsed || doc.groups.length === 0) {
      return new Map<string, { cx: number; cy: number; scale: number }>();
    }
    return resolveCollapsedNodesLayout(
      doc.groups,
      displayCards,
      hiddenCardIds,
      layoutScaleBucket,
      measuredHeightsRef.current
    );
  }, [displayCards, doc.groups, effectiveCollapsed, hiddenCardIds, layoutScaleBucket, measureTick]);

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
          if (isReadOnly || modeRef.current !== 'edit') return;
          const target = e.target as HTMLElement | null;
          if (target?.closest('.card,.gn,.sug,.group-bar,button,input,textarea')) return;
          const [wx, wy] = screenToWorld(e.clientX, e.clientY);
          addBlankNote({ x: wx, y: wy });
        }}
        onDragOver={e => {
          if (isReadOnly || modeRef.current !== 'edit') return;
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
          if (isReadOnly || modeRef.current !== 'edit') return;
          const file = e.dataTransfer?.files?.[0];
          if (!file || /\.semcanvas$/i.test(file.name)) return;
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
            collapsed={effectiveCollapsed}
            showGroupBoxes={showGroupContainers}
            viewportBounds={viewportBounds}
            hideLinks={hideLinks}
            focusOnlyLinks={focusOnlyLinks}
            hoveredCardId={hoveredCardId}
            dropGroupId={dropGroupId}
            selectedIds={selectedIds}
            hiddenCardIds={hiddenCardIds}
            measuredHeights={measuredHeightsRef.current}
            isArrangeMode={mode === 'arrange'}
            onCutEdge={handleCutEdge}
          />

          {/* Draggable & renameable header handle + Distill Group pill on expanded group boxes */}
          {!effectiveCollapsed &&
            showGroupContainers &&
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
              const isGroupActive =
                editingGroupId === g.id ||
                dropGroupId === g.id ||
                visibleMembers.some(id => id === hoveredCardId || selectedIds.has(id));
              return (
                <div
                  key={`ghd-${g.id}`}
                  class={isGroupActive ? 'group-bar group-active' : 'group-bar'}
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
                      if (isReadOnly || mode !== 'edit') return;
                      e.stopPropagation();
                      setEditingGroupId(g.id);
                    }}
                  >
                    {!isReadOnly && <Icon name="grip" size={13} />}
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
                  {!isReadOnly && mode === 'edit' && visibleMembers.length >= 2 && (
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

          {/* Draggable header handle on Unfolded / Stress-Test sibling trays (hidden on 2D/1D grids) */}
          {!effectiveCollapsed &&
            showGroupContainers &&
            unfoldedTrays.map(tray => {
              const pillScale = clamp(1 / view.S, 0.85, 1.8);
              const trayWidth = tray.x1 - tray.x0 + 28;
              const trayLabel = `${tray.isStressTest ? 'Stress-Test' : 'Unfolded'}: ${tray.parentTitle}`;
              const siblingIds = tray.siblings.map(s => s.id);
              const isTrayActive = siblingIds.some(
                id => id === hoveredCardId || selectedIds.has(id)
              );
              return (
                <div
                  key={`tray-hd-${tray.parentId}`}
                  class={isTrayActive ? 'group-bar sib-tray-bar group-active' : 'group-bar sib-tray-bar'}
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
                  {!isReadOnly && mode === 'edit' && (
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

          {effectiveCollapsed &&
            doc.groups.map(g => {
              const bbox = computeGroupBBox(g, displayCards, measuredHeightsRef.current);
              if (!bbox) return null;
              const layoutPos = collapsedNodesLayout.get(g.id);
              const cx = layoutPos ? layoutPos.cx : (bbox.x0 + bbox.x1) / 2;
              const cy = layoutPos ? layoutPos.cy : (bbox.y0 + bbox.y1) / 2;
              const gnScale = layoutPos ? layoutPos.scale : clamp(0.75 / Math.max(view.S, 0.15), 1, 2.35);
              return (
                <div
                  key={g.id}
                  class="gn"
                  style={{
                    left: `${cx}px`,
                    top: `${cy}px`,
                    transform: `translate(-50%, -50%) scale(${gnScale.toFixed(3)})`,
                  }}
                  onPointerDown={e => handleGroupPointerDown(e as unknown as PointerEvent, g, true)}
                >
                  <b>{g.label}</b>
                  <small>
                    {bbox.members.length} {bbox.members.length === 1 ? 'note' : 'notes'}
                  </small>
                  {g.overview && <p>{g.overview}</p>}
                  {!isReadOnly && mode === 'edit' && bbox.members.length >= 2 && (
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
            const baseZ = Math.max(zIndices[card.id] || 10, 10);
            const cardZ = hasActiveDrawer
              ? Math.max(baseZ, zCounterRef.current + 100)
              : baseZ;
            return (
              <CardView
                key={card.id}
                card={card}
                level={level}
                scale={view.S}
                zIndex={cardZ}
                isArrangeMode={mode === 'arrange'}
                readOnly={isReadOnly}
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
              hideGroupChip={!showGroupContainers}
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
              onCancelEditSummary={() => setEditingSummaryId(null)}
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
              customPersonas={allCustomPersonas}
              onApplyCustomPersona={(id, persona) => handleApplyCustomPersona([id], persona)}
              onManagePersonas={!isReadOnly ? () => setPersonasOpen(true) : undefined}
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

      {doc.cards.length === 0 && !isReadOnly && (
        <div id="empty">
          {logoUrl && <img class="empty-logo" src={logoUrl} alt="Semantic Canvas logo" />}
          <h2 class="empty-title-row">
            <span>Semantic Canvas</span>
            <span class="beta-pill" data-beta-badge="1">
              Beta
            </span>
          </h2>
          <p class="empty-lead">
            {isWebHost
              ? 'Zoom out for AI-generated concepts, zoom in to write full Markdown cards. Runs 100% locally in your browser or local .semcanvas files - no account, no cloud database.'
              : 'Zoom out to see the big picture - zoom in to write full Markdown cards. Think spatially without leaving VS Code.'}
          </p>
          <div class="empty-uses">
            <div class="empty-use">
              <b>Unpack &amp; challenge</b>
              <span>Reframe cards with 9 lenses, unfold clusters &amp; debate assumptions</span>
            </div>
            <div class="empty-use">
              <b>Arrange &amp; prioritize</b>
              <span>Plot cards on 2D quadrants, add color accents &amp; save spatial views</span>
            </div>
            <div class="empty-use">
              <b>Import &amp; synthesize</b>
              <span>Turn Markdown checklists or URLs into cards, then synthesize clean docs</span>
            </div>
          </div>
          <div class="eb">
            <button id="e1" type="button" onClick={() => addBlankNote()}>
              + Add card
            </button>
            <button
              id="e2"
              type="button"
              title="Turn Markdown, checklists, articles, or text files into cards"
              onClick={() => {
                if (isWebHost) {
                  setImportSourceOpen(true);
                } else {
                  postToHost({ type: 'import' });
                }
              }}
            >
              Import sources…
            </button>
            {isWebHost && (
              <button
                id="e-open-file"
                type="button"
                title="Open an existing .semcanvas board file from your computer"
                onClick={() => handleWebAction('openFile')}
              >
                Open .semcanvas…
              </button>
            )}
            <button
              id="e3"
              class="btn-demo"
              type="button"
              onClick={() => {
                setDemoWelcomePrompt(false);
                setDemoSheetOpen(true);
              }}
            >
              <Icon name="play" size={13} /> Show demo…
            </button>
            <button
              id="e-guide"
              type="button"
              data-open-visual-guide="1"
              title="See how cards, optical zoom, unfolding, merging, and 2D quadrants work"
              onClick={() => setVisualGuideOpen(true)}
            >
              <Icon name="read" size={13} /> Visual Guide
            </button>
          </div>
        </div>
      )}

      <TopToolbar
        logoUrl={logoUrl}
        mode={mode}
        isEmptyCanvas={isEmptyCanvas}
        hideLinks={hideLinks || focusOnlyLinks}
        hasUnsaved={hasUnsaved}
        hasLayoutUndo={hasLayoutHistory(doc)}
        goalText={doc.goal || ''}
        hostConfig={hostConfig}
        queueState={queueState}
        hintHidden={hintHidden}
        tipIndex={tipIndex}
        orgMenuOpen={orgMenuOpen}
        moreMenuOpen={moreMenuOpen}
        goalOpen={goalOpen}
        paletteOpen={paletteOpen}
        helpOpen={helpOpen}
        onOpenAbout={() => {
          setAboutOpen(true);
          setMoreMenuOpen(false);
          setOrgMenuOpen(false);
        }}
        onRequestExitArrange={requestExitArrangeMode}
        onEnterArrange={enterArrangeMode}
        onToggleOrgMenu={() => {
          setOrgMenuOpen(o => !o);
          setMoreMenuOpen(false);
          setHelpOpen(false);
        }}
        onFitAll={() => fitAll()}
        onToggleHideLinks={handleToggleHideLinks}
        onToggleSpotlight={() => setSpotlightOpen(o => !o)}
        onAddNote={() => addBlankNote()}
        onImport={() => {
          if (isWebHost) {
            setImportSourceOpen(true);
          } else {
            postToHost({ type: 'import' });
          }
        }}
        onNextTip={() => setTipIndex(i => (i + 1) % EDIT_TIPS.length)}
        onHideTips={() => setHintHidden(true)}
        onCancelJob={cancelLlmJob}
        onCancelAllJobs={cancelAllLlmJobs}
        onToggleGoal={() => {
          setGoalOpen(o => !o);
          setOrgMenuOpen(false);
          setMoreMenuOpen(false);
          setHelpOpen(false);
        }}
        onOpenToolbarThread={handleOpenToolbarThread}
        onOpenSynthesize={() => {
          setMoreMenuOpen(false);
          setOrgMenuOpen(false);
          setExportSheetOpen(true);
        }}
        onSaveCanvas={handleSaveCanvas}
        onToggleMoreMenu={() => {
          setMoreMenuOpen(o => !o);
          setOrgMenuOpen(false);
          setHelpOpen(false);
          setGoalOpen(false);
        }}
        onTogglePalette={() => setPaletteOpen(o => !o)}
        onToggleHelp={() => {
          setHelpOpen(o => !o);
          setOrgMenuOpen(false);
          setMoreMenuOpen(false);
        }}
        onCopyMarkdown={handleCopyMarkdown}
        onExportJson={handleExportJson}
        onExportHtml={handleExportHtml}
        onRequestClearCanvas={() => {
          setMoreMenuOpen(false);
          setClearConfirmOpen(true);
        }}
        onRunOrganize={op => void handleOrganize(op)}
        onRunContradictionScan={() => void handleContradictionScan()}
        hasPresentationStops={Boolean(doc.presentationStops && doc.presentationStops.length > 0)}
        presenting={presenting}
        onOpenPlaybooks={() => {
          setMoreMenuOpen(false);
          setPlaybooksOpen(true);
        }}
        onOpenPersonas={() => {
          setMoreMenuOpen(false);
          setPersonasOpen(true);
        }}
        onTogglePresent={handleTogglePresent}
        onOpenPro={() => openProModal()}
        onPickModel={() => {
          setMoreMenuOpen(false);
          postToHost({ type: 'pickModel' });
        }}
        onConfigureProvider={() => {
          setMoreMenuOpen(false);
          postToHost({ type: 'configureProvider' });
        }}
        onSelectTheme={(theme: ThemeId) => {
          const normalized = normalizeThemeId(theme);
          setHostConfig(prev => {
            const next = { ...prev, theme: normalized };
            hostConfigRef.current = next;
            return next;
          });
          postToHost({ type: 'setTheme', theme: normalized });
        }}
        onWebAction={isWebHost ? handleWebAction : undefined}
      />

      {mode === 'edit' && (effectiveViews.length > 1 || Boolean(axis) || Boolean(quadrant)) && (
        <ViewTabsBar
          views={effectiveViews}
          activeViewId={activeViewId}
          hasOverlay={Boolean(axis || quadrant)}
          overlayVisible={overlayVisible}
          readOnly={isReadOnly}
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

      {!isReadOnly && mode === 'edit' && selectedIds.size >= 2 && !pendingMerge && (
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
            customPersonas={allCustomPersonas}
            onPick={(presetId, label, promptText) =>
              void applyLensToCards([...selectedIds], presetId, label, promptText)
            }
            onPickCustomPersona={persona => handleApplyCustomPersona([...selectedIds], persona)}
            onManagePersonas={!isReadOnly ? () => setPersonasOpen(true) : undefined}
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
              deleteCards(recentSpawnIds, true);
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

      {importSourceOpen && (
        <ImportSourceModal
          onImportUrl={url => {
            setImportSourceOpen(false);
            postToHost({ type: 'importUrl', url });
          }}
          onImportPastedText={(text, sourceTitleOrUrl) => {
            setImportSourceOpen(false);
            const isUrl = /^https?:\/\//i.test(sourceTitleOrUrl);
            const title =
              sourceTitleOrUrl && !isUrl
                ? sourceTitleOrUrl
                : isUrl
                  ? (() => {
                      try {
                        return new URL(sourceTitleOrUrl).hostname.replace(/^www\./, '');
                      } catch {
                        return 'Pasted Source';
                      }
                    })()
                  : 'Pasted Notes';
            const parsed = parseDocumentIntoSections(text, title);
            const src: CardSource | null = isUrl
              ? { type: 'url', uri: sourceTitleOrUrl, title }
              : sourceTitleOrUrl
                ? { type: 'clipboard', uri: `pasted://${title}`, title }
                : null;
            setPendingImport({ parsed, src });
          }}
          onChooseFile={() => {
            setImportSourceOpen(false);
            postToHost({ type: 'import' });
          }}
          onCancel={() => setImportSourceOpen(false)}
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
          onOpenVisualGuide={() => {
            setHelpOpen(false);
            setVisualGuideOpen(true);
          }}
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

      <VisualGuideModal
        open={visualGuideOpen}
        onOpenDemos={
          !isReadOnly
            ? () => {
                setDemoWelcomePrompt(false);
                setDemoSheetOpen(true);
              }
            : undefined
        }
        onClose={() => setVisualGuideOpen(false)}
      />

      {demoSheetOpen && !isReadOnly && (
        <DemoSheet
          hasExistingCards={doc.cards.length > 0}
          isWelcomePrompt={demoWelcomePrompt}
          onSelect={handleLoadDemo}
          onStartBlank={() => {
            setDemoSheetOpen(false);
            setDemoWelcomePrompt(false);
          }}
          onOpenLocalFile={
            isWebHost
              ? () => {
                  setDemoSheetOpen(false);
                  setDemoWelcomePrompt(false);
                  handleWebAction('openFile');
                }
              : undefined
          }
          onCancel={() => {
            setDemoSheetOpen(false);
            setDemoWelcomePrompt(false);
          }}
        />
      )}

      {aboutOpen && (
        <AboutModal
          logoUrl={logoUrl}
          hostConfig={hostConfig}
          onInstallPwa={isWebHost ? () => handleWebAction('installPwa') : undefined}
          onClose={() => setAboutOpen(false)}
        />
      )}

      {!isReadOnly && (
        <>
          <ProLicenseModal
            open={proModalOpen}
            license={hostConfig.proLicense ?? null}
            highlightFeature={proHighlightFeature}
            onValidatePolar={key => requestValidateProLicense(key)}
            onActivate={(rawKey, payload) => {
              postToHost({ type: 'saveProLicense', key: rawKey, payload });
              setHostConfig(prev => ({ ...prev, proLicense: payload }));
              toast('Semantic Canvas Pro unlocked! Works offline on this device.');
            }}
            onRemove={() => {
              postToHost({ type: 'clearProLicense' });
              setHostConfig(prev => ({ ...prev, proLicense: null }));
              toast('Removed Pro license from this device.');
            }}
            onClose={() => {
              setProModalOpen(false);
              setProHighlightFeature(null);
            }}
          />

          <PlaybooksModal
            open={playbooksOpen}
            cardCount={doc.cards.length}
            isPro={isPro}
            running={playbookProgress}
            onRunPlaybook={pb => void handleRunPlaybook(pb)}
            onCancelPlaybook={handleCancelPlaybook}
            onOpenPro={feature => openProModal(feature)}
            onClose={() => setPlaybooksOpen(false)}
          />

          <PersonasModal
            open={personasOpen}
            isPro={isPro}
            personalPersonas={hostConfig.personalPersonas || []}
            boardPersonas={doc.boardLenses || []}
            onSavePersonalPersonas={next => {
              postToHost({ type: 'savePersonalPersonas', personas: next });
              setHostConfig(prev => ({ ...prev, personalPersonas: next }));
            }}
            onSaveBoardPersonas={next => {
              updateDoc(prev => ({ ...cloneDoc(prev), boardLenses: next }));
            }}
            onOpenPro={feature => {
              setPersonasOpen(false);
              openProModal(feature);
            }}
            onNotify={msg => toast(msg)}
            onClose={() => setPersonasOpen(false)}
          />

          <HtmlExportModal
            open={htmlExportOpen}
            defaultTitle={hostConfig.boardTitle || doc.goal || 'Semantic Canvas'}
            defaultTheme={normalizeThemeId(hostConfig.theme)}
            isPro={isPro}
            brandKits={hostConfig.brandKits || []}
            onSaveBrandKits={(kits: BrandKit[]) => {
              postToHost({ type: 'saveBrandKits', brandKits: kits });
              setHostConfig(prev => ({ ...prev, brandKits: kits }));
            }}
            onExport={handleExecuteHtmlExport}
            onOpenPro={feature => openProModal(feature)}
            onNotify={msg => toast(msg)}
            onClose={() => setHtmlExportOpen(false)}
          />
        </>
      )}

      {presenting && (
        <PresentationBar
          stops={doc.presentationStops || []}
          activeIndex={presentIndex}
          readOnly={isReadOnly}
          isPro={isPro}
          onPrev={() => goToPresentationStop(presentIndex - 1)}
          onNext={() => goToPresentationStop(presentIndex + 1)}
          onSelectStop={idx => goToPresentationStop(idx)}
          onAutoGenerate={handleAutoGenerateStops}
          onAddCurrentStop={handleAddCurrentStop}
          onUpdateStopNote={handleUpdateStopNote}
          onRemoveStop={handleRemoveStop}
          onMoveStop={handleMoveStop}
          onToggleFullscreen={handleToggleFullscreen}
          onOpenPro={feature => openProModal(feature)}
          onExit={() => setPresenting(false)}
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
              readOnly={isReadOnly}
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
          isWeb={isWebHost}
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
        <div
          class="sheet-backdrop"
          onPointerDown={e => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setClearConfirmOpen(false);
          }}
        >
          <div
            class="confirm-sheet"
            id="clear-confirm"
            role="alertdialog"
            aria-modal="true"
            aria-label="Clear canvas"
          >
            <h3>Clear entire canvas?</h3>
            <p>
              This removes all {doc.cards.length} {doc.cards.length === 1 ? 'card' : 'cards'} from
              this canvas. You can still restore everything with Undo ({fmtMod('Z')}).
            </p>
            <div class="import-sheet-footer">
              <button
                type="button"
                class="btn-ghost"
                autoFocus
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
        role="status"
        aria-live="polite"
        class={
          [
            toastOn ? 'on' : '',
            toastAction ? 'has-action' : '',
            mode === 'edit' && selectedIds.size >= 2 && !pendingMerge ? 'toast-lifted' : '',
          ]
            .filter(Boolean)
            .join(' ') || undefined
        }
        onPointerDown={e => e.stopPropagation()}
        onMouseEnter={() => {
          toastPausedRef.current = true;
          if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        }}
        onMouseLeave={() => {
          toastPausedRef.current = false;
          if (toastOn) scheduleToastDismiss(2400);
        }}
        onFocusIn={() => {
          toastPausedRef.current = true;
          if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        }}
        onFocusOut={() => {
          toastPausedRef.current = false;
          if (toastOn) scheduleToastDismiss(2400);
        }}
      >
        <span class="toast-msg">{toastMsg}</span>
        {toastAction && (
          <button
            type="button"
            class="toast-action-btn"
            data-toast-action="1"
            onClick={() => {
              const fn = toastAction.onClick;
              setToastOn(false);
              setToastAction(null);
              fn();
            }}
          >
            {toastAction.label}
          </button>
        )}
      </div>

      {!isReadOnly && mode === 'edit' && !isEmptyCanvas && (
        <div
          id="shift-hint"
          class={isShiftSelectMode ? 'shift-active' : undefined}
          title="Hold Shift + Drag on canvas to box-select, or Shift + Click cards to add/remove. Drag any selected card to move all selected cards together."
        >
          <kbd>Shift</kbd>
          <span>
            {isShiftSelectMode
              ? selectedIds.size >= 2
                ? `Multi-select active · drag canvas to box-select or drag to move ${selectedIds.size} cards`
                : 'Multi-select active · drag canvas to box-select or click cards to toggle'
              : selectedIds.size >= 2
                ? `Drag any selected card to move all ${selectedIds.size} together · hold Shift to add/remove`
                : 'Hold to multi-select & move cards together'}
          </span>
        </div>
      )}

      {hostConfig.hostKind === 'viewer' && hostConfig.watermarkPreview && (
        <div class="sc-preview-watermark" data-pro-preview-banner="1">
          PRO PREVIEW · Watermarked Export (Unlock at semcanvas.com)
        </div>
      )}

      {hostConfig.hostKind === 'viewer' &&
        (!hostConfig.exportBrand?.hideAttribution || hostConfig.watermarkPreview) && (
          <a
            id="viewer-badge"
            class="viewer-badge"
            href="https://semcanvas.com"
            target="_blank"
            rel="noopener noreferrer"
            title="Create your own interactive spatial canvas at semcanvas.com"
          >
            {logoUrl && <img src={logoUrl} alt="" />}
            <span>
              Made with <strong>Semantic Canvas</strong> · Try at semcanvas.com
            </span>
          </a>
        )}

      {hostConfig.hostKind === 'viewer' &&
        (hostConfig.exportBrand?.footerText || hostConfig.exportBrand?.ctaLabel) && (
          <div class="sc-viewer-brand-footer" data-viewer-brand-footer="1">
            {hostConfig.exportBrand?.footerText && (
              <span>{hostConfig.exportBrand.footerText}</span>
            )}
            {hostConfig.exportBrand?.ctaLabel && hostConfig.exportBrand?.ctaUrl && (
              <a
                class="sc-viewer-brand-cta"
                href={hostConfig.exportBrand.ctaUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {hostConfig.exportBrand.ctaLabel} ↗
              </a>
            )}
          </div>
        )}

      <div id="zb" title="Optical zoom - switch between Abstract titles, Summaries, and Detail prose">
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
