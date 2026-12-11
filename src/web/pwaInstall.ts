/**
 * Cross-platform PWA installation helpers for Semantic Canvas (Web):
 * - Captures `beforeinstallprompt` synchronously at page boot (before async
 *   IndexedDB hydration) so Chromium's 1-tap install sheet is never missed.
 * - Detects standalone / already-installed mode across iOS, Android, and desktop.
 * - Detects iOS / iPadOS (including iPad desktop-class UA) for tailored 2-step guide.
 */

export interface BeforeInstallPromptEventLike extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
}

type PromptListener = (
  prompt: BeforeInstallPromptEventLike | null,
  installed: boolean
) => void;

const DISMISSED_INSTALL_BANNER_KEY = 'semcanvas-dismissed-install-banner';

let capturedPrompt: BeforeInstallPromptEventLike | null = null;
let installedFlag = false;
let initialized = false;
const listeners = new Set<PromptListener>();

function notifyListeners(): void {
  for (const fn of listeners) {
    fn(capturedPrompt, installedFlag);
  }
}

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
    if (window.matchMedia('(display-mode: window-controls-overlay)').matches) return true;
  } catch {
    // Ignore matchMedia errors in restricted environments
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true;
}

export function initEarlyPwaCapture(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  installedFlag = isRunningStandalone();

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    capturedPrompt = e as BeforeInstallPromptEventLike;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    installedFlag = true;
    capturedPrompt = null;
    notifyListeners();
  });

  try {
    const standaloneMq = window.matchMedia('(display-mode: standalone)');
    standaloneMq.addEventListener?.('change', () => {
      if (isRunningStandalone()) {
        installedFlag = true;
        capturedPrompt = null;
        notifyListeners();
      }
    });
  } catch {
    // Ignore matchMedia errors
  }
}

export function getCapturedInstallPrompt(): BeforeInstallPromptEventLike | null {
  return capturedPrompt;
}

export function getPwaInstalledState(): boolean {
  return installedFlag || isRunningStandalone();
}

export function clearCapturedInstallPrompt(markInstalled = false): void {
  capturedPrompt = null;
  if (markInstalled) {
    installedFlag = true;
  }
  notifyListeners();
}

export function subscribePwaInstallState(listener: PromptListener): () => void {
  initEarlyPwaCapture();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ reports MacIntel with touch points
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

export function isLikelyMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  if (isIosDevice()) return true;
  if (/Android|Mobile/i.test(navigator.userAgent)) return true;
  try {
    return window.matchMedia('(max-width: 760px)').matches;
  } catch {
    return false;
  }
}

export function loadDismissedInstallBanner(): boolean {
  try {
    return window.localStorage.getItem(DISMISSED_INSTALL_BANNER_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveDismissedInstallBanner(): void {
  try {
    window.localStorage.setItem(DISMISSED_INSTALL_BANNER_KEY, '1');
  } catch {
    // Ignore storage restrictions
  }
}
