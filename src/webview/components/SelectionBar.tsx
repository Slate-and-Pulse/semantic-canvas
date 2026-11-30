import { h } from 'preact';
import { Icon } from '../icons';

export interface SelectionBarProps {
  count: number;
  hasGroupedCards: boolean;
  onOpenLenses: () => void;
  onOpenThread: () => void;
  onMergeTwo?: () => void;
  onBridgeTwo?: () => void;
  onGroupSelected: () => void;
  onSynthesize: () => void;
  onUngroupSelected: () => void;
  onDeleteSelected: () => void;
  onClear: () => void;
}

export function SelectionBar({
  count,
  hasGroupedCards,
  onOpenLenses,
  onOpenThread,
  onMergeTwo,
  onBridgeTwo,
  onGroupSelected,
  onSynthesize,
  onUngroupSelected,
  onDeleteSelected,
  onClear,
}: SelectionBarProps) {
  return (
    <div class="sel-bar" id="sel-bar" onPointerDown={e => e.stopPropagation()}>
      <span class="sel-count" title="Drag any selected note to move all selected notes together">
        {count} selected <small class="sel-drag-hint">· drag to move</small>
      </span>
      <button type="button" data-sel="group" onClick={onGroupSelected}>
        <Icon name="themes" /> Group
      </button>
      {hasGroupedCards && (
        <button type="button" data-sel="ungroup" onClick={onUngroupSelected}>
          Ungroup
        </button>
      )}
      <button type="button" class="danger" data-sel="del" onClick={onDeleteSelected}>
        <Icon name="trash" /> Delete
      </button>
      <div class="sel-sep" aria-hidden="true" />
      <button type="button" data-sel="lens" onClick={onOpenLenses}>
        <Icon name="lens" /> Lenses
      </button>
      <button type="button" data-sel="thread" onClick={onOpenThread}>
        <Icon name="chat" /> Ask / Debate
      </button>
      {count === 2 && onBridgeTwo && (
        <button type="button" data-sel="bridge" onClick={onBridgeTwo}>
          <Icon name="bridge" /> Bridge
        </button>
      )}
      {count === 2 && onMergeTwo && (
        <button type="button" data-sel="merge" onClick={onMergeTwo}>
          <Icon name="merge" /> Merge
        </button>
      )}
      <button type="button" data-sel="synthesize" onClick={onSynthesize}>
        <Icon name="sparkle" /> Synthesize .md
      </button>
      <button type="button" data-sel="clear" title="Clear selection (Esc)" onClick={onClear}>
        <Icon name="x" />
      </button>
    </div>
  );
}

void h;
