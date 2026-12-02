import { ExternalLlmProviderId, isExternalProvider, normalizeProviderId } from '../shared/llmProviders';
import { LlmProviderId } from '../shared/protocol';
import { createEmptyCanvas, generateId, parseCanvasDocument, serializeCanvas } from '../shared/schema';
import { ThemeId, normalizeThemeId } from '../shared/themes';

export interface StoredBoardRecord {
  id: string;
  name: string;
  text: string;
  updatedAt: number;
  cardCount: number;
  goal?: string;
}

export interface WebAiProviderSettings {
  provider: LlmProviderId;
  apiKeys: Partial<Record<ExternalLlmProviderId, string>>;
  models: Partial<Record<ExternalLlmProviderId, { smart?: string; fast?: string }>>;
  baseUrl: string;
}

const IDB_NAME = 'semcanvas-web-v1';
const IDB_VERSION = 1;
const STORE_BOARDS = 'boards';

const LS_ACTIVE_BOARD = 'semcanvas:web:activeBoardId';
const LS_VISITED = 'semcanvas:web:visited:v1';
const LS_THEME = 'semcanvas:web:theme:v1';
const LS_AI_SETTINGS = 'semcanvas:web:ai:v1';
const LS_BOARDS_FALLBACK = 'semcanvas:web:boardsFallback:v1';
const LS_VIEW_STATE = 'semcanvas:web:viewState:v1';

export const DEFAULT_WEB_AI_SETTINGS: WebAiProviderSettings = {
  provider: 'demo',
  apiKeys: {},
  models: {},
  baseUrl: 'http://localhost:11434/v1',
};

function safeLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Private browsing or blocked storage
  }
  return null;
}

export function loadWebTheme(): ThemeId {
  const ls = safeLocalStorage();
  return normalizeThemeId(ls?.getItem(LS_THEME));
}

export function saveWebTheme(theme: ThemeId): void {
  const ls = safeLocalStorage();
  try {
    ls?.setItem(LS_THEME, normalizeThemeId(theme));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadWebAiSettings(): WebAiProviderSettings {
  const ls = safeLocalStorage();
  if (!ls) return structuredClone(DEFAULT_WEB_AI_SETTINGS);
  try {
    const raw = ls.getItem(LS_AI_SETTINGS);
    if (!raw) return structuredClone(DEFAULT_WEB_AI_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<WebAiProviderSettings>;
    const provider = normalizeProviderId(parsed.provider ?? 'demo');
    const apiKeys: Partial<Record<ExternalLlmProviderId, string>> = {};
    if (parsed.apiKeys && typeof parsed.apiKeys === 'object') {
      for (const [k, v] of Object.entries(parsed.apiKeys)) {
        if (isExternalProvider(k as LlmProviderId) && typeof v === 'string' && v.trim()) {
          apiKeys[k as ExternalLlmProviderId] = v.trim();
        }
      }
    }
    const models: Partial<Record<ExternalLlmProviderId, { smart?: string; fast?: string }>> = {};
    if (parsed.models && typeof parsed.models === 'object') {
      for (const [k, v] of Object.entries(parsed.models)) {
        if (isExternalProvider(k as LlmProviderId) && v && typeof v === 'object') {
          models[k as ExternalLlmProviderId] = {
            ...(typeof v.smart === 'string' && v.smart.trim() ? { smart: v.smart.trim() } : {}),
            ...(typeof v.fast === 'string' && v.fast.trim() ? { fast: v.fast.trim() } : {}),
          };
        }
      }
    }
    const baseUrl =
      typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim()
        ? parsed.baseUrl.trim()
        : DEFAULT_WEB_AI_SETTINGS.baseUrl;
    return {
      provider: provider === 'vscode-lm' ? 'demo' : provider,
      apiKeys,
      models,
      baseUrl,
    };
  } catch {
    return structuredClone(DEFAULT_WEB_AI_SETTINGS);
  }
}

export function saveWebAiSettings(settings: WebAiProviderSettings): void {
  const ls = safeLocalStorage();
  try {
    ls?.setItem(LS_AI_SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function isFirstWebVisit(): boolean {
  const ls = safeLocalStorage();
  return ls?.getItem(LS_VISITED) !== '1';
}

export function markWebVisited(): void {
  const ls = safeLocalStorage();
  try {
    ls?.setItem(LS_VISITED, '1');
  } catch {
    // Ignore
  }
}

export function getActiveBoardId(): string | null {
  return safeLocalStorage()?.getItem(LS_ACTIVE_BOARD) || null;
}

export function setActiveBoardId(id: string): void {
  try {
    safeLocalStorage()?.setItem(LS_ACTIVE_BOARD, id);
  } catch {
    // Ignore
  }
}

export function loadWebViewState(boardId?: string | null): unknown {
  const ls = safeLocalStorage();
  if (!ls) return null;
  try {
    const key = boardId ? `${LS_VIEW_STATE}:${boardId}` : LS_VIEW_STATE;
    const raw = ls.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveWebViewState(state: unknown, boardId?: string | null): void {
  const ls = safeLocalStorage();
  if (!ls) return;
  try {
    const key = boardId ? `${LS_VIEW_STATE}:${boardId}` : LS_VIEW_STATE;
    ls.setItem(key, JSON.stringify(state));
  } catch {
    // Ignore
  }
}

export function extractBoardStats(text: string): { cardCount: number; goal?: string } {
  const parsed = parseCanvasDocument(text);
  if (!parsed.ok) return { cardCount: 0 };
  return {
    cardCount: parsed.doc.cards.length,
    goal: parsed.doc.goal?.trim() || undefined,
  };
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openBoardsDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (!dbPromise) {
    dbPromise = new Promise(resolve => {
      try {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_BOARDS)) {
            db.createObjectStore(STORE_BOARDS, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

function loadFallbackBoards(): StoredBoardRecord[] {
  const ls = safeLocalStorage();
  if (!ls) return [];
  try {
    const raw = ls.getItem(LS_BOARDS_FALLBACK);
    const parsed = raw ? (JSON.parse(raw) as StoredBoardRecord[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveFallbackBoards(boards: StoredBoardRecord[]): void {
  const ls = safeLocalStorage();
  try {
    ls?.setItem(LS_BOARDS_FALLBACK, JSON.stringify(boards));
  } catch {
    // Ignore
  }
}

export async function listStoredBoards(): Promise<StoredBoardRecord[]> {
  const db = await openBoardsDb();
  if (!db) {
    return loadFallbackBoards().sort((a, b) => b.updatedAt - a.updatedAt);
  }
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_BOARDS, 'readonly');
      const req = tx.objectStore(STORE_BOARDS).getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? (req.result as StoredBoardRecord[]) : [];
        items.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(items);
      };
      req.onerror = () => resolve(loadFallbackBoards());
    } catch {
      resolve(loadFallbackBoards());
    }
  });
}

export async function getStoredBoard(id: string): Promise<StoredBoardRecord | null> {
  const db = await openBoardsDb();
  if (!db) {
    return loadFallbackBoards().find(b => b.id === id) || null;
  }
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_BOARDS, 'readonly');
      const req = tx.objectStore(STORE_BOARDS).get(id);
      req.onsuccess = () => resolve((req.result as StoredBoardRecord | undefined) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function putStoredBoard(record: StoredBoardRecord): Promise<void> {
  const db = await openBoardsDb();
  if (!db) {
    const all = loadFallbackBoards().filter(b => b.id !== record.id);
    all.push(record);
    saveFallbackBoards(all);
    return;
  }
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_BOARDS, 'readwrite');
      tx.objectStore(STORE_BOARDS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteStoredBoard(id: string): Promise<void> {
  const db = await openBoardsDb();
  if (!db) {
    saveFallbackBoards(loadFallbackBoards().filter(b => b.id !== id));
    return;
  }
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_BOARDS, 'readwrite');
      tx.objectStore(STORE_BOARDS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function createNewBoardRecord(name = 'Untitled Board', text?: string): StoredBoardRecord {
  const finalText = text ?? serializeCanvas(createEmptyCanvas());
  const stats = extractBoardStats(finalText);
  return {
    id: generateId('brd'),
    name: name.trim().slice(0, 80) || 'Untitled Board',
    text: finalText,
    updatedAt: Date.now(),
    cardCount: stats.cardCount,
    goal: stats.goal,
  };
}
