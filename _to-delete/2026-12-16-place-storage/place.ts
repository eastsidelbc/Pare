/**
 * Scroll spot per screen URL (navigation contract rule 5, docs/design-system.md §10) — the pure
 * storage + "should this screen restore?" parts behind `usePlace`.
 *
 *   saved     sessionStorage (this browser tab only), one entry per URL: the scroll spot, the
 *             carousel's scrollLeft, Compare's pane spots, and extra state (the Leans game
 *             screen's "Show all lines").
 *   restored  only when the user RETURNS to that exact URL: Back / swipe back (a popstate) or a
 *             bottom-nav tap back to the tab's last screen (`markReturn`). A fresh visit (a link,
 *             a refresh, tapping into a new screen) starts at the top.
 *
 * Every storage read and write is wrapped: storage can be blocked (private mode, WKWebView
 * settings) and the screens must work the same without it.
 */

import { currentUrl } from './back';

/** Minimal storage shape (window.sessionStorage / localStorage, or a test double). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PlaceEntry {
  top: number;
  left: number;
  /** Leans game screen: "Show all N lines" was open. */
  showAll?: boolean;
  /** Fit-screen panes (Compare): scrollTop per `data-pane-key`. */
  panes?: Record<string, number>;
}

const PLACE_PREFIX = 'pare:place:v1:';

export const placeKey = (url: string) => `${PLACE_PREFIX}${url}`;

const finiteOr0 = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);

/** Pane spots worth keeping (> 0, finite); undefined when none. */
function cleanPanes(v: unknown): Record<string, number> | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
    const top = finiteOr0(n);
    if (top > 0) out[k] = top;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

const optional = (entry: { showAll?: unknown; panes?: unknown }) => {
  const panes = cleanPanes(entry.panes);
  return { ...(entry.showAll === true ? { showAll: true } : {}), ...(panes ? { panes } : {}) };
};

export function savePlace(store: KeyValueStore | null, url: string, entry: PlaceEntry): void {
  if (!store) return;
  try {
    store.setItem(placeKey(url), JSON.stringify({ top: finiteOr0(entry.top), left: finiteOr0(entry.left), ...optional(entry) }));
  } catch {
    // storage full / blocked — a return just starts at the top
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
    return { top: finiteOr0(o.top), left: finiteOr0(o.left), ...optional(o) };
  } catch {
    return null;
  }
}

/** Restore only when the user returned TO this exact URL; anything else is a fresh visit. */
export function shouldRestore(returnedTo: string | null, here: string): boolean {
  return returnedTo !== null && returnedTo === here;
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

/** The URL the user is returning to (set before the screen mounts), or null for a fresh visit. */
let returnedTo: string | null = null;
if (typeof window !== 'undefined') {
  // Back / forward / the iOS swipe: history traversal.
  window.addEventListener('popstate', () => {
    returnedTo = currentUrl();
  });
}

/** A bottom-nav tap back to a tab's last screen counts as a return (called just before it navigates). */
export function markReturn(url: string): void {
  returnedTo = url;
}

/** Read once by the screen that mounts: is this a return to `here`? Clears the mark. */
export function consumeReturn(here: string): boolean {
  const back = shouldRestore(returnedTo, here);
  returnedTo = null;
  return back;
}
