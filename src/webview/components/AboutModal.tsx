import { h } from 'preact';
import { HostConfigState } from '../../shared/protocol';
import { Icon } from '../icons';
import { CANVAS_SHORTCUTS } from '../shortcuts';

export interface AboutModalProps {
  logoUrl: string;
  hostConfig: HostConfigState;
  onClose: () => void;
}

declare const __APP_VERSION__: string | undefined;

const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.2.7';

export function AboutModal({ logoUrl, hostConfig, onClose }: AboutModalProps) {
  return (
    <div
      class="sheet-backdrop"
      id="about-backdrop"
      onPointerDown={e => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="about-sheet" id="about-sheet" role="dialog" aria-label="About Semantic Canvas">
        <div class="about-hero">
          {logoUrl && <img class="about-logo" src={logoUrl} alt="Semantic Canvas logo" />}
          <div class="about-hero-text">
            <div class="about-title-row">
              <h2>Semantic Canvas</h2>
              <span class="about-ver">v{APP_VERSION}</span>
            </div>
            <p>
              A spatial thinking canvas built to sharpen understanding and AI collaboration — zoom
              across AI-generated abstraction levels, pressure-test ideas in place with grounded
              lenses, and co-edit Git-versioned boards with AI agents.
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

        <div class="about-grid">
          <section class="about-section">
            <h4>Active Engine</h4>
            <p>
              {hostConfig.modelAvailable
                ? hostConfig.isDemo
                  ? 'Built-in Demo Mode (works offline)'
                  : hostConfig.modelLabel
                : 'No model selected — open the Canvas Menu (⋯) to pick GitHub Copilot, connect an API key or Ollama, or use Demo mode.'}
            </p>
          </section>

          <section class="about-section">
            <h4>Privacy &amp; Format</h4>
            <p>
              No account or cloud database — boards stay locally on your device or in portable{' '}
              <code>.semcanvas</code> files with zero tracking. Your notes go straight to your
              chosen AI model and never touch our servers.
            </p>
          </section>
        </div>

        <section class="about-section">
          <h4>Keyboard Shortcuts</h4>
          <div class="about-shortcuts">
            {CANVAS_SHORTCUTS.map(({ keys, description }) => (
              <div key={keys} class="about-sc-row">
                <kbd>{keys}</kbd>
                <span>{description}</span>
              </div>
            ))}
          </div>
        </section>

        <div class="import-sheet-footer">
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
