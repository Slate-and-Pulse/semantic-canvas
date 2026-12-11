import { RefObject } from 'preact';
import { useEffect } from 'preact/hooks';

/**
 * Syncs a native `<dialog>` element with a boolean `open` prop per Modern Web Guidance:
 * - Opens via `dialog.showModal()` for top-layer focus containment, `::backdrop`, and `Esc`.
 * - Adds Safari light-dismiss fallback (press + release outside dialog bounds) when
 *   `closedBy` is unsupported by the browser.
 * - Syncs native `close` events back to `onClose`.
 */
export function useModalDialog(
  dialogRef: RefObject<HTMLDialogElement>,
  open: boolean,
  onClose: () => void
): void {
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      if (!dlg.open) {
        try {
          dlg.showModal();
        } catch {
          dlg.setAttribute('open', '');
        }
      }
    } else if (dlg.open) {
      dlg.close();
    }
  }, [dialogRef, open]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;

    const handleClose = () => {
      dlg.returnValue = '';
      onClose();
    };
    dlg.addEventListener('close', handleClose);

    // Safari fallback for `<dialog closedby="any">`: require both press and release outside bounds
    let cleanupLightDismiss: (() => void) | undefined;
    if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e) && dlg.open) {
          dlg.close();
        }
        pressedOutside = false;
      };
      dlg.addEventListener('pointerdown', onDown);
      dlg.addEventListener('pointerup', onUp);
      cleanupLightDismiss = () => {
        dlg.removeEventListener('pointerdown', onDown);
        dlg.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dlg.removeEventListener('close', handleClose);
      cleanupLightDismiss?.();
    };
  }, [dialogRef, onClose]);
}
