import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../icons';

export interface ImportSourceModalProps {
  onImportUrl: (url: string) => void;
  onImportPastedText: (text: string, sourceTitleOrUrl: string) => void;
  onChooseFile: () => void;
  onCancel: () => void;
}

type SourceTab = 'url' | 'paste' | 'file';

export function ImportSourceModal({
  onImportUrl,
  onImportPastedText,
  onChooseFile,
  onCancel,
}: ImportSourceModalProps) {
  const [tab, setTab] = useState<SourceTab>('url');
  const [urlDraft, setUrlDraft] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [pasteSource, setPasteSource] = useState('');
  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const pasteTaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (tab === 'url') {
      window.setTimeout(() => urlInputRef.current?.focus(), 0);
    } else if (tab === 'paste') {
      window.setTimeout(() => pasteTaRef.current?.focus(), 0);
    }
  }, [tab]);

  const submitUrl = (e: Event) => {
    e.preventDefault();
    const trimmed = urlDraft.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      setUrlError('Enter a full https:// URL (for example a GitHub Markdown file or public doc).');
      urlInputRef.current?.focus();
      return;
    }
    setUrlError(null);
    onImportUrl(trimmed);
  };

  const submitPaste = (e: Event) => {
    e.preventDefault();
    const text = pasteText.trim();
    if (!text) return;
    onImportPastedText(text, pasteSource.trim());
  };

  return (
    <div
      class="sheet-backdrop"
      id="import-source-backdrop"
      onPointerDown={e => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onCancel();
      }}
      onKeyDown={e => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      <div
        class="import-sheet import-source-sheet"
        id="import-source-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Import sources"
      >
        <div class="import-sheet-hd">
          <div>
            <h3>Import Sources</h3>
            <small>Bring in a web link, pasted text or Markdown, or a file from your device.</small>
          </div>
          <button type="button" aria-label="Close import sources" onClick={onCancel}>
            <Icon name="x" />
          </button>
        </div>

        <div class="import-source-tabs" role="tablist" aria-label="Import source method">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'url'}
            data-import-tab="url"
            class={tab === 'url' ? 'active' : undefined}
            onClick={() => setTab('url')}
          >
            <Icon name="link" size={13} /> From URL
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'paste'}
            data-import-tab="paste"
            class={tab === 'paste' ? 'active' : undefined}
            onClick={() => setTab('paste')}
          >
            <Icon name="doc" size={13} /> Paste text
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'file'}
            data-import-tab="file"
            class={tab === 'file' ? 'active' : undefined}
            onClick={() => setTab('file')}
          >
            <Icon name="import" size={13} /> Choose file
          </button>
        </div>

        {tab === 'url' && (
          <form class="import-source-body" onSubmit={submitUrl} novalidate>
            <label class="import-source-label" htmlFor="import-url-input">
              Public article, Markdown, or GitHub file URL
            </label>
            <input
              ref={urlInputRef}
              id="import-url-input"
              class="import-source-input"
              type="url"
              value={urlDraft}
              placeholder="https://github.com/user/repo/blob/main/notes.md"
              autocorrect="off"
              autocapitalize="none"
              spellcheck={false}
              aria-invalid={urlError ? 'true' : 'false'}
              onInput={e => {
                setUrlDraft(e.currentTarget.value);
                if (urlError) setUrlError(null);
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) {
                  e.preventDefault();
                }
              }}
            />
            {urlError && (
              <div class="import-source-error" role="alert">
                {urlError}
              </div>
            )}
            <p class="import-source-hint">
              Fetched directly from your browser with zero server proxy. GitHub links auto-resolve
              to raw text. If a site blocks direct browser reads (CORS), switch to{' '}
              <button
                type="button"
                class="import-inline-switch"
                onClick={() => {
                  if (urlDraft.trim()) setPasteSource(urlDraft.trim());
                  setTab('paste');
                }}
              >
                Paste text
              </button>{' '}
              and keep the URL attached as the card source.
            </p>
            <div class="import-sheet-footer">
              <button type="button" class="btn-ghost" onClick={onCancel}>
                Cancel
              </button>
              <button
                type="submit"
                class="btn-primary"
                data-import-url-go="1"
                disabled={!urlDraft.trim()}
              >
                Import URL
              </button>
            </div>
          </form>
        )}

        {tab === 'paste' && (
          <form class="import-source-body" onSubmit={submitPaste}>
            <label class="import-source-label" htmlFor="import-paste-ta">
              Paste article text, bullet points, or a Markdown checklist
            </label>
            <textarea
              ref={pasteTaRef}
              id="import-paste-ta"
              class="import-source-ta"
              rows={6}
              value={pasteText}
              placeholder="Paste any article, rough ideas, or - [ ] checklist here…"
              onInput={e => setPasteText(e.currentTarget.value)}
              onKeyDown={e => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  if (e.isComposing || e.keyCode === 229) return;
                  e.preventDefault();
                  if (pasteText.trim()) onImportPastedText(pasteText.trim(), pasteSource.trim());
                }
              }}
            />
            <input
              id="import-paste-source"
              class="import-source-input"
              type="text"
              value={pasteSource}
              placeholder="Optional source URL or title (attaches clickable link to cards)"
              onInput={e => setPasteSource(e.currentTarget.value)}
            />
            <div class="import-sheet-footer">
              <button type="button" class="btn-ghost" onClick={onCancel}>
                Cancel
              </button>
              <button
                type="submit"
                class="btn-primary"
                data-import-paste-go="1"
                disabled={!pasteText.trim()}
              >
                Continue to Import
              </button>
            </div>
          </form>
        )}

        {tab === 'file' && (
          <div class="import-source-body">
            <p class="import-source-hint">
              Pick a local <code>.md</code>, <code>.txt</code>, or <code>.html</code> file to turn
              into cards, or choose a <code>.semcanvas</code> board file to open it. You can also
              drag and drop files directly onto the canvas.
            </p>
            <div class="import-sheet-footer">
              <button type="button" class="btn-ghost" onClick={onCancel}>
                Cancel
              </button>
              <button
                type="button"
                class="btn-primary"
                data-import-file-go="1"
                onClick={onChooseFile}
              >
                <Icon name="import" size={13} /> Choose file from device…
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

void h;
