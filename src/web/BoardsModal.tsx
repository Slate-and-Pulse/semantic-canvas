import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../webview/icons';
import { StoredBoardRecord } from './storage';

export interface BoardsModalProps {
  open: boolean;
  boards: StoredBoardRecord[];
  activeBoardId: string | null;
  fileBacked: boolean;
  canInstallPwa?: boolean;
  onSelectBoard: (id: string) => void;
  onCreateBoard: () => void;
  onRenameBoard: (id: string, name: string) => void;
  onDeleteBoard: (id: string) => void;
  onOpenLocalFile: () => void;
  onOpenRemoteUrl: (url: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  onSaveAsFile: () => void;
  onInstallPwa?: () => void;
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
  canInstallPwa,
  onSelectBoard,
  onCreateBoard,
  onRenameBoard,
  onDeleteBoard,
  onOpenLocalFile,
  onOpenRemoteUrl,
  onSaveAsFile,
  onInstallPwa,
  onOpenDemos,
  onClose,
}: BoardsModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [urlOpen, setUrlOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [urlBusy, setUrlBusy] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);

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
    if (!open) {
      setUrlOpen(false);
      setUrlDraft('');
      setUrlBusy(false);
      setUrlError(null);
    }
  }, [open]);

  useEffect(() => {
    if (urlOpen) {
      window.setTimeout(() => urlInputRef.current?.focus(), 0);
    }
  }, [urlOpen]);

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

  const submitRemoteUrl = async (e: Event) => {
    e.preventDefault();
    if (urlBusy) return;
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      setUrlError('Paste a public https:// link to a .semcanvas file (such as a GitHub file URL).');
      urlInputRef.current?.focus();
      return;
    }
    setUrlError(null);
    setUrlBusy(true);
    try {
      const res = await onOpenRemoteUrl(trimmed);
      if (!res.ok) {
        setUrlError(res.error);
        urlInputRef.current?.focus();
      }
    } finally {
      setUrlBusy(false);
    }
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
              Nothing is stored on our servers - no account, no cloud database. Boards auto-save
              locally in this browser, or open and edit <code>.semcanvas</code> files directly on
              your computer.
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
            id="web-open-url-toggle-btn"
            class={`btn-ghost${urlOpen ? ' active' : ''}`}
            aria-expanded={urlOpen}
            onClick={() => {
              setUrlOpen(v => !v);
              setUrlError(null);
            }}
          >
            <Icon name="link" size={14} /> Open from URL…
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
          {canInstallPwa && onInstallPwa && (
            <button
              type="button"
              id="web-install-pwa-btn"
              class="btn-ghost"
              title="Install Semantic Canvas as a local offline-capable app on your device"
              onClick={onInstallPwa}
            >
              <Icon name="download" size={14} /> Install local app
            </button>
          )}
        </div>

        {urlOpen && (
          <form
            id="web-open-url-form"
            class="web-url-form"
            novalidate
            onSubmit={e => void submitRemoteUrl(e)}
          >
            <label htmlFor="web-remote-url-input">Open a public .semcanvas link</label>
            <span id="web-remote-url-hint" class="web-field-hint">
              Paste a public GitHub file URL or any direct https:// link to a .semcanvas board.
            </span>
            <div class="web-url-row">
              <input
                ref={urlInputRef}
                id="web-remote-url-input"
                type="url"
                required
                value={urlDraft}
                placeholder="https://github.com/user/repo/blob/main/board.semcanvas"
                aria-invalid={urlError ? 'true' : 'false'}
                aria-describedby={
                  urlError ? 'web-remote-url-hint web-remote-url-error' : 'web-remote-url-hint'
                }
                autocorrect="off"
                autocapitalize="none"
                spellcheck={false}
                disabled={urlBusy}
                onInput={e => {
                  setUrlDraft(e.currentTarget.value);
                  if (urlError) setUrlError(null);
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) {
                    e.preventDefault();
                  }
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    setUrlOpen(false);
                    setUrlError(null);
                  }
                }}
              />
              <button
                type="submit"
                id="web-open-url-submit"
                class="btn-primary"
                disabled={urlBusy}
              >
                {urlBusy ? 'Opening…' : 'Open'}
              </button>
            </div>
            {urlError && (
              <div id="web-remote-url-error" class="web-url-error" role="alert">
                {urlError}
              </div>
            )}
          </form>
        )}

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
                        {board.cardCount} {board.cardCount === 1 ? 'card' : 'cards'}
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
            <strong>Work in VS Code with GitHub Copilot &amp; AI assistants</strong>
            <span>
              Install the Semantic Canvas extension in VS Code, Cursor, Windsurf, Antigravity, or
              VSCodium to edit the exact same <code>.semcanvas</code> files alongside your Git
              project.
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
