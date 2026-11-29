import { h } from 'preact';
import { HostConfigState } from '../../shared/protocol';
import { Icon } from '../icons';

export interface AboutModalProps {
  logoUrl: string;
  hostConfig: HostConfigState;
  onClose: () => void;
}

declare const __APP_VERSION__: string | undefined;

const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.2.2';

const SHORTCUTS: [string, string][] = [
  ['Ctrl/Cmd + K', 'Canvas Action Palette'],
  ['N', 'New note card'],
  ['/', 'Instant Spotlight (+ Shift+Enter for AI)'],
  ['L', 'Hide / show all links & bridges'],
  ['M', 'Toggle Semantic Minimap'],
  ['Arrow / hjkl', 'Spatial card focus navigation'],
  ['Tab / Shift+Tab', 'Cycle in-place Persona Lenses'],
  ['F / 0', 'Fit all cards to view'],
  ['Shift + Drag', 'Marquee multi-select cards'],
  ['Ctrl/Cmd + S', 'Save .semcanvas file'],
  ['Delete', 'Remove selected card(s)'],
  ['Esc', 'Clear selection or close active panel'],
];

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
              An optical instrument for prose and Markdown — zoom adjusts abstraction, lenses
              reframe in place, and every step preserves non-destructive lineage.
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
                  ? 'Built-in Demo / Offline Mock provider'
                  : hostConfig.modelLabel
                : 'No model selected — open Settings (⚙) to pick Copilot or Demo mode.'}
            </p>
          </section>

          <section class="about-section">
            <h4>Privacy &amp; Format</h4>
            <p>
              Plain <code>.semcanvas</code> JSON (schema v2), diffable in git with zero telemetry.
              All card prose is sent inside passive XML data tags with zero model tools attached.
            </p>
          </section>
        </div>

        <section class="about-section">
          <h4>Keyboard Shortcuts</h4>
          <div class="about-shortcuts">
            {SHORTCUTS.map(([key, desc]) => (
              <div key={key} class="about-sc-row">
                <kbd>{key}</kbd>
                <span>{desc}</span>
              </div>
            ))}
          </div>
        </section>

        <div class="import-sheet-footer">
          <button type="button" class="btn-primary" data-about-ok="1" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

void h;
