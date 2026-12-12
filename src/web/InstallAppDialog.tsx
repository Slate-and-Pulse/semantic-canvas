import { h } from 'preact';
import { useRef } from 'preact/hooks';
import { useModalDialog } from '../webview/components/modalDialog';

export interface InstallAppDialogProps {
  open: boolean;
  isIos: boolean;
  onClose: () => void;
}

function ShareIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class="sc-inline-svg"
    >
      <path d="M12 3v12" />
      <path d="M7.5 7.5 12 3l4.5 4.5" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

export function InstallAppDialog({ open, isIos, onClose }: InstallAppDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useModalDialog(dialogRef, open, onClose);

  return (
    <dialog
      ref={dialogRef}
      id="install-app-dialog"
      class="sc-pro-dialog sc-install-dialog"
      aria-labelledby="sc-install-title"
      onPointerDown={e => e.stopPropagation()}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div class="sc-pro-hd">
        <div>
          <span class="sc-pro-kicker">Free Browser Install &middot; No App Store</span>
          <h1 id="sc-install-title" class="sc-pro-title">
            Install Semantic Canvas
          </h1>
        </div>
        <button
          type="button"
          class="sc-pro-close"
          aria-label="Close install instructions"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <div class="sc-pro-body">
        <p class="sc-install-lead">
          Install Semantic Canvas free directly from your browser (no app store or account required)
          for instant local launches, full-screen workspace focus, and 100% offline access.
        </p>

        {isIos ? (
          <ol class="sc-install-steps">
            <li>
              <span class="sc-install-step-num">1</span>
              <span>
                Tap the <strong>Share</strong> button <ShareIcon /> in Safari&apos;s toolbar.
              </span>
            </li>
            <li>
              <span class="sc-install-step-num">2</span>
              <span>
                Scroll down and tap <strong>Add to Home Screen</strong>, then tap{' '}
                <strong>Add</strong>.
              </span>
            </li>
          </ol>
        ) : (
          <ol class="sc-install-steps">
            <li>
              <span class="sc-install-step-num">1</span>
              <span>
                Open your browser&apos;s install icon in the address bar or browser menu (
                <strong>⋮</strong>).
              </span>
            </li>
            <li>
              <span class="sc-install-step-num">2</span>
              <span>
                Choose <strong>Install Semantic Canvas</strong> or{' '}
                <strong>Add to Home screen</strong>.
              </span>
            </li>
          </ol>
        )}

        {isIos ? (
          <p class="sc-install-note">
            Bonus on iOS: pinning Semantic Canvas to your Home Screen protects your local boards
            from Safari&apos;s 7-day inactive storage cleanup.
          </p>
        ) : (
          <p class="sc-install-note">
            Using VS Code at work or for coding? The{' '}
            <a
              href="https://marketplace.visualstudio.com/items?itemName=micstn.semantic-canvas"
              target="_blank"
              rel="noopener noreferrer"
            >
              VS Code &amp; Open VSX extension ↗
            </a>{' '}
            works with free or workplace Copilot models (zero API keys) and lets AI assistants
            generate and edit <code>.semcanvas</code> boards directly in your workspace.
          </p>
        )}
      </div>

      <div class="sc-install-footer">
        <button type="button" class="sc-btn-primary" autofocus onClick={onClose}>
          Done
        </button>
      </div>
    </dialog>
  );
}

void h;
