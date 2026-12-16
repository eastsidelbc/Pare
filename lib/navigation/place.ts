/**
 * Scroll spot per screen URL (navigation contract rule 5, docs/design-system.md §10): the memory
 * behind `usePlace` and the "is this a return?" mark.
 *
 *   kept       in memory for this page load, like tab memory: the window spot, the carousel's
 *              scrollLeft and Compare's pane spots, one entry per URL. A reload starts fresh.
 *   'tab'      a bottom-nav tap back to a tab's screen, or Back going up inside the tab
 *              (`markReturn`, just before a `scroll: false` navigation): the whole spot comes
 *              back before paint.
 *   'history'  Back / forward / the iOS swipe: the browser restores the window itself; only the
 *              inner scrollers it can't see (carousel, Compare panes) are ours.
 *   fresh      anything else (a link, a refresh) starts at the top.
 */

import { currentUrl } from './back';

export interface PlaceEntry {
  top: number;
  left: number;
  /** Fit-screen panes (Compare): scrollTop per `data-pane-key`. */
  panes: Record<string, number>;
}

export type Return = 'tab' | 'history';

/** Spots for this page load (a reload empties it). */
export const places = new Map<string, PlaceEntry>();

let mark: { url: string; kind: Return } | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    mark = { url: currentUrl(), kind: 'history' };
  });
}

/** A bottom-nav tap back to a tab's screen, or Back's up (called just before it navigates). */
export function markReturn(url: string): void {
  mark = { url, kind: 'tab' };
}

/** Read once by the screen that mounts: how it was returned to, or null for a fresh visit. */
export function consumeReturn(here: string): Return | null {
  const kind = mark?.url === here ? mark.kind : null;
  mark = null;
  return kind;
}
