import { h } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Icon } from '../icons';

export interface SpotlightBarProps {
  query: string;
  mode: 'local' | 'semantic';
  busy: boolean;
  matchCount: number;
  totalCount: number;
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
        placeholder="Filter cards… press Enter for semantic search"
        onInput={e => onQueryChange(e.currentTarget.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && query.trim()) {
            e.preventDefault();
            onRunSemantic();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          }
        }}
      />
      {query.trim() && (
        <span class="spotlight-meta">
          {busy
            ? 'Searching…'
            : `${mode === 'semantic' ? 'Semantic: ' : ''}${matchCount}/${totalCount}`}
        </span>
      )}
      <button
        type="button"
        class="spotlight-go"
        data-spot="semantic"
        disabled={!query.trim() || busy}
        onClick={onRunSemantic}
      >
        <Icon name="sparkle" size={13} /> Semantic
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
