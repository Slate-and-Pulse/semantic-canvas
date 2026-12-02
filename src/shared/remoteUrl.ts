export type NormalizeRemoteUrlResult =
  | {
      ok: true;
      fetchUrl: string;
      displayUrl: string;
      suggestedTitle: string;
    }
  | {
      ok: false;
      error: string;
    };

export const MAX_REMOTE_CANVAS_BYTES = 5 * 1024 * 1024;

function isLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
}

/**
 * Converts a GitHub web file URL (`github.com/<owner>/<repo>/blob|raw/<ref>/<path>`)
 * to its CORS-enabled `raw.githubusercontent.com` counterpart.
 */
function toFetchableUrl(url: URL): URL {
  const host = url.hostname.toLowerCase();
  if (host === 'github.com' || host === 'www.github.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    // /<owner>/<repo>/blob/<ref>/<...path> or /<owner>/<repo>/raw/<ref>/<...path>
    if (parts.length >= 5 && (parts[2] === 'blob' || parts[2] === 'raw')) {
      const owner = parts[0];
      const repo = parts[1];
      const rest = parts.slice(3).join('/');
      return new URL(`https://raw.githubusercontent.com/${owner}/${repo}/${rest}`);
    }
  }
  return url;
}

/**
 * Derives a human-readable board title from the final segment of a remote canvas URL.
 */
export function deriveRemoteBoardTitle(url: URL): string {
  const segments = url.pathname.split('/').filter(Boolean);
  const rawLast = segments[segments.length - 1] || '';
  if (!rawLast) return 'Shared Board';
  let decoded = rawLast;
  try {
    decoded = decodeURIComponent(rawLast);
  } catch {
    // Keep raw segment if malformed percent encoding
  }
  const stripped = decoded.replace(/\.(semcanvas|json)$/i, '').trim();
  const cleaned = stripped.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, 80) : 'Shared Board';
}

/**
 * Validates and normalizes a public `.semcanvas` URL for read-only viewing via `?src=<url>`.
 * Allows `https:` URLs (and `http:` strictly on localhost / 127.0.0.1 for local development & tests).
 */
export function normalizeRemoteCanvasUrl(raw: string): NormalizeRemoteUrlResult {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'Please enter a link to a public .semcanvas file (for example, a GitHub file URL).',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: 'Enter a complete link starting with https:// (for example, https://github.com/…).',
    };
  }

  const protocol = parsed.protocol.toLowerCase();
  const allowedProtocol =
    protocol === 'https:' || (protocol === 'http:' && isLoopbackHost(parsed.hostname));

  if (!allowedProtocol) {
    return {
      ok: false,
      error: 'Only secure https:// links can be opened directly in the browser.',
    };
  }

  const fetchParsed = toFetchableUrl(parsed);
  return {
    ok: true,
    fetchUrl: fetchParsed.toString(),
    displayUrl: parsed.toString(),
    suggestedTitle: deriveRemoteBoardTitle(fetchParsed),
  };
}
