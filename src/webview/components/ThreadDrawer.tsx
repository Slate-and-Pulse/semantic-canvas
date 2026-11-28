import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Card } from '../../shared/schema';
import { Icon } from '../icons';

export interface ThreadTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedTitle?: string;
  suggestedSummary?: string;
  followUps?: string[];
}

export interface ThreadDrawerProps {
  anchorCards: Card[];
  turns: ThreadTurn[];
  busy: boolean;
  onSend: (message: string) => void;
  onSpawnCard: (turn: ThreadTurn) => void;
  onAppendToCard?: (turn: ThreadTurn) => void;
  onCopyText: (text: string) => void;
  onClear: () => void;
  onClose: () => void;
}

const STARTER_PROMPTS = [
  'Debate this — challenge my core assumption',
  'Ask me 3 sharp probing questions about this',
  'What are the most concrete next steps?',
  'What blind spots or missing angles am I overlooking?',
];

export function ThreadDrawer({
  anchorCards,
  turns,
  busy,
  onSend,
  onSpawnCard,
  onAppendToCard,
  onCopyText,
  onClear,
  onClose,
}: ThreadDrawerProps) {
  const [draft, setDraft] = useState('');
  const feedRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [turns.length, busy]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = () => {
    const q = draft.trim();
    if (!q || busy) return;
    setDraft('');
    onSend(q);
  };

  const latestAssistantIdx = (() => {
    for (let i = turns.length - 1; i >= 0; i -= 1) {
      if (turns[i].role === 'assistant') return i;
    }
    return -1;
  })();

  const anchorLabel =
    anchorCards.length === 1
      ? anchorCards[0].title || 'Note'
      : `${anchorCards.length} selected cards`;

  return (
    <aside
      id="thread-drawer"
      class="thread-drawer"
      role="dialog"
      aria-label="Ask and debate thread"
      onPointerDown={e => e.stopPropagation()}
    >
      <div class="thread-hd">
        <div class="thread-hd-title">
          <div class="thread-hd-kicker">
            <Icon name="chat" size={14} /> Ask &amp; Debate
          </div>
          <div class="thread-hd-anchor" title={anchorLabel}>
            {anchorLabel}
          </div>
        </div>
        <div class="thread-hd-actions">
          {turns.length > 0 && (
            <button
              type="button"
              class="thread-icon-btn"
              title="Clear thread"
              onClick={onClear}
            >
              Clear
            </button>
          )}
          <button
            type="button"
            class="thread-icon-btn"
            data-thread-close="1"
            aria-label="Close thread (Esc)"
            onClick={onClose}
          >
            <Icon name="x" size={16} />
          </button>
        </div>
      </div>

      <div class="thread-feed" ref={feedRef}>
        {turns.length === 0 ? (
          <div class="thread-empty">
            <p>
              Start a quick debate, ask follow-up questions, or test next steps grounded in{' '}
              <b>{anchorLabel}</b> and your board context.
            </p>
            <div class="thread-starters">
              {STARTER_PROMPTS.map(prompt => (
                <button
                  key={prompt}
                  type="button"
                  data-thread-starter={prompt}
                  disabled={busy}
                  onClick={() => onSend(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          turns.map((turn, idx) => (
            <div key={turn.id} class={`thread-turn ${turn.role}`}>
              <div class="thread-bubble selectable">{turn.text}</div>
              {turn.role === 'assistant' && (
                <div class="thread-turn-actions">
                  <button
                    type="button"
                    data-thread-spawn={turn.id}
                    title="Create a new linked card on the board from this reply"
                    onClick={() => onSpawnCard(turn)}
                  >
                    <Icon name="detach" size={12} /> Spawn card
                  </button>
                  {anchorCards.length === 1 && onAppendToCard && (
                    <button
                      type="button"
                      data-thread-append={turn.id}
                      title="Append this reply to the card text"
                      onClick={() => onAppendToCard(turn)}
                    >
                      <Icon name="continue" size={12} /> Append
                    </button>
                  )}
                  <button
                    type="button"
                    title="Copy reply"
                    onClick={() => onCopyText(turn.text)}
                  >
                    <Icon name="copy" size={12} /> Copy
                  </button>
                </div>
              )}
              {idx === latestAssistantIdx && turn.followUps && turn.followUps.length > 0 && !busy && (
                <div class="thread-followups">
                  {turn.followUps.map(fu => (
                    <button
                      key={fu}
                      type="button"
                      data-thread-followup="1"
                      onClick={() => onSend(fu)}
                    >
                      {fu}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
        {busy && <div class="thread-thinking">Thinking…</div>}
      </div>

      <div class="thread-composer">
        <textarea
          ref={inputRef}
          data-thread-input="1"
          rows={2}
          value={draft}
          placeholder="Ask a follow-up, push back, or explore an angle…"
          onInput={e => setDraft(e.currentTarget.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button
          type="button"
          class="thread-send-btn"
          data-thread-send="1"
          disabled={busy || !draft.trim()}
          onClick={submit}
        >
          Send
        </button>
      </div>
    </aside>
  );
}

void h;
