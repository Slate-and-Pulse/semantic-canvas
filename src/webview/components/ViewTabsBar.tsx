import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { CanvasView } from '../../shared/schema';
import { Icon } from '../icons';

export interface ViewTabsBarProps {
  views: CanvasView[];
  activeViewId: string;
  hasOverlay: boolean;
  overlayVisible: boolean;
  overlayLabel?: string;
  readOnly?: boolean;
  onSelectView: (viewId: string) => void;
  onCreateView: () => void;
  onDuplicateView: (viewId: string) => void;
  onRenameView: (viewId: string, name: string) => void;
  onDeleteView: (viewId: string) => void;
  onToggleOverlay: () => void;
}

export function ViewTabsBar({
  views,
  activeViewId,
  hasOverlay,
  overlayVisible,
  overlayLabel,
  readOnly,
  onSelectView,
  onCreateView,
  onDuplicateView,
  onRenameView,
  onDeleteView,
  onToggleOverlay,
}: ViewTabsBarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editingId) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editingId]);

  const commitRename = () => {
    if (!editingId) return;
    const trimmed = draft.trim();
    if (trimmed) onRenameView(editingId, trimmed);
    setEditingId(null);
  };

  const viewIcon = (v: CanvasView) => {
    if (v.kind === 'quadrant') return 'quadrant' as const;
    if (v.kind === 'axis') return 'axis' as const;
    if (v.kind === 'themes') return 'themes' as const;
    return 'layers' as const;
  };

  return (
    <div id="view-tabs" class="view-tabs-bar" role="tablist" aria-label="Saved spatial views" onPointerDown={e => e.stopPropagation()}>
      <div class="view-tabs-list">
        {views.map(v => {
          const isActive = v.id === activeViewId;
          const isEditing = editingId === v.id;
          return (
            <div
              key={v.id}
              class={`view-tab${isActive ? ' active' : ''}`}
              data-view-id={v.id}
            >
              {isEditing ? (
                <input
                  ref={inputRef}
                  class="view-tab-input"
                  data-view-rename-input="1"
                  value={draft}
                  onInput={e => setDraft(e.currentTarget.value)}
                  onBlur={commitRename}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      if (e.isComposing || e.keyCode === 229) return;
                      e.preventDefault();
                      commitRename();
                    }
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                />
              ) : (
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  class="view-tab-btn"
                  data-view-select={v.id}
                  title={readOnly ? v.name : `${v.name} - double-click to rename`}
                  onClick={() => onSelectView(v.id)}
                  onDblClick={() => {
                    if (readOnly) return;
                    setEditingId(v.id);
                    setDraft(v.name);
                  }}
                >
                  <Icon name={viewIcon(v)} size={12} />
                  <span>{v.name}</span>
                </button>
              )}
              {!readOnly && !isEditing && isActive && (
                <span class="view-tab-ctrls">
                  <button
                    type="button"
                    class="view-tab-mini"
                    data-view-dup={v.id}
                    title="Duplicate view"
                    onClick={() => onDuplicateView(v.id)}
                  >
                    <Icon name="copy" size={11} />
                  </button>
                  {views.length > 1 && (
                    <button
                      type="button"
                      class="view-tab-mini danger"
                      data-view-del={v.id}
                      title="Delete view"
                      onClick={() => onDeleteView(v.id)}
                    >
                      <Icon name="x" size={11} />
                    </button>
                  )}
                </span>
              )}
            </div>
          );
        })}
        {!readOnly && (
          <button
            type="button"
            class="view-tab-add"
            data-view-add="1"
            title="Save a new spatial view snapshot (positions & axes per view; card prose stays shared)"
            onClick={onCreateView}
          >
            <Icon name="plus" size={12} /> View
          </button>
        )}
      </div>

      {hasOverlay && (
        <button
          type="button"
          class={`view-overlay-toggle${overlayVisible ? ' active' : ''}`}
          data-view-toggle-overlay="1"
          title={overlayVisible ? 'Hide quadrant / axis frame while keeping card positions' : 'Show quadrant / axis frame'}
          onClick={onToggleOverlay}
        >
          <Icon name={overlayVisible ? 'eye' : 'eyeOff'} size={12} />
          <span>{overlayVisible ? (overlayLabel || 'Axes visible') : 'Axes hidden'}</span>
        </button>
      )}
    </div>
  );
}

void h;
