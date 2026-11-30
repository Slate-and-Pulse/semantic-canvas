import { h } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../icons';
import { CANVAS_SHORTCUTS } from '../shortcuts';

export interface HelpPopoverProps {
  onOpenDemo: () => void;
  onOpenAbout: () => void;
  onClose: () => void;
}

const CAPABILITIES: { name: string; where: string; desc: string }[] = [
  {
    name: 'Group, Merge & Move Clusters',
    where: 'Drag one note onto another → Group/Merge, or Shift+Drag multiple notes',
    desc: 'Combine two notes (Synthesize, Compare, Resolve) or group related notes together. Drag any group header — or an Unfolded tray header — to move the entire cluster at once.',
  },
  {
    name: 'Import Lists, Tasks & Articles',
    where: 'Top bar Import button or Command Palette',
    desc: 'Import Markdown bullet lists, numbered lists, or task checklists as one note per item (auto-grouped by heading), or distill long articles into 4–7 concept notes.',
  },
  {
    name: 'Ask & Debate',
    where: 'Top-right AI bar "Ask", note "Ask" button, or Shift+Drag',
    desc: 'Open a resizable, font-scaled multi-turn debate grounded in selected notes or the entire board; spawn replies straight onto the canvas.',
  },
  {
    name: 'Synthesize to Markdown',
    where: 'Top-right AI bar "Synthesize", Export menu, or Shift+Drag',
    desc: 'Turn the whole canvas or selected notes into a structured Markdown spec, executive brief, or cohesive document.',
  },
  {
    name: 'Saved Spatial Views & 2D Quadrants',
    where: 'Arrange mode → Save as New View / View tabs bar',
    desc: 'Keep 2D Quadrant, 1D Axis, or Theme layouts as persistent views. Views store positions & axes while note text stays shared across all views.',
  },
  {
    name: 'In-Place Lenses',
    where: 'Note "Lenses" button, Tab/Shift+Tab, or Shift+Drag',
    desc: 'Reframe any note in place through 9 analytical lenses (Curious 9-Year-Old, Skeptical Reviewer, Thoughtful Contrarian, Outside Reader, and 5 more).',
  },
  {
    name: 'Unfold & Stress-Test',
    where: 'Note "Unfold" button → Preview & Pick',
    desc: 'Break an idea into atomic parts, logic, concepts, examples, or failure modes, place only the notes you want, and move the unfolded cluster via its tray header.',
  },
  {
    name: 'Hide / Show Links & Canvas Goal',
    where: 'Top bar eye icon (L), "Goal…" pill, & Organize menu',
    desc: 'Hide all curved links per view without deleting edges, set a persistent Canvas Goal for AI, and scan the board for conflicting claims.',
  },
];

export function HelpPopover({ onOpenDemo, onOpenAbout, onClose }: HelpPopoverProps) {
  const [tab, setTab] = useState<'features' | 'shortcuts'>('shortcuts');

  return (
    <div id="helpm" role="dialog" aria-label="Capabilities, shortcuts and tips" onPointerDown={e => e.stopPropagation()}>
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
        <button type="button" class="help-demo-btn" data-help-demo="1" onClick={onOpenDemo}>
          <Icon name="play" size={13} /> Show demo…
        </button>
        <button type="button" class="help-about-btn" data-help-about="1" onClick={onOpenAbout}>
          About…
        </button>
      </div>
    </div>
  );
}

void h;
