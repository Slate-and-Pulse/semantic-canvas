import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../icons';

export interface CustomAxisSheetProps {
  onConfirm: (low: string, high: string) => void;
  onCancel: () => void;
}

const AXIS_PRESETS: [string, string][] = [
  ['Effort', 'Impact'],
  ['Cause', 'Effect'],
  ['Known', 'Unknown'],
  ['Low Risk', 'High Risk'],
  ['Problem', 'Solution'],
];

export function CustomAxisSheet({ onConfirm, onCancel }: CustomAxisSheetProps) {
  const [low, setLow] = useState('Low Effort');
  const [high, setHigh] = useState('High Impact');
  const firstPresetRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    firstPresetRef.current?.focus();
  }, []);

  const canSubmit = low.trim().length > 0 && high.trim().length > 0;

  return (
    <div
      class="sheet-backdrop"
      onPointerDown={e => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div class="custom-axis-sheet" id="custom-axis-sheet" role="dialog" aria-modal="true" aria-label="Custom axis">
        <div class="import-sheet-hd">
          <div>
            <h3>Arrange Along Custom Axis</h3>
            <small>Pick a preset spectrum or define your own endpoints.</small>
          </div>
          <button type="button" aria-label="Close" onClick={onCancel}>
            <Icon name="x" />
          </button>
        </div>

        <div class="lens-picker-grid">
          {AXIS_PRESETS.map(([l, hLabel], idx) => (
            <button
              key={`${l}-${hLabel}`}
              ref={idx === 0 ? firstPresetRef : undefined}
              type="button"
              data-axis-preset={`${l}:${hLabel}`}
              onClick={() => onConfirm(l, hLabel)}
            >
              <span>{l} vs {hLabel}</span>
            </button>
          ))}
        </div>

        <div class="custom-axis-inputs">
          <input
            data-axis-low="1"
            value={low}
            placeholder="Left end (0.0)"
            onInput={e => setLow(e.currentTarget.value)}
          />
          <span class="axis-arrow" aria-hidden="true">
            <Icon name="axis" size={14} />
          </span>
          <input
            data-axis-high="1"
            value={high}
            placeholder="Right end (1.0)"
            onInput={e => setHigh(e.currentTarget.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && canSubmit) {
                if (e.isComposing || e.keyCode === 229) return;
                e.preventDefault();
                onConfirm(low.trim(), high.trim());
              }
            }}
          />
        </div>

        <div class="import-sheet-footer">
          <button type="button" class="btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            class="btn-primary"
            data-axis-go="1"
            disabled={!canSubmit}
            onClick={() => onConfirm(low.trim(), high.trim())}
          >
            Arrange Axis
          </button>
        </div>
      </div>
    </div>
  );
}

void h;
