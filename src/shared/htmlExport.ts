import { ThemeId, getThemePreset, normalizeThemeId } from './themes';

export interface InteractiveHtmlExportOptions {
  /** Serialized Schema v2 `.semcanvas` JSON string. */
  canvasJson: string;
  /** Human-readable board title shown in the browser tab and viewer bar. */
  title: string;
  /** Initial canvas theme preset embedded in the exported file. */
  theme?: ThemeId;
  /** Full contents of `canvas.css`. */
  viewerCss: string;
  /** Full compiled contents of `viewer.js`. */
  viewerJs: string;
  /** Optional inline PNG data URI (`data:image/png;base64,...`) for the logo. */
  logoDataUri?: string;
  /** Semantic Canvas app version string. */
  version?: string;
}

export interface EmbeddedViewerMeta {
  title: string;
  theme: ThemeId;
  exportedAt: string;
  version: string;
}

/**
 * Escapes HTML special characters for safe interpolation inside HTML text nodes and attributes.
 */
export function escapeHtmlText(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Escapes any JSON string so it can be embedded inside `<script type="application/json">`
 * without any possibility of closing the `<script>` tag (`</script>`, `<!--`) or introducing
 * JS line-separator issues (`\u2028`, `\u2029`).
 */
export function escapeJsonForScriptTag(jsonText: string): string {
  return String(jsonText || '{}')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Escapes inline `<script>` JS source so literal `</script` sequences inside string literals
 * cannot prematurely close the enclosing `<script>` element.
 */
function escapeInlineScriptSource(jsSource: string): string {
  return String(jsSource || '').replace(/<\/script/gi, '<\\/script');
}

/**
 * Escapes inline `<style>` CSS source so literal `</style` sequences cannot close the style tag.
 */
function escapeInlineStyleSource(cssSource: string): string {
  return String(cssSource || '').replace(/<\/style/gi, '<\\/style');
}

/**
 * Produces a clean filename slug (without extension) from a canvas title.
 */
export function slugifyExportFilename(title: string, fallback = 'semantic-canvas'): string {
  const slug = String(title || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || fallback;
}

/**
 * Builds a completely self-contained, zero-network Interactive Single-File HTML export
 * of a Semantic Canvas board (zoomable Abstract/Summary/Detail, Saved Views, cached Lenses,
 * Comfortable Reader, Spotlight search, Minimap, and Theme switcher).
 */
export function buildInteractiveHtml(opts: InteractiveHtmlExportOptions): string {
  const theme = normalizeThemeId(opts.theme);
  const preset = getThemePreset(theme);
  const schemeContent = preset.scheme === 'auto' ? 'light dark' : preset.scheme;
  const htmlThemeAttr = theme === 'auto' ? '' : ` data-theme="${escapeHtmlText(theme)}"`;
  const cleanTitle = (opts.title || '').trim().slice(0, 120) || 'Semantic Canvas';
  const version = (opts.version || '0.2.6').trim();

  const meta: EmbeddedViewerMeta = {
    title: cleanTitle,
    theme,
    exportedAt: new Date().toISOString(),
    version,
  };

  // Validate canvasJson is valid JSON before embedding; fall back cleanly if needed.
  let safeCanvasJson = opts.canvasJson;
  try {
    JSON.parse(safeCanvasJson);
  } catch {
    safeCanvasJson = JSON.stringify({
      schemaVersion: 2,
      canvasId: 'cv_export',
      cards: [],
      groups: [],
      edges: [],
      history: [],
    });
  }

  const dataAttrLogo =
    opts.logoDataUri && opts.logoDataUri.startsWith('data:image/')
      ? ` data-logo="${escapeHtmlText(opts.logoDataUri)}"`
      : '';

  return `<!DOCTYPE html>
<html lang="en"${htmlThemeAttr}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="${escapeHtmlText(schemeContent)}">
  <meta name="generator" content="Semantic Canvas v${escapeHtmlText(version)} (https://semcanvas.com)">
  <title>${escapeHtmlText(cleanTitle)} — Semantic Canvas</title>
  <style>${escapeInlineStyleSource(opts.viewerCss)}</style>
</head>
<body>
  <div id="app"${dataAttrLogo}></div>
  <script id="semcanvas-meta" type="application/json">${escapeJsonForScriptTag(JSON.stringify(meta))}</script>
  <script id="semcanvas-data" type="application/json">${escapeJsonForScriptTag(safeCanvasJson)}</script>
  <script>${escapeInlineScriptSource(opts.viewerJs)}</script>
</body>
</html>
`;
}
