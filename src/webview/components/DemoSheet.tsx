import { h } from 'preact';
import { DEMO_SCENARIOS, DemoScenarioId } from '../demos';
import { Icon } from '../icons';
import { fmtMod } from '../shortcuts';

export interface DemoSheetProps {
  hasExistingCards: boolean;
  isWelcomePrompt?: boolean;
  onSelect: (scenarioId: DemoScenarioId) => void;
  onStartBlank?: () => void;
  onOpenLocalFile?: () => void;
  onCancel: () => void;
}

export function DemoSheet({
  hasExistingCards,
  isWelcomePrompt,
  onSelect,
  onStartBlank,
  onOpenLocalFile,
  onCancel,
}: DemoSheetProps) {
  return (
    <div
      class="sheet-backdrop"
      id="demo-backdrop"
      onPointerDown={e => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div class="demo-sheet" id="demo-sheet" role="dialog" aria-modal="true" aria-label="Interactive starter demos">
        <div class="import-sheet-hd">
          <div>
            <h3 class="demo-title-row">
              <span>
                {isWelcomePrompt
                  ? 'Welcome to Semantic Canvas - Choose a Starter Demo'
                  : 'Explore Semantic Canvas with a Demo'}
              </span>
              {isWelcomePrompt && (
                <span class="beta-pill" data-beta-badge="1">
                  Beta
                </span>
              )}
            </h3>
            <small>
              {isWelcomePrompt
                ? 'Runs 100% locally in your browser - no account, no cloud database. Your boards stay on your device or in local .semcanvas files.'
                : 'Load an interactive workspace to test zooming, lenses, grouping, 2D quadrants, and Markdown synthesis.'}
            </small>
          </div>
          <button type="button" aria-label="Close" onClick={onCancel}>
            <Icon name="x" />
          </button>
        </div>

        {hasExistingCards && !isWelcomePrompt && (
          <div class="demo-warn">
            Loading a demo replaces the current canvas. You can press <b>{fmtMod('Z')}</b> anytime
            to restore your cards.
          </div>
        )}

        <div class="demo-cards">
          {DEMO_SCENARIOS.map(sc => (
            <div key={sc.id} class="demo-card" data-demo-card={sc.id}>
              <div class="demo-card-hd">
                <span class="demo-badge">{sc.badge}</span>
                <h4>{sc.title}</h4>
              </div>
              <p class="demo-desc">{sc.description}</p>
              <ul class="demo-steps">
                {sc.trySteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ul>
              <button
                type="button"
                class="demo-load-btn"
                data-load-demo={sc.id}
                onClick={() => onSelect(sc.id)}
              >
                <Icon name="play" size={13} /> Load this demo
              </button>
            </div>
          ))}
        </div>

        <div class="import-sheet-footer">
          {onOpenLocalFile && (
            <button
              type="button"
              class="btn-ghost"
              data-demo-open-file="1"
              onClick={onOpenLocalFile}
            >
              <Icon name="import" size={13} /> Open .semcanvas file…
            </button>
          )}
          <button
            type="button"
            class="btn-ghost"
            data-demo-start-blank="1"
            onClick={onStartBlank || onCancel}
          >
            {isWelcomePrompt ? 'Start with a blank canvas' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}

void h;
