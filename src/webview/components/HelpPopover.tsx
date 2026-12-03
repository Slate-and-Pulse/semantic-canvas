import { h } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../icons';
import { CANVAS_GESTURES, CANVAS_SHORTCUTS } from '../shortcuts';

export interface HelpPopoverProps {
  onOpenVisualGuide: () => void;
  onOpenDemo: () => void;
  onOpenAbout: () => void;
  onClose: () => void;
}

const CAPABILITIES: { name: string; where: string; desc: string }[] = [
  {
    name: 'Optical Semantic Zoom & Markdown Cards',
    where: 'Scroll / Pinch, +/−, or Bottom Zoom Pill',
    desc: 'Zoom smoothly between Abstract titles, one-sentence Summaries, and Detail Markdown cards with clickable checkboxes. Click prose to edit inline or open the Card Editor & Reader (Shift+Enter) for Write / Preview / Split.',
  },
  {
    name: 'Group, Merge & Move Clusters',
    where: 'Drag one card onto another, or Shift+Drag multiple cards',
    desc: 'Synthesize, Compare, Resolve, Bridge, Group, or manually Link cards. Drag any group header - or an Unfolded tray header - to move the entire cluster at once.',
  },
  {
    name: 'Import Checklists, Articles & URLs',
    where: 'Top bar Import button, Paste, or Drag-and-drop',
    desc: 'Import Markdown checklists and bullet lists as one card per item (auto-grouped by heading), or distill long articles and URLs into 4–7 concept cards.',
  },
  {
    name: 'In-Place Lenses',
    where: 'Card "Lenses" button, Tab/Shift+Tab, or Multi-select',
    desc: 'Reframe any card in place through 9 analytical lenses (Curious 9-Year-Old, Skeptical Reviewer, Thoughtful Contrarian, Outside Reader, and 5 more) without duplicating your board.',
  },
  {
    name: 'Unfold & Stress-Test',
    where: 'Card "Unfold" button → Preview & Pick',
    desc: 'Break a card into parts, logic, concepts, examples, or failure modes, place only the cards you want, and move or fold the unfolded cluster via its tray header.',
  },
  {
    name: 'Arrange Mode, 2D Quadrants & Saved Spatial Views',
    where: 'Top bar Edit | Arrange switch → Save as New View',
    desc: 'Preview theme clusters, 1D axes, 2D quadrants, and color accents without mutating card text. Save arrangements as persistent View tabs alongside your Concept Map.',
  },
  {
    name: 'Ask & Debate + Synthesize to Markdown',
    where: 'Top bar "Ask" / "Synthesize", card "Ask", or Multi-select',
    desc: 'Debate assumptions grounded in selected cards or the whole board (spawning replies onto the canvas), or synthesize your board into a structured Markdown doc or Interactive HTML.',
  },
  {
    name: 'Hide / Show Links, Canvas Goal & Spotlight (/)',
    where: 'Top bar Eye icon (L), "Goal…", Search icon (/), & Discover menu',
    desc: 'Toggle link visibility per view without deleting edges, set a persistent Canvas Goal to sharpen every AI action, filter locally or semantically with /, and scan for contradictions.',
  },
];

export function HelpPopover({
  onOpenVisualGuide,
  onOpenDemo,
  onOpenAbout,
  onClose,
}: HelpPopoverProps) {
  const isTouchDevice =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const [tab, setTab] = useState<'features' | 'shortcuts'>(
    isTouchDevice ? 'features' : 'shortcuts'
  );

  return (
    <div
      id="helpm"
      role="dialog"
      aria-label="Guide, visual walkthrough and shortcuts"
      onPointerDown={e => e.stopPropagation()}
    >
      <div class="help-hd">
        <span>Guide &amp; Shortcuts</span>
        <div class="help-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            data-help-tab="shortcuts"
            aria-selected={tab === 'shortcuts'}
            class={tab === 'shortcuts' ? 'active' : undefined}
            onClick={() => setTab('shortcuts')}
          >
            Shortcuts
          </button>
          <button
            type="button"
            role="tab"
            data-help-tab="features"
            aria-selected={tab === 'features'}
            class={tab === 'features' ? 'active' : undefined}
            onClick={() => setTab('features')}
          >
            Capabilities
          </button>
        </div>
        <button type="button" aria-label="Close help" onClick={onClose}>
          <Icon name="x" size={14} />
        </button>
      </div>

      {tab === 'shortcuts' ? (
        <div class="help-list">
          {CANVAS_SHORTCUTS.map(({ keys, description }) => (
            <div key={keys} class="help-row">
              <kbd>{keys}</kbd>
              <span>{description}</span>
            </div>
          ))}
          <div class="help-subhd">Mouse, Trackpad &amp; Touch</div>
          {CANVAS_GESTURES.map(({ gesture, description }) => (
            <div key={gesture} class="help-row">
              <kbd>{gesture}</kbd>
              <span>{description}</span>
            </div>
          ))}
        </div>
      ) : (
        <div class="help-features" data-help-features="1">
          {CAPABILITIES.map(cap => (
            <div key={cap.name} class="help-feat-row">
              <div class="help-feat-hd">
                <strong>{cap.name}</strong>
                <span class="help-feat-where">{cap.where}</span>
              </div>
              <p>{cap.desc}</p>
            </div>
          ))}
        </div>
      )}

      <div class="help-actions">
        <button
          type="button"
          class="help-demo-btn"
          data-help-visual-guide="1"
          onClick={onOpenVisualGuide}
        >
          <Icon name="read" size={13} /> Visual Guide
        </button>
        <button type="button" class="help-about-btn" data-help-demo="1" onClick={onOpenDemo}>
          <Icon name="play" size={12} /> Demos…
        </button>
        <button type="button" class="help-about-btn" data-help-about="1" onClick={onOpenAbout}>
          About…
        </button>
        <a
          class="help-about-btn help-docs-link"
          href="https://github.com/micstn/semantic-canvas/blob/main/docs/getting-started.md"
          target="_blank"
          rel="noopener noreferrer"
          title="Open full documentation on GitHub"
        >
          Docs ↗
        </a>
      </div>
    </div>
  );
}

void h;
