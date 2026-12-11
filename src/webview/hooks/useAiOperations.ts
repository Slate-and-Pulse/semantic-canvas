import { RefObject } from 'preact';
import { Dispatch, StateUpdater, useCallback, useRef, useState } from 'preact/hooks';
import { computeCardContentHash } from '../../shared/hash';
import { applyUndoArrangement, createHistoryEntry } from '../../shared/history';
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
} from '../../shared/parsers';
import {
  abstractPrompt,
  accentClassifyPrompt,
  axisScorePrompt,
  bridgePrompt,
  cardThreadPrompt,
  continueDraftPrompt,
  contradictionScanPrompt,
  customLensPrompt,
  distillGroupPrompt,
  groupOverviewPrompt,
  mergePrompt,
  quadrantScorePrompt,
  spotlightPrompt,
  synthesizeMarkdownPrompt,
  themeClusterPrompt,
  thumbSvgPrompt,
  unfoldPrompt,
} from '../../shared/prompts';
import { HostConfigState } from '../../shared/protocol';
import {
  CanvasDocument,
  Card,
  CardLensView,
  Edge,
  Group,
  MergeIntent,
  UnfoldMode,
  cloneDoc,
  createCard,
  createPart,
  generateId,
  resolveLensPresetId,
} from '../../shared/schema';
import { fallbackGlyphSvg, sanitizeSvg, svgToDataUri } from '../../shared/svg';
import { postToHost, requestLlm, requestStructuredLlm } from '../bridge';
import { CameraState } from '../camera';
import {
  MergeSuggestion,
  PendingMerge,
  ToastAction,
  buildCanvasContextForCards,
  buildCardsSignature,
  formatLlmError,
  isMissingModelError,
  serializeForSynthesis,
} from '../canvasHelpers';
import { PendingContinuation, PendingPreview } from '../components/CardView';
import { SynthesisDestination, SynthesisFormat } from '../components/ExportSheet';
import { ThreadTurn } from '../components/ThreadDrawer';
import {
  AxisVisual,
  DEFAULT_CARD_WIDTH,
  QuadrantVisual,
  computeAxisLayout,
  computeGroupBBox,
  computeQuadrantLayout,
  computeSiblingColumnLayout,
  computeThemeLayout,
  computeTidyLayout,
  estimateCardHeight,
  findFreeSpot,
  getCardRect,
  isGroupCollapsed,
  zoomLevel,
} from '../layout';

export interface UseAiOperationsOptions {
  docRef: RefObject<CanvasDocument>;
  viewRef: RefObject<CameraState>;
  selectedIdsRef: RefObject<Set<string>>;
  hostConfigRef: RefObject<HostConfigState>;
  measuredHeightsRef: RefObject<Map<string, number>>;
  collapsedBranchHiddenIdsRef: RefObject<Set<string>>;
  collapsedBranchHiddenIds: Set<string>;
  spotlightQuery: string;
  threadAnchorIds: string[];
  threadTurns: ThreadTurn[];
  pendingMerge: PendingMerge | null;
  pendingContinuations: Record<string, PendingContinuation>;
  updateDoc: (
    updater: (prev: CanvasDocument) => CanvasDocument,
    opts?: { persist?: boolean }
  ) => void;
  toast: (message: string, action?: ToastAction) => void;
  triggerGlide: (ids: string[]) => void;
  fitAll: (targetCards?: Card[]) => void;
  setSelectedIds: Dispatch<StateUpdater<Set<string>>>;
  setSuggestions: Dispatch<StateUpdater<MergeSuggestion[]>>;
  setAxis: Dispatch<StateUpdater<AxisVisual | null>>;
  setQuadrant: Dispatch<StateUpdater<QuadrantVisual | null>>;
  setActiveAccentCriterion: Dispatch<StateUpdater<string | null>>;
  setArrangeDirty: Dispatch<StateUpdater<boolean>>;
  setOrgMenuOpen: Dispatch<StateUpdater<boolean>>;
  setSpotlightMode: Dispatch<StateUpdater<'local' | 'semantic'>>;
  setSemanticMatches: Dispatch<StateUpdater<Map<string, string>>>;
  setExportSheetOpen: Dispatch<StateUpdater<boolean>>;
  setActiveLensIdx: Dispatch<StateUpdater<Record<string, number>>>;
  setSelLensOpen: Dispatch<StateUpdater<boolean>>;
  setCardMenus: Dispatch<StateUpdater<Record<string, false | 'unfold' | 'parts' | 'lens' | 'more'>>>;
  setPendingPreviews: Dispatch<StateUpdater<Record<string, PendingPreview>>>;
  setPendingContinuations: Dispatch<StateUpdater<Record<string, PendingContinuation>>>;
  setRecentSpawnIds: Dispatch<StateUpdater<string[]>>;
  setThreadAnchorIds: Dispatch<StateUpdater<string[]>>;
  setThreadWholeCanvas: Dispatch<StateUpdater<boolean>>;
  setThreadTurns: Dispatch<StateUpdater<ThreadTurn[]>>;
  setPendingMerge: Dispatch<StateUpdater<PendingMerge | null>>;
}

export function useAiOperations(opts: UseAiOperationsOptions) {
  const {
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
  } = opts;

  const [busyCards, setBusyCards] = useState<Record<string, boolean>>({});
  const [imgBusyCards, setImgBusyCards] = useState<Record<string, boolean>>({});
  const [exportBusy, setExportBusy] = useState(false);
  const [spotlightBusy, setSpotlightBusy] = useState(false);
  const [distillingGroupId, setDistillingGroupId] = useState<string | null>(null);
  const [threadBusy, setThreadBusy] = useState(false);

  const revMapRef = useRef<Map<string, number>>(new Map());
  const groupOverviewBusyRef = useRef<Set<string>>(new Set());
  const sessionAttrCacheRef = useRef<Map<string, ParsedQuadrantScores | ParsedAccentClassify>>(
    new Map()
  );

  /* ---------------- Core LLM Reasoning ---------------- */
  const reportLlmError = useCallback(
    (err: unknown) => {
      const kind = hostConfigRef.current?.hostKind;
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
    [hostConfigRef, toast]
  );

  const thinkCard = useCallback(
    async (cardId: string, force = false) => {
      const curDoc = docRef.current;
      if (!curDoc) return;
      const card = curDoc.cards.find(c => c.id === cardId);
      if (!card) return;
      if (card.summaryPinned && !force) return;
      const joinedProse = card.parts.map(p => p.text).join('').trim();
      if (!joinedProse) return;

      const contentHash = computeCardContentHash(card, curDoc.goal);
      if (
        !force &&
        card.sourceHash === contentHash &&
        card.status === 'ready' &&
        card.title &&
        card.summary
      ) {
        return;
      }

      const rev = (revMapRef.current.get(cardId) || 0) + 1;
      revMapRef.current.set(cardId, rev);
      setBusyCards(prev => ({ ...prev, [cardId]: true }));

      try {
        const isMulti = card.parts.length > 1;
        const intent: MergeIntent = card.mergeMeta?.intent || 'synthesize';
        const ctx = buildCanvasContextForCards(curDoc, [cardId], isMulti ? 2400 : 1200);
        const prompt = isMulti
          ? mergePrompt(card.parts, intent, card.mergeMeta?.steer, ctx)
          : abstractPrompt(card.parts[0] || createPart(''), ctx);

        if (isMulti) {
          const parsed = await requestStructuredLlm({
            prompt,
            tier: 'smart',
            label: `Merge: ${card.title || 'notes'}`,
            schemaHint:
              '{"title":"...","summary":"...","themes":[],"agreements":[],"divergences":[],"unresolved":[],"attributions":[]}',
            parse: raw => parseMergeResult(raw, card.parts.map(p => p.id)),
          });
          if (revMapRef.current.get(cardId) !== rev) return;
          if (!docRef.current?.cards.some(c => c.id === cardId)) return;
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
          if (!docRef.current?.cards.some(c => c.id === cardId)) return;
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
        reportLlmError(err);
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
    [docRef, toast, updateDoc]
  );

  // Lazy abstraction of visible imported cards & collapsed group overviews
  const lazyScan = useCallback(() => {
    const cfg = hostConfigRef.current;
    const curDoc = docRef.current;
    const v = viewRef.current;
    if (!cfg?.modelAvailable || !curDoc || !v) return;
    const L = zoomLevel(v.S);

    if (isGroupCollapsed(v.S)) {
      for (const g of curDoc.groups) {
        if (g.overview || groupOverviewBusyRef.current.has(g.id)) continue;
        const memberSet = new Set(g.cardIds);
        const members = curDoc.cards.filter(c => memberSet.has(c.id));
        if (members.length === 0) continue;
        groupOverviewBusyRef.current.add(g.id);
        const prompt = groupOverviewPrompt(
          g.label,
          members.map(m => ({ id: m.id, title: m.title, summary: m.summary })),
          buildCanvasContextForCards(curDoc)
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

    for (const c of curDoc.cards) {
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
  }, [collapsedBranchHiddenIds, docRef, hostConfigRef, thinkCard, updateDoc, viewRef]);

  /* ---------------- Synthesize to Markdown ---------------- */
  const handleSynthesizeToMarkdown = useCallback(
    async (
      format: SynthesisFormat,
      useSelection: boolean,
      customInstructions: string,
      destination: SynthesisDestination
    ) => {
      const curDoc = docRef.current;
      if (!curDoc) return;
      setExportBusy(true);
      try {
        const sel = selectedIdsRef.current;
        const subset = useSelection && sel && sel.size >= 2 ? sel : undefined;
        const serialized = serializeForSynthesis(curDoc, subset);
        const prompt = synthesizeMarkdownPrompt(
          format,
          serialized,
          customInstructions,
          buildCanvasContextForCards(curDoc)
        );
        const { promise } = requestLlm(prompt, 'smart');
        const raw = await promise;
        const md = unwrapMarkdown(raw);
        const isWeb = hostConfigRef.current?.hostKind === 'web';
        if (destination === 'file') {
          const slug = format.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          postToHost({ type: 'saveMarkdown', content: md, suggestedName: `${slug}.md` });
          toast(
            isWeb
              ? 'Downloading synthesized Markdown file…'
              : 'Choose where to save your synthesized Markdown file.'
          );
        } else {
          postToHost({ type: 'openMarkdown', content: md });
          toast(
            isWeb
              ? 'Synthesized Markdown ready to preview.'
              : 'Opened synthesized Markdown in a new editor tab.'
          );
        }
        setExportSheetOpen(false);
      } catch (err) {
        reportLlmError(err);
      } finally {
        setExportBusy(false);
      }
    },
    [docRef, selectedIdsRef, setExportSheetOpen, toast]
  );

  /* ---------------- Bridge, Distill Group, Spotlight, Contradiction Scan ---------------- */
  const handleBridgeCards = useCallback(
    async (fromId: string, toId: string) => {
      const curDoc = docRef.current;
      if (!curDoc) return;
      const fromCard = curDoc.cards.find(c => c.id === fromId);
      const toCard = curDoc.cards.find(c => c.id === toId);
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
          buildCanvasContextForCards(curDoc, [fromId, toId])
        );
        const parsed = await requestStructuredLlm({
          prompt,
          tier: 'smart',
          label: 'Bridge cards',
          schemaHint: '{"title":"...","summary":"...","body":"...","relation":"..."}',
          parse: parseBridgeResult,
        });

        const latestDoc = docRef.current;
        if (!latestDoc) return;
        const curFrom = latestDoc.cards.find(c => c.id === fromId);
        const curTo = latestDoc.cards.find(c => c.id === toId);
        if (!curFrom || !curTo) return;

        const heights = measuredHeightsRef.current || undefined;
        const rA = getCardRect(curFrom, heights);
        const rB = getCardRect(curTo, heights);
        const bridgeW = 360;
        const part = createPart(parsed.body);
        const estH = estimateCardHeight({ width: bridgeW, parts: [part] });
        const midX = (rA.x + rA.w / 2 + rB.x + rB.w / 2) / 2 - bridgeW / 2;
        const midY = (rA.y + rA.h / 2 + rB.y + rB.h / 2) / 2 - estH / 2;
        const [fx, fy] = findFreeSpot(midX, midY, bridgeW, estH, latestDoc.cards, undefined, heights);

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
        reportLlmError(err);
      }
    },
    [docRef, measuredHeightsRef, setRecentSpawnIds, setSelectedIds, toast, updateDoc]
  );

  const handleDistillGroup = useCallback(
    async (groupId: string) => {
      const curDoc = docRef.current;
      if (!curDoc) return;
      const group = curDoc.groups.find(g => g.id === groupId);
      if (!group || distillingGroupId) return;
      const memberSet = new Set(group.cardIds);
      const members = curDoc.cards.filter(c => memberSet.has(c.id));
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
          buildCanvasContextForCards(curDoc, members.map(m => m.id))
        );
        const parsed = await requestStructuredLlm({
          prompt,
          tier: 'smart',
          label: `Distill: ${group.label}`,
          schemaHint: '{"title":"...","summary":"...","themes":[],"unresolved":[],"attributions":[]}',
          parse: raw => parseDistillGroupResult(raw, validPartIds),
        });

        const latestDoc = docRef.current;
        if (!latestDoc) return;
        const curGroup = latestDoc.groups.find(g => g.id === groupId);
        if (!curGroup) return;
        const curMemberSet = new Set(curGroup.cardIds);
        const curMembers = latestDoc.cards.filter(c => curMemberSet.has(c.id));
        const bbox = computeGroupBBox(curGroup, latestDoc.cards, measuredHeightsRef.current || undefined);
        const cx = bbox
          ? Math.round((bbox.x0 + bbox.x1) / 2 - DEFAULT_CARD_WIDTH / 2)
          : curMembers[0]?.x || 0;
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

        const replacedEdges = latestDoc.edges.filter(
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
        reportLlmError(err);
      } finally {
        setDistillingGroupId(null);
      }
    },
    [distillingGroupId, docRef, measuredHeightsRef, toast, updateDoc]
  );

  const handleRunSemanticSpotlight = useCallback(async () => {
    const q = spotlightQuery.trim();
    const curDoc = docRef.current;
    if (!q || !curDoc) return;
    const list = curDoc.cards.slice(0, 40);
    if (list.length === 0) return;

    setSpotlightBusy(true);
    try {
      const prompt = spotlightPrompt(
        q,
        list.map(c => ({ id: c.id, title: c.title, summary: c.summary })),
        buildCanvasContextForCards(curDoc)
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
      reportLlmError(err);
    } finally {
      setSpotlightBusy(false);
    }
  }, [docRef, setSemanticMatches, setSpotlightMode, spotlightQuery, toast]);

  const handleContradictionScan = useCallback(async () => {
    setOrgMenuOpen(false);
    const curDoc = docRef.current;
    if (!curDoc) return;
    const hidden = collapsedBranchHiddenIdsRef.current || new Set<string>();
    const list = curDoc.cards.filter(c => !hidden.has(c.id)).slice(0, 40);
    if (list.length < 2) {
      toast('Add at least two cards to scan for contradictions.');
      return;
    }
    toast('Scanning for contradictions…');
    try {
      const prompt = contradictionScanPrompt(
        list.map(c => ({ id: c.id, title: c.title, summary: c.summary })),
        buildCanvasContextForCards(curDoc)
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
      reportLlmError(err);
    }
  }, [collapsedBranchHiddenIdsRef, docRef, setOrgMenuOpen, setSuggestions, toast]);

  /* ---------------- In-Place Optical Lens Carousel (Single & Multi-Card) ---------------- */
  const applyLensToCards = useCallback(
    async (
      cardIds: string[],
      presetId: string | null,
      label: string,
      promptText: string,
      opts?: { writingSample?: string; persistedPrompt?: string }
    ) => {
      setSelLensOpen(false);
      setCardMenus(prev => {
        const next = { ...prev };
        for (const id of cardIds) next[id] = false;
        return next;
      });

      const persistedPrompt =
        opts?.persistedPrompt !== undefined ? opts.persistedPrompt : promptText;

      const runOne = async (cardId: string) => {
        const curDoc = docRef.current;
        if (!curDoc) return;
        const card = curDoc.cards.find(c => c.id === cardId);
        if (!card) return;
        const resolvedPreset = resolveLensPresetId(presetId);
        const lensHash = computeCardContentHash(
          card,
          curDoc.goal,
          `${promptText}|${opts?.writingSample || ''}`
        );
        const cachedIdx = (card.lenses || []).findIndex(
          l =>
            ((resolvedPreset && resolveLensPresetId(l.presetId) === resolvedPreset) ||
              (!presetId && l.prompt === persistedPrompt)) &&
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
            buildCanvasContextForCards(curDoc, [cardId], 2000),
            opts?.writingSample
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
                (!presetId && l.prompt === persistedPrompt)
            );
            const viewObj: CardLensView = {
              id: existingIdx >= 0 ? lenses[existingIdx].id : generateId('ln'),
              presetId,
              label,
              prompt: persistedPrompt,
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
          reportLlmError(err);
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
    [docRef, setActiveLensIdx, setCardMenus, setSelLensOpen, toast, updateDoc]
  );

  const handleDetachLens = useCallback(
    (cardId: string, lensIndex: number) => {
      const curDoc = docRef.current;
      if (!curDoc) return;
      const card = curDoc.cards.find(c => c.id === cardId);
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
        curDoc.cards,
        measuredHeightsRef.current || undefined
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
    [docRef, measuredHeightsRef, setRecentSpawnIds, toast, updateDoc]
  );

  /* ---------------- Preview-and-Pick Unfold & Stress-Test ---------------- */
  const handleStartUnfold = useCallback(
    async (cardId: string, modeArg: UnfoldMode, count = 3) => {
      const curDoc = docRef.current;
      if (!curDoc) return;
      const card = curDoc.cards.find(c => c.id === cardId);
      if (!card || busyCards[cardId]) return;
      setCardMenus(prev => ({ ...prev, [cardId]: false }));
      setBusyCards(prev => ({ ...prev, [cardId]: true }));

      try {
        const prompt = unfoldPrompt(
          card.parts,
          modeArg,
          count,
          buildCanvasContextForCards(curDoc, [cardId])
        );
        const items = await requestStructuredLlm({
          prompt,
          tier: 'smart',
          label: modeArg === 'stress_test' ? 'Stress-Test' : `Unfold (${modeArg})`,
          schemaHint: '[{"title":"...","kind":"claim","text":"..."}]',
          parse: raw => parseUnfoldResult(raw, modeArg === 'parts' ? count : 6),
        });
        if (!docRef.current?.cards.some(c => c.id === cardId)) return;
        setPendingPreviews(prev => ({ ...prev, [cardId]: { mode: modeArg, items } }));
      } catch (err) {
        reportLlmError(err);
      } finally {
        setBusyCards(prev => {
          const copy = { ...prev };
          delete copy[cardId];
          return copy;
        });
      }
    },
    [busyCards, docRef, setCardMenus, setPendingPreviews, toast]
  );

  const handlePlacePreviewItems = useCallback(
    (cardId: string, modeArg: UnfoldMode, selectedItems: ParsedUnfoldItem[]) => {
      setPendingPreviews(prev => {
        const copy = { ...prev };
        delete copy[cardId];
        return copy;
      });
      const curDoc = docRef.current;
      if (!curDoc) return;
      const parent = curDoc.cards.find(c => c.id === cardId);
      if (!parent || selectedItems.length === 0) return;

      const childW = 360;
      const partsPerChild = selectedItems.map(it => createPart(it.text));
      const estHeights = partsPerChild.map(p => estimateCardHeight({ width: childW, parts: [p] }));
      const positions = computeSiblingColumnLayout(
        parent,
        estHeights,
        childW,
        curDoc.cards,
        measuredHeightsRef.current || undefined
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
    [docRef, measuredHeightsRef, setPendingPreviews, setRecentSpawnIds, updateDoc]
  );

  /* ---------------- Continue Draft & Ask / Debate Thread ---------------- */
  const handleContinueDraft = useCallback(
    async (cardId: string) => {
      const curDoc = docRef.current;
      if (!curDoc) return;
      const card = curDoc.cards.find(c => c.id === cardId);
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
          buildCanvasContextForCards(curDoc, [cardId])
        );
        const { promise } = requestLlm(prompt, 'smart');
        const raw = await promise;
        const parsed = parseContinueDraftResult(raw);
        if (!docRef.current?.cards.some(c => c.id === cardId)) return;
        setPendingContinuations(prev => ({ ...prev, [cardId]: parsed }));
      } catch (err) {
        reportLlmError(err);
      } finally {
        setBusyCards(prev => {
          const copy = { ...prev };
          delete copy[cardId];
          return copy;
        });
      }
    },
    [busyCards, docRef, setCardMenus, setPendingContinuations, toast]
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
    [pendingContinuations, setPendingContinuations, thinkCard, toast, updateDoc]
  );

  const handleOpenThread = useCallback(
    (cardIds: string[], wholeCanvas = false) => {
      const curDoc = docRef.current;
      if (!curDoc) return;
      const valid = cardIds.filter(id => curDoc.cards.some(c => c.id === id));
      if (valid.length === 0) return;
      setSelLensOpen(false);
      setCardMenus({});
      setThreadWholeCanvas(wholeCanvas);
      setThreadAnchorIds(prev => {
        const same = prev.length === valid.length && prev.every((id, i) => id === valid[i]);
        if (!same) setThreadTurns([]);
        return valid;
      });
    },
    [docRef, setCardMenus, setSelLensOpen, setThreadAnchorIds, setThreadTurns, setThreadWholeCanvas]
  );

  const handleOpenToolbarThread = useCallback(() => {
    const curDoc = docRef.current;
    if (!curDoc || curDoc.cards.length === 0) {
      toast('Add at least one card first.');
      return;
    }
    const sel = selectedIdsRef.current;
    if (sel && sel.size > 0) {
      handleOpenThread([...sel], false);
    } else {
      handleOpenThread(curDoc.cards.slice(0, 12).map(c => c.id), true);
    }
  }, [docRef, handleOpenThread, selectedIdsRef, toast]);

  const handleSendThreadMessage = useCallback(
    async (message: string) => {
      const clean = message.trim();
      const curDoc = docRef.current;
      if (!clean || threadBusy || threadAnchorIds.length === 0 || !curDoc) return;
      const anchors = threadAnchorIds
        .map(id => curDoc.cards.find(c => c.id === id))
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
          buildCanvasContextForCards(curDoc, anchors.map(a => a.id))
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
        reportLlmError(err);
      } finally {
        setThreadBusy(false);
      }
    },
    [docRef, setThreadTurns, threadAnchorIds, threadBusy, threadTurns, toast]
  );

  const handleSpawnCardFromThread = useCallback(
    (turn: ThreadTurn) => {
      const curDoc = docRef.current;
      if (!curDoc) return;
      const anchor = curDoc.cards.find(c => c.id === threadAnchorIds[0]);
      if (!anchor) return;
      const part = createPart(turn.text, anchor.source);
      const childW = 380;
      const estH = Math.max(185, estimateCardHeight({ width: childW, parts: [part] }));
      const [pos] = computeSiblingColumnLayout(
        anchor,
        [estH],
        childW,
        curDoc.cards,
        measuredHeightsRef.current || undefined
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
        .filter(id => curDoc.cards.some(c => c.id === id))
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
    [docRef, measuredHeightsRef, setRecentSpawnIds, threadAnchorIds, toast, updateDoc]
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

  /* ---------------- Merge & Visual Thumbnail ---------------- */
  const performMerge = useCallback(
    (sourceId: string, targetId: string, intent: MergeIntent, steer: string) => {
      const curDoc = docRef.current;
      if (!curDoc) return;
      const source = curDoc.cards.find(c => c.id === sourceId);
      const target = curDoc.cards.find(c => c.id === targetId);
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

      const replacedEdges = curDoc.edges.filter(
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
    [docRef, setSelectedIds, thinkCard, updateDoc]
  );

  const handleConfirmMerge = useCallback(
    (intent: MergeIntent, steer: string) => {
      if (!pendingMerge) return;
      const { sourceId, targetId } = pendingMerge;
      setPendingMerge(null);
      performMerge(sourceId, targetId, intent, steer);
    },
    [pendingMerge, performMerge, setPendingMerge]
  );

  const handleGenerateImage = useCallback(
    async (cardId: string) => {
      const curDoc = docRef.current;
      if (!curDoc) return;
      const card = curDoc.cards.find(c => c.id === cardId);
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
        reportLlmError(err);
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
    [docRef, imgBusyCards, toast, updateDoc]
  );

  /* ---------------- Organize & Arrange Layouts ---------------- */
  const handleOrganize = useCallback(
    async (
      op: 'themes' | 'concrete' | 'horizon' | 'cause' | 'custom_axis' | 'suggest' | 'tidy' | 'undo',
      isPreviewOnly = false,
      customLabels?: { low: string; high: string }
    ) => {
      setOrgMenuOpen(false);
      const curDoc = docRef.current;
      if (!curDoc) return;
      const visibleCards = curDoc.cards.filter(c => !collapsedBranchHiddenIds.has(c.id));
      const list = visibleCards.slice(0, 40);

      if (op === 'undo') {
        const reverted = applyUndoArrangement(curDoc);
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
          curDoc.cards.map(c => [c.id, { x: c.x, y: c.y }])
        );
        const positions = computeTidyLayout(list, measuredHeightsRef.current || undefined);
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
          const prompt = themeClusterPrompt(cardBriefs, buildCanvasContextForCards(curDoc));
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

          const latestDoc = docRef.current;
          if (!latestDoc) return;
          const previousPositions = Object.fromEntries(
            latestDoc.cards.map(c => [c.id, { x: c.x, y: c.y }])
          );
          const previousGroups = structuredClone(latestDoc.groups);
          const positions = computeThemeLayout(
            parsed.clusters,
            list,
            measuredHeightsRef.current || undefined
          );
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
          window.setTimeout(() => fitAll(docRef.current?.cards), 40);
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
          buildCanvasContextForCards(curDoc)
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
          measuredHeightsRef.current || undefined
        );
        const latestDoc = docRef.current;
        if (!latestDoc) return;
        const previousPositions = Object.fromEntries(
          latestDoc.cards.map(c => [c.id, { x: c.x, y: c.y }])
        );
        const previousGroups = structuredClone(latestDoc.groups);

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
        window.setTimeout(() => fitAll(docRef.current?.cards), 40);
      } catch (err) {
        reportLlmError(err);
      }
    },
    [
      collapsedBranchHiddenIds,
      docRef,
      fitAll,
      measuredHeightsRef,
      setActiveAccentCriterion,
      setArrangeDirty,
      setAxis,
      setOrgMenuOpen,
      setQuadrant,
      setSuggestions,
      toast,
      triggerGlide,
      updateDoc,
    ]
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
      const curDoc = docRef.current;
      if (!curDoc) return;
      const visibleCards = curDoc.cards.filter(c => !collapsedBranchHiddenIds.has(c.id));
      const list = visibleCards.slice(0, 40);
      if (list.length < 2) {
        toast('Add at least two cards first.');
        return;
      }

      const cardBriefs = list.map(c => ({ id: c.id, title: c.title, summary: c.summary }));
      const validIds = list.map(c => c.id);
      const goalKey = (curDoc.goal || '').trim().toLowerCase();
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
            buildCanvasContextForCards(curDoc)
          );
          parsed = await requestStructuredLlm({
            prompt,
            tier: 'fast',
            label: `2D Quadrant: ${xHigh} × ${yHigh}`,
            schemaHint:
              '{"xLow":"...","xHigh":"...","yLow":"...","yHigh":"...","scores":[{"cardId":"c_1","x":0.5,"y":0.5}]}',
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
          measuredHeightsRef.current || undefined
        );
        const latestDoc = docRef.current;
        if (!latestDoc) return;
        const scoreById = new Map(parsed.scores.map(s => [s.cardId, s]));
        const previousPositions = Object.fromEntries(
          latestDoc.cards.map(c => [c.id, { x: c.x, y: c.y }])
        );
        const previousGroups = structuredClone(latestDoc.groups);
        const previousAttributes = Object.fromEntries(
          latestDoc.cards.map(c => [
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
        window.setTimeout(() => fitAll(docRef.current?.cards), 40);
      } catch (err) {
        reportLlmError(err);
      }
    },
    [
      collapsedBranchHiddenIds,
      docRef,
      fitAll,
      measuredHeightsRef,
      setArrangeDirty,
      setAxis,
      setOrgMenuOpen,
      setQuadrant,
      setSuggestions,
      toast,
      triggerGlide,
      updateDoc,
    ]
  );

  const handleArrangeAccents = useCallback(
    async (criterion: string, isPreviewOnly = false) => {
      const cleanCrit = criterion.trim();
      const curDoc = docRef.current;
      if (!cleanCrit || !curDoc) return;
      const visibleCards = curDoc.cards.filter(c => !collapsedBranchHiddenIds.has(c.id));
      const list = visibleCards.slice(0, 40);
      if (list.length === 0) {
        toast('Add cards first to color-code them.');
        return;
      }

      const cardBriefs = list.map(c => ({ id: c.id, title: c.title, summary: c.summary }));
      const validIds = list.map(c => c.id);
      const goalKey = (curDoc.goal || '').trim().toLowerCase();
      const cacheKey = `accent:${cleanCrit.toLowerCase()}:${goalKey}:${buildCardsSignature(cardBriefs)}`;

      try {
        let parsed = sessionAttrCacheRef.current.get(cacheKey) as ParsedAccentClassify | undefined;
        if (!parsed) {
          toast(`Coloring cards by ${cleanCrit}…`);
          const prompt = accentClassifyPrompt(
            cardBriefs,
            cleanCrit,
            buildCanvasContextForCards(curDoc)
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

        const latestDoc = docRef.current;
        if (!latestDoc) return;
        const itemById = new Map(parsed.items.map(i => [i.cardId, i]));
        const previousPositions = Object.fromEntries(
          latestDoc.cards.map(c => [c.id, { x: c.x, y: c.y }])
        );
        const previousAttributes = Object.fromEntries(
          latestDoc.cards.map(c => [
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
        reportLlmError(err);
      }
    },
    [collapsedBranchHiddenIds, docRef, setActiveAccentCriterion, setArrangeDirty, toast, updateDoc]
  );

  const handleClearAccents = useCallback(
    (isPreviewOnly = false) => {
      const curDoc = docRef.current;
      if (!curDoc) return;
      const previousPositions = Object.fromEntries(
        curDoc.cards.map(c => [c.id, { x: c.x, y: c.y }])
      );
      const previousAttributes = Object.fromEntries(
        curDoc.cards.map(c => [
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
    [docRef, setActiveAccentCriterion, setArrangeDirty, toast, updateDoc]
  );

  return {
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
    performMerge,
    handleConfirmMerge,
    handleGenerateImage,
    handleOrganize,
    handleArrangeQuadrant,
    handleArrangeAccents,
    handleClearAccents,
  };
}
