import { Dispatch, StateUpdater, useEffect, useRef, useState } from 'preact/hooks';
import { RefObject } from 'preact';
import { localFallbackAbstract } from '../../shared/parsers';
import {
  CanvasDocument,
  Card,
  CardSource,
  cloneDoc,
  createCard,
  createPart,
} from '../../shared/schema';
import { postToHost } from '../bridge';
import { CameraController, CameraState } from '../camera';
import { CanvasMode, PendingImport, PendingMerge } from '../canvasHelpers';
import { PendingPreview } from '../components/CardView';
import { parseDocumentIntoSections } from '../importParser';
import { DEFAULT_CARD_WIDTH, findFreeSpot, getCardRect } from '../layout';
import { NavDirection, findDirectionalNeighbor } from '../spatialNav';

export interface UseKeyboardShortcutsOptions {
  docRef: RefObject<CanvasDocument>;
  modeRef: RefObject<CanvasMode>;
  readOnly?: boolean;
  selectedIdsRef: RefObject<Set<string>>;
  viewRef: RefObject<CameraState>;
  cameraRef: RefObject<CameraController | null>;
  measuredHeightsRef: RefObject<Map<string, number>>;
  collapsedBranchHiddenIds: Set<string>;
  // Modal/popover open states for Esc cascade & paste guards
  paletteOpen: boolean;
  aboutOpen: boolean;
  visualGuideOpen: boolean;
  demoSheetOpen: boolean;
  importSourceOpen: boolean;
  helpOpen: boolean;
  goalOpen: boolean;
  customAxisOpen: boolean;
  quadrantSheetOpen: boolean;
  spotlightOpen: boolean;
  readerCardId: string | null;
  threadAnchorCount: number;
  clearConfirmOpen: boolean;
  exportSheetOpen: boolean;
  pendingImport: PendingImport | null;
  pendingMerge: PendingMerge | null;
  pendingPreviews: Record<string, PendingPreview>;
  selLensOpen: boolean;
  arrangeExitPromptOpen: boolean;
  // Setters
  setPaletteOpen: Dispatch<StateUpdater<boolean>>;
  setAboutOpen: Dispatch<StateUpdater<boolean>>;
  setVisualGuideOpen: Dispatch<StateUpdater<boolean>>;
  setDemoSheetOpen: Dispatch<StateUpdater<boolean>>;
  setImportSourceOpen: Dispatch<StateUpdater<boolean>>;
  setHelpOpen: Dispatch<StateUpdater<boolean>>;
  setGoalOpen: Dispatch<StateUpdater<boolean>>;
  setCustomAxisOpen: Dispatch<StateUpdater<boolean>>;
  setQuadrantSheetOpen: Dispatch<StateUpdater<boolean>>;
  setSpotlightOpen: Dispatch<StateUpdater<boolean>>;
  setSpotlightQuery: Dispatch<StateUpdater<string>>;
  setSpotlightMode: Dispatch<StateUpdater<'local' | 'semantic'>>;
  setSemanticMatches: Dispatch<StateUpdater<Map<string, string>>>;
  setReaderCardId: Dispatch<StateUpdater<string | null>>;
  setThreadAnchorIds: Dispatch<StateUpdater<string[]>>;
  setThreadWholeCanvas: Dispatch<StateUpdater<boolean>>;
  setClearConfirmOpen: Dispatch<StateUpdater<boolean>>;
  setExportSheetOpen: Dispatch<StateUpdater<boolean>>;
  setPendingImport: Dispatch<StateUpdater<PendingImport | null>>;
  setPendingMerge: Dispatch<StateUpdater<PendingMerge | null>>;
  setPendingPreviews: Dispatch<StateUpdater<Record<string, PendingPreview>>>;
  setSelLensOpen: Dispatch<StateUpdater<boolean>>;
  setArrangeExitPromptOpen: Dispatch<StateUpdater<boolean>>;
  setOrgMenuOpen: Dispatch<StateUpdater<boolean>>;
  setMoreMenuOpen: Dispatch<StateUpdater<boolean>>;
  setCardMenus: Dispatch<StateUpdater<Record<string, false | 'unfold' | 'parts' | 'lens' | 'more'>>>;
  setSelectedIds: Dispatch<StateUpdater<Set<string>>>;
  setMinimapOpen: Dispatch<StateUpdater<boolean>>;
  setActiveLensIdx: Dispatch<StateUpdater<Record<string, number>>>;
  // Actions
  setView: (nextOrUpdater: CameraState | ((prev: CameraState) => CameraState)) => void;
  zoomAt: (factor: number, sx: number, sy: number) => void;
  updateDoc: (
    updater: (prev: CanvasDocument) => CanvasDocument,
    opts?: { persist?: boolean }
  ) => void;
  toast: (message: string) => void;
  handleSaveCanvas: () => void;
  handleDuplicateCards: (ids: string[]) => void;
  requestExitArrangeMode: () => void;
  handleToggleHideLinks: () => void;
  focusCardInView: (card: Card) => void;
  addBlankNote: (worldPos?: { x: number; y: number }) => void;
  fitAll: (targetCards?: Card[]) => void;
  deleteCards: (ids: string[]) => void;
  thinkCard: (cardId: string) => Promise<void>;
}

export function useKeyboardShortcuts(opts: UseKeyboardShortcutsOptions): { shiftHeld: boolean } {
  const {
    docRef,
    modeRef,
    readOnly,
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
    threadAnchorCount,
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
    zoomAt,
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
  } = opts;

  const [shiftHeld, setShiftHeld] = useState(false);
  const latestRef = useRef(opts);
  latestRef.current = opts;

  // Track Shift modifier outside text inputs for live Shift-drag / multi-select HUD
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

  // Global keyboard shortcuts (Ctrl/Cmd+K/S/A/D/Z, Arrow/hjkl spatial nav, Tab lens cycle, Enter/Shift+Enter, L, M, /, ?, N, F/0, Esc, Delete)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      const inInput =
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && (e.key === 's' || e.key === 'S')) {
        if (readOnly) return;
        e.preventDefault();
        handleSaveCanvas();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setPaletteOpen(o => !o);
        return;
      }

      if (!readOnly && !inInput && (e.metaKey || e.ctrlKey)) {
        const lower = e.key.toLowerCase();
        if (lower === 'a' && modeRef.current === 'edit') {
          e.preventDefault();
          const visibleIds = (docRef.current?.cards || [])
            .filter(c => !collapsedBranchHiddenIds.has(c.id))
            .map(c => c.id);
          setSelectedIds(new Set(visibleIds));
          return;
        }
        if (
          lower === 'd' &&
          modeRef.current === 'edit' &&
          selectedIdsRef.current &&
          selectedIdsRef.current.size > 0
        ) {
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
        const cur = latestRef.current;
        if (cur.paletteOpen) {
          setPaletteOpen(false);
          return;
        }
        if (cur.visualGuideOpen) {
          setVisualGuideOpen(false);
          return;
        }
        if (cur.aboutOpen) {
          setAboutOpen(false);
          return;
        }
        if (cur.demoSheetOpen) {
          setDemoSheetOpen(false);
          return;
        }
        if (cur.importSourceOpen) {
          setImportSourceOpen(false);
          return;
        }
        if (cur.helpOpen) {
          setHelpOpen(false);
          return;
        }
        if (cur.goalOpen) {
          setGoalOpen(false);
          return;
        }
        if (cur.customAxisOpen) {
          setCustomAxisOpen(false);
          return;
        }
        if (cur.quadrantSheetOpen) {
          setQuadrantSheetOpen(false);
          return;
        }
        if (cur.spotlightOpen) {
          setSpotlightOpen(false);
          setSpotlightQuery('');
          setSpotlightMode('local');
          setSemanticMatches(new Map());
          return;
        }
        if (cur.readerCardId) {
          setReaderCardId(null);
          return;
        }
        if (cur.threadAnchorCount > 0) {
          setThreadAnchorIds([]);
          setThreadWholeCanvas(false);
          return;
        }
        if (cur.clearConfirmOpen) {
          setClearConfirmOpen(false);
          return;
        }
        if (cur.exportSheetOpen) {
          setExportSheetOpen(false);
          return;
        }
        if (cur.pendingImport) {
          setPendingImport(null);
          return;
        }
        if (cur.pendingMerge) {
          setPendingMerge(null);
          return;
        }
        if (Object.keys(cur.pendingPreviews).length > 0) {
          setPendingPreviews({});
          return;
        }
        if (cur.selLensOpen) {
          setSelLensOpen(false);
          return;
        }
        if (inInput && active) {
          active.blur();
          return;
        }
        if (modeRef.current === 'arrange') {
          if (cur.arrangeExitPromptOpen) {
            setArrangeExitPromptOpen(false);
          } else {
            requestExitArrangeMode();
          }
          return;
        }
        setOrgMenuOpen(false);
        setMoreMenuOpen(false);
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

      const sel = selectedIdsRef.current;

      if (e.key === 'l' || e.key === 'L') {
        if (e.key === 'l' && sel && sel.size === 1) {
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
      if (navDir && modeRef.current === 'edit' && sel && sel.size === 1 && docRef.current && measuredHeightsRef.current) {
        const curId = [...sel][0];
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
      if (e.key === 'Tab' && modeRef.current === 'edit' && sel && sel.size === 1 && docRef.current) {
        const curId = [...sel][0];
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
      if (e.key === 'Enter' && modeRef.current === 'edit' && sel && sel.size === 1 && docRef.current) {
        if (e.isComposing || e.keyCode === 229) return;
        const curId = [...sel][0];
        const card = docRef.current.cards.find(c => c.id === curId);
        if (card) {
          e.preventDefault();
          if (e.shiftKey || readOnly) {
            setReaderCardId(curId);
          } else {
            const curS = cameraRef.current?.getState().S ?? viewRef.current?.S ?? 0.75;
            const nextS = curS < 1.56 ? 1.62 : curS;
            const r = getCardRect(card, measuredHeightsRef.current || new Map());
            setView({
              S: nextS,
              PX: window.innerWidth / 2 - (r.x + r.w / 2) * nextS,
              PY: window.innerHeight / 2 - (r.y + r.h / 2) * nextS,
            });
            window.setTimeout(() => {
              const ta = document.querySelector<HTMLTextAreaElement>(
                `textarea[data-card-id="${curId}"]`
              );
              if (ta) {
                ta.focus();
              } else {
                const prose = document.querySelector<HTMLElement>(
                  `[data-card-prose="${curId}"]`
                );
                prose?.click();
              }
            }, 40);
          }
          return;
        }
      }

      if (!readOnly && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        addBlankNote();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomAt(1.22, window.innerWidth / 2, window.innerHeight / 2);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomAt(0.82, window.innerWidth / 2, window.innerHeight / 2);
      } else if (e.key === 'f' || e.key === 'F' || e.key === '0') {
        e.preventDefault();
        fitAll();
      } else if (
        !readOnly &&
        (e.key === 'Delete' || e.key === 'Backspace') &&
        modeRef.current === 'edit' &&
        sel &&
        sel.size > 0
      ) {
        e.preventDefault();
        deleteCards([...sel]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    aboutOpen,
    addBlankNote,
    arrangeExitPromptOpen,
    cameraRef,
    clearConfirmOpen,
    collapsedBranchHiddenIds,
    customAxisOpen,
    deleteCards,
    demoSheetOpen,
    docRef,
    exportSheetOpen,
    fitAll,
    focusCardInView,
    goalOpen,
    handleDuplicateCards,
    handleSaveCanvas,
    handleToggleHideLinks,
    helpOpen,
    importSourceOpen,
    measuredHeightsRef,
    modeRef,
    paletteOpen,
    pendingImport,
    pendingMerge,
    pendingPreviews,
    quadrantSheetOpen,
    readOnly,
    readerCardId,
    requestExitArrangeMode,
    selLensOpen,
    selectedIdsRef,
    setAboutOpen,
    setActiveLensIdx,
    setArrangeExitPromptOpen,
    setCardMenus,
    setClearConfirmOpen,
    setCustomAxisOpen,
    setDemoSheetOpen,
    setExportSheetOpen,
    setGoalOpen,
    setHelpOpen,
    setImportSourceOpen,
    setMinimapOpen,
    setMoreMenuOpen,
    setOrgMenuOpen,
    setPaletteOpen,
    setPendingImport,
    setPendingMerge,
    setPendingPreviews,
    setQuadrantSheetOpen,
    setReaderCardId,
    setSelLensOpen,
    setSelectedIds,
    setSemanticMatches,
    setSpotlightMode,
    setSpotlightOpen,
    setSpotlightQuery,
    setThreadAnchorIds,
    setThreadWholeCanvas,
    setView,
    setVisualGuideOpen,
    spotlightOpen,
    threadAnchorCount,
    viewRef,
    visualGuideOpen,
    zoomAt,
  ]);

  // Direct smart Ctrl/Cmd+V paste onto canvas (URL -> fetch & import, list/long text -> ImportSheet, short text -> instant card)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (readOnly || modeRef.current !== 'edit') return;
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
        goalOpen ||
        importSourceOpen ||
        aboutOpen ||
        demoSheetOpen ||
        visualGuideOpen ||
        quadrantSheetOpen ||
        customAxisOpen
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

      const v = viewRef.current || { S: 0.75, PX: 0, PY: 0 };
      const cx = (window.innerWidth / 2 - v.PX) / v.S;
      const cy = (window.innerHeight / 2 - v.PY) / v.S;
      const part = createPart(raw, src);
      const fb = localFallbackAbstract([part]);
      const [fx, fy] = findFreeSpot(
        cx - DEFAULT_CARD_WIDTH / 2,
        cy - 80,
        DEFAULT_CARD_WIDTH,
        220,
        docRef.current?.cards || [],
        undefined,
        measuredHeightsRef.current || undefined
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
      toast('Pasted card onto canvas.');
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [
    aboutOpen,
    customAxisOpen,
    demoSheetOpen,
    docRef,
    exportSheetOpen,
    goalOpen,
    importSourceOpen,
    measuredHeightsRef,
    modeRef,
    paletteOpen,
    pendingImport,
    pendingMerge,
    quadrantSheetOpen,
    readOnly,
    readerCardId,
    setPendingImport,
    setSelectedIds,
    thinkCard,
    toast,
    updateDoc,
    viewRef,
    visualGuideOpen,
  ]);

  return { shiftHeld };
}
