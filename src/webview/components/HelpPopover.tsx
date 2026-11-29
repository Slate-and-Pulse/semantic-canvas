import { h } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../icons';

export interface HelpPopoverProps {
  onOpenDemo: () => void;
  onOpenAbout: () => void;
  onClose: () => void;
}

const CAPABILITIES: { name: string; where: string; desc: string }[] = [
  {
    name: 'Ask & Debate',
    where: 'Top-right AI bar "Ask", card chat icon, or Shift+Drag',
    desc: 'Open a resizable, font-scaled multi-turn debate grounded in selected cards or the entire board; spawn replies onto the canvas.',
  },
  {
    name: 'Synthesize to Markdown',
    where: 'Top-right AI bar "Synthesize", Export menu, or Shift+Drag',
    desc: 'Turn the whole canvas or selected cards into a structured Markdown spec, brief, or essay.',
  },
  {
    name: 'Saved Spatial Views & 2D Quadrants',
    where: 'Arrange mode → Save as New View / View tabs bar',
    desc: 'Keep 2D Quadrant, 1D Axis, or Theme layouts as persistent views you can edit inside without losing your Concept Map.',
  },
  {
    name: 'In-Place Lenses',
    where: 'Card "Lenses" button, Tab/Shift+Tab, or Shift+Drag',
    desc: 'Reframe any card in place through 9 grounded lenses (Curious 9-Year-Old, Skeptical Reviewer, Thoughtful Contrarian, Outside Reader, and 5 more).',
  },
  {
    name: 'Unfold & Stress-Test',
    where: 'Card "Unfold" button → Preview & Pick',
    desc: 'Break an idea into atomic parts, logic, terms, examples, or failure modes and place only the cards you want.',
  },
  {
    name: 'Merge, Bridge & Group',
    where: 'Drag card onto card or Shift+Drag multiple cards',
    desc: 'Synthesize, Compare, Resolve tensions, generate a bridging concept card, or group related cards together.',
  },
  {
    name: 'Hide / Show Links & Bridges',
    where: 'Top-left "Hide links" button or press L',
    desc: 'Cleanly hide all curved links and bridge connectors per view (great inside 2D Quadrants) without deleting any edges.',
  },
  {
    name: 'Canvas Goal & Contradictions',
    where: 'Top-right AI bar "Goal…" & Organize menu',
    desc: 'Set a persistent Goal to ground all AI operations and scan the canvas for conflicting claims.',
  },
];

const SHORTCUTS: [string, string][] = [
  ['Ctrl/Cmd + K', 'Open context-aware Canvas Action Palette'],
  ['Shift + Drag', 'Marquee-select multiple cards (Ask, Lenses, Group, Bridge, Synthesize)'],
  ['Drag onto card', 'Combine two cards: Synthesize, Compare, Resolve, or Group'],
  ['Arrow / hjkl', 'Move spatial focus to the nearest card in that direction'],
  ['Tab / Shift+Tab', 'Cycle in-place Lenses on the selected card'],
  ['Enter / Shift+Enter', 'Edit selected card inline / open Comfortable Reader'],
  ['/', 'Open Spotlight (instant local filter; Shift+Enter for AI semantic search)'],
  ['L', 'Toggle hiding / showing all links and bridges in the current view'],
  ['M', 'Toggle collapsible Semantic Minimap'],
  ['N', 'Create a new note card'],
  ['F or 0', 'Fit all visible cards in view'],
  ['Double-click', 'Edit any card title, summary, group name, or view tab inline'],
  ['Ctrl/Cmd + S', 'Save .semcanvas file'],
  ['Delete / Esc', 'Delete selected cards / close modal or exit editing'],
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
          {SHORTCUTS.map(([key, desc]) => (
            <div key={key} class="help-row">
              <kbd>{key}</kbd>
              <span>{desc}</span>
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
