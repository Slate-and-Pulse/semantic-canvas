import { RefObject } from 'preact';
import { Dispatch, StateUpdater, useCallback, useRef, useState } from 'preact/hooks';
import { applyPinchApart } from '../../shared/history';
import {
  CanvasDocument,
  Card,
  Group,
  cloneDoc,
  ensureCanvasViews,
} from '../../shared/schema';
import { CameraController, CameraState } from '../camera';
import { CanvasMode, MarqueeBox, PendingMerge } from '../canvasHelpers';
import {
  COLLAPSE_ZOOM_THRESHOLD,
  DEFAULT_CARD_WIDTH,
  QuadrantVisual,
  clamp,
  computeGroupBBox,
  expandQuadrantBounds,
  isGroupCollapsed,
} from '../layout';
import { SpatialGridIndex } from '../spatialIndex';

export interface UsePointerInteractionsOptions {
  docRef: RefObject<CanvasDocument>;
  modeRef: RefObject<CanvasMode>;
  readOnly?: boolean;
  selectedIdsRef: RefObject<Set<string>>;
  viewRef: RefObject<CameraState>;
  cameraRef: RefObject<CameraController | null>;
  measuredHeightsRef: RefObject<Map<string, number>>;
  spatialIndexRef: RefObject<SpatialGridIndex>;
  quadrantRef: { current: QuadrantVisual | null };
  collapsedBranchHiddenIds: Set<string>;
  setView: (nextOrUpdater: CameraState | ((prev: CameraState) => CameraState)) => void;
  setQuadrant: Dispatch<StateUpdater<QuadrantVisual | null>>;
  setSelectedIds: Dispatch<StateUpdater<Set<string>>>;
  setPendingMerge: Dispatch<StateUpdater<PendingMerge | null>>;
  closeToolbarMenus: (includeSelLens?: boolean) => void;
  updateDoc: (
    updater: (prev: CanvasDocument) => CanvasDocument,
    opts?: { persist?: boolean }
  ) => void;
  handleAddCardToGroup: (cardId: string, groupId: string) => void;
  toast: (message: string) => void;
}

export function usePointerInteractions(opts: UsePointerInteractionsOptions) {
  const {
    docRef,
    modeRef,
    readOnly,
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
  } = opts;

  const viewElRef = useRef<HTMLDivElement | null>(null);
  const zCounterRef = useRef(10);
  const [zIndices, setZIndices] = useState<Record<string, number>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [dropGroupId, setDropGroupId] = useState<string | null>(null);
  const [marquee, setMarquee] = useState<MarqueeBox | null>(null);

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
  const pinchStateRef = useRef<{
    dist: number;
    scale: number;
    worldX: number;
    worldY: number;
    cardId: string | null;
  } | null>(null);

  const getLiveCamera = useCallback(
    () => cameraRef.current?.getState() || viewRef.current || { S: 0.75, PX: 0, PY: 0 },
    [cameraRef, viewRef]
  );

  const screenToWorld = useCallback(
    (sx: number, sy: number): [number, number] => {
      const v = getLiveCamera();
      return [(sx - v.PX) / v.S, (sy - v.PY) / v.S];
    },
    [getLiveCamera]
  );

  const findOverlappingTarget = useCallback(
    (dragId: string, wx: number, wy: number): string | null => {
      const skip = new Set<string>(collapsedBranchHiddenIds);
      skip.add(dragId);
      return spatialIndexRef.current?.hitTestPoint(wx, wy, skip) ?? null;
    },
    [collapsedBranchHiddenIds, spatialIndexRef]
  );

  const findOverlappingGroup = useCallback(
    (dragId: string, wx: number, wy: number): string | null => {
      const v = viewRef.current;
      const doc = docRef.current;
      if (!v || !doc || isGroupCollapsed(v.S)) return null;
      const dragged = doc.cards.find(c => c.id === dragId);
      for (const g of doc.groups) {
        if (dragged?.groupId === g.id) continue;
        const otherMembers = g.cardIds.filter(
          id => id !== dragId && !collapsedBranchHiddenIds.has(id)
        );
        if (otherMembers.length === 0) continue;
        const bbox = computeGroupBBox(
          { ...g, cardIds: otherMembers },
          doc.cards,
          measuredHeightsRef.current || undefined
        );
        if (!bbox) continue;
        if (wx >= bbox.x0 - 22 && wx <= bbox.x1 + 22 && wy >= bbox.y0 - 22 && wy <= bbox.y1 + 22) {
          return g.id;
        }
      }
      return null;
    },
    [collapsedBranchHiddenIds, docRef, measuredHeightsRef, viewRef]
  );

  const zoomAt = useCallback(
    (factor: number, sx: number, sy: number) => {
      cameraRef.current?.zoomAt(factor, sx, sy);
    },
    [cameraRef]
  );

  const handleCardPointerDown = useCallback(
    (e: PointerEvent, card: Card) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'textarea,input,label,button,a,.ss,.preview-drawer,.lens-picker,.selectable,.resize-edge'
        )
      ) {
        return;
      }
      closeToolbarMenus(false);

      zCounterRef.current += 1;
      setZIndices(prev => ({ ...prev, [card.id]: zCounterRef.current }));

      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY, cardId: card.id });

      if (pointersRef.current.size === 2) {
        for (const pid of pointersRef.current.keys()) {
          try {
            viewElRef.current?.setPointerCapture(pid);
          } catch {
            // Ignore if pointer already released or not capturable
          }
        }
        dragStateRef.current = null;
        setDraggingId(null);
        panStateRef.current = null;
        const [p, q] = [...pointersRef.current.values()];
        const cam = getLiveCamera();
        const midX = (p.x + q.x) / 2;
        const midY = (p.y + q.y) / 2;
        const sameMerged =
          p.cardId &&
          p.cardId === q.cardId &&
          (docRef.current?.cards.find(c => c.id === p.cardId)?.parts.length || 0) > 1
            ? p.cardId
            : null;
        pinchStateRef.current = {
          dist: Math.max(10, Math.hypot(p.x - q.x, p.y - q.y)),
          scale: cam.S,
          worldX: (midX - cam.PX) / cam.S,
          worldY: (midY - cam.PY) / cam.S,
          cardId: sameMerged,
        };
        return;
      }

      if (readOnly) {
        setSelectedIds(new Set([card.id]));
        e.stopPropagation();
        return;
      }

      const [wx, wy] = screenToWorld(e.clientX, e.clientY);
      const curSel = selectedIdsRef.current;
      const isMultiDrag = Boolean(curSel && curSel.size >= 2 && curSel.has(card.id));
      const multiOrigins =
        isMultiDrag && curSel && docRef.current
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
    },
    [closeToolbarMenus, docRef, getLiveCamera, readOnly, screenToWorld, selectedIdsRef, setSelectedIds]
  );

  const handleResizePointerDown = useCallback(
    (e: PointerEvent, card: Card) => {
      if (readOnly || modeRef.current === 'arrange') return;
      e.stopPropagation();
      e.preventDefault();
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        viewElRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture unavailable
      }
      resizeStateRef.current = {
        cardId: card.id,
        startX: e.clientX,
        startW: card.width || DEFAULT_CARD_WIDTH,
      };
    },
    [modeRef, readOnly]
  );

  const handleGroupPointerDown = useCallback(
    (e: PointerEvent, group: Group, isCollapsedNode = true) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input,button')) return;
      if (readOnly && !isCollapsedNode) return;
      closeToolbarMenus(false);
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const [wx, wy] = screenToWorld(e.clientX, e.clientY);
      const idSet = new Set(group.cardIds);
      const origins = (docRef.current?.cards || [])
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
    [closeToolbarMenus, docRef, readOnly, screenToWorld]
  );

  const handleSiblingTrayPointerDown = useCallback(
    (e: PointerEvent, parentId: string, cardIds: string[]) => {
      if (readOnly) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input,button')) return;
      closeToolbarMenus(false);
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const [wx, wy] = screenToWorld(e.clientX, e.clientY);
      const idSet = new Set(cardIds);
      const origins = (docRef.current?.cards || [])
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
    [closeToolbarMenus, docRef, readOnly, screenToWorld]
  );

  const handleViewPointerDown = useCallback(
    (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('textarea,input,button,a,.ss,.card,.gn,.sug,.group-drag-handle')) return;
      closeToolbarMenus(true);

      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        viewElRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture unavailable
      }

      if (pointersRef.current.size === 2) {
        for (const pid of pointersRef.current.keys()) {
          try {
            viewElRef.current?.setPointerCapture(pid);
          } catch {
            // Ignore if pointer capture unavailable
          }
        }
        panStateRef.current = null;
        marqueeRef.current = null;
        setMarquee(null);
        const [p, q] = [...pointersRef.current.values()];
        const cam = getLiveCamera();
        const midX = (p.x + q.x) / 2;
        const midY = (p.y + q.y) / 2;
        pinchStateRef.current = {
          dist: Math.max(10, Math.hypot(p.x - q.x, p.y - q.y)),
          scale: cam.S,
          worldX: (midX - cam.PX) / cam.S,
          worldY: (midY - cam.PY) / cam.S,
          cardId: null,
        };
        return;
      }

      if (!readOnly && e.shiftKey && modeRef.current === 'edit') {
        marqueeRef.current = { x0: e.clientX, y0: e.clientY };
        setMarquee({ x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY });
        return;
      }

      setSelectedIds(new Set());
      const v = getLiveCamera();
      panStateRef.current = { x: e.clientX - v.PX, y: e.clientY - v.PY };
    },
    [closeToolbarMenus, getLiveCamera, modeRef, readOnly, setSelectedIds]
  );

  const handleViewPointerMove = useCallback(
    (e: PointerEvent) => {
      if (!pointersRef.current.has(e.pointerId)) return;
      const prevPtr = pointersRef.current.get(e.pointerId)!;
      pointersRef.current.set(e.pointerId, { ...prevPtr, x: e.clientX, y: e.clientY });

      if (pinchStateRef.current && pointersRef.current.size === 2) {
        const ps = pinchStateRef.current;
        const [p, q] = [...pointersRef.current.values()];
        const dist = Math.hypot(p.x - q.x, p.y - q.y);
        if (ps.cardId && docRef.current) {
          if (dist > ps.dist * 1.5) {
            const cid = ps.cardId;
            pinchStateRef.current = null;
            const res = applyPinchApart(docRef.current, cid);
            if (res) {
              updateDoc(() => res.doc);
              toast('Pulled apart into the original cards.');
            }
          }
          return;
        }
        const midX = (p.x + q.x) / 2;
        const midY = (p.y + q.y) / 2;
        const nextScale = clamp((ps.scale * dist) / Math.max(10, ps.dist), 0.15, 4);
        const nextPX = midX - ps.worldX * nextScale;
        const nextPY = midY - ps.worldY * nextScale;
        cameraRef.current?.setState({ S: nextScale, PX: nextPX, PY: nextPY });
        return;
      }

      if (resizeStateRef.current) {
        const rs = resizeStateRef.current;
        const curS = getLiveCamera().S;
        const deltaWorld = (e.clientX - rs.startX) / curS;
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
        const hits = spatialIndexRef.current?.queryRect(wx0, wy0, wx1, wy1, 0) || [];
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
              measuredHeightsRef.current || undefined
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
        if (readOnly) return;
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
    [
      cameraRef,
      collapsedBranchHiddenIds,
      docRef,
      findOverlappingGroup,
      findOverlappingTarget,
      getLiveCamera,
      measuredHeightsRef,
      modeRef,
      quadrantRef,
      screenToWorld,
      setQuadrant,
      setSelectedIds,
      spatialIndexRef,
      toast,
      updateDoc,
    ]
  );

  const handleViewPointerUp = useCallback(
    (e: PointerEvent) => {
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
          setPendingMerge({
            sourceId: d.cardId,
            targetId: d.targetId,
            origin: { x: d.x0, y: d.y0 },
          });
        } else if (d.dropGroupId) {
          handleAddCardToGroup(d.cardId, d.dropGroupId);
        }
      }

      if (groupDragRef.current) {
        const gd = groupDragRef.current;
        groupDragRef.current = null;
        if (!gd.moved && gd.isCollapsedNode && docRef.current) {
          const g = docRef.current.groups.find(x => x.id === gd.groupId);
          if (g) {
            const bbox = computeGroupBBox(
              g,
              docRef.current.cards,
              measuredHeightsRef.current || undefined
            );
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
    },
    [docRef, handleAddCardToGroup, measuredHeightsRef, setPendingMerge, setSelectedIds, setView]
  );

  const handleWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX, e.clientY);
    },
    [zoomAt]
  );

  return {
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
  };
}
