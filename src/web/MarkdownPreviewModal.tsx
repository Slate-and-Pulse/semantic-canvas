import { h } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Icon } from '../webview/icons';
import { MarkdownView } from '../webview/markdown';

export interface MarkdownPreviewModalProps {
  preview: { title: string; content: string } | null;
  onCopy: (content: string) => void;
  onDownload: (title: string, content: string) => void;
  onClose: () => void;
}

export function MarkdownPreviewModal({
  preview,
  onCopy,
  onDownload,
  onClose,
}: MarkdownPreviewModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const open = Boolean(preview);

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

  return (
    <dialog
      ref={dialogRef}
      id="md-preview-dialog"
      class="web-modal-dialog web-modal-wide"
      aria-labelledby="md-preview-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        if (open) onClose();
      }}
      onPointerDown={e => e.stopPropagation()}
    >
      {preview && (
        <div class="web-modal-inner">
          <div class="web-modal-hd">
            <div>
              <h1 id="md-preview-title">{preview.title}</h1>
              <p class="web-modal-sub">Synthesized Markdown output</p>
            </div>
            <button
              type="button"
              class="web-modal-close"
              aria-label="Close Markdown preview"
              onClick={onClose}
            >
              <Icon name="x" size={16} />
            </button>
          </div>

          <div class="web-md-preview-body">
            <MarkdownView text={preview.content} />
          </div>

          <div class="web-modal-footer">
            <button
              type="button"
              class="btn-ghost"
              onClick={() => onCopy(preview.content)}
            >
              <Icon name="copy" size={13} /> Copy Markdown
            </button>
            <button
              type="button"
              class="btn-primary"
              onClick={() => onDownload(preview.title, preview.content)}
            >
              <Icon name="save" size={13} /> Download .md
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

void h;
