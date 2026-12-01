export type ThemeId =
  | 'auto'
  | 'midnight-slate'
  | 'paper-light'
  | 'warm-editorial'
  | 'nord'
  | 'high-contrast';

export type ThemeColorScheme = 'auto' | 'light' | 'dark';

export interface ThemePreset {
  id: ThemeId;
  label: string;
  shortLabel: string;
  scheme: ThemeColorScheme;
  description: string;
  swatch: {
    bg: string;
    card: string;
    acc: string;
    ink: string;
  };
}

export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: 'auto',
    label: 'Auto (Match Host)',
    shortLabel: 'Auto',
    scheme: 'auto',
    description: 'Inherit the active VS Code theme (or OS light/dark mode on the web).',
    swatch: { bg: '#1e1e1e', card: '#2d333b', acc: '#4fc1ff', ink: '#e6edf3' },
  },
  {
    id: 'midnight-slate',
    label: 'Midnight Slate',
    shortLabel: 'Slate',
    scheme: 'dark',
    description: 'Deep low-glare slate with crisp cobalt accents.',
    swatch: { bg: '#11151d', card: '#181e2a', acc: '#58a6ff', ink: '#e6edf7' },
  },
  {
    id: 'paper-light',
    label: 'Paper Light',
    shortLabel: 'Paper',
    scheme: 'light',
    description: 'Clean daylight workspace with high-contrast ink on white cards.',
    swatch: { bg: '#f4f6f9', card: '#ffffff', acc: '#0b63ce', ink: '#1b2230' },
  },
  {
    id: 'warm-editorial',
    label: 'Warm Editorial',
    shortLabel: 'Warm',
    scheme: 'light',
    description: 'Soft warm paper and terracotta ink designed for long reading and writing.',
    swatch: { bg: '#f4ede1', card: '#fcf8f0', acc: '#b04a1e', ink: '#2b231b' },
  },
  {
    id: 'nord',
    label: 'Nord',
    shortLabel: 'Nord',
    scheme: 'dark',
    description: 'Calm polar-night palette with frost cyan highlights.',
    swatch: { bg: '#2e3440', card: '#3b4252', acc: '#88c0d0', ink: '#eceff4' },
  },
  {
    id: 'high-contrast',
    label: 'High Contrast',
    shortLabel: 'Contrast',
    scheme: 'dark',
    description: 'Maximum legibility with pure black canvas, crisp borders, and gold accents.',
    swatch: { bg: '#000000', card: '#0d0d0d', acc: '#ffd60a', ink: '#ffffff' },
  },
] as const;

const VALID_THEME_IDS = new Set<string>(THEME_PRESETS.map(t => t.id));

export function normalizeThemeId(raw: unknown): ThemeId {
  if (typeof raw === 'string') {
    const trimmed = raw.trim().toLowerCase();
    if (VALID_THEME_IDS.has(trimmed)) {
      return trimmed as ThemeId;
    }
  }
  return 'auto';
}

export function getThemePreset(id: ThemeId): ThemePreset {
  return THEME_PRESETS.find(t => t.id === id) ?? THEME_PRESETS[0];
}
