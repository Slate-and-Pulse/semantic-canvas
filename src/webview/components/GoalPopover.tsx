import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../icons';
import { fmtMod } from '../shortcuts';

const GOAL_TEMPLATES: { label: string; text: string }[] = [
  {
    label: 'Solve a problem',
    text: 'Work through trade-offs and uncover hidden assumptions to reach a concrete decision.',
  },
  {
    label: 'Prioritize tasks',
    text: 'Keep items concrete and actionable; distinguish urgent blockers from quick wins.',
  },
  {
    label: 'Critique an article',
    text: 'Surface key claims, missing evidence, and real-world counter-examples.',
  },
  {
    label: 'Draft a spec',
    text: 'Turn rough cards into clear requirements, constraints, and open questions.',
  },
];

export interface GoalPopoverProps {
  goal: string;
  unlockedCardCount: number;
  onSave: (goal: string) => void;
  onRefreshUnlocked: (goal: string) => void;
  onClose: () => void;
}

export function GoalPopover({
  goal,
  unlockedCardCount,
  onSave,
  onRefreshUnlocked,
  onClose,
}: GoalPopoverProps) {
  const [draft, setDraft] = useState(goal);
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const trimmed = draft.trim();
  const hasChanged = trimmed !== goal.trim();

  useEffect(() => {
    taRef.current?.focus();
  }, []);

  return (
    <div id="goalm" role="dialog" aria-label="Canvas goal and context" onPointerDown={e => e.stopPropagation()}>
      <div class="help-hd">
        <span>Canvas Goal &amp; Context</span>
        <button type="button" aria-label="Close goal popover" onClick={onClose}>
          <Icon name="x" size={14} />
        </button>
      </div>
      <p class="goal-desc">
        Tell AI what you are working toward. Passed alongside surrounding card context to keep
        titles, lenses, unfolds, and layouts sharp and relevant.
      </p>
      <textarea
        ref={taRef}
        class="goal-ta"
        data-goal-input="1"
        rows={3}
        value={draft}
        placeholder="e.g., Prioritizing Q3 launch tasks for a 4-person engineering team…"
        onInput={e => setDraft(e.currentTarget.value)}
        onKeyDown={e => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            if (e.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            onSave(draft);
          }
        }}
      />
      <div class="goal-templates">
        {GOAL_TEMPLATES.map(tpl => (
          <button
            key={tpl.label}
            type="button"
            data-goal-tpl={tpl.label}
            onClick={() => setDraft(tpl.text)}
          >
            {tpl.label}
          </button>
        ))}
      </div>
      <div class="goal-actions">
        {goal.trim().length > 0 && (
          <button
            type="button"
            class="goal-clear-btn"
            data-goal-clear="1"
            onClick={() => {
              setDraft('');
              onSave('');
            }}
          >
            Clear
          </button>
        )}
        <button
          type="button"
          class="goal-save-btn"
          data-goal-save="1"
          disabled={!hasChanged}
          title={`Save goal (${fmtMod('Enter')})`}
          onClick={() => onSave(draft)}
        >
          <Icon name="check" size={13} /> Save Goal
        </button>
      </div>
      {unlockedCardCount > 0 && trimmed.length > 0 && (
        <button
          type="button"
          class="goal-refresh-btn"
          data-goal-refresh="1"
          title="Refresh AI titles and summaries for cards you haven't manually edited"
          onClick={() => onRefreshUnlocked(draft)}
        >
          <Icon name="redo" size={13} /> Refresh AI summaries ({unlockedCardCount} auto-summarized{' '}
          {unlockedCardCount === 1 ? 'card' : 'cards'})
        </button>
      )}
    </div>
  );
}

void h;
