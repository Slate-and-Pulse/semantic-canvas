export interface ShortcutEntry {
  keys: string;
  description: string;
}

export interface GestureEntry {
  gesture: string;
  description: string;
}

export function detectMacPlatform(platformHint?: string): boolean {
  const hint =
    platformHint ??
    (typeof navigator !== 'undefined'
      ? (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
          ?.platform ||
        navigator.platform ||
        navigator.userAgent ||
        ''
      : '');
  return /mac|iphone|ipad|ipod/i.test(hint);
}

export const IS_MAC = detectMacPlatform();

/** Format a modifier shortcut for the active OS: e.g. fmtMod('K') -> "⌘K" on macOS or "Ctrl+K" elsewhere. */
export function fmtMod(key: string, isMac = IS_MAC): string {
  return isMac ? `⌘${key}` : `Ctrl+${key}`;
}

export function getCanvasShortcuts(isMac = IS_MAC): ShortcutEntry[] {
  return [
    { keys: fmtMod('K', isMac), description: 'Open context-aware Canvas Action Palette' },
    { keys: 'Double-click canvas', description: 'Create a new card right at the cursor' },
    { keys: fmtMod('V', isMac), description: 'Smart paste URL, Markdown list, or text onto canvas' },
    {
      keys: 'Drag onto card',
      description: 'Combine two cards: Synthesize, Compare, Resolve, Group, or Link',
    },
    {
      keys: 'Shift + Drag',
      description: 'Marquee-select multiple cards (drag any selected card to move all)',
    },
    {
      keys: `${fmtMod('A', isMac)} / ${fmtMod('D', isMac)}`,
      description: 'Select all cards / duplicate selected cards',
    },
    { keys: 'N', description: 'Create a new card' },
    {
      keys: '/',
      description: 'Open Spotlight (instant local filter; Shift+Enter for AI semantic search)',
    },
    {
      keys: 'Arrow / hjkl',
      description: 'Move spatial focus to the nearest card in that direction',
    },
    { keys: 'Tab / Shift+Tab', description: 'Cycle in-place Lenses on the selected card' },
    {
      keys: 'Enter / Shift+Enter',
      description: 'Edit selected card inline / open Card Editor & Reader',
    },
    { keys: '+ / −', description: 'Zoom in / zoom out across Abstract, Summary, and Detail tiers' },
    { keys: 'L', description: 'Toggle hiding or showing all links & bridges in this view' },
    { keys: 'M', description: 'Toggle collapsible Semantic Minimap' },
    { keys: 'F or 0', description: 'Fit all visible cards in view' },
    {
      keys: 'Double-click label',
      description: 'Edit any card title, summary, group name, or view tab inline',
    },
    {
      keys: `${fmtMod('S', isMac)} / ${fmtMod('Z', isMac)}`,
      description: 'Save .semcanvas file / undo & redo changes',
    },
    { keys: 'Delete / Esc', description: 'Delete selected cards / close dialog or exit editing' },
  ];
}

export const CANVAS_SHORTCUTS: ShortcutEntry[] = getCanvasShortcuts();

export const CANVAS_GESTURES: GestureEntry[] = [
  { gesture: 'Drag empty canvas', description: 'Pan around the board' },
  { gesture: 'Scroll / Pinch', description: 'Zoom smoothly between Abstract, Summary & Detail' },
  { gesture: 'Double-click canvas', description: 'Drop a new blank card at that spot' },
  { gesture: 'Drag card onto card', description: 'Synthesize, Compare, Resolve, Group, or Link' },
  { gesture: 'Drag card into group', description: 'Add a card directly into an existing group' },
  { gesture: 'Drag group / tray header', description: 'Move the entire cluster together' },
  { gesture: 'Hover link → ×', description: 'Cut a connection without deleting cards' },
];
