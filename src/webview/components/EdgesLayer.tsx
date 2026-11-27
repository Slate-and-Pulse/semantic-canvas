import { h } from 'preact';
import { Card, Edge, Group } from '../../shared/schema';
import {
  AxisVisual,
  DEFAULT_CARD_WIDTH,
  clamp,
  computeGroupBBox,
  isGroupCollapsed,
} from '../layout';

export interface EdgesLayerProps {
  cards: Card[];
  groups: Group[];
  edges: Edge[];
  axis: AxisVisual | null;
  scale: number;
  hoveredCardId: string | null;
  measuredHeights: Map<string, number>;
}

export function EdgesLayer({
  cards,
  groups,
  edges,
  axis,
  scale,
  hoveredCardId,
  measuredHeights,
}: EdgesLayerProps) {
  const collapsed = isGroupCollapsed(scale);
  const byId = new Map(cards.map(c => [c.id, c]));
  const hiddenIds = new Set<string>();
  if (collapsed) {
    for (const g of groups) {
      for (const id of g.cardIds) hiddenIds.add(id);
    }
  }
  const fontSize = clamp(16 / scale, 16, 90);

  return (
    <svg id="lk" width="1" height="1">
      {!collapsed &&
        groups.map(g => {
          const bbox = computeGroupBBox(g, cards, measuredHeights);
          if (!bbox) return null;
          const x0 = bbox.x0 - 22;
          const y0 = bbox.y0 - 22;
          const w = bbox.x1 - bbox.x0 + 44;
          const hBox = bbox.y1 - bbox.y0 + 44;
          return (
            <g key={g.id}>
              <rect class="gb" x={x0} y={y0} width={w} height={hBox} rx={18} />
              <text class="gt" x={x0 + 10} y={y0 - fontSize * 0.35} font-size={fontSize.toFixed(1)}>
                {g.label}
              </text>
            </g>
          );
        })}

      {axis && (
        <g>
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

      {edges.map(edge => {
        const from = byId.get(edge.from);
        const to = byId.get(edge.to);
        if (!from || !to) return null;
        if (collapsed && (hiddenIds.has(from.id) || hiddenIds.has(to.id))) return null;
        const fw = from.width || DEFAULT_CARD_WIDTH;
        const tw = to.width || DEFAULT_CARD_WIDTH;
        const fh = measuredHeights.get(from.id) || 120;
        const th = measuredHeights.get(to.id) || 120;
        const active = hoveredCardId === from.id || hoveredCardId === to.id;
        const cls = `${edge.style === 'solid' ? 'edge-solid' : 'edge-dashed'}${active ? ' edge-active' : ''}`;
        return (
          <line
            key={edge.id}
            class={cls}
            x1={from.x + fw / 2}
            y1={from.y + fh / 2}
            x2={to.x + tw / 2}
            y2={to.y + th / 2}
          />
        );
      })}
    </svg>
  );
}

void h;
