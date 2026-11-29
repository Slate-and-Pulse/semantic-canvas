import { h } from 'preact';

export interface FocusBreadcrumbProps {
  viewName: string;
  groupLabel: string | null;
  cardTitle: string;
  onZoomToCanvas: () => void;
  onZoomToGroup?: () => void;
}

export function FocusBreadcrumb({
  viewName,
  groupLabel,
  cardTitle,
  onZoomToCanvas,
  onZoomToGroup,
}: FocusBreadcrumbProps) {
  return (
    <nav
      id="focus-breadcrumb"
      class="focus-breadcrumb"
      aria-label="Focus breadcrumb"
      onPointerDown={e => e.stopPropagation()}
    >
      <button type="button" data-bc="canvas" onClick={onZoomToCanvas} title="Zoom out to full view">
        {viewName || 'Canvas'}
      </button>
      {groupLabel && (
        <>
          <span class="bc-sep">›</span>
          <button
            type="button"
            data-bc="group"
            onClick={onZoomToGroup || onZoomToCanvas}
            title="Fit group in view"
          >
            {groupLabel}
          </button>
        </>
      )}
      <span class="bc-sep">›</span>
      <span class="bc-current" title={cardTitle}>
        {cardTitle || 'Note'}
      </span>
    </nav>
  );
}

void h;
