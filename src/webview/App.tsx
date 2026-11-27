import { h } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  applyBack,
  applyOriginals,
  applyPinchApart,
  applyUndoArrangement,
  createHistoryEntry,
  hasHistoryForCard,
  hasLayoutHistory,
} from '../shared/history';
import {
  localFallbackAbstract,
  parseAbstractResult,
  parseAxisScoresResult,
  parseLensResult,
  parseMergeResult,
  parseThemeClustersResult,
  parseUnfoldResult,
  splitSentences,
} from '../shared/parsers';
import {
  abstractPrompt,
  axisScorePrompt,
  customLensPrompt,
  groupOverviewPrompt,
  mergePrompt,
  themeClusterPrompt,
  thumbSvgPrompt,
  unfoldPrompt,
} from '../shared/prompts';
import { HostConfigState, HostToWebviewMessage } from '../shared/protocol';
import {
  CanvasDocument,
  Card,
  CardSource,
  DEFAULT_LENS_PRESETS,
  Edge,
  Group,
  MergeIntent,
  UnfoldMode,
  cloneDoc,
  createCard,
  createEmptyCanvas,
  createPart,
  generateId,
  parseCanvasDocument,
  serializeCanvas,
} from '../shared/schema';
import { fallbackGlyphSvg, sanitizeSvg, svgToDataUri } from '../shared/svg';
import {
  loadSavedViewState,
  onHostMessage,
  postToHost,
  requestLlm,
  saveViewState,
} from './bridge';
import { CardView } from './components/CardView';
import { EdgesLayer } from './components/EdgesLayer';
import { MergeSheet } from './components/MergeSheet';
import { Icon } from './icons';
import {
  AxisVisual,
  COLLAPSE_ZOOM_THRESHOLD,
  DEFAULT_CARD_WIDTH,
  clamp,
  computeAxisLayout,
  computeFitViewport,
  computeGroupBBox,
  computeThemeLayout,
  computeTidyLayout,
  estimateCardHeight,
  findFreeSpot,
  isGroupCollapsed,
  zoomLevel,
} from './layout';
import { parseDocumentIntoSections } from './importParser';

interface MergeSuggestion {
  id: string;
  fromId: string;
  toId: string;
  reason: string;
}

interface PendingMerge {
  sourceId: string;
  targetId: string;
  origin: { x: number; y: number } | null;
}

interface PullSelection {
  cardId: string;
  partIndex: number;
  start: number;
  end: number;
}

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

export function App() {
  const [doc, setDoc] = useState<CanvasDocument>(() => createEmptyCanvas());
  const docRef = useRef<CanvasDocument>(doc);
  docRef.current = doc;

  const initialView = useMemo(() => loadSavedViewState(), []);
  const [view, setView] = useState(() => initialView || { S: 0.75, PX: 0, PY: 0 });
  const viewRef = useRef(view);
  viewRef.current = view;

  const [hostConfig, setHostConfig] = useState<HostConfigState>({
    modelLabel: '',
    modelAvailable: false,
    isDemo: false,
    maxConcurrentRequests: 2,
    lensPresets: DEFAULT_LENS_PRESETS,
  });
  const hostConfigRef = useRef(hostConfig);
  hostConfigRef.current = hostConfig;

  const [busyCards, setBusyCards] = useState<Record<string, boolean>>({});
  const [imgBusyCards, setImgBusyCards] = useState<Record<string, boolean>>({});
  const [editingSummaryId, setEditingSummaryId] = useState<string | null>(null);
  const [cardMenus, setCardMenus] = useState<Record<string, false | 'unfold' | 'parts'>>({});
  const [highlightedSents, setHighlightedSents] = useState<Record<string, number | null>>({});
  const [zIndices, setZIndices] = useState<Record<string, number>>({});
  const zCounterRef = useRef(10);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [glidingIds, setGlidingIds] = useState<Set<string>>(() => new Set());
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);

  const [pendingMerge, setPendingMerge] = useState<PendingMerge | null>(null);
  const [suggestions, setSuggestions] = useState<MergeSuggestion[]>([]);
  const [axis, setAxis] = useState<AxisVisual | null>(null);
  const [pullSel, setPullSel] = useState<PullSelection | null>(null);

  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [cfgOpen, setCfgOpen] = useState(false);
  const [hintHidden, setHintHidden] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastOn, setToastOn] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const measuredHeightsRef = useRef<Map<string, number>>(new Map());
  const revMapRef = useRef<Map<string, number>>(new Map());
  const groupOverviewBusyRef = useRef<Set<string>>(new Set());
  const loadedRef = useRef(false);
  const loadingDocRef = useRef(false);
  const lastPushedRef = useRef('');
  const viewRestoredRef = useRef(Boolean(initialView));
  const persistTimerRef = useRef<number | null>(null);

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
    (updater: (prev: CanvasDocument) => CanvasDocument) => {
      setDoc(prev => {
        const next = updater(prev);
        docRef.current = next;
        schedulePersist(next);
        return next;
      });
    },
    [schedulePersist]
  );

  const triggerGlide = useCallback((ids: string[]) => {
    setGlidingIds(new Set(ids));
    window.setTimeout(() => setGlidingIds(new Set()), 600);
  }, []);

  const fitAll = useCallback((targetCards?: Card[]) => {
    const list = targetCards ?? docRef.current.cards;
    const fitted = computeFitViewport(
      list,
      window.innerWidth,
      window.innerHeight,
      measuredHeightsRef.current
    );
    if (fitted) setView(fitted);
  }, []);

  const thinkCard = useCallback(
    async (cardId: string, force = false) => {
      const card = docRef.current.cards.find(c => c.id === cardId);
      if (!card) return;
      if (card.summaryPinned && !force) return;

      const rev = (revMapRef.current.get(cardId) || 0) + 1;
      revMapRef.current.set(cardId, rev);
      setBusyCards(prev => ({ ...prev, [cardId]: true }));

      try {
        const isMulti = card.parts.length > 1;
        const intent: MergeIntent = card.mergeMeta?.intent || 'synthesize';
        const prompt = isMulti
          ? mergePrompt(card.parts, intent, card.mergeMeta?.steer)
          : abstractPrompt(card.parts[0] || createPart(''));

        const { promise } = requestLlm(prompt, isMulti ? 'smart' : 'fast');
        const raw = await promise;

        if (revMapRef.current.get(cardId) !== rev) return;
        if (!docRef.current.cards.some(c => c.id === cardId)) return;

        if (isMulti) {
          const parsed = parseMergeResult(
            raw,
            card.parts.map(p => p.id)
          );
          updateDoc(prev => {
            const next = cloneDoc(prev);
            const target = next.cards.find(c => c.id === cardId);
            if (!target) return prev;
            target.title = target.heading || parsed.title;
            target.summary = parsed.summary;
            target.summaryPinned = false;
            target.status = 'ready';
            target.lazy = false;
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
          const parsed = parseAbstractResult(raw);
          updateDoc(prev => {
            const next = cloneDoc(prev);
            const target = next.cards.find(c => c.id === cardId);
            if (!target) return prev;
            target.title = target.heading || parsed.title;
            target.summary = parsed.summary;
            target.summaryPinned = false;
            target.status = 'ready';
            target.lazy = false;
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
          members.map(m => ({ id: m.id, title: m.title, summary: m.summary }))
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
          .catch(() => {
            // Keep silent on overview failure
          })
          .finally(() => {
            groupOverviewBusyRef.current.delete(g.id);
          });
      }
      return;
    }

    if (L === 0) return;

    for (const c of docRef.current.cards) {
      if (!c.lazy) continue;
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
  }, [thinkCard, updateDoc]);

  useEffect(() => {
    const timer = window.setTimeout(lazyScan, 250);
    return () => window.clearTimeout(timer);
  }, [view, hostConfig.modelAvailable, lazyScan]);

  // Save viewport state periodically (ephemeral per-window, never written to .semcanvas)
  useEffect(() => {
    const id = window.setInterval(() => {
      saveViewState(viewRef.current);
    }, 1500);
    return () => window.clearInterval(id);
  }, []);

  // Host message subscriptions
  const addExternalNote = useCallback(
    (text: string, src: CardSource | null) => {
      const v = viewRef.current;
      const cx = (window.innerWidth / 2 - v.PX) / v.S;
      const cy = (window.innerHeight / 2 - v.PY) / v.S;
      const part = createPart(text, src);
      const [fx, fy] = findFreeSpot(
        cx - 125,
        cy - 60,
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

  const importExternalDoc = useCallback(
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

      const cardW = 300;
      const cols = parsed.sections.length > 9 ? 4 : 3;
      const existing = docRef.current.cards;
      const x0 = existing.length
        ? Math.max(...existing.map(c => c.x + (c.width || DEFAULT_CARD_WIDTH))) + 140
        : 0;
      const y0 = existing.length ? Math.min(...existing.map(c => c.y)) : 0;

      const groupId = generateId('g');
      const createdCards: Card[] = [];
      const createdEdges: Edge[] = [];
      const headingStack: { level: number; cardId: string }[] = [];
      let y = y0;

      for (let i = 0; i < parsed.sections.length; i += cols) {
        let rowHeight = 0;
        const slice = parsed.sections.slice(i, i + cols);
        slice.forEach((sec, colIdx) => {
          const sum = splitSentences(sec.text).slice(0, 2).join(' ').slice(0, 180);
          const part = createPart(sec.text, src);
          const card = createCard({
            x: x0 + colIdx * (cardW + 30),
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
          createdCards.push(card);
          rowHeight = Math.max(rowHeight, 150 + (Math.min(sec.text.length, 900) / 36) * 23);

          while (headingStack.length > 0 && headingStack[headingStack.length - 1].level >= sec.level) {
            headingStack.pop();
          }
          if (headingStack.length > 0) {
            createdEdges.push({
              id: generateId('e'),
              from: headingStack[headingStack.length - 1].cardId,
              to: card.id,
              kind: 'import_hierarchy',
              style: 'solid',
            });
          }
          headingStack.push({ level: sec.level, cardId: card.id });
        });
        y += Math.round(rowHeight + 40);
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
        createdIds: {
          cards: createdCards.map(c => c.id),
          groups: [group.id],
          edges: createdEdges.map(e => e.id),
        },
      });

      updateDoc(prev => {
        const next = cloneDoc(prev);
        next.cards.push(...createdCards);
        next.groups.push(group);
        next.edges.push(...createdEdges);
        next.history.push(entry);
        return next;
      });

      window.setTimeout(() => fitAll(docRef.current.cards), 30);
      toast(
        `Imported ${parsed.sections.length} sections${
          parsed.total > parsed.sections.length
            ? ` (first ${parsed.sections.length} of ${parsed.total})`
            : ''
        }. Zoom in to abstract them. Back removes the import.`
      );
    },
    [fitAll, toast, updateDoc]
  );

  useEffect(() => {
    const unsub = onHostMessage((msg: HostToWebviewMessage) => {
      if (msg.type === 'load') {
        const parsed = parseCanvasDocument(msg.text);
        if (!parsed.ok) {
          toast(parsed.error);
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
        setPendingMerge(null);
        setSuggestions([]);
        setAxis(null);
        loadingDocRef.current = false;

        if (!loadedRef.current) {
          loadedRef.current = true;
          if (!viewRestoredRef.current && parsed.doc.cards.length > 0) {
            window.setTimeout(() => fitAll(parsed.doc.cards), 30);
          }
        }
        for (const c of parsed.doc.cards) {
          if (!c.lazy && c.status === 'pending') {
            void thinkCard(c.id);
          }
        }
      } else if (msg.type === 'config') {
        setHostConfig(msg.config);
        hostConfigRef.current = msg.config;
      } else if (msg.type === 'addNote') {
        addExternalNote(msg.text, msg.src);
      } else if (msg.type === 'importText') {
        importExternalDoc(msg.text, msg.src, msg.name);
      } else if (msg.type === 'triggerSynthesize') {
        toast('Synthesize to Markdown sheet arrives in Phase 5.');
      }
    });

    postToHost({ type: 'ready' });
    return unsub;
  }, [addExternalNote, fitAll, importExternalDoc, thinkCard, toast]);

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

  // Card operations
  const addBlankNote = useCallback(() => {
    const v = viewRef.current;
    const cx = (window.innerWidth / 2 - v.PX) / v.S;
    const cy = (window.innerHeight / 2 - v.PY) / v.S;
    const part = createPart('New idea. Write here.');
    const [fx, fy] = findFreeSpot(
      cx - 125,
      cy - 60,
      DEFAULT_CARD_WIDTH,
      260,
      docRef.current.cards,
      undefined,
      measuredHeightsRef.current
    );
    const card = createCard({
      x: fx,
      y: fy,
      width: DEFAULT_CARD_WIDTH,
      title: 'New note',
      summary: 'Edit the text, then click away to abstract it.',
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
        ta.select();
      }
    }, 30);
  }, [updateDoc]);

  const deleteCard = useCallback(
    (cardId: string) => {
      updateDoc(prev => {
        const next = cloneDoc(prev);
        next.cards = next.cards.filter(c => c.id !== cardId);
        next.edges = next.edges.filter(e => e.from !== cardId && e.to !== cardId);
        next.groups = next.groups
          .map(g => ({ ...g, cardIds: g.cardIds.filter(id => id !== cardId) }))
          .filter(g => g.cardIds.length > 0);
        return next;
      });
    },
    [updateDoc]
  );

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

  const handleUnfold = useCallback(
    async (cardId: string, mode: UnfoldMode, count = 3) => {
      const card = docRef.current.cards.find(c => c.id === cardId);
      if (!card || busyCards[cardId]) return;
      setCardMenus(prev => ({ ...prev, [cardId]: false }));
      setBusyCards(prev => ({ ...prev, [cardId]: true }));

      try {
        const prompt = unfoldPrompt(card.parts, mode, count);
        const { promise } = requestLlm(prompt, 'smart');
        const raw = await promise;
        const items = parseUnfoldResult(raw, mode === 'parts' ? count : 6);
        const currentParent = docRef.current.cards.find(c => c.id === cardId);
        if (!currentParent) return;

        const parentH = measuredHeightsRef.current.get(cardId) || 140;
        const cx = currentParent.x + (currentParent.width || DEFAULT_CARD_WIDTH) / 2;
        const cy = currentParent.y + parentH / 2;
        const radius = 290 + items.length * 22;
        const childW = 215;

        const createdCards: Card[] = [];
        const createdEdges: Edge[] = [];
        const allForPlacement = [...docRef.current.cards];

        items.forEach((item, idx) => {
          const angle =
            items.length === 1 ? 0 : (idx / items.length) * Math.PI * 2 - Math.PI / 2;
          const part = createPart(item.text);
          const [fx, fy] = findFreeSpot(
            cx + Math.cos(angle) * radius - childW / 2,
            cy + Math.sin(angle) * radius - 40,
            childW,
            estimateCardHeight({ width: childW, parts: [part] }),
            allForPlacement,
            undefined,
            measuredHeightsRef.current
          );
          const child = createCard({
            kind: mode === 'stress_test' ? 'stress_test' : 'unfold',
            x: fx,
            y: fy,
            width: childW,
            title: item.title,
            summary: item.text,
            status: 'ready',
            parts: [part],
            unfoldMeta: {
              parentCardId: cardId,
              mode,
              itemKind: item.kind,
              ...(item.kind === 'question' ? { openQuestions: [item.text] } : {}),
            },
          });
          createdCards.push(child);
          allForPlacement.push(child);
          createdEdges.push({
            id: generateId('e'),
            from: cardId,
            to: child.id,
            kind: mode === 'stress_test' ? 'stress_test' : 'unfold',
            style: 'dashed',
          });
        });

        const entry = createHistoryEntry({
          op: mode === 'stress_test' ? 'stress_test' : 'unfold',
          targetIds: [cardId, ...createdCards.map(c => c.id)],
          createdIds: {
            cards: createdCards.map(c => c.id),
            edges: createdEdges.map(e => e.id),
          },
        });

        updateDoc(prev => {
          const next = cloneDoc(prev);
          next.cards.push(...createdCards);
          next.edges.push(...createdEdges);
          next.history.push(entry);
          return next;
        });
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
    [busyCards, toast, updateDoc]
  );

  const handleReverse = useCallback(
    async (cardId: string) => {
      const card = docRef.current.cards.find(c => c.id === cardId);
      if (!card || busyCards[cardId]) return;
      setBusyCards(prev => ({ ...prev, [cardId]: true }));
      try {
        const reversePreset =
          hostConfigRef.current.lensPresets.find(p => p.id === 'reverse') ||
          DEFAULT_LENS_PRESETS[0];
        const prompt = customLensPrompt(reversePreset.prompt, [
          {
            id: card.id,
            title: card.title,
            text: card.parts.map(p => p.text).join('\n'),
          },
        ]);
        const { promise } = requestLlm(prompt, 'smart');
        const raw = await promise;
        const parsed = parseLensResult(raw);

        const currentParent = docRef.current.cards.find(c => c.id === cardId);
        if (!currentParent) return;
        const part = createPart(parsed.body);
        const childW = 225;
        const [fx, fy] = findFreeSpot(
          currentParent.x + (currentParent.width || DEFAULT_CARD_WIDTH) + 60,
          currentParent.y,
          childW,
          estimateCardHeight({ width: childW, parts: [part] }),
          docRef.current.cards,
          undefined,
          measuredHeightsRef.current
        );
        const child = createCard({
          kind: 'lens',
          x: fx,
          y: fy,
          width: childW,
          title: parsed.title,
          summary: parsed.summary,
          status: 'ready',
          parts: [part],
          lensMeta: {
            presetId: 'reverse',
            prompt: reversePreset.prompt,
            sourceCardIds: [cardId],
          },
        });
        const edge: Edge = {
          id: generateId('e'),
          from: cardId,
          to: child.id,
          kind: 'lens',
          style: 'dashed',
          label: 'reverse',
        };
        const entry = createHistoryEntry({
          op: 'lens',
          targetIds: [cardId, child.id],
          createdIds: { cards: [child.id], edges: [edge.id] },
        });
        updateDoc(prev => {
          const next = cloneDoc(prev);
          next.cards.push(child);
          next.edges.push(edge);
          next.history.push(entry);
          return next;
        });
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
    [busyCards, toast, updateDoc]
  );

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
    const childW = 215;
    const [fx, fy] = findFreeSpot(
      card.x + (card.width || DEFAULT_CARD_WIDTH) + 40,
      card.y + partIndex * 40,
      childW,
      estimateCardHeight({ width: childW, parts: [newPart] }),
      docRef.current.cards,
      undefined,
      measuredHeightsRef.current
    );
    const fb = localFallbackAbstract([newPart]);
    const pulledCard = createCard({
      x: fx,
      y: fy,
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
      snapshot: {
        replacedCards: [originalSnap],
      },
    });

    updateDoc(prev => {
      const next = cloneDoc(prev);
      const target = next.cards.find(c => c.id === cardId);
      if (target) {
        if (rest) {
          target.parts[partIndex].text = rest;
        } else {
          target.parts.splice(partIndex, 1);
        }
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

  // Organize operations
  const handleOrganize = useCallback(
    async (mode: 'themes' | 'concrete' | 'cause' | 'suggest' | 'tidy' | 'undo') => {
      setOrgMenuOpen(false);
      const list = docRef.current.cards.slice(0, 40);

      if (mode === 'undo') {
        const reverted = applyUndoArrangement(docRef.current);
        if (!reverted) {
          toast('Nothing to undo.');
          return;
        }
        triggerGlide(reverted.cards.map(c => c.id));
        setAxis(null);
        setSuggestions([]);
        updateDoc(() => reverted);
        window.setTimeout(() => fitAll(reverted.cards), 30);
        toast('Arrangement undone.');
        return;
      }

      if (mode === 'tidy') {
        if (list.length === 0) return;
        const previousPositions = Object.fromEntries(
          docRef.current.cards.map(c => [c.id, { x: c.x, y: c.y }])
        );
        const positions = computeTidyLayout(docRef.current.cards, measuredHeightsRef.current);
        const entry = createHistoryEntry({
          op: 'layout',
          targetIds: docRef.current.cards.map(c => c.id),
          snapshot: { previousPositions },
        });
        triggerGlide(docRef.current.cards.map(c => c.id));
        updateDoc(prev => {
          const next = cloneDoc(prev);
          for (const c of next.cards) {
            const p = positions.get(c.id);
            if (p) {
              c.x = p.x;
              c.y = p.y;
            }
          }
          next.history.push(entry);
          return next;
        });
        toast('Overlaps resolved. Undo arrangement reverts it.');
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
        if (mode === 'themes' || mode === 'suggest') {
          const prompt = themeClusterPrompt(cardBriefs);
          const { promise } = requestLlm(prompt, 'fast');
          const raw = await promise;
          const parsed = parseThemeClustersResult(raw, validIds);

          if (mode === 'suggest') {
            setSuggestions(
              parsed.suggestions.map(s => ({
                id: generateId('sug'),
                fromId: s.cardIds[0],
                toId: s.cardIds[1],
                reason: s.reason,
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
          const positions = computeThemeLayout(
            parsed.clusters,
            docRef.current.cards,
            measuredHeightsRef.current
          );
          const newGroups: Group[] = parsed.clusters.map(cl => ({
            id: generateId('g'),
            label: cl.label,
            kind: 'theme',
            overview: '',
            cardIds: cl.cardIds,
            source: null,
          }));
          const entry = createHistoryEntry({
            op: 'layout',
            targetIds: validIds,
            createdIds: { groups: newGroups.map(g => g.id) },
            snapshot: {
              previousPositions,
              replacedGroups: previousGroups,
            },
          });

          setAxis(null);
          setSuggestions([]);
          triggerGlide(docRef.current.cards.map(c => c.id));
          updateDoc(prev => {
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
            next.history.push(entry);
            return next;
          });
          window.setTimeout(() => fitAll(docRef.current.cards), 40);
          return;
        }

        const [lowLabel, highLabel] =
          mode === 'concrete' ? ['Abstract', 'Concrete'] : ['Cause', 'Effect'];
        const prompt = axisScorePrompt(cardBriefs, lowLabel, highLabel);
        const { promise } = requestLlm(prompt, 'fast');
        const raw = await promise;
        const parsed = parseAxisScoresResult(raw, validIds);
        const { positions, axis: nextAxis } = computeAxisLayout(
          parsed.scores,
          parsed.low,
          parsed.high,
          docRef.current.cards,
          measuredHeightsRef.current
        );
        const previousPositions = Object.fromEntries(
          docRef.current.cards.map(c => [c.id, { x: c.x, y: c.y }])
        );
        const previousGroups = structuredClone(docRef.current.groups);
        const entry = createHistoryEntry({
          op: 'layout',
          targetIds: validIds,
          snapshot: { previousPositions, replacedGroups: previousGroups },
        });

        setAxis(nextAxis);
        setSuggestions([]);
        triggerGlide(docRef.current.cards.map(c => c.id));
        updateDoc(prev => {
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
          next.history.push(entry);
          return next;
        });
        window.setTimeout(() => fitAll(docRef.current.cards), 40);
      } catch (err) {
        toast(formatLlmError(err));
      }
    },
    [fitAll, toast, triggerGlide, updateDoc]
  );

  // Pointer interactions: Pan, Zoom, Card Drag-to-Merge, Group Node Drag/Tap, Pinch Apart
  const pointersRef = useRef<Map<number, { x: number; y: number; cardId?: string }>>(new Map());
  const dragStateRef = useRef<{
    cardId: string;
    ox: number;
    oy: number;
    x0: number;
    y0: number;
    targetId: string | null;
  } | null>(null);
  const panStateRef = useRef<{ x: number; y: number } | null>(null);
  const groupDragRef = useRef<{
    groupId: string;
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
    for (const o of docRef.current.cards) {
      if (o.id === dragId) continue;
      const w = o.width || DEFAULT_CARD_WIDTH;
      const h = measuredHeightsRef.current.get(o.id) || 120;
      if (wx >= o.x && wx <= o.x + w && wy >= o.y && wy <= o.y + h) {
        return o.id;
      }
    }
    return null;
  };

  const zoomAt = useCallback((factor: number, sx: number, sy: number) => {
    setView(v => {
      const nextS = clamp(v.S * factor, 0.15, 4);
      const wx = (sx - v.PX) / v.S;
      const wy = (sy - v.PY) / v.S;
      return { S: nextS, PX: sx - wx * nextS, PY: sy - wy * nextS };
    });
  }, []);

  const handleCardPointerDown = useCallback((e: PointerEvent, card: Card) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('textarea,button,a,.ss')) return;
    setHintHidden(true);
    setOrgMenuOpen(false);
    setCfgOpen(false);

    zCounterRef.current += 1;
    setZIndices(prev => ({ ...prev, [card.id]: zCounterRef.current }));

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY, cardId: card.id });
    viewElRef.current?.setPointerCapture(e.pointerId);

    if (pointersRef.current.size === 2) {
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
    dragStateRef.current = {
      cardId: card.id,
      ox: wx - card.x,
      oy: wy - card.y,
      x0: card.x,
      y0: card.y,
      targetId: null,
    };
    setDraggingId(card.id);
    e.stopPropagation();
  }, []);

  const handleGroupPointerDown = useCallback((e: PointerEvent, group: Group) => {
    setHintHidden(true);
    setOrgMenuOpen(false);
    setCfgOpen(false);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    viewElRef.current?.setPointerCapture(e.pointerId);

    const [wx, wy] = screenToWorld(e.clientX, e.clientY);
    const idSet = new Set(group.cardIds);
    const origins = docRef.current.cards
      .filter(c => idSet.has(c.id))
      .map(c => ({ id: c.id, x: c.x, y: c.y }));
    groupDragRef.current = {
      groupId: group.id,
      wx,
      wy,
      sx: e.clientX,
      sy: e.clientY,
      moved: false,
      origins,
    };
    e.stopPropagation();
  }, []);

  const handleViewPointerDown = useCallback((e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('textarea,button,a,.ss,.card,.gn,.sug')) return;
    setHintHidden(true);
    setOrgMenuOpen(false);
    setCfgOpen(false);

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    viewElRef.current?.setPointerCapture(e.pointerId);

    if (pointersRef.current.size === 2) {
      panStateRef.current = null;
      const [p, q] = [...pointersRef.current.values()];
      pinchStateRef.current = {
        dist: Math.hypot(p.x - q.x, p.y - q.y),
        scale: viewRef.current.S,
        cardId: null,
      };
      return;
    }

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

      if (dragStateRef.current) {
        const d = dragStateRef.current;
        const [wx, wy] = screenToWorld(e.clientX, e.clientY);
        const nx = Math.round(wx - d.ox);
        const ny = Math.round(wy - d.oy);
        updateDoc(prev => {
          const next = cloneDoc(prev);
          const card = next.cards.find(c => c.id === d.cardId);
          if (card) {
            card.x = nx;
            card.y = ny;
          }
          return next;
        });
        const hit = findOverlappingTarget(d.cardId, wx, wy);
        d.targetId = hit;
        setDropTargetId(hit);
        return;
      }

      if (groupDragRef.current) {
        const gd = groupDragRef.current;
        const [wx, wy] = screenToWorld(e.clientX, e.clientY);
        if (Math.hypot(e.clientX - gd.sx, e.clientY - gd.sy) > 6) gd.moved = true;
        if (gd.moved) {
          const dx = wx - gd.wx;
          const dy = wy - gd.wy;
          updateDoc(prev => {
            const next = cloneDoc(prev);
            for (const o of gd.origins) {
              const c = next.cards.find(x => x.id === o.id);
              if (c) {
                c.x = Math.round(o.x + dx);
                c.y = Math.round(o.y + dy);
              }
            }
            return next;
          });
        }
        return;
      }

      if (panStateRef.current) {
        const ps = panStateRef.current;
        setView(v => ({ ...v, PX: e.clientX - ps.x, PY: e.clientY - ps.y }));
      }
    },
    [toast, updateDoc, zoomAt]
  );

  const handleViewPointerUp = useCallback((e: PointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStateRef.current = null;

    if (dragStateRef.current) {
      const d = dragStateRef.current;
      dragStateRef.current = null;
      setDraggingId(null);
      setDropTargetId(null);
      if (d.targetId) {
        setPendingMerge({ sourceId: d.cardId, targetId: d.targetId, origin: { x: d.x0, y: d.y0 } });
      }
    }

    if (groupDragRef.current) {
      const gd = groupDragRef.current;
      groupDragRef.current = null;
      if (!gd.moved) {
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

  // Test hook for Playwright harness (clean inspection/triggering without polluting .semcanvas)
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__SC__ = {
      getDoc: () => docRef.current,
      getView: () => viewRef.current,
      setView: (v: { S: number; PX: number; PY: number }) => setView(v),
      organize: (mode: 'themes' | 'concrete' | 'cause' | 'suggest' | 'tidy' | 'undo') =>
        handleOrganize(mode),
      originals: (cardId: string) => handleOriginals(cardId),
      think: (cardId: string, force?: boolean) => thinkCard(cardId, force),
      isGroupCollapsed: () => isGroupCollapsed(viewRef.current.S),
      getHostConfig: () => hostConfigRef.current,
    };
  }, [handleOrganize, handleOriginals, thinkCard]);

  const level = zoomLevel(view.S);
  const collapsed = isGroupCollapsed(view.S);
  const hiddenByGroupIds = useMemo(() => {
    const s = new Set<string>();
    if (collapsed) {
      for (const g of doc.groups) {
        for (const id of g.cardIds) s.add(id);
      }
    }
    return s;
  }, [collapsed, doc.groups]);

  const mergeSource = pendingMerge
    ? doc.cards.find(c => c.id === pendingMerge.sourceId) || null
    : null;
  const mergeTarget = pendingMerge
    ? doc.cards.find(c => c.id === pendingMerge.targetId) || null
    : null;

  return (
    <>
      <div
        id="view"
        ref={viewElRef}
        style={{
          backgroundSize: `${40 * view.S}px ${40 * view.S}px`,
          backgroundPosition: `${view.PX}px ${view.PY}px`,
        }}
        onWheel={e => handleWheel(e as unknown as WheelEvent)}
        onPointerDown={e => handleViewPointerDown(e as unknown as PointerEvent)}
        onPointerMove={e => handleViewPointerMove(e as unknown as PointerEvent)}
        onPointerUp={e => handleViewPointerUp(e as unknown as PointerEvent)}
        onPointerCancel={e => handleViewPointerUp(e as unknown as PointerEvent)}
      >
        <div
          id="world"
          style={{ transform: `translate(${view.PX}px, ${view.PY}px) scale(${view.S})` }}
        >
          <EdgesLayer
            cards={doc.cards}
            groups={doc.groups}
            edges={doc.edges}
            axis={axis}
            scale={view.S}
            hoveredCardId={hoveredCardId}
            measuredHeights={measuredHeightsRef.current}
          />

          {collapsed &&
            doc.groups.map(g => {
              const bbox = computeGroupBBox(g, doc.cards, measuredHeightsRef.current);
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
                  onPointerDown={e => handleGroupPointerDown(e as unknown as PointerEvent, g)}
                >
                  <b>{g.label}</b>
                  <small>
                    {bbox.members.length} {bbox.members.length === 1 ? 'note' : 'notes'}
                  </small>
                  {g.overview && <p>{g.overview}</p>}
                </div>
              );
            })}

          {doc.cards.map(card => (
            <CardView
              key={card.id}
              card={card}
              level={level}
              scale={view.S}
              zIndex={zIndices[card.id] || 1}
              isBusy={Boolean(busyCards[card.id])}
              isImageBusy={Boolean(imgBusyCards[card.id])}
              isDragging={draggingId === card.id}
              isDropTarget={
                dropTargetId === card.id ||
                pendingMerge?.sourceId === card.id ||
                pendingMerge?.targetId === card.id
              }
              isGliding={glidingIds.has(card.id)}
              isHiddenByGroup={hiddenByGroupIds.has(card.id)}
              isEditingSummary={editingSummaryId === card.id}
              activeMenu={cardMenus[card.id] || false}
              highlightedSentence={highlightedSents[card.id] ?? null}
              hasBackHistory={hasHistoryForCard(doc, card.id)}
              onMeasureHeight={(id, hVal) => measuredHeightsRef.current.set(id, hVal)}
              onHoverChange={setHoveredCardId}
              onCardPointerDown={handleCardPointerDown}
              onOpenSource={c => {
                if (c.source) postToHost({ type: 'open', src: c.source });
              }}
              onToggleSentence={(id, k) =>
                setHighlightedSents(prev => ({ ...prev, [id]: prev[id] === k ? null : k }))
              }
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
              onDelete={deleteCard}
              onToggleUnfoldMenu={id =>
                setCardMenus(prev => ({ ...prev, [id]: prev[id] ? false : 'unfold' }))
              }
              onSelectUnfoldMode={(id, mode, count) => {
                if (mode === 'parts' && !count) {
                  setCardMenus(prev => ({ ...prev, [id]: 'parts' }));
                  return;
                }
                void handleUnfold(id, mode, count);
              }}
              onReverse={id => void handleReverse(id)}
              onGenerateImage={id => void handleGenerateImage(id)}
              onBack={handleBack}
              onOriginals={handleOriginals}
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
          ))}

          {suggestions.map(sug => {
            const a = doc.cards.find(c => c.id === sug.fromId);
            const b = doc.cards.find(c => c.id === sug.toId);
            if (!a || !b) return null;
            const ah = measuredHeightsRef.current.get(a.id) || 120;
            const bh = measuredHeightsRef.current.get(b.id) || 120;
            const mx = (a.x + (a.width || DEFAULT_CARD_WIDTH) / 2 + b.x + (b.width || DEFAULT_CARD_WIDTH) / 2) / 2;
            const my = (a.y + ah / 2 + b.y + bh / 2) / 2;
            return (
              <div
                key={sug.id}
                class="sug"
                style={{
                  left: `${mx}px`,
                  top: `${my}px`,
                  transform: `translate(-50%, -50%) scale(${Math.min(1 / view.S, 2.5).toFixed(3)})`,
                }}
              >
                <span>{sug.reason}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSuggestions(prev => prev.filter(x => x.id !== sug.id));
                    setPendingMerge({ sourceId: sug.fromId, targetId: sug.toId, origin: null });
                  }}
                >
                  <Icon name="merge" /> Merge
                </button>
                <button
                  type="button"
                  class="dismiss"
                  aria-label="Dismiss suggestion"
                  onClick={() => setSuggestions(prev => prev.filter(x => x.id !== sug.id))}
                >
                  <Icon name="x" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {doc.cards.length === 0 && (
        <div id="empty">
          <h2>Semantic Canvas</h2>
          <p>
            Zoom out to see concepts, zoom in to read notes. Add a note, import a file or web page,
            or select text in any editor and run <b>Semantic Canvas: Add Selection to Canvas</b>.
          </p>
          <div class="eb">
            <button id="e1" type="button" onClick={addBlankNote}>
              + Note
            </button>
            <button id="e2" type="button" onClick={() => postToHost({ type: 'import' })}>
              Import…
            </button>
          </div>
        </div>
      )}

      <div id="bar">
        <button id="add" type="button" onClick={addBlankNote}>
          + Text
        </button>
        <button id="fit" type="button" onClick={() => fitAll()}>
          Fit
        </button>
        <button
          id="org"
          type="button"
          title="Organize"
          onClick={() => {
            setOrgMenuOpen(o => !o);
            setCfgOpen(false);
          }}
        >
          <Icon name="org" />
        </button>
        <button
          id="imb"
          type="button"
          title="Import file, URL, editor, or clipboard"
          onClick={() => postToHost({ type: 'import' })}
        >
          <Icon name="link" />
        </button>
        <button
          id="gear"
          type="button"
          title="Model settings"
          onClick={() => {
            setCfgOpen(o => !o);
            setOrgMenuOpen(false);
          }}
        >
          <Icon name="gear" />
          {!hostConfig.modelAvailable && '!'}
        </button>
        <div class="hint" id="hint" style={{ opacity: hintHidden ? 0 : 1 }}>
          Drag a card onto another to merge. Pinch a merged card apart to undo. Select text to pull
          it out.
        </div>
      </div>

      {orgMenuOpen && (
        <div id="orgm">
          <button type="button" data-o="themes" onClick={() => void handleOrganize('themes')}>
            <Icon name="themes" /> Group by theme
          </button>
          <button type="button" data-o="concrete" onClick={() => void handleOrganize('concrete')}>
            <Icon name="axis" /> Abstract ↔ Concrete
          </button>
          <button type="button" data-o="cause" onClick={() => void handleOrganize('cause')}>
            <Icon name="axis" /> Cause ↔ Effect
          </button>
          <button type="button" data-o="suggest" onClick={() => void handleOrganize('suggest')}>
            <Icon name="merge" /> Suggest merges
          </button>
          <button type="button" data-o="tidy" onClick={() => void handleOrganize('tidy')}>
            <Icon name="org" /> Resolve overlaps
          </button>
          {hasLayoutHistory(doc) && (
            <button type="button" data-o="undo" onClick={() => void handleOrganize('undo')}>
              <Icon name="back" /> Undo arrangement
            </button>
          )}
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
          <button id="pick" type="button" onClick={() => postToHost({ type: 'pickModel' })}>
            Select language model…
          </button>
        </div>
      )}

      {mergeSource && mergeTarget && (
        <MergeSheet
          source={mergeSource}
          target={mergeTarget}
          onConfirm={handleConfirmMerge}
          onCancel={handleCancelMerge}
        />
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

      <div id="toast" class={toastOn ? 'on' : undefined}>
        {toastMsg}
      </div>

      <div id="zb">
        <span>&minus;</span>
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
        <span>+</span>
        <span id="lv">{['Abstract: concepts', 'Summary: synthesis', 'Detail: full text'][level]}</span>
      </div>
    </>
  );
}

void h;
