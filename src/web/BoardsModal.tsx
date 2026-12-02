import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../webview/icons';
import { StoredBoardRecord } from './storage';

export interface BoardsModalProps {
  open: boolean;
  boards: StoredBoardRecord[];
  activeBoardId: string | null;
  fileBacked: boolean;
  onSelectBoard: (id: string) => void;
  onCreateBoard: () => void;
  onRenameBoard: (id: string, name: string) => void;
  onDeleteBoard: (id: string) => void;
  onOpenLocalFile: () => void;
  onSaveAsFile: () => void;
  onOpenDemos: () => void;
  onClose: () => void;
}

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString();
}

export function BoardsModal({
  open,
  boards,
  activeBoardId,
  fileBacked,
  onSelectBoard,
  onCreateBoard,
  onRenameBoard,
  onDeleteBoard,
  onOpenLocalFile,
  onSaveAsFile,
  onOpenDemos,
  onClose,
}: BoardsModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg || 'closedBy' in HTMLDialogElement.prototype) return;
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dlg.close();
      pressedOutside = false;
    };
    dlg.addEventListener('pointerdown', onDown);
    dlg.addEventListener('pointerup', onUp);
    return () => {
      dlg.removeEventListener('pointerdown', onDown);
      dlg.removeEventListener('pointerup', onUp);
    };
  }, []);

  const commitRename = () => {
    if (renamingId && renameDraft.trim()) {
      onRenameBoard(renamingId, renameDraft.trim());
    }
    setRenamingId(null);
  };

  return (
    <dialog
      ref={dialogRef}
      id="boards-dialog"
      class="web-modal-dialog"
      aria-labelledby="boards-dialog-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        setRenamingId(null);
        if (open) onClose();
      }}
      onPointerDown={e => e.stopPropagation()}
    >
      <div class="web-modal-inner">
        <div class="web-modal-hd">
          <div>
            <h1 id="boards-dialog-title">Boards &amp; Local Files</h1>
            <p class="web-modal-sub">
              Auto-saved locally in your browser (IndexedDB), or open &amp; edit real{' '}
              <code>.semcanvas</code> files directly on disk.
            </p>
          </div>
          <button
            type="button"
            class="web-modal-close"
            aria-label="Close Boards dialog"
            onClick={onClose}
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <div class="web-boards-actions">
          <button
            type="button"
            id="web-new-board-btn"
            class="btn-primary"
            onClick={onCreateBoard}
          >
            <Icon name="plus" size={14} /> New blank board
          </button>
          <button
            type="button"
            id="web-open-file-btn"
            class="btn-ghost"
            onClick={onOpenLocalFile}
          >
            <Icon name="import" size={14} /> Open .semcanvas file…
          </button>
          <button
            type="button"
            id="web-save-as-btn"
            class="btn-ghost"
            onClick={onSaveAsFile}
          >
            <Icon name="save" size={14} /> Save copy to disk…
          </button>
          <button
            type="button"
            id="web-demos-btn"
            class="btn-ghost"
            onClick={onOpenDemos}
          >
            <Icon name="play" size={13} /> Starter demos…
          </button>
        </div>

        <div class="web-boards-list" role="list" aria-label="Saved local boards">
          {boards.map(board => {
            const isActive = board.id === activeBoardId;
            const isRenaming = renamingId === board.id;
            return (
              <div
                key={board.id}
                role="listitem"
                class={`web-board-row${isActive ? ' active' : ''}`}
                data-board-row={board.id}
              >
                {isRenaming ? (
                  <input
                    class="web-board-rename-input"
                    value={renameDraft}
                    autofocus
                    onInput={e => setRenameDraft(e.currentTarget.value)}
                    onBlur={commitRename}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        if (e.isComposing || e.keyCode === 229) return;
                        e.preventDefault();
                        commitRename();
                      }
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        setRenamingId(null);
                      }
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    class="web-board-select"
                    onClick={() => onSelectBoard(board.id)}
                  >
                    <div class="web-board-title-line">
                      <strong>{board.name}</strong>
                      {isActive && <span class="web-board-pill">Active</span>}
                      {isActive && fileBacked && (
                        <span class="web-board-pill disk">Linked to disk</span>
                      )}
                    </div>
                    <div class="web-board-meta">
                      <span>
                        {board.cardCount} {board.cardCount === 1 ? 'note' : 'notes'}
                      </span>
                      <span>·</span>
                      <span>Updated {formatRelativeTime(board.updatedAt)}</span>
                    </div>
                  </button>
                )}
                <div class="web-board-row-btns">
                  <button
                    type="button"
                    class="web-board-mini"
                    title="Rename board"
                    aria-label={`Rename ${board.name}`}
                    onClick={() => {
                      setRenamingId(board.id);
                      setRenameDraft(board.name);
                    }}
                  >
                    Rename
                  </button>
                  {boards.length > 1 && (
                    <button
                      type="button"
                      class="web-board-mini danger"
                      title="Delete board from browser storage"
                      aria-label={`Delete ${board.name}`}
                      onClick={() => onDeleteBoard(board.id)}
                    >
                      <Icon name="trash" size={13} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div class="web-ide-callout">
          <div>
            <strong>Co-edit in Git with Copilot &amp; AI Agents</strong>
            <span>
              Install the Semantic Canvas extension in VS Code, Cursor, Windsurf, Antigravity, or
              VSCodium to edit the exact same <code>.semcanvas</code> files alongside your repo.
            </span>
          </div>
          <div class="web-ide-links">
            <a
              href="https://marketplace.visualstudio.com/items?itemName=micstn.semantic-canvas"
              target="_blank"
              rel="noopener noreferrer"
            >
              VS Code Marketplace ↗
            </a>
            <a
              href="https://open-vsx.org/extension/micstn/semantic-canvas"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open VSX ↗
            </a>
          </div>
        </div>
      </div>
    </dialog>
  );
}

void h;
