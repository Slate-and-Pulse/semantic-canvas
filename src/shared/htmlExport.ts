import { ExportBrandConfig, sanitizeExportBrand } from './brandKits';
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
  /** Optional Pro white-label & brand kit configuration. */
  brand?: ExportBrandConfig;
  /** When true, stamps a clean Watermarked Pro Preview banner (Try Before You Buy). */
  watermarkPreview?: boolean;
}

export interface EncryptedCanvasEnvelope {
  v: 1;
  kdf: 'PBKDF2-SHA256';
  iter: number;
  salt: string;
  iv: string;
  ct: string;
}

export interface EncryptedInteractiveHtmlOptions extends InteractiveHtmlExportOptions {
  /** Passphrase (>= 4 chars) used for PBKDF2-SHA256 + AES-GCM-256 client-side encryption. */
  password: string;
  /** PBKDF2 iteration count (defaults to 210,000). */
  iterations?: number;
}

export interface EmbeddedViewerMeta {
  title: string;
  theme: ThemeId;
  exportedAt: string;
  version: string;
  brand?: ExportBrandConfig;
  watermarkPreview?: boolean;
  encrypted?: boolean;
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

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toExactBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/**
 * Encrypts a `.semcanvas` JSON string using Web Crypto PBKDF2-SHA256 + AES-GCM-256.
 * Runs 100% locally in both browsers and Node 22+ with zero external dependencies.
 */
export async function encryptCanvasPayload(
  plaintextJson: string,
  password: string,
  iterations = 210000
): Promise<EncryptedCanvasEnvelope> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API is required for password-protected HTML export.');
  }
  const cleanPassword = password.trim();
  if (cleanPassword.length < 4) {
    throw new Error('Password must be at least 4 characters long.');
  }
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const keyMaterial = await subtle.importKey(
    'raw',
    new TextEncoder().encode(cleanPassword),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  const aesKey = await subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toExactBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  const ciphertext = await subtle.encrypt(
    { name: 'AES-GCM', iv: toExactBuffer(iv) },
    aesKey,
    new TextEncoder().encode(plaintextJson)
  );
  return {
    v: 1,
    kdf: 'PBKDF2-SHA256',
    iter: iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

/**
 * Decrypts an `EncryptedCanvasEnvelope` back into `.semcanvas` JSON using Web Crypto.
 */
export async function decryptCanvasPayload(
  envelope: EncryptedCanvasEnvelope,
  password: string
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API is unavailable in this browser.');
  }
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ct = base64ToBytes(envelope.ct);
  const keyMaterial = await subtle.importKey(
    'raw',
    new TextEncoder().encode(password.trim()),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  const aesKey = await subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toExactBuffer(salt),
      iterations: envelope.iter,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
  const plainBuf = await subtle.decrypt(
    { name: 'AES-GCM', iv: toExactBuffer(iv) },
    aesKey,
    toExactBuffer(ct)
  );
  return new TextDecoder().decode(plainBuf);
}

function buildHtmlShell(opts: {
  cleanTitle: string;
  theme: ThemeId;
  version: string;
  viewerCss: string;
  viewerJs: string;
  logoDataUri?: string;
  brand?: ExportBrandConfig;
  watermarkPreview?: boolean;
  dataScriptTag: string;
  encrypted?: boolean;
}): string {
  const preset = getThemePreset(opts.theme);
  const schemeContent = preset.scheme === 'auto' ? 'light dark' : preset.scheme;
  const htmlThemeAttr = opts.theme === 'auto' ? '' : ` data-theme="${escapeHtmlText(opts.theme)}"`;
  const cleanBrand = sanitizeExportBrand(opts.brand);
  const effectiveBrand = opts.watermarkPreview && cleanBrand
    ? { ...cleanBrand, hideAttribution: undefined }
    : cleanBrand;

  const meta: EmbeddedViewerMeta = {
    title: opts.cleanTitle,
    theme: opts.theme,
    exportedAt: new Date().toISOString(),
    version: opts.version,
    ...(effectiveBrand ? { brand: effectiveBrand } : {}),
    ...(opts.watermarkPreview ? { watermarkPreview: true } : {}),
    ...(opts.encrypted ? { encrypted: true } : {}),
  };

  const activeLogo = effectiveBrand?.logoDataUri || opts.logoDataUri;
  const dataAttrLogo =
    activeLogo && activeLogo.startsWith('data:image/')
      ? ` data-logo="${escapeHtmlText(activeLogo)}"`
      : '';

  const brandAccentCss = effectiveBrand?.accentColor
    ? `\n:root, :root[data-theme] { --acc: ${effectiveBrand.accentColor}; }\n`
    : '';
  const titleSuffix =
    effectiveBrand?.hideAttribution && !opts.watermarkPreview ? '' : ' - Semantic Canvas';

  return `<!DOCTYPE html>
<html lang="en"${htmlThemeAttr}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="${escapeHtmlText(schemeContent)}">
  <meta name="generator" content="Semantic Canvas v${escapeHtmlText(opts.version)} (https://semcanvas.com)">
  <title>${escapeHtmlText(opts.cleanTitle)}${titleSuffix}</title>
  <style>${escapeInlineStyleSource(opts.viewerCss)}${brandAccentCss}</style>
</head>
<body>
  <div id="app"${dataAttrLogo}></div>
  <script id="semcanvas-meta" type="application/json">${escapeJsonForScriptTag(JSON.stringify(meta))}</script>
  ${opts.dataScriptTag}
  <script>${escapeInlineScriptSource(opts.viewerJs)}</script>
</body>
</html>
`;
}

function normalizeExportCanvasJson(rawJson: string): string {
  try {
    JSON.parse(rawJson);
    return rawJson;
  } catch {
    return JSON.stringify({
      schemaVersion: 2,
      canvasId: 'cv_export',
      cards: [],
      groups: [],
      edges: [],
      history: [],
    });
  }
}

/**
 * Builds a completely self-contained, zero-network Interactive Single-File HTML export
 * of a Semantic Canvas board (zoomable Abstract/Summary/Detail, Saved Views, cached Lenses,
 * Card Editor & Reader, Spotlight search, Minimap, Theme switcher, Presentation Walkthrough,
 * and optional Brand Kit styling).
 */
export function buildInteractiveHtml(opts: InteractiveHtmlExportOptions): string {
  const theme = normalizeThemeId(opts.theme);
  const cleanTitle = (opts.title || '').trim().slice(0, 120) || 'Semantic Canvas';
  const version = (opts.version || '0.3.0').trim();
  const safeCanvasJson = normalizeExportCanvasJson(opts.canvasJson);

  return buildHtmlShell({
    cleanTitle,
    theme,
    version,
    viewerCss: opts.viewerCss,
    viewerJs: opts.viewerJs,
    logoDataUri: opts.logoDataUri,
    brand: opts.brand,
    watermarkPreview: opts.watermarkPreview,
    dataScriptTag: `<script id="semcanvas-data" type="application/json">${escapeJsonForScriptTag(safeCanvasJson)}</script>`,
  });
}

/**
 * Builds a client-side AES-GCM-256 password-protected Interactive Single-File HTML export.
 * Contains ZERO plaintext canvas JSON; recipients enter the passphrase to decrypt offline.
 */
export async function buildEncryptedInteractiveHtml(
  opts: EncryptedInteractiveHtmlOptions
): Promise<string> {
  const theme = normalizeThemeId(opts.theme);
  const cleanTitle = (opts.title || '').trim().slice(0, 120) || 'Semantic Canvas';
  const version = (opts.version || '0.3.0').trim();
  const safeCanvasJson = normalizeExportCanvasJson(opts.canvasJson);
  const envelope = await encryptCanvasPayload(safeCanvasJson, opts.password, opts.iterations);

  return buildHtmlShell({
    cleanTitle,
    theme,
    version,
    viewerCss: opts.viewerCss,
    viewerJs: opts.viewerJs,
    logoDataUri: opts.logoDataUri,
    brand: opts.brand,
    watermarkPreview: opts.watermarkPreview,
    encrypted: true,
    dataScriptTag: `<script id="semcanvas-encrypted" type="application/json">${escapeJsonForScriptTag(JSON.stringify(envelope))}</script>`,
  });
}
