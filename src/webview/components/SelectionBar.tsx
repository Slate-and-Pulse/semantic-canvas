import { Fragment, h } from 'preact';
import { useState } from 'preact/hooks';
import { SemanticAccent } from '../../shared/schema';
import { Icon } from '../icons';

const MANUAL_ACCENTS: { id: SemanticAccent; label: string }[] = [
  { id: 'blue', label: 'Blue' },
  { id: 'teal', label: 'Teal' },
  { id: 'amber', label: 'Amber' },
  { id: 'rose', label: 'Rose' },
  { id: 'purple', label: 'Purple' },
  { id: 'neutral', label: 'Neutral' },
];

export interface SelectionBarProps {
  count: number;
  hasGroupedCards: boolean;
  onOpenLenses: () => void;
  onOpenThread: () => void;
  onLinkTwo?: () => void;
  onMergeTwo?: () => void;
  onBridgeTwo?: () => void;
  onSetAccent: (accent: SemanticAccent | null) => void;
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
  onLinkTwo,
  onMergeTwo,
  onBridgeTwo,
  onSetAccent,
  onGroupSelected,
  onSynthesize,
  onUngroupSelected,
  onDeleteSelected,
  onClear,
}: SelectionBarProps) {
  const [colorOpen, setColorOpen] = useState(false);

  return (
    <Fragment>
      {colorOpen && (
        <div
          class="sel-color-pop"
          data-sel-color-pop="1"
          onPointerDown={e => e.stopPropagation()}
        >
          <span class="sel-color-pop-label">Color tag</span>
          <div class="swatch-row">
            {MANUAL_ACCENTS.map(a => (
              <button
                key={a.id}
                type="button"
                class={`swatch-dot swatch-${a.id}`}
                data-swatch={a.id}
                title={`Color ${a.label}`}
                aria-label={`Color ${a.label}`}
                onClick={() => {
                  onSetAccent(a.id);
                  setColorOpen(false);
                }}
              />
            ))}
            <button
              type="button"
              class="swatch-dot swatch-clear"
              data-swatch="clear"
              title="Clear color"
              aria-label="Clear color"
              onClick={() => {
                onSetAccent(null);
                setColorOpen(false);
              }}
            >
              ×
            </button>
          </div>
        </div>
      )}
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
        <button
          type="button"
          data-sel="color"
          class={colorOpen ? 'active' : undefined}
          title="Manually color-tag selected notes"
          onClick={() => setColorOpen(o => !o)}
        >
          <Icon name="palette" /> Color
        </button>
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
        {count === 2 && onLinkTwo && (
          <button
            type="button"
            data-sel="link"
            title="Connect these two notes with a visual link (no AI call)"
            onClick={onLinkTwo}
          >
            <Icon name="link" /> Link
          </button>
        )}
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
    </Fragment>
  );
}

void h;
