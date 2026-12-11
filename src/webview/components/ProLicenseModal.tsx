import { h } from 'preact';
import { useRef, useState } from 'preact/hooks';
import {
  LicenseVerificationResult,
  PRO_CHECKOUT_URL,
  ProLicensePayload,
  activateProLicenseKey,
  formatLicenseTierLabel,
} from '../../shared/license';
import { useModalDialog } from './modalDialog';

export interface ProLicenseModalProps {
  open: boolean;
  license: ProLicensePayload | null;
  highlightFeature?: string | null;
  onValidatePolar?: (key: string) => Promise<LicenseVerificationResult>;
  onActivate: (rawKey: string, payload: ProLicensePayload) => void;
  onRemove: () => void;
  onClose: () => void;
}

export function ProLicenseModal({
  open,
  license,
  highlightFeature,
  onValidatePolar,
  onActivate,
  onRemove,
  onClose,
}: ProLicenseModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [keyInput, setKeyInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useModalDialog(dialogRef, open, onClose);

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    setErrorMsg(null);
    setChecking(true);
    try {
      const result = await activateProLicenseKey(keyInput, {
        validatePolar: onValidatePolar,
      });
      if (!result.valid || !result.payload) {
        setErrorMsg(result.reason ?? 'Invalid license key.');
        return;
      }
      onActivate(keyInput.trim(), result.payload);
      setKeyInput('');
      onClose();
    } finally {
      setChecking(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      id="pro-license-dialog"
      class="sc-pro-dialog"
      aria-labelledby="sc-pro-title"
      onPointerDown={e => e.stopPropagation()}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div class="sc-pro-hd">
        <div>
          <span class="sc-pro-kicker">One-Time License</span>
          <h1 id="sc-pro-title" class="sc-pro-title">
            Semantic Canvas Pro
          </h1>
        </div>
        <button
          type="button"
          class="sc-pro-close"
          aria-label="Close Pro dialog"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <div class="sc-pro-body">
        {highlightFeature && !license && (
          <div class="sc-pro-callout" data-pro-callout="1">
            <strong>{highlightFeature}</strong> is included in Semantic Canvas Pro.
          </div>
        )}

        <p class="sc-pro-lead">
          Unlock automated thinking Playbooks, unlimited Custom Personas, White-Label &amp;
          AES-GCM encrypted Interactive HTML exports, and Presentation Mode across both{' '}
          <strong>VS Code / Open VSX</strong> and <strong>semcanvas.com</strong>. Zero subscription,
          zero accounts, works offline.
        </p>

        <ul class="sc-pro-list">
          <li>
            <strong>One-Click Multi-Step Playbooks:</strong> Chain theme clustering, 2D priority
            scoring, red-team lenses, and executive synthesis in one click on your own AI model.
          </li>
          <li>
            <strong>Unlimited Custom Stakeholder Personas:</strong> Build private on-device or
            board-shared reviewer personas with optional communication samples and automatic privacy
            stripping.
          </li>
          <li>
            <strong>White-Label Brand Kits &amp; Password-Protected HTML:</strong> Remove
            attribution, apply reusable Brand Kits (logo, accent, footer, CTA), and encrypt offline
            HTML boards with client-side AES-GCM-256.
          </li>
          <li>
            <strong>Unlimited Presentation / Walkthrough Mode:</strong> Author guided camera stops
            across zoom tiers &amp; Saved Views and embed playback directly inside exported HTML.
          </li>
        </ul>

        {license ? (
          <div class="sc-pro-active" data-pro-active="1">
            <div class="sc-pro-active-hd">
              <span class="sc-pro-pill-active">Active License</span>
              <strong>{formatLicenseTierLabel(license.tier)}</strong>
            </div>
            <dl class="sc-pro-meta">
              {license.holder && (
                <>
                  <dt>Holder</dt>
                  <dd>{license.holder}</dd>
                </>
              )}
              <dt>License ID</dt>
              <dd class="sc-mono">{license.id}</dd>
              <dt>Seats</dt>
              <dd>{license.seats}</dd>
              <dt>Issued</dt>
              <dd>{license.issuedAt}</dd>
              {license.updatesUntil && (
                <>
                  <dt>Updates until</dt>
                  <dd>{license.updatesUntil}</dd>
                </>
              )}
            </dl>
            <div class="sc-pro-active-actions">
              <button
                type="button"
                class="sc-btn-danger"
                data-pro-remove="1"
                onClick={onRemove}
              >
                Remove License
              </button>
            </div>
          </div>
        ) : (
          <>
            <a
              href={PRO_CHECKOUT_URL}
              target="_blank"
              rel="noopener noreferrer"
              class="sc-btn-primary sc-pro-buy"
            >
              Get Semantic Canvas Pro ($39 One-Time) ↗
            </a>

            <form class="sc-pro-form" onSubmit={e => void handleSubmit(e)}>
              <label class="sc-field">
                <span class="sc-field-label">Already have a license key? Paste it below</span>
                <textarea
                  class="sc-textarea sc-mono"
                  data-pro-key-input="1"
                  rows={2}
                  placeholder="SC-... or SC1.eyJ2IjoxLC..."
                  value={keyInput}
                  onInput={e => setKeyInput(e.currentTarget.value)}
                  onKeyDown={e => {
                    if (e.isComposing || e.keyCode === 229) return;
                  }}
                />
              </label>
              {errorMsg && (
                <div class="sc-pro-error" role="alert" data-pro-error="1">
                  {errorMsg}
                </div>
              )}
              <div class="sc-pro-form-actions">
                <button
                  type="submit"
                  class="sc-btn-secondary"
                  data-pro-activate="1"
                  disabled={checking || !keyInput.trim()}
                >
                  {checking ? 'Verifying license...' : 'Activate Pro'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </dialog>
  );
}

void h;
