/**
 * Pushed-screen Back (navigation contract rule 4, docs/design-system.md §10). Like iOS, each tab
 * has its own stack:
 *
 *   came from a screen in this tab   → real history Back (that screen keeps its spot and filters)
 *   came from another tab            → up inside this tab: the screen was reopened by tab memory
 *                                      (Home → tap Leans → the game you left), so Back goes to the
 *                                      Leans list, not to Home (Kobe, 2026-12-15 review)
 *   nothing behind it in Pare        → up as well (opened from a link): never out of the app
 *
 * "Came from" = the screen it was pushed from (a link, a tab tap), recorded once per arrival by
 * `arrivals.arrive` (BottomNav, mounted once). A Back / forward arrival keeps the old record.
 */

import { tabForPath } from './tabs';

export type BackAction = 'back' | 'up';

const pathOf = (url: string) => url.split(/[?#]/, 1)[0] || '/';

export function backAction(cameFrom: string | null, here: string): BackAction {
  return cameFrom != null && tabForPath(pathOf(cameFrom)) === tabForPath(pathOf(here)) ? 'back' : 'up';
}

/** Where each screen (path) was pushed from, for this page load. */
export function createArrivals() {
  const from = new Map<string, string>();
  let last: string | null = null;
  let viaHistory = false;
  return {
    /** The next arrival is a Back / forward (history traversal): keep its record. */
    popped(): void {
      viaHistory = true;
    },
    /** A screen came up (a path change). A query-only change is the same screen. */
    arrive(url: string): void {
      const path = pathOf(url);
      if (!viaHistory && last != null && pathOf(last) !== path) from.set(path, last);
      viaHistory = false;
      last = url;
    },
    cameFrom(url: string): string | null {
      return from.get(pathOf(url)) ?? null;
    },
  };
}

/** The app's one record (fed by BottomNav, read by BackButton). */
export const arrivals = createArrivals();
if (typeof window !== 'undefined') {
  // Back / forward / the iOS swipe fire popstate before the screen changes.
  window.addEventListener('popstate', () => arrivals.popped());
}

export const currentUrl = (): string => window.location.pathname + window.location.search;
