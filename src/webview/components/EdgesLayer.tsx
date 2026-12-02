import { h } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { Card, Edge, Group } from '../../shared/schema';
import { WorldBounds } from '../camera';
import {
  AxisVisual,
  QuadrantVisual,
  clamp,
  computeBezierEdge,
  computeGroupBBox,
  getCardRect,
  isGroupCollapsed,
} from '../layout';
import { edgeIntersectsViewport } from '../spatialIndex';

export interface SuggestionConnector {
  id: string;
  fromId: string;
  toId: string;
  variant?: 'merge' | 'contradiction';
}

export interface EdgesLayerProps {
  cards: Card[];
  groups: Group[];
  edges: Edge[];
  suggestions: SuggestionConnector[];
  axis: AxisVisual | null;
  quadrant: QuadrantVisual | null;
  scale: number;
  collapsed?: boolean;
  showGroupBoxes?: boolean;
  viewportBounds?: WorldBounds | null;
  hideLinks?: boolean;
  focusOnlyLinks?: boolean;
  hoveredCardId: string | null;
  dropGroupId?: string | null;
  selectedIds: Set<string>;
  hiddenCardIds: Set<string>;
  measuredHeights: Map<string, number>;
  isArrangeMode: boolean;
  onCutEdge: (edgeId: string) => void;
}

export function EdgesLayer({
  cards,
  groups,
  edges,
  suggestions,
  axis,
  quadrant,
  scale,
  collapsed: collapsedProp,
  showGroupBoxes = true,
  viewportBounds,
  hideLinks = false,
  focusOnlyLinks = false,
  hoveredCardId,
  dropGroupId = null,
  selectedIds,
  hiddenCardIds,
  measuredHeights,
  isArrangeMode,
  onCutEdge,
}: EdgesLayerProps) {
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const collapsed = collapsedProp ?? isGroupCollapsed(scale);
  const byId = useMemo(() => new Map(cards.map(c => [c.id, c])), [cards]);
  const fontSize = clamp(16 / scale, 16, 90);

  // Group unfolded/stress-tested visible sibling cards by parentCardId to render subtle sibling trays
  const siblingsByParent = useMemo(() => {
    const map = new Map<string, Card[]>();
    for (const c of cards) {
      if (hiddenCardIds.has(c.id)) continue;
      const parentId = c.unfoldMeta?.parentCardId;
      if (!parentId || !byId.has(parentId)) continue;
      const list = map.get(parentId) || [];
      list.push(c);
      map.set(parentId, list);
    }
    return map;
  }, [byId, cards, hiddenCardIds]);

  return (
    <svg id="lk" width="1" height="1">
      {!collapsed &&
        showGroupBoxes &&
        groups.map(g => {
          const visibleMembers = g.cardIds.filter(id => !hiddenCardIds.has(id));
          if (visibleMembers.length === 0) return null;
          const bbox = computeGroupBBox({ ...g, cardIds: visibleMembers }, cards, measuredHeights);
          if (!bbox) return null;
          const x0 = bbox.x0 - 22;
          const y0 = bbox.y0 - 22;
          const w = bbox.x1 - bbox.x0 + 44;
          const hBox = bbox.y1 - bbox.y0 + 44;
          return (
            <g key={g.id}>
              <rect
                class={dropGroupId === g.id ? 'gb gb-drop-target' : 'gb'}
                x={x0}
                y={y0}
                width={w}
                height={hBox}
                rx={18}
              />
            </g>
          );
        })}

      {/* Subtle sibling tray visually uniting cards from the same Unfold/Stress-Test (hidden on 2D/1D spatial grids) */}
      {!collapsed &&
        showGroupBoxes &&
        [...siblingsByParent.entries()].map(([parentId, siblings]) => {
          if (siblings.length < 2) return null;
          let x0 = Infinity;
          let y0 = Infinity;
          let x1 = -Infinity;
          let y1 = -Infinity;
          for (const s of siblings) {
            const r = getCardRect(s, measuredHeights);
            x0 = Math.min(x0, r.x);
            y0 = Math.min(y0, r.y);
            x1 = Math.max(x1, r.x + r.w);
            y1 = Math.max(y1, r.y + r.h);
          }
          return (
            <rect
              key={`tray-${parentId}`}
              class="sib-tray"
              x={x0 - 14}
              y={y0 - 14}
              width={x1 - x0 + 28}
              height={y1 - y0 + 28}
              rx={14}
            />
          );
        })}

      {axis && (
        <g data-axis-visual="1">
          <line class="ax" x1={axis.x0} y1={axis.y} x2={axis.x1} y2={axis.y} />
          <text
            class="gt ax"
            x={axis.x0}
            y={axis.y - fontSize * 0.4}
            font-size={fontSize.toFixed(1)}
          >
            {axis.low}
          </text>
          <text
            class="gt ax"
            text-anchor="end"
            x={axis.x1}
            y={axis.y - fontSize * 0.4}
            font-size={fontSize.toFixed(1)}
          >
            {axis.high}
          </text>
        </g>
      )}

      {quadrant && (
        <g data-quadrant-visual="1">
          <rect
            class="quad-frame"
            x={quadrant.x0}
            y={quadrant.y0}
            width={Math.max(100, quadrant.x1 - quadrant.x0)}
            height={Math.max(100, quadrant.y1 - quadrant.y0)}
            rx={22}
          />
          <line
            class="quad-axis"
            x1={quadrant.x0}
            y1={quadrant.midY}
            x2={quadrant.x1}
            y2={quadrant.midY}
          />
          <line
            class="quad-axis"
            x1={quadrant.midX}
            y1={quadrant.y0}
            x2={quadrant.midX}
            y2={quadrant.y1}
          />
          <text
            class="gt quad-label"
            data-quad-label="xLow"
            x={quadrant.x0 + 14}
            y={quadrant.midY - fontSize * 0.45}
            font-size={fontSize.toFixed(1)}
          >
            {quadrant.xLow}
          </text>
          <text
            class="gt quad-label"
            data-quad-label="xHigh"
            text-anchor="end"
            x={quadrant.x1 - 14}
            y={quadrant.midY - fontSize * 0.45}
            font-size={fontSize.toFixed(1)}
          >
            {quadrant.xHigh}
          </text>
          <text
            class="gt quad-label"
            data-quad-label="yHigh"
            text-anchor="middle"
            x={quadrant.midX}
            y={quadrant.y0 - fontSize * 0.4}
            font-size={fontSize.toFixed(1)}
          >
            {quadrant.yHigh}
          </text>
          <text
            class="gt quad-label"
            data-quad-label="yLow"
            text-anchor="middle"
            x={quadrant.midX}
            y={quadrant.y1 + fontSize * 1.05}
            font-size={fontSize.toFixed(1)}
          >
            {quadrant.yLow}
          </text>
        </g>
      )}

      {/* Smooth cubic Bézier curves for semantic edges & bridges — culled to viewport & toggleable via hideLinks */}
      {!hideLinks &&
        edges.map(edge => {
          if (edge.kind === 'import_hierarchy') return null;
          const from = byId.get(edge.from);
          const to = byId.get(edge.to);
          if (!from || !to) return null;
          if (hiddenCardIds.has(from.id) || hiddenCardIds.has(to.id)) return null;

          const fromRect = getCardRect(from, measuredHeights);
          const toRect = getCardRect(to, measuredHeights);
          if (viewportBounds && !edgeIntersectsViewport(fromRect, toRect, viewportBounds, 250)) {
            return null;
          }

          const curve = computeBezierEdge(fromRect, toRect);
          const isEdgeHovered = hoveredEdgeId === edge.id;
          const active =
            isEdgeHovered ||
            hoveredCardId === from.id ||
            hoveredCardId === to.id ||
            selectedIds.has(from.id) ||
            selectedIds.has(to.id);
          if (focusOnlyLinks && !active) return null;
          const cls = [
            'edge-curve',
            edge.style === 'dashed' ? 'edge-dashed' : '',
            active ? 'edge-active' : '',
          ]
            .filter(Boolean)
            .join(' ');
          const btnRadius = clamp(10 / scale, 9, 16);

          return (
            <g
              key={edge.id}
              onPointerEnter={() => setHoveredEdgeId(edge.id)}
              onPointerLeave={() => setHoveredEdgeId(cur => (cur === edge.id ? null : cur))}
            >
              <path class={cls} d={curve.path} />
              {!isArrangeMode && (
                <path
                  class="edge-hit"
                  d={curve.path}
                  data-edge-id={edge.id}
                  onPointerDown={e => e.stopPropagation()}
                  onClick={e => {
                    e.stopPropagation();
                    onCutEdge(edge.id);
                  }}
                >
                  <title>Click to cut link</title>
                </path>
              )}
              <circle
                class={active ? 'edge-port-active' : 'edge-port'}
                cx={curve.x1}
                cy={curve.y1}
                r={active ? 3 : 2}
              />
              <circle
                class={active ? 'edge-port-active' : 'edge-port'}
                cx={curve.x2}
                cy={curve.y2}
                r={active ? 3 : 2}
              />
              {active && edge.label && !isEdgeHovered && (
                <text class="edge-label" x={curve.mx} y={curve.my - 6} text-anchor="middle">
                  {edge.label}
                </text>
              )}
              {isEdgeHovered && !isArrangeMode && (
                <g
                  class="edge-cut-btn"
                  data-cut-edge={edge.id}
                  transform={`translate(${curve.mx}, ${curve.my})`}
                  onPointerDown={e => e.stopPropagation()}
                  onClick={e => {
                    e.stopPropagation();
                    onCutEdge(edge.id);
                  }}
                >
                  <title>Cut link</title>
                  <circle r={btnRadius} />
                  <text
                    text-anchor="middle"
                    dominant-baseline="central"
                    font-size={(btnRadius * 1.25).toFixed(1)}
                  >
                    ×
                  </text>
                </g>
              )}
            </g>
          );
        })}

      {/* Subtle curved connectors for active Merge Suggestions & Contradiction Scans */}
      {!hideLinks &&
        suggestions.map(sug => {
          const a = byId.get(sug.fromId);
          const b = byId.get(sug.toId);
          if (!a || !b || hiddenCardIds.has(a.id) || hiddenCardIds.has(b.id)) return null;
          const ar = getCardRect(a, measuredHeights);
          const br = getCardRect(b, measuredHeights);
          if (viewportBounds && !edgeIntersectsViewport(ar, br, viewportBounds, 250)) {
            return null;
          }
          const curve = computeBezierEdge(ar, br);
          return (
            <path
              key={`sug-${sug.id}`}
              class={sug.variant === 'contradiction' ? 'edge-conflict' : 'edge-sug'}
              d={curve.path}
            />
          );
        })}
    </svg>
  );
}

void h;
