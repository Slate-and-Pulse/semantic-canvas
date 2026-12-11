import { h } from 'preact';
import { useState } from 'preact/hooks';
import { CustomPersona, PERSONA_MODE_META } from '../../shared/personas';
import { CORE_PERSONA_LENS_IDS, LensPreset, resolveLensPresetId } from '../../shared/schema';

export interface LensPickerProps {
  presets: LensPreset[];
  customPersonas?: CustomPersona[];
  onPick: (presetId: string | null, label: string, prompt: string) => void;
  onPickCustomPersona?: (persona: CustomPersona) => void;
  onManagePersonas?: () => void;
  onClose: () => void;
}

export function LensPicker({
  presets,
  customPersonas = [],
  onPick,
  onPickCustomPersona,
  onManagePersonas,
  onClose,
}: LensPickerProps) {
  const [customPrompt, setCustomPrompt] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [hoveredDesc, setHoveredDesc] = useState<string | null>(null);

  const isCore = (p: LensPreset) => {
    const resolved = resolveLensPresetId(p.id);
    return Boolean(
      CORE_PERSONA_LENS_IDS.has(p.id) || (resolved && CORE_PERSONA_LENS_IDS.has(resolved))
    );
  };

  const corePresets = presets.filter(isCore);
  const extraPresets = presets.filter(p => !isCore(p));
  const visiblePresets =
    corePresets.length > 0 ? (showMore ? [...corePresets, ...extraPresets] : corePresets) : presets;

  const submitCustom = () => {
    const trimmed = customPrompt.trim();
    if (!trimmed) return;
    const label = trimmed.length > 26 ? trimmed.slice(0, 26) + '…' : trimmed;
    onPick(null, label, trimmed);
    setCustomPrompt('');
  };

  return (
    <div class="lens-picker" data-lens-picker="1" onPointerDown={e => e.stopPropagation()}>
      <div class="lens-picker-hd">In-Place Lenses</div>
      <div class="lens-picker-grid">
        {visiblePresets.map(p => (
          <button
            key={p.id}
            type="button"
            data-preset={p.id}
            title={p.bestFor || p.prompt}
            onMouseEnter={() => setHoveredDesc(p.bestFor || p.prompt)}
            onMouseLeave={() => setHoveredDesc(null)}
            onFocus={() => setHoveredDesc(p.bestFor || p.prompt)}
            onBlur={() => setHoveredDesc(null)}
            onClick={() => onPick(p.id, p.label, p.prompt)}
          >
            {p.label}
          </button>
        ))}
        {corePresets.length > 0 && extraPresets.length > 0 && (
          <button
            type="button"
            class="lens-more-btn"
            data-lens-more="1"
            onClick={() => setShowMore(v => !v)}
          >
            {showMore ? 'Less' : `+ More (${extraPresets.length})`}
          </button>
        )}
      </div>
      {(customPersonas.length > 0 || onManagePersonas) && (
        <div class="lens-picker-saved">
          {customPersonas.length > 0 && (
            <div class="lens-picker-grid">
              {customPersonas.map(cp => (
                <button
                  key={cp.id}
                  type="button"
                  data-custom-reviewer={cp.id}
                  title={`${PERSONA_MODE_META[cp.mode].label}: ${cp.description}`}
                  onMouseEnter={() =>
                    setHoveredDesc(`${PERSONA_MODE_META[cp.mode].label}: ${cp.description}`)
                  }
                  onMouseLeave={() => setHoveredDesc(null)}
                  onClick={() => onPickCustomPersona?.(cp)}
                >
                  {cp.name}
                </button>
              ))}
            </div>
          )}
          {onManagePersonas && (
            <button
              type="button"
              class="lens-manage-btn"
              data-lens-manage-custom="1"
              onClick={() => {
                onClose();
                onManagePersonas();
              }}
            >
              + Saved stakeholder lenses...
            </button>
          )}
        </div>
      )}
      <div class="lens-picker-hint" data-lens-hint="1">
        {hoveredDesc || 'Reframe in place without duplicating - hover a lens to preview its angle.'}
      </div>
      <div class="lens-picker-custom">
        <input
          value={customPrompt}
          placeholder="Custom lens prompt (e.g. 'Summarize for a CFO')…"
          onInput={e => setCustomPrompt(e.currentTarget.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              if (e.isComposing || e.keyCode === 229) return;
              e.preventDefault();
              submitCustom();
            }
            if (e.key === 'Escape') onClose();
          }}
        />
        <button type="button" data-lens-go="1" onClick={submitCustom}>
          Apply
        </button>
      </div>
    </div>
  );
}

void h;
