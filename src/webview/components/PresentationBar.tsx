import { h } from 'preact';
import { FREE_PRESENTATION_STOP_LIMIT } from '../../shared/license';
import { PresentationStop } from '../../shared/schema';

export interface PresentationBarProps {
  stops: PresentationStop[];
  activeIndex: number;
  readOnly: boolean;
  isPro: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSelectStop: (index: number) => void;
  onAutoGenerate: () => void;
  onAddCurrentStop: () => void;
  onUpdateStopNote: (index: number, note: string) => void;
  onRemoveStop: (index: number) => void;
  onMoveStop: (index: number, delta: -1 | 1) => void;
  onToggleFullscreen: () => void;
  onOpenPro: (featureName: string) => void;
  onExit: () => void;
}

export function PresentationBar({
  stops,
  activeIndex,
  readOnly,
  isPro,
  onPrev,
  onNext,
  onSelectStop,
  onAutoGenerate,
  onAddCurrentStop,
  onUpdateStopNote,
  onRemoveStop,
  onMoveStop,
  onToggleFullscreen,
  onOpenPro,
  onExit,
}: PresentationBarProps) {
  const current = stops[activeIndex] || null;
  const atFreeLimit = !isPro && stops.length >= FREE_PRESENTATION_STOP_LIMIT;

  return (
    <div
      id="presentation-bar"
      class="sc-present-bar"
      role="region"
      aria-label="Presentation walkthrough controls"
      onPointerDown={e => e.stopPropagation()}
    >
      <div class="sc-present-main">
        <div class="sc-present-nav">
          <button
            type="button"
            class="sc-present-btn"
            data-present-prev="1"
            disabled={stops.length <= 1 || activeIndex <= 0}
            title="Previous stop (Left arrow)"
            onClick={onPrev}
          >
            ← Prev
          </button>
          <span class="sc-present-count" data-present-count="1">
            {stops.length > 0 ? `Stop ${activeIndex + 1} / ${stops.length}` : 'No stops yet'}
          </span>
          <button
            type="button"
            class="sc-present-btn sc-present-primary"
            data-present-next="1"
            disabled={stops.length <= 1 || activeIndex >= stops.length - 1}
            title="Next stop (Right arrow / Space)"
            onClick={onNext}
          >
            Next →
          </button>
        </div>

        <div class="sc-present-info">
          {current ? (
            <>
              <div class="sc-present-title-row">
                <strong class="sc-present-title" data-present-title="1">
                  {current.title}
                </strong>
                {current.zoomTier && <span class="sc-pill-subtle">{current.zoomTier}</span>}
              </div>
              {readOnly ? (
                current.note && <p class="sc-present-note">{current.note}</p>
              ) : (
                <input
                  type="text"
                  class="sc-present-note-input"
                  aria-label="Speaker note for this stop"
                  placeholder="Optional speaker caption for this stop..."
                  value={current.note || ''}
                  onInput={e => onUpdateStopNote(activeIndex, e.currentTarget.value)}
                  onKeyDown={e => {
                    if (e.isComposing || e.keyCode === 229) return;
                    if (e.key === 'Escape') (e.currentTarget as HTMLInputElement).blur();
                  }}
                />
              )}
            </>
          ) : (
            <span class="sc-muted-note">
              Build a guided camera tour across cards, groups, and Saved Views.
            </span>
          )}
        </div>

        <div class="sc-present-actions">
          {!readOnly && (
            <>
              <button
                type="button"
                class="sc-present-btn"
                data-present-auto="1"
                title="Auto-generate walkthrough stops from overview, groups, and saved views"
                onClick={onAutoGenerate}
              >
                Auto-Build
              </button>
              <button
                type="button"
                class="sc-present-btn"
                data-present-add="1"
                title={
                  atFreeLimit
                    ? `Free plan includes ${FREE_PRESENTATION_STOP_LIMIT} stops - click to unlock unlimited in Pro`
                    : 'Add current selection or view as a walkthrough stop'
                }
                onClick={() => {
                  if (atFreeLimit) {
                    onOpenPro('Unlimited Presentation Stops');
                    return;
                  }
                  onAddCurrentStop();
                }}
              >
                + Stop {atFreeLimit && '(Pro)'}
              </button>
              {current && stops.length > 1 && (
                <>
                  <button
                    type="button"
                    class="sc-present-btn"
                    disabled={activeIndex <= 0}
                    title="Move stop earlier"
                    onClick={() => onMoveStop(activeIndex, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    class="sc-present-btn"
                    disabled={activeIndex >= stops.length - 1}
                    title="Move stop later"
                    onClick={() => onMoveStop(activeIndex, 1)}
                  >
                    ↓
                  </button>
                </>
              )}
              {current && (
                <button
                  type="button"
                  class="sc-present-btn sc-present-danger"
                  title="Remove current stop"
                  onClick={() => onRemoveStop(activeIndex)}
                >
                  Remove
                </button>
              )}
            </>
          )}
          <button
            type="button"
            class="sc-present-btn"
            title="Toggle Full Screen"
            onClick={onToggleFullscreen}
          >
            Full Screen
          </button>
          <button
            type="button"
            class="sc-present-btn"
            data-present-exit="1"
            title="Exit Presentation Mode (Esc)"
            onClick={onExit}
          >
            Exit
          </button>
        </div>
      </div>

      {stops.length > 1 && (
        <div class="sc-present-dots" role="tablist" aria-label="Walkthrough stops">
          {stops.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              class={`sc-present-dot${idx === activeIndex ? ' active' : ''}`}
              title={`${idx + 1}. ${s.title}`}
              onClick={() => onSelectStop(idx)}
            >
              {idx + 1}. {s.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

void h;
