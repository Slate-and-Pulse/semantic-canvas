import { h } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icon, IconName } from '../icons';

export interface PaletteAction {
  id: string;
  label: string;
  section: 'Selection' | 'Views' | 'Canvas' | 'Lenses';
  hint?: string;
  shortcut?: string;
  icon: IconName;
  run: () => void;
}

export interface ActionPaletteProps {
  actions: PaletteAction[];
  selectionSummary?: string;
  onClose: () => void;
}

export function ActionPalette({ actions, selectionSummary, onClose }: ActionPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    const tokens = q.split(/\s+/).filter(Boolean);
    return actions.filter(a => {
      const hay = `${a.label} ${a.section} ${a.hint || ''}`.toLowerCase();
      return tokens.every(tok => hay.includes(tok));
    });
  }, [actions, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    itemRefs.current[activeIdx]?.scrollIntoView({ block: 'nearest' });
  }, [activeIdx, filtered.length]);

  const execute = (action: PaletteAction | undefined) => {
    if (!action) return;
    onClose();
    action.run();
  };

  return (
    <div
      class="sheet-backdrop palette-backdrop"
      onPointerDown={e => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="action-palette"
        class="action-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Canvas Action Palette"
        onPointerDown={e => e.stopPropagation()}
      >
        <div class="palette-hd">
          <Icon name="command" size={15} />
          <input
            ref={inputRef}
            id="palette-input"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-listbox"
            aria-activedescendant={
              filtered[activeIdx] ? `palette-opt-${filtered[activeIdx].id}` : undefined
            }
            value={query}
            placeholder={
              selectionSummary
                ? `Actions for ${selectionSummary}…`
                : 'Type a command, lens, or view…'
            }
            onInput={e => setQuery(e.currentTarget.value)}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx(i => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx(i =>
                  filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0
                );
              } else if (e.key === 'Enter') {
                if (e.isComposing || e.keyCode === 229) return;
                e.preventDefault();
                execute(filtered[activeIdx]);
              }
            }}
          />
          <kbd>Esc</kbd>
        </div>

        <div id="palette-listbox" class="palette-list" role="listbox">
          {filtered.length === 0 ? (
            <div class="palette-empty">No matching commands.</div>
          ) : (
            filtered.map((a, idx) => (
              <button
                key={a.id}
                id={`palette-opt-${a.id}`}
                ref={el => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                role="option"
                aria-selected={idx === activeIdx}
                data-palette-action={a.id}
                class={`palette-item${idx === activeIdx ? ' active' : ''}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => execute(a)}
              >
                <span class="palette-item-left">
                  <Icon name={a.icon} size={14} />
                  <span class="palette-item-label">{a.label}</span>
                  {a.hint && <span class="palette-item-hint">{a.hint}</span>}
                </span>
                <span class="palette-item-right">
                  <span class="palette-item-sec">{a.section}</span>
                  {a.shortcut && <kbd>{a.shortcut}</kbd>}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

void h;
