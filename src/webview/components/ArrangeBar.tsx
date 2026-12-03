import { h } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../icons';

const ACCENT_PRESETS = ['Risk level', 'Confidence', 'Semantic Role'] as const;

export interface ArrangeBarProps {
  hasChanges: boolean;
  hasAccents: boolean;
  activeAccentCriterion: string | null;
  suggestedViewName: string;
  exitPromptOpen: boolean;
  onRunLayout: (mode: 'themes' | 'concrete' | 'horizon' | 'tidy') => void;
  onOpenCustomAxis: () => void;
  onOpenQuadrant: () => void;
  onApplyAccent: (criterion: string) => void;
  onClearAccents: () => void;
  onSaveAsNewView: (name?: string) => void;
  onApply: () => void;
  onCancel: () => void;
  onDismissExitPrompt: () => void;
}

export function ArrangeBar({
  hasChanges,
  hasAccents,
  activeAccentCriterion,
  suggestedViewName,
  exitPromptOpen,
  onRunLayout,
  onOpenCustomAxis,
  onOpenQuadrant,
  onApplyAccent,
  onClearAccents,
  onSaveAsNewView,
  onApply,
  onCancel,
  onDismissExitPrompt,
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
    <div class="arrange-wrap" onPointerDown={e => e.stopPropagation()}>
      {exitPromptOpen && hasChanges && (
        <div class="arrange-exit-prompt" id="arrange-exit-prompt" role="alertdialog" aria-label="Keep arrangement before editing">
          <span class="arrange-exit-msg">
            Keep this arrangement before returning to Edit?
          </span>
          <div class="arrange-exit-actions">
            <button
              type="button"
              class="btn-apply"
              data-arr-exit="save-view"
              onClick={() => onSaveAsNewView(suggestedViewName)}
            >
              <Icon name="layers" size={13} /> Save as New View &amp; Edit
            </button>
            <button
              type="button"
              data-arr-exit="apply"
              onClick={onApply}
            >
              <Icon name="check" size={13} /> Keep Here &amp; Edit
            </button>
            <button
              type="button"
              class="danger-ghost"
              data-arr-exit="discard"
              onClick={onCancel}
            >
              Discard
            </button>
            <button
              type="button"
              class="exit-close"
              aria-label="Stay in Arrange Mode"
              onClick={onDismissExitPrompt}
            >
              <Icon name="x" size={13} />
            </button>
          </div>
        </div>
      )}

      <div class="arrange-bar" id="arrange-bar">
        <div class="arrange-presets" role="group" aria-label="Layout options">
          <button type="button" data-arr="themes" onClick={() => onRunLayout('themes')}>
            <Icon name="themes" /> Group by theme
          </button>
          <button type="button" data-arr="concrete" onClick={() => onRunLayout('concrete')}>
            <Icon name="axis" /> <span>Abstract vs Concrete</span>
          </button>
          <button type="button" data-arr="horizon" onClick={() => onRunLayout('horizon')}>
            <Icon name="axis" /> <span>Short-term vs Long-term</span>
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
                      if (e.key === 'Enter') {
                        if (e.isComposing || e.keyCode === 229) return;
                        e.preventDefault();
                        submitCustom();
                      }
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
        </div>
        <div class="divider arrange-desktop-div" />
        <div class="arrange-actions" role="group" aria-label="Apply or discard arrangement">
          <button type="button" data-arr="cancel" onClick={onCancel}>
            {hasChanges ? 'Discard' : 'Cancel'}
          </button>
          <button
            type="button"
            class="btn-save-view"
            data-arr="save-view"
            disabled={!hasChanges}
            title={`Save this arrangement as a new persistent view ("${suggestedViewName}") - views store positions & axes while card text stays shared across views`}
            onClick={() => onSaveAsNewView(suggestedViewName)}
          >
            <Icon name="layers" /> Save as New View
          </button>
          <button
            type="button"
            class="btn-apply"
            data-arr="apply"
            disabled={!hasChanges}
            title="Apply this arrangement onto the current view and return to Edit Mode"
            onClick={onApply}
          >
            <Icon name="check" /> Apply Layout
          </button>
        </div>
      </div>
    </div>
  );
}

void h;
