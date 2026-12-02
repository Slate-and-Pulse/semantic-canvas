/**
 * Zero-backend browser OAuth PKCE client for OpenRouter.
 * Docs: https://openrouter.ai/docs/use-cases/oauth-pkce
 *
 * All cryptographic verification stays strictly inside the user's browser:
 * 1. Generate a high-entropy `code_verifier` and SHA-256 `code_challenge`.
 * 2. Redirect to `https://openrouter.ai/auth` with `callback_url` + `code_challenge`.
 * 3. On return with `?code=...`, exchange `code` + `code_verifier` directly with
 *    `https://openrouter.ai/api/v1/auth/keys` for a user-scoped OpenRouter API key.
 * 4. Strip `?code=...` from the browser URL immediately via `history.replaceState`.
 */

const SESSION_VERIFIER_KEY = 'semcanvas:openrouter:pkce_verifier';
const OPENROUTER_AUTH_URL = 'https://openrouter.ai/auth';
const OPENROUTER_EXCHANGE_URL = 'https://openrouter.ai/api/v1/auth/keys';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function generatePkceCodeVerifier(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

export async function computePkceCodeChallenge(verifier: string): Promise<string> {
  if (!crypto?.subtle) {
    throw new Error(
      'Web Crypto API is unavailable in this browser context. Open Semantic Canvas over HTTPS (or localhost) to use 1-Click OpenRouter Connect.'
    );
  }
  const encoded = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return toBase64Url(new Uint8Array(digest));
}

export function buildOpenRouterAuthUrl(callbackUrl: string, codeChallenge: string): string {
  const params = new URLSearchParams({
    callback_url: callbackUrl,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });
  return `${OPENROUTER_AUTH_URL}?${params.toString()}`;
}

export async function startOpenRouterPkceFlow(callbackUrl?: string): Promise<void> {
  const cleanCallback =
    callbackUrl ||
    `${window.location.origin}${window.location.pathname}`;
  const verifier = generatePkceCodeVerifier(32);
  const challenge = await computePkceCodeChallenge(verifier);
  try {
    window.sessionStorage.setItem(SESSION_VERIFIER_KEY, verifier);
  } catch {
    throw new Error('Could not save temporary OAuth verifier in sessionStorage.');
  }
  window.location.assign(buildOpenRouterAuthUrl(cleanCallback, challenge));
}

export interface OpenRouterCallbackResult {
  handled: boolean;
  apiKey?: string;
  error?: string;
}

export async function completeOpenRouterPkceCallbackIfPresent(
  fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis)
): Promise<OpenRouterCallbackResult> {
  if (typeof window === 'undefined') return { handled: false };
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  if (!code) return { handled: false };

  // Strip the single-use code from the URL immediately so it never sits in history or referrers.
  url.searchParams.delete('code');
  const cleanSearch = url.searchParams.toString();
  const cleanUrl = `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${url.hash}`;
  window.history.replaceState(null, '', cleanUrl);

  let verifier: string | null = null;
  try {
    verifier = window.sessionStorage.getItem(SESSION_VERIFIER_KEY);
    window.sessionStorage.removeItem(SESSION_VERIFIER_KEY);
  } catch {
    verifier = null;
  }

  if (!verifier) {
    return {
      handled: true,
      error: 'OpenRouter sign-in session expired. Please click "Connect with OpenRouter" again.',
    };
  }

  try {
    const res = await fetchImpl(OPENROUTER_EXCHANGE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        code_verifier: verifier,
        code_challenge_method: 'S256',
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      return {
        handled: true,
        error: `OpenRouter key exchange failed (HTTP ${res.status})${detail ? `: ${detail.slice(0, 140)}` : ''}`,
      };
    }
    const payload = (await res.json()) as { key?: string };
    const apiKey = typeof payload?.key === 'string' ? payload.key.trim() : '';
    if (!apiKey) {
      return {
        handled: true,
        error: 'OpenRouter returned an empty API key.',
      };
    }
    return { handled: true, apiKey };
  } catch (err) {
    return {
      handled: true,
      error: `Could not reach OpenRouter to finish connecting: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
