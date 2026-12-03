import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Card, MergeIntent } from '../../shared/schema';
import { Icon } from '../icons';

export interface MergeSheetProps {
  source: Card;
  target: Card;
  initialSteer?: string;
  preferredIntent?: MergeIntent;
  onConfirm: (intent: MergeIntent, steer: string) => void;
  onGroup: (groupName: string) => void;
  onLink?: (label: string) => void;
  onCancel: () => void;
}

export function MergeSheet({
  source,
  target,
  initialSteer = '',
  preferredIntent,
  onConfirm,
  onGroup,
  onLink,
  onCancel,
}: MergeSheetProps) {
  const [steer, setSteer] = useState(initialSteer);
  const firstBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    firstBtnRef.current?.focus();
  }, []);

  return (
    <div id="intent" role="dialog" aria-label="Merge, group, or link cards">
      <div class="it">
        <span id="itt">
          Combine “{source.title || 'Card'}” + “{target.title || 'Card'}”
        </span>
        <button id="itx" type="button" aria-label="Cancel" onClick={onCancel}>
          <Icon name="x" />
        </button>
      </div>
      <div class="ib">
        <button
          ref={firstBtnRef}
          type="button"
          data-i="synthesize"
          class={preferredIntent === 'synthesize' ? 'preferred' : undefined}
          onClick={() => onConfirm('synthesize', steer)}
        >
          <Icon name="merge" />
          Synthesize
          <small>combine into a new insight</small>
        </button>
        <button
          type="button"
          data-i="compare"
          class={preferredIntent === 'compare' ? 'preferred' : undefined}
          onClick={() => onConfirm('compare', steer)}
        >
          <Icon name="compare" />
          Compare
          <small>shared ground &amp; tensions</small>
        </button>
        <button
          type="button"
          data-i="resolve"
          class={preferredIntent === 'resolve' ? 'preferred' : undefined}
          onClick={() => onConfirm('resolve', steer)}
        >
          <Icon name="resolve" />
          Resolve
          <small>reconcile a tradeoff</small>
        </button>
        <button
          type="button"
          data-i="group"
          onClick={() => onGroup(steer)}
        >
          <Icon name="themes" />
          Group
          <small>keep separate in a group</small>
        </button>
        {onLink && (
          <button
            type="button"
            data-i="link"
            onClick={() => onLink(steer)}
          >
            <Icon name="link" />
            Link
            <small>connect with an edge</small>
          </button>
        )}
      </div>
      <input
        id="steer"
        value={steer}
        onInput={e => setSteer(e.currentTarget.value)}
        placeholder="Optional: steer merge, name the group, or label the link…"
        autocomplete="off"
      />
    </div>
  );
}

void h;
