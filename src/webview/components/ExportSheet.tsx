import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../icons';

export type SynthesisFormat =
  | 'Structured Document'
  | 'Software Specification'
  | 'Executive Brief'
  | 'Custom';

export type SynthesisDestination = 'tab' | 'file';

export interface ExportSheetProps {
  totalCards: number;
  selectedCount: number;
  busy: boolean;
  isWeb?: boolean;
  onSynthesize: (
    format: SynthesisFormat,
    useSelection: boolean,
    customInstructions: string,
    destination: SynthesisDestination
  ) => void;
  onClose: () => void;
}

const FORMATS: { id: SynthesisFormat; desc: string }[] = [
  { id: 'Structured Document', desc: 'Cohesive prose organized by group headings and citations.' },
  { id: 'Software Specification', desc: 'Requirements, architecture, edge cases, and open questions.' },
  { id: 'Executive Brief', desc: 'Crisp high-level takeaways, risks, and decisions.' },
  { id: 'Custom', desc: 'Specify your own target audience, tone, or structure.' },
];

export function ExportSheet({
  totalCards,
  selectedCount,
  busy,
  isWeb,
  onSynthesize,
  onClose,
}: ExportSheetProps) {
  const [format, setFormat] = useState<SynthesisFormat>('Structured Document');
  const [useSelection, setUseSelection] = useState(selectedCount >= 2);
  const [custom, setCustom] = useState('');
  const primaryRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    primaryRef.current?.focus();
  }, []);

  return (
    <div
      class="sheet-backdrop"
      onPointerDown={e => {
        e.stopPropagation();
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        class="import-sheet"
        id="export-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Synthesize to Markdown"
      >
        <div class="import-sheet-hd">
          <div>
            <h3>Synthesize into Markdown Document</h3>
            <small>
              {isWeb ? (
                <>
                  Turn your spatial canvas into a cohesive document - open in a preview or download
                  as a <code>.md</code> file.
                </>
              ) : (
                <>
                  Turn your spatial canvas into a cohesive document - open in a new editor tab or
                  save directly to a <code>.md</code> file.
                </>
              )}
            </small>
          </div>
          <button type="button" aria-label="Close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>

        {selectedCount >= 2 && (
          <div class="export-scope">
            <button
              type="button"
              class={useSelection ? 'active' : undefined}
              onClick={() => setUseSelection(true)}
            >
              Selected ({selectedCount} cards)
            </button>
            <button
              type="button"
              class={!useSelection ? 'active' : undefined}
              onClick={() => setUseSelection(false)}
            >
              Whole canvas ({totalCards} cards)
            </button>
          </div>
        )}

        <div class="export-formats">
          {FORMATS.map(f => (
            <button
              key={f.id}
              type="button"
              data-exp-fmt={f.id}
              class={`import-mode-card${format === f.id ? ' active' : ''}`}
              onClick={() => setFormat(f.id)}
            >
              <span>{f.id}</span>
              <small>{f.desc}</small>
            </button>
          ))}
        </div>

        <input
          class="export-custom-input"
          value={custom}
          onInput={e => setCustom(e.currentTarget.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !busy && totalCards > 0) {
              if (e.isComposing || e.keyCode === 229) return;
              e.preventDefault();
              onSynthesize(format, useSelection, custom, 'tab');
            }
          }}
          placeholder="Optional instructions (e.g., audience, length, tone)…"
        />

        <div class="import-sheet-footer">
          <button type="button" class="btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            class="btn-ghost"
            data-exp-save-file="1"
            disabled={busy || totalCards === 0}
            onClick={() => onSynthesize(format, useSelection, custom, 'file')}
          >
            {busy ? 'Synthesizing…' : isWeb ? 'Download .md…' : 'Save to .md File…'}
          </button>
          <button
            ref={primaryRef}
            type="button"
            class="btn-primary"
            data-exp-confirm="1"
            disabled={busy || totalCards === 0}
            onClick={() => onSynthesize(format, useSelection, custom, 'tab')}
          >
            {busy ? 'Synthesizing…' : isWeb ? 'Preview Markdown' : 'Open in Editor Tab'}
          </button>
        </div>
      </div>
    </div>
  );
}

void h;
