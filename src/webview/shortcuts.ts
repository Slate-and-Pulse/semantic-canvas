export interface ShortcutEntry {
  keys: string;
  description: string;
}

export const CANVAS_SHORTCUTS: ShortcutEntry[] = [
  { keys: 'Ctrl/Cmd + K', description: 'Open context-aware Canvas Action Palette' },
  { keys: 'Double-click canvas', description: 'Create a new note right at the cursor' },
  { keys: 'Ctrl/Cmd + V', description: 'Smart paste URL, Markdown list, or text onto canvas' },
  { keys: 'Drag onto note', description: 'Combine two notes: Synthesize, Compare, Resolve, Group, or Link' },
  { keys: 'Shift + Drag', description: 'Marquee-select multiple notes (drag any selected note to move all)' },
  { keys: 'Ctrl/Cmd + A / D', description: 'Select all notes / duplicate selected notes' },
  { keys: 'N', description: 'Create a new note' },
  { keys: '/', description: 'Open Spotlight (instant local filter; Shift+Enter for AI semantic search)' },
  { keys: 'Arrow / hjkl', description: 'Move spatial focus to the nearest note in that direction' },
  { keys: 'Tab / Shift+Tab', description: 'Cycle in-place Lenses on the selected note' },
  { keys: 'Enter / Shift+Enter', description: 'Edit selected note inline / open Comfortable Reader' },
  { keys: 'L', description: 'Toggle hiding or showing all links & bridges in this view' },
  { keys: 'M', description: 'Toggle collapsible Semantic Minimap' },
  { keys: 'F or 0', description: 'Fit all visible notes in view' },
  { keys: 'Double-click label', description: 'Edit any note title, summary, group name, or view tab inline' },
  { keys: 'Ctrl/Cmd + S / Z', description: 'Save .semcanvas file / undo & redo changes' },
  { keys: 'Delete / Esc', description: 'Delete selected notes / close dialog or exit editing' },
];
