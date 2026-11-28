import { h } from 'preact';
import { useState } from 'preact/hooks';
import { ParsedUnfoldItem } from '../../shared/parsers';
import { UnfoldMode } from '../../shared/schema';
import { Icon } from '../icons';

export interface PreviewDrawerProps {
  mode: UnfoldMode;
  items: ParsedUnfoldItem[];
  onPlace: (selected: ParsedUnfoldItem[]) => void;
  onDismiss: () => void;
}

const MODE_LABELS: Record<UnfoldMode, string> = {
  parts: 'Unfold: Parts',
  logic: 'Unfold: Logic',
  terms: 'Unfold: Concepts',
  examples: 'Unfold: Examples',
  stress_test: 'Stress-Test',
};

/**
 * Unchecked-by-default Preview-and-Pick drawer ("Easy to remove, deliberate to spawn").
 */
export function PreviewDrawer({ mode, items, onPlace, onDismiss }: PreviewDrawerProps) {
  const [checked, setChecked] = useState<Set<number>>(() => new Set());

  const toggle = (idx: number) => {
    setChecked(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const allChecked = checked.size === items.length && items.length > 0;
  const toggleAll = () => {
    if (allChecked) setChecked(new Set());
    else setChecked(new Set(items.map((_, i) => i)));
  };

  const selectedItems = items.filter((_, i) => checked.has(i));

  return (
    <div class="preview-drawer" data-preview-drawer="1" onPointerDown={e => e.stopPropagation()}>
      <div class="preview-hd">
        <span class="preview-hd-title">{MODE_LABELS[mode]}</span>
        <div class="preview-hd-actions">
          <button type="button" data-p="select-all" onClick={toggleAll}>
            {allChecked ? 'Clear' : 'All'}
          </button>
          <button
            type="button"
            class="preview-close"
            data-p="close"
            title="Dismiss preview (Esc)"
            aria-label="Dismiss preview"
            onClick={onDismiss}
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      </div>

      <div class="preview-list">
        {items.map((item, idx) => (
          <label key={idx} class="preview-item">
            <input type="checkbox" checked={checked.has(idx)} onChange={() => toggle(idx)} />
            <div class="preview-item-body">
              <div class="preview-item-title">
                <span>{item.title}</span>
                <span class="preview-item-kind">{item.kind.replace(/_/g, ' ')}</span>
              </div>
              <div class="preview-item-text">{item.text}</div>
            </div>
          </label>
        ))}
      </div>

      <div class="preview-actions">
        <button type="button" class="btn-ghost" data-p="dismiss" onClick={onDismiss}>
          Cancel
        </button>
        <button
          type="button"
          class="btn-primary"
          data-p="place"
          disabled={selectedItems.length === 0}
          onClick={() => onPlace(selectedItems)}
        >
          Place {selectedItems.length} {selectedItems.length === 1 ? 'card' : 'cards'}
        </button>
      </div>
    </div>
  );
}

void h;
