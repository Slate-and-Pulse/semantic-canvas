import { h } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Icon } from '../icons';

export interface SpotlightBarProps {
  query: string;
  mode: 'local' | 'semantic';
  busy: boolean;
  matchCount: number;
  totalCount: number;
  latencyMs?: number | null;
  onQueryChange: (q: string) => void;
  onRunSemantic: () => void;
  onFocusMatches: () => void;
  onClose: () => void;
}

export function SpotlightBar({
  query,
  mode,
  busy,
  matchCount,
  totalCount,
  latencyMs,
  onQueryChange,
  onRunSemantic,
  onFocusMatches,
  onClose,
}: SpotlightBarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div class="spotlight-bar" id="spotlight-bar" onPointerDown={e => e.stopPropagation()}>
      <Icon name="search" size={15} />
      <input
        ref={inputRef}
        id="spotlight-input"
        value={query}
        placeholder="Instant filter… Enter to focus, Shift+Enter for AI search"
        onInput={e => onQueryChange(e.currentTarget.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && query.trim()) {
            if (e.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            if (e.shiftKey) {
              onRunSemantic();
            } else if (matchCount > 0) {
              onFocusMatches();
            } else {
              onRunSemantic();
            }
          } else if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          }
        }}
      />
      {query.trim() && (
        <span class="spotlight-meta" title={latencyMs != null ? `Local filter in ${latencyMs.toFixed(1)} ms` : undefined}>
          {busy
            ? 'Searching…'
            : `${mode === 'semantic' ? 'AI: ' : ''}${matchCount}/${totalCount}`}
        </span>
      )}
      <button
        type="button"
        class="spotlight-go"
        data-spot="semantic"
        title="Ask AI to find conceptually related cards (Shift+Enter)"
        disabled={!query.trim() || busy}
        onClick={onRunSemantic}
      >
        <Icon name="sparkle" size={13} /> Ask AI
      </button>
      {query.trim() && matchCount > 0 && (
        <button type="button" data-spot="focus" onClick={onFocusMatches}>
          Focus
        </button>
      )}
      <button
        type="button"
        class="spotlight-close"
        data-spot="close"
        aria-label="Close spotlight"
        onClick={onClose}
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  );
}

void h;
