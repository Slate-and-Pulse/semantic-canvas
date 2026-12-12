import { h } from 'preact';
import { HostConfigState } from '../../shared/protocol';
import { Icon } from '../icons';
import { CANVAS_SHORTCUTS } from '../shortcuts';

export interface AboutModalProps {
  logoUrl: string;
  hostConfig: HostConfigState;
  onInstallPwa?: () => void;
  onClose: () => void;
}

declare const __APP_VERSION__: string | undefined;

const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.3.0';

export function AboutModal({ logoUrl, hostConfig, onInstallPwa, onClose }: AboutModalProps) {
  const isTouchDevice =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const isWeb = hostConfig.hostKind === 'web';

  return (
    <div
      class="sheet-backdrop"
      id="about-backdrop"
      onPointerDown={e => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="about-sheet" id="about-sheet" role="dialog" aria-modal="true" aria-label="About Semantic Canvas">
        <div class="about-hero">
          {logoUrl && <img class="about-logo" src={logoUrl} alt="Semantic Canvas logo" />}
          <div class="about-hero-text">
            <div class="about-title-row">
              <h2>Semantic Canvas</h2>
              <span class="about-ver">v{APP_VERSION}</span>
              <span class="beta-pill" data-beta-badge="1">
                Beta
              </span>
            </div>
            <p>
              A spatial thinking canvas built to sharpen understanding and two-way AI collaboration
              - zoom across AI-generated abstraction levels, pressure-test ideas in place with
              grounded lenses, and co-edit Git-versioned boards with AI agents.
            </p>
          </div>
          <button
            type="button"
            class="about-close"
            data-about-close="1"
            aria-label="Close about"
            onClick={onClose}
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <div class="about-beta-note">
          <strong>Active Beta:</strong> Semantic Canvas is in active development and may have rough
          edges - bug reports, UX notes, and ideas are very welcome.
        </div>

        <div class="about-grid">
          <section class="about-section">
            <h4>Active Engine</h4>
            <p>
              {hostConfig.modelAvailable
                ? hostConfig.isDemo
                  ? 'Built-in Demo Mode (works offline)'
                  : hostConfig.modelLabel
                : 'No model selected - start free with a personal Google Gemini key in your browser, GitHub Copilot in VS Code, local Ollama, or Demo mode.'}
            </p>
          </section>

          <section class="about-section">
            <h4>Privacy &amp; Local Storage</h4>
            <p>
              Everything is stored locally on your device - nothing is shared unless you decide to
              share a <code>.semcanvas</code> file or exported HTML. Your cards go straight to your
              chosen AI model with zero tracking.
            </p>
          </section>
        </div>

        {isWeb && (
          <section class="about-section about-install-row">
            <div>
              <h4>Run Locally as an App</h4>
              <p>
                Install Semantic Canvas from your browser to run it offline as a standalone local
                app - or use the VS Code extension for GitHub Copilot and Git-versioned boards.
              </p>
            </div>
            {hostConfig.canInstallPwa && onInstallPwa && (
              <button
                type="button"
                class="btn-ghost about-install-btn"
                data-about-install="1"
                onClick={onInstallPwa}
              >
                <Icon name="download" size={13} /> Install local app
              </button>
            )}
          </section>
        )}

        <details class="about-section about-sc-details" open={!isTouchDevice}>
          <summary>Keyboard Shortcuts</summary>
          <div class="about-shortcuts">
            {CANVAS_SHORTCUTS.map(({ keys, description }) => (
              <div key={keys} class="about-sc-row">
                <kbd>{keys}</kbd>
                <span>{description}</span>
              </div>
            ))}
          </div>
        </details>

        <div class="import-sheet-footer">
          {isWeb && (
            <>
              <a class="btn-ghost" href="./about.html" target="_blank" rel="noopener noreferrer">
                Overview
              </a>
              <a class="btn-ghost" href="./pricing.html" target="_blank" rel="noopener noreferrer">
                Pricing
              </a>
            </>
          )}
          <a
            class="btn-ghost"
            id="about-contact-link"
            href="mailto:contact@semcanvas.com"
          >
            contact@semcanvas.com
          </a>
          <a
            class="btn-ghost"
            id="about-feedback-link"
            href="https://github.com/micstn/semantic-canvas/issues"
            target="_blank"
            rel="noopener noreferrer"
          >
            Share feedback / Ideas ↗
          </a>
          <button type="button" class="btn-primary" data-about-ok="1" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

void h;
