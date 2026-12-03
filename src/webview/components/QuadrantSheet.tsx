import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../icons';

export interface QuadrantPreset {
  label: string;
  xLow: string;
  xHigh: string;
  yLow: string;
  yHigh: string;
}

const QUADRANT_PRESETS: QuadrantPreset[] = [
  {
    label: 'Effort × Impact',
    xLow: 'Low Effort',
    xHigh: 'High Effort',
    yLow: 'Low Impact',
    yHigh: 'High Impact',
  },
  {
    label: 'Urgency × Importance',
    xLow: 'Not Urgent',
    xHigh: 'Urgent',
    yLow: 'Lower Importance',
    yHigh: 'High Importance',
  },
  {
    label: 'Certainty × Risk',
    xLow: 'Uncertain',
    xHigh: 'Certain',
    yLow: 'Low Risk',
    yHigh: 'High Risk',
  },
  {
    label: 'Horizon × Leverage',
    xLow: 'Short-term',
    xHigh: 'Long-term',
    yLow: 'Low Leverage',
    yHigh: 'High Leverage',
  },
];

export interface QuadrantSheetProps {
  onConfirm: (xLow: string, xHigh: string, yLow: string, yHigh: string) => void;
  onCancel: () => void;
}

export function QuadrantSheet({ onConfirm, onCancel }: QuadrantSheetProps) {
  const [xLow, setXLow] = useState('Low Effort');
  const [xHigh, setXHigh] = useState('High Effort');
  const [yLow, setYLow] = useState('Low Impact');
  const [yHigh, setYHigh] = useState('High Impact');
  const firstPresetRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    firstPresetRef.current?.focus();
  }, []);

  const canSubmit =
    xLow.trim().length > 0 &&
    xHigh.trim().length > 0 &&
    yLow.trim().length > 0 &&
    yHigh.trim().length > 0;

  return (
    <div
      class="sheet-backdrop"
      onPointerDown={e => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div class="quadrant-sheet" id="quadrant-sheet" role="dialog" aria-modal="true" aria-label="2D Quadrant">
        <div class="import-sheet-hd">
          <div>
            <h3>Arrange in 2D Quadrant</h3>
            <small>Map cards across two independent semantic axes.</small>
          </div>
          <button type="button" aria-label="Close" onClick={onCancel}>
            <Icon name="x" />
          </button>
        </div>

        <div class="lens-picker-grid">
          {QUADRANT_PRESETS.map((p, idx) => (
            <button
              key={p.label}
              ref={idx === 0 ? firstPresetRef : undefined}
              type="button"
              data-quad-preset={p.label}
              onClick={() => onConfirm(p.xLow, p.xHigh, p.yLow, p.yHigh)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div class="quad-axis-group">
          <label class="quad-axis-caption">Horizontal axis (X)</label>
          <div class="custom-axis-inputs">
            <input
              data-quad-xlow="1"
              value={xLow}
              placeholder="Left (0.0)"
              onInput={e => setXLow(e.currentTarget.value)}
            />
            <span class="axis-arrow" aria-hidden="true">
              <Icon name="axis" size={14} />
            </span>
            <input
              data-quad-xhigh="1"
              value={xHigh}
              placeholder="Right (1.0)"
              onInput={e => setXHigh(e.currentTarget.value)}
            />
          </div>
        </div>

        <div class="quad-axis-group">
          <label class="quad-axis-caption">Vertical axis (Y)</label>
          <div class="custom-axis-inputs">
            <input
              data-quad-ylow="1"
              value={yLow}
              placeholder="Bottom (0.0)"
              onInput={e => setYLow(e.currentTarget.value)}
            />
            <span class="axis-arrow axis-arrow-v" aria-hidden="true">
              <Icon name="axis" size={14} />
            </span>
            <input
              data-quad-yhigh="1"
              value={yHigh}
              placeholder="Top (1.0)"
              onInput={e => setYHigh(e.currentTarget.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && canSubmit) {
                  if (e.isComposing || e.keyCode === 229) return;
                  e.preventDefault();
                  onConfirm(xLow.trim(), xHigh.trim(), yLow.trim(), yHigh.trim());
                }
              }}
            />
          </div>
        </div>

        <div class="import-sheet-footer">
          <button type="button" class="btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            class="btn-primary"
            data-quad-go="1"
            disabled={!canSubmit}
            onClick={() => onConfirm(xLow.trim(), xHigh.trim(), yLow.trim(), yHigh.trim())}
          >
            Arrange Quadrant
          </button>
        </div>
      </div>
    </div>
  );
}

void h;
