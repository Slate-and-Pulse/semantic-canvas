import { h } from 'preact';

const ICON_PATHS = {
  unfold: 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7',
  reverse: 'M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4',
  image: 'M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5Zm6 4a2 2 0 1 0 0 .01M21 15l-3.1-3.1a2 2 0 0 0-2.8 0L6 21',
  back: 'M3 7v6h6M21 17a9 9 0 0 0-15-6.7L3 13',
  orig: 'M8 10a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9ZM4 16V5a1 1 0 0 1 1-1h11',
  x: 'M18 6 6 18M6 6l12 12',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z',
  redo: 'M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  merge: 'M18 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM6 21V9a9 9 0 0 0 9 9',
  compare: 'M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3M12 4v16',
  resolve: 'M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0ZM19 7l-3 7a3 3 0 0 0 6 0Z',
  org: 'M3 4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4Zm11 0a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4ZM3 15a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5Zm11 0a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-5Z',
  themes: 'M8 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm8 6a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  axis: 'M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4',
  cut: 'M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm0 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12',
  parts: 'M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5Zm9-2v18',
  logic: 'M6 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0 12a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm12-6a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM6 8v8M8 6h4a4 4 0 0 1 4 4M8 18h4a4 4 0 0 0 4-4',
  terms: 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8ZM7.5 7.5h.01',
  examples: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2Z',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-2.1 1.6-1-1-1.7-1.7.3a6.5 6.5 0 0 0-1.2-1.2l.3-1.7-1.7-1-1 1.6a6.5 6.5 0 0 0-1.7 0l-1-1.6-1.7 1 .3 1.7a6.5 6.5 0 0 0-1.2 1.2l-1.7-.3-1 1.7 1.6 1a6.5 6.5 0 0 0 0 1.7l-1.6 1 1 1.7 1.7-.3a6.5 6.5 0 0 0 1.2 1.2l-.3 1.7 1.7 1 1-1.6a6.5 6.5 0 0 0 1.7 0l1 1.6 1.7-1-.3-1.7a6.5 6.5 0 0 0 1.2-1.2l1.7.3 1-1.7-1.6-1a6.5 6.5 0 0 0 0-1.7Z',
} as const;

export type IconName = keyof typeof ICON_PATHS;

export function Icon({ name, size = 15 }: { name: IconName; size?: number }) {
  return (
    <svg
      class="ic"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      stroke-width={name === 'grip' ? 2.6 : 2}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

// Keep unused h reference valid for JSX runtime
void h;
