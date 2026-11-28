import { h } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../icons';

const ACCENT_PRESETS = ['Risk level', 'Confidence', 'Semantic Role'] as const;

export interface ArrangeBarProps {
  hasChanges: boolean;
  hasAccents: boolean;
  activeAccentCriterion: string | null;
  onRunLayout: (mode: 'themes' | 'concrete' | 'cause' | 'tidy') => void;
  onOpenCustomAxis: () => void;
  onOpenQuadrant: () => void;
  onApplyAccent: (criterion: string) => void;
  onClearAccents: () => void;
  onApply: () => void;
  onCancel: () => void;
}

export function ArrangeBar({
  hasChanges,
  hasAccents,
  activeAccentCriterion,
  onRunLayout,
  onOpenCustomAxis,
  onOpenQuadrant,
  onApplyAccent,
  onClearAccents,
  onApply,
  onCancel,
}: ArrangeBarProps) {
  const [accentMenuOpen, setAccentMenuOpen] = useState(false);
  const [customCriterion, setCustomCriterion] = useState('');

  const submitCustom = () => {
    const c = customCriterion.trim();
    if (!c) return;
    setCustomCriterion('');
    setAccentMenuOpen(false);
    onApplyAccent(c);
  };

  return (
    <div class="arrange-bar" id="arrange-bar" onPointerDown={e => e.stopPropagation()}>
      <button type="button" data-arr="themes" onClick={() => onRunLayout('themes')}>
        <Icon name="themes" /> Group by theme
      </button>
      <button type="button" data-arr="concrete" onClick={() => onRunLayout('concrete')}>
        <Icon name="axis" /> Abstract ↔ Concrete
      </button>
      <button type="button" data-arr="cause" onClick={() => onRunLayout('cause')}>
        <Icon name="axis" /> Cause ↔ Effect
      </button>
      <button type="button" data-arr="custom-axis" onClick={onOpenCustomAxis}>
        <Icon name="axis" /> Custom axis…
      </button>
      <button type="button" data-arr="quadrant" onClick={onOpenQuadrant}>
        <Icon name="quadrant" /> 2D Quadrant…
      </button>
      <button type="button" data-arr="tidy" onClick={() => onRunLayout('tidy')}>
        <Icon name="org" /> Resolve overlaps
      </button>
      <div class="divider" />
      <div class="accent-menu-wrap">
        <button
          type="button"
          data-arr="accent-menu"
          class={hasAccents || accentMenuOpen ? 'active' : undefined}
          onClick={() => setAccentMenuOpen(o => !o)}
          title="Overlay theme-aware semantic color accents on cards"
        >
          <Icon name="palette" />
          {activeAccentCriterion ? `Color: ${activeAccentCriterion}` : 'Color Accent'}
        </button>
        {accentMenuOpen && (
          <div class="accent-popover" id="accent-popover">
            <div class="accent-pop-hd">Color cards by…</div>
            <div class="accent-pop-presets">
              {ACCENT_PRESETS.map(preset => (
                <button
                  key={preset}
                  type="button"
                  data-accent-preset={preset}
                  onClick={() => {
                    setAccentMenuOpen(false);
                    onApplyAccent(preset);
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>
            <div class="accent-pop-custom">
              <input
                data-accent-custom="1"
                value={customCriterion}
                placeholder="Custom criterion…"
                onInput={e => setCustomCriterion(e.currentTarget.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') submitCustom();
                }}
              />
              <button
                type="button"
                data-accent-go="1"
                disabled={!customCriterion.trim()}
                onClick={submitCustom}
              >
                Color
              </button>
            </div>
            {hasAccents && (
              <button
                type="button"
                class="accent-clear-btn"
                data-accent-clear="1"
                onClick={() => {
                  setAccentMenuOpen(false);
                  onClearAccents();
                }}
              >
                Clear colors
              </button>
            )}
          </div>
        )}
      </div>
      <div class="divider" />
      <button type="button" data-arr="cancel" onClick={onCancel}>
        Cancel
      </button>
      <button
        type="button"
        class="btn-apply"
        data-arr="apply"
        disabled={!hasChanges}
        onClick={onApply}
      >
        <Icon name="check" /> Apply Layout
      </button>
    </div>
  );
}

void h;
