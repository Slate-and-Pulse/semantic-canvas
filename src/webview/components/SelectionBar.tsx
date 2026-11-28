import { h } from 'preact';
import { Icon } from '../icons';

export interface SelectionBarProps {
  count: number;
  onOpenLenses: () => void;
  onMergeTwo?: () => void;
  onDeleteSelected: () => void;
  onClear: () => void;
}

export function SelectionBar({
  count,
  onOpenLenses,
  onMergeTwo,
  onDeleteSelected,
  onClear,
}: SelectionBarProps) {
  return (
    <div class="sel-bar" id="sel-bar" onPointerDown={e => e.stopPropagation()}>
      <span class="sel-count">{count} selected</span>
      <button type="button" data-sel="lens" onClick={onOpenLenses}>
        <Icon name="lens" /> Lenses
      </button>
      {count === 2 && onMergeTwo && (
        <button type="button" data-sel="merge" onClick={onMergeTwo}>
          <Icon name="merge" /> Merge
        </button>
      )}
      <button type="button" class="danger" data-sel="del" onClick={onDeleteSelected}>
        <Icon name="trash" /> Delete
      </button>
      <button type="button" data-sel="clear" title="Clear selection (Esc)" onClick={onClear}>
        <Icon name="x" />
      </button>
    </div>
  );
}

void h;
