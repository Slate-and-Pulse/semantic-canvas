import { h } from 'preact';
import { Icon } from '../icons';

export interface ArrangeBarProps {
  hasChanges: boolean;
  onRunLayout: (mode: 'themes' | 'concrete' | 'cause' | 'tidy') => void;
  onOpenCustomAxis: () => void;
  onApply: () => void;
  onCancel: () => void;
}

export function ArrangeBar({
  hasChanges,
  onRunLayout,
  onOpenCustomAxis,
  onApply,
  onCancel,
}: ArrangeBarProps) {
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
      <button type="button" data-arr="tidy" onClick={() => onRunLayout('tidy')}>
        <Icon name="org" /> Resolve overlaps
      </button>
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
