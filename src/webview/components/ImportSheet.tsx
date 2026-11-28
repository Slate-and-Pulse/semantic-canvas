import { h } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../icons';
import { ParsedImportDoc, ParsedSection } from '../importParser';

export type ImportStrategy = 'distill' | 'outline' | 'single';

export interface ImportSheetProps {
  parsed: ParsedImportDoc;
  busy: boolean;
  onConfirm: (strategy: ImportStrategy, selectedSections: ParsedSection[]) => void;
  onCancel: () => void;
}

export function ImportSheet({ parsed, busy, onConfirm, onCancel }: ImportSheetProps) {
  const defaultStrategy: ImportStrategy = parsed.sections.length >= 4 ? 'distill' : 'outline';
  const [strategy, setStrategy] = useState<ImportStrategy>(defaultStrategy);
  const [selectedIdx, setSelectedIdx] = useState<Set<number>>(
    () => new Set(parsed.sections.slice(0, 8).map((_, i) => i))
  );

  const toggleSection = (idx: number) => {
    setSelectedIdx(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const chosenSections = parsed.sections.filter((_, i) => selectedIdx.has(i));

  return (
    <div class="sheet-backdrop" onPointerDown={e => e.stopPropagation()}>
      <div class="import-sheet" id="import-sheet" role="dialog" aria-label="Import document">
        <div class="import-sheet-hd">
          <div>
            <h3>Import “{parsed.title}”</h3>
            <small>
              {parsed.totalWords.toLocaleString()} words · {parsed.sections.length}{' '}
              {parsed.sections.length === 1 ? 'section' : 'major sections'}
            </small>
          </div>
          <button type="button" aria-label="Close" onClick={onCancel}>
            <Icon name="x" />
          </button>
        </div>

        <div class="import-modes">
          <button
            type="button"
            data-imp-mode="distill"
            class={`import-mode-card${strategy === 'distill' ? ' active' : ''}`}
            onClick={() => setStrategy('distill')}
          >
            <span>
              <Icon name="sparkle" size={14} /> Distill Concepts
            </span>
            <small>Extract 4–7 titled conceptual cards for clean navigation (recommended).</small>
          </button>

          <button
            type="button"
            data-imp-mode="outline"
            class={`import-mode-card${strategy === 'outline' ? ' active' : ''}`}
            onClick={() => setStrategy('outline')}
          >
            <span>
              <Icon name="parts" size={14} /> Outline Sections
            </span>
            <small>Pick major headings to place in a tidy numbered group.</small>
          </button>

          <button
            type="button"
            data-imp-mode="single"
            class={`import-mode-card${strategy === 'single' ? ' active' : ''}`}
            onClick={() => setStrategy('single')}
          >
            <span>
              <Icon name="doc" size={14} /> Single Card
            </span>
            <small>Place as one document card you can Lens or Unfold on demand.</small>
          </button>
        </div>

        {strategy === 'outline' && (
          <div class="import-section-list">
            {parsed.sections.map((sec, idx) => (
              <label key={idx} class="preview-item">
                <input
                  type="checkbox"
                  checked={selectedIdx.has(idx)}
                  onChange={() => toggleSection(idx)}
                />
                <div class="preview-item-body">
                  <div class="preview-item-title">
                    <span>
                      {idx + 1}. {sec.title}
                    </span>
                    <span class="preview-item-kind">{sec.wordCount} words</span>
                  </div>
                  <div class="preview-item-text">{sec.text.slice(0, 120)}…</div>
                </div>
              </label>
            ))}
          </div>
        )}

        <div class="import-sheet-footer">
          <button type="button" class="btn-ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            class="btn-primary"
            data-imp-confirm="1"
            disabled={busy || (strategy === 'outline' && chosenSections.length === 0)}
            onClick={() => onConfirm(strategy, chosenSections)}
          >
            {busy
              ? 'Distilling…'
              : strategy === 'distill'
                ? 'Distill into Concept Cards'
                : strategy === 'outline'
                  ? `Import ${chosenSections.length} ${chosenSections.length === 1 ? 'section' : 'sections'}`
                  : 'Import as 1 Card'}
          </button>
        </div>
      </div>
    </div>
  );
}

void h;
