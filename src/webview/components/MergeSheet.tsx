import { h } from 'preact';
import { useState } from 'preact/hooks';
import { Card, MergeIntent } from '../../shared/schema';
import { Icon } from '../icons';

export interface MergeSheetProps {
  source: Card;
  target: Card;
  onConfirm: (intent: MergeIntent, steer: string) => void;
  onCancel: () => void;
}

export function MergeSheet({ source, target, onConfirm, onCancel }: MergeSheetProps) {
  const [steer, setSteer] = useState('');

  return (
    <div id="intent" role="dialog" aria-label="Merge cards">
      <div class="it">
        <span id="itt">
          Merge “{source.title || 'Note'}” + “{target.title || 'Note'}”
        </span>
        <button id="itx" type="button" aria-label="Cancel" onClick={onCancel}>
          <Icon name="x" />
        </button>
      </div>
      <div class="ib">
        <button type="button" data-i="synthesize" onClick={() => onConfirm('synthesize', steer)}>
          <Icon name="merge" />
          Synthesize
          <small>find the new idea</small>
        </button>
        <button type="button" data-i="compare" onClick={() => onConfirm('compare', steer)}>
          <Icon name="compare" />
          Compare
          <small>agree and differ</small>
        </button>
        <button type="button" data-i="resolve" onClick={() => onConfirm('resolve', steer)}>
          <Icon name="resolve" />
          Resolve
          <small>reconcile a conflict</small>
        </button>
      </div>
      <input
        id="steer"
        value={steer}
        onInput={e => setSteer(e.currentTarget.value)}
        placeholder="Steer (optional): toward a decision, a question…"
        autocomplete="off"
      />
    </div>
  );
}

void h;
