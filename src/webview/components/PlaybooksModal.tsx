import { h } from 'preact';
import { useRef } from 'preact/hooks';
import { BUILTIN_PLAYBOOKS, PlaybookDefinition } from '../../shared/playbooks';
import { useModalDialog } from './modalDialog';

export interface PlaybookProgress {
  playbookName: string;
  stepIndex: number;
  totalSteps: number;
  stepLabel: string;
}

export interface PlaybooksModalProps {
  open: boolean;
  cardCount: number;
  isPro: boolean;
  running: PlaybookProgress | null;
  onRunPlaybook: (pb: PlaybookDefinition) => void;
  onCancelPlaybook: () => void;
  onOpenPro: (featureName: string) => void;
  onClose: () => void;
}

export function PlaybooksModal({
  open,
  cardCount,
  isPro,
  running,
  onRunPlaybook,
  onCancelPlaybook,
  onOpenPro,
  onClose,
}: PlaybooksModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useModalDialog(dialogRef, open, onClose);

  return (
    <dialog
      ref={dialogRef}
      id="playbooks-dialog"
      class="sc-pro-dialog sc-playbooks-dialog"
      aria-labelledby="sc-playbooks-title"
      onPointerDown={e => e.stopPropagation()}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div class="sc-pro-hd">
        <div>
          <span class="sc-pro-kicker">One-Click Multi-Step Workflows</span>
          <h1 id="sc-playbooks-title" class="sc-pro-title">
            Playbooks
          </h1>
        </div>
        <button
          type="button"
          class="sc-pro-close"
          aria-label="Close Playbooks"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <div class="sc-pro-body">
        <p class="sc-pro-lead">
          Chain clustering, 2D priority matrices, red-team lenses, and executive briefs in one
          click. Runs 100% on your connected AI model with live progress and full Undo support.
        </p>

        {running && (
          <div class="sc-pb-progress" role="status" aria-live="polite" data-pb-running="1">
            <div class="sc-pb-progress-top">
              <strong>
                {running.playbookName} ({running.stepIndex + 1}/{running.totalSteps})
              </strong>
              <button
                type="button"
                class="sc-btn-secondary sc-btn-xs"
                onClick={onCancelPlaybook}
              >
                Cancel
              </button>
            </div>
            <div class="sc-pb-step-label">{running.stepLabel}...</div>
            <progress
              class="sc-pb-bar"
              max={running.totalSteps}
              value={running.stepIndex + 1}
            />
          </div>
        )}

        <div class="sc-pb-grid">
          {BUILTIN_PLAYBOOKS.map(pb => {
            const locked = pb.proOnly && !isPro;
            const tooFew = cardCount < pb.minCards;
            return (
              <div key={pb.id} class="sc-pb-card" data-playbook-card={pb.id}>
                <div class="sc-pb-card-hd">
                  <div class="sc-pb-card-title">
                    <strong>{pb.name}</strong>
                    {pb.proOnly ? (
                      <span class="sc-pro-tag">{isPro ? 'Pro' : 'PRO'}</span>
                    ) : (
                      <span class="sc-free-tag">Free</span>
                    )}
                  </div>
                  <span class="sc-pb-audience">{pb.audience}</span>
                </div>
                <p class="sc-pb-desc">{pb.description}</p>
                <ol class="sc-pb-steps">
                  {pb.steps.map((s, idx) => (
                    <li key={idx}>{s.label}</li>
                  ))}
                </ol>
                <div class="sc-pb-card-actions">
                  {locked ? (
                    <button
                      type="button"
                      class="sc-btn-secondary"
                      data-pb-unlock={pb.id}
                      onClick={() => {
                        onClose();
                        onOpenPro(`Playbook: ${pb.name}`);
                      }}
                    >
                      Unlock with Pro
                    </button>
                  ) : (
                    <button
                      type="button"
                      class="sc-btn-primary"
                      data-pb-run={pb.id}
                      disabled={Boolean(running) || tooFew}
                      title={
                        tooFew
                          ? `Add at least ${pb.minCards} cards to run this playbook`
                          : `Run ${pb.name}`
                      }
                      onClick={() => onRunPlaybook(pb)}
                    >
                      {tooFew ? `Needs ${pb.minCards}+ cards` : 'Run Playbook'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}

void h;
