import { h } from 'preact';
import { Icon } from '../icons';

export interface HelpPopoverProps {
  onOpenDemo: () => void;
  onOpenAbout: () => void;
  onClose: () => void;
}

const TIPS: [string, string][] = [
  ['Shift + Drag', 'Marquee-select multiple cards (Group, Bridge, or multi-card Lens)'],
  ['Drag onto card', 'Combine two cards: Synthesize, Compare, Resolve, or Group'],
  ['Double-click', 'Edit any card title, summary, or group name inline'],
  ['Drag group label', 'Move an entire group and all its member cards together'],
  ['Scroll / Pinch', 'Zoom smoothly across Abstract, Summary, and Detail levels'],
  ['N', 'Create a new note card'],
  ['/', 'Open Semantic Spotlight (instant filter + Enter for AI search)'],
  ['F or 0', 'Fit all visible cards in view'],
  ['Ctrl/Cmd + S', 'Save .semcanvas file'],
  ['Delete / Esc', 'Delete selected cards / close modal or cancel Arrange Mode'],
];

export function HelpPopover({ onOpenDemo, onOpenAbout, onClose }: HelpPopoverProps) {
  return (
    <div id="helpm" role="dialog" aria-label="Shortcuts and tips" onPointerDown={e => e.stopPropagation()}>
      <div class="help-hd">
        <span>Shortcuts &amp; Tips</span>
        <button type="button" aria-label="Close help" onClick={onClose}>
          <Icon name="x" size={14} />
        </button>
      </div>
      <div class="help-list">
        {TIPS.map(([key, desc]) => (
          <div key={key} class="help-row">
            <kbd>{key}</kbd>
            <span>{desc}</span>
          </div>
        ))}
      </div>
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
