/**
 * Leans "keep my place" + one-time hint — pure storage helpers (Round 03). Every read and write
 * is wrapped: storage can be blocked (private mode, WKWebView settings) and the screens must work
 * the same without it.
 *
 *   Back keeps your place  sessionStorage (this tab only), one entry per list URL: <main>'s
 *                          scrollTop, the strongest-props carousel's scrollLeft, and the game
 *                          screen's "Show all lines" state. Restored ONLY on a history traversal
 *                          (Back / swipe back) to that same URL — never on a fresh visit (the
 *                          bottom nav, a link) or a view switch.
 *   Tap-a-row hint         localStorage flag, versioned key; set when the ✕ is tapped.
 *   Market explainer       same, its own key (Round 04).
 */

/** Minimal storage shape (window.sessionStorage / localStorage, or a test double). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PlaceEntry {
  top: number;
  left: number;
  /** Game screen: "Show all N lines" was open. */
  showAll?: boolean;
}

const SCROLL_PREFIX = 'pare:leans-place:v1:';
export const HINT_KEY = 'pare:leans-tap-hint:v1';
/** Round 04: the prop page's Market explainer strip, closed with ✕ ("MARKET ⓘ" reopens it for the visit). */
export const MARKET_TIP_KEY = 'pare:leans-market-tip:v1';

export const placeKey = (url: string) => `${SCROLL_PREFIX}${url}`;

const finiteOr0 = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);

export function savePlace(store: KeyValueStore | null, url: string, entry: PlaceEntry): void {
  if (!store) return;
  try {
    store.setItem(placeKey(url), JSON.stringify({ top: finiteOr0(entry.top), left: finiteOr0(entry.left), ...(entry.showAll ? { showAll: true } : {}) }));
  } catch {
    // storage full / blocked — Back just starts at the top, as before
  }
}

export function readPlace(store: KeyValueStore | null, url: string): PlaceEntry | null {
  if (!store) return null;
  try {
    const raw = store.getItem(placeKey(url));
    if (!raw) return null;
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object') return null;
    const o = v as Record<string, unknown>;
    return { top: finiteOr0(o.top), left: finiteOr0(o.left), ...(o.showAll === true ? { showAll: true } : {}) };
  } catch {
    return null;
  }
}

/**
 * Restore only when the browser traversed history (popstate) TO this exact URL: Back from a game /
 * prop. A fresh visit (bottom nav, a link, a refresh) never fires popstate for it → starts at the top.
 */
export function shouldRestore(poppedTo: string | null, here: string): boolean {
  return poppedTo !== null && poppedTo === here;
}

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

/** window.sessionStorage / localStorage, or null when the browser refuses access. */
export function browserStore(kind: 'session' | 'local'): KeyValueStore | null {
  try {
    if (typeof window === 'undefined') return null;
    return kind === 'session' ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}
