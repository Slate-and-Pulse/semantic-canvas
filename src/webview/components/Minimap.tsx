import { h } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { Card, Group } from '../../shared/schema';
import { WorldBounds } from '../camera';
import { Icon } from '../icons';
import { computeGroupBBox, getCardRect } from '../layout';

export interface MinimapProps {
  cards: Card[];
  groups: Group[];
  viewportBounds: WorldBounds;
  alertCardIds: Set<string>;
  selectedIds: Set<string>;
  measuredHeights: Map<string, number>;
  onNavigateToWorld: (wx: number, wy: number) => void;
  onClose: () => void;
}

const ACCENT_FILL: Record<string, string> = {
  blue: '#4d82ff',
  teal: '#1db99a',
  amber: '#e5a033',
  rose: '#e55c78',
  purple: '#9d6bff',
  neutral: '#8a95a8',
};

const MAP_W = 200;
const MAP_H = 132;
const PAD = 8;

export function Minimap({
  cards,
  groups,
  viewportBounds,
  alertCardIds,
  selectedIds,
  measuredHeights,
  onNavigateToWorld,
  onClose,
}: MinimapProps) {
  const draggingRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const worldExtents = useMemo(() => {
    let x0 = viewportBounds.x0;
    let y0 = viewportBounds.y0;
    let x1 = viewportBounds.x1;
    let y1 = viewportBounds.y1;
    for (const c of cards) {
      const r = getCardRect(c, measuredHeights);
      x0 = Math.min(x0, r.x);
      y0 = Math.min(y0, r.y);
      x1 = Math.max(x1, r.x + r.w);
      y1 = Math.max(y1, r.y + r.h);
    }
    const w = Math.max(400, x1 - x0);
    const hVal = Math.max(300, y1 - y0);
    const scale = Math.min((MAP_W - PAD * 2) / w, (MAP_H - PAD * 2) / hVal);
    const offsetX = PAD + (MAP_W - PAD * 2 - w * scale) / 2 - x0 * scale;
    const offsetY = PAD + (MAP_H - PAD * 2 - hVal * scale) / 2 - y0 * scale;
    return { x0, y0, x1, y1, scale, offsetX, offsetY };
  }, [cards, measuredHeights, viewportBounds]);

  const toMapX = (wx: number) => wx * worldExtents.scale + worldExtents.offsetX;
  const toMapY = (wy: number) => wy * worldExtents.scale + worldExtents.offsetY;

  const panFromClient = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const wx = (mx - worldExtents.offsetX) / worldExtents.scale;
    const wy = (my - worldExtents.offsetY) / worldExtents.scale;
    onNavigateToWorld(wx, wy);
  };

  const vpX = toMapX(viewportBounds.x0);
  const vpY = toMapY(viewportBounds.y0);
  const vpW = Math.max(12, (viewportBounds.x1 - viewportBounds.x0) * worldExtents.scale);
  const vpH = Math.max(10, (viewportBounds.y1 - viewportBounds.y0) * worldExtents.scale);

  return (
    <div id="minimap" class="minimap" onPointerDown={e => e.stopPropagation()}>
      <div class="minimap-hd">
        <span>Minimap</span>
        <button type="button" aria-label="Hide minimap (M)" onClick={onClose}>
          <Icon name="x" size={12} />
        </button>
      </div>
      <svg
        ref={svgRef}
        class="minimap-svg"
        width={MAP_W}
        height={MAP_H}
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        onPointerDown={e => {
          e.stopPropagation();
          draggingRef.current = true;
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          panFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={e => {
          if (!draggingRef.current) return;
          panFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
      >
        {groups.map(g => {
          const bbox = computeGroupBBox(g, cards, measuredHeights);
          if (!bbox) return null;
          return (
            <rect
              key={g.id}
              class="mm-group"
              x={toMapX(bbox.x0 - 16)}
              y={toMapY(bbox.y0 - 16)}
              width={Math.max(4, (bbox.x1 - bbox.x0 + 32) * worldExtents.scale)}
              height={Math.max(4, (bbox.y1 - bbox.y0 + 32) * worldExtents.scale)}
              rx={3}
            />
          );
        })}

        {cards.map(c => {
          const r = getCardRect(c, measuredHeights);
          const fill = c.attributes?.accent ? ACCENT_FILL[c.attributes.accent] : undefined;
          const isSel = selectedIds.has(c.id);
          const hasAlert = alertCardIds.has(c.id);
          return (
            <g key={c.id}>
              <rect
                class={`mm-card${isSel ? ' sel' : ''}`}
                x={toMapX(r.x)}
                y={toMapY(r.y)}
                width={Math.max(3, r.w * worldExtents.scale)}
                height={Math.max(2.5, r.h * worldExtents.scale)}
                rx={1.5}
                style={fill ? { fill } : undefined}
              />
              {hasAlert && (
                <circle
                  class="mm-alert"
                  cx={toMapX(r.x + r.w)}
                  cy={toMapY(r.y)}
                  r={3}
                />
              )}
            </g>
          );
        })}

        <rect class="mm-viewport" x={vpX} y={vpY} width={vpW} height={vpH} rx={2} />
      </svg>
    </div>
  );
}

void h;
