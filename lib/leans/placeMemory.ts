/**
 * Leans one-time tips — pure storage helpers (Round 03 / 04). Every read and write is wrapped:
 * storage can be blocked (private mode, WKWebView settings) and the screens must work the same
 * without it. (The scroll spot lives in memory: lib/navigation/place.ts.)
 *
 *   Tap-a-row hint         localStorage flag, versioned key; set when the ✕ is tapped.
 *   Market explainer       same, its own key (Round 04).
 */

/** Minimal storage shape (window.localStorage, or a test double). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** window.localStorage, or null when the browser refuses access. */
export function localStore(): KeyValueStore | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export const HINT_KEY = 'pare:leans-tap-hint:v1';
/** Round 04: the prop page's Market explainer strip, closed with ✕ ("MARKET ⓘ" reopens it for the visit). */
export const MARKET_TIP_KEY = 'pare:leans-market-tip:v1';

export function readFlag(store: KeyValueStore | null, key: string): boolean {
  if (!store) return false;
  try {
    return store.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function writeFlag(store: KeyValueStore | null, key: string): void {
  if (!store) return;
  try {
    store.setItem(key, '1');
  } catch {
    // blocked — the hint stays dismissed for this page view only
  }
}
