import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Card } from '../../shared/schema';
import { Icon } from '../icons';
import { MarkdownView } from '../markdown';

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
  isWholeCanvas?: boolean;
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
  isWholeCanvas = false,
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
  const [fontSize, setFontSize] = useState(15);
  const [drawerWidth, setDrawerWidth] = useState(500);
  const [wide, setWide] = useState(false);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const resizeRef = useRef<{ startX: number; startW: number } | null>(null);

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

  const anchorLabel = isWholeCanvas
    ? `Entire canvas (${anchorCards.length} cards)`
    : anchorCards.length === 1
      ? anchorCards[0].title || 'Note'
      : `${anchorCards.length} selected cards`;

  const effectiveWidth = wide
    ? 'min(760px, calc(100vw - 24px))'
    : `min(${drawerWidth}px, calc(100vw - 24px))`;

  return (
    <aside
      id="thread-drawer"
      class="thread-drawer"
      role="dialog"
      aria-label="Ask and debate thread"
      style={{
        width: effectiveWidth,
        ['--thread-fs' as string]: `${fontSize}px`,
      }}
      onPointerDown={e => e.stopPropagation()}
    >
      <div
        class="thread-resize-handle"
        data-thread-resize="1"
        title="Drag to resize Ask & Debate panel"
        onPointerDown={e => {
          e.stopPropagation();
          e.preventDefault();
          const curW = (e.currentTarget.parentElement as HTMLElement | null)?.offsetWidth || drawerWidth;
          resizeRef.current = { startX: e.clientX, startW: curW };
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          if (!resizeRef.current) return;
          const dx = resizeRef.current.startX - e.clientX;
          const maxW = Math.max(460, Math.round(window.innerWidth * 0.85));
          setWide(false);
          setDrawerWidth(Math.max(360, Math.min(maxW, Math.round(resizeRef.current.startW + dx))));
        }}
        onPointerUp={() => {
          resizeRef.current = null;
        }}
        onPointerCancel={() => {
          resizeRef.current = null;
        }}
      />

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
          <div class="reader-font-ctl" aria-label="Text size">
            <button
              type="button"
              data-thread-fs="down"
              title="Decrease text size"
              disabled={fontSize <= 13}
              onClick={() => setFontSize(s => Math.max(13, s - 1))}
            >
              A&minus;
            </button>
            <span class="reader-fs-val" data-thread-fs-val="1">
              {fontSize}px
            </span>
            <button
              type="button"
              data-thread-fs="up"
              title="Increase text size"
              disabled={fontSize >= 22}
              onClick={() => setFontSize(s => Math.min(22, s + 1))}
            >
              A+
            </button>
          </div>
          <button
            type="button"
            class={`thread-icon-btn${wide ? ' active' : ''}`}
            data-thread-wide="1"
            title={wide ? 'Restore default panel width' : 'Expand panel width'}
            onClick={() => setWide(w => !w)}
          >
            <Icon name="unfold" size={13} />
          </button>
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
              <div class="thread-bubble selectable">
                {turn.role === 'assistant' ? (
                  <MarkdownView text={turn.text} />
                ) : (
                  turn.text
                )}
              </div>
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
                  {anchorCards.length === 1 && !isWholeCanvas && onAppendToCard && (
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
              if (e.isComposing || e.keyCode === 229) return;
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
