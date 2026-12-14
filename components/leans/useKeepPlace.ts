/**
 * useKeepPlace — Back from a game / prop lands where you were (Round 03 phase 4a). The Leans
 * screens scroll inside <main> (LeansShell), not the window, and reload their data on return, so
 * the browser can't restore the spot itself.
 *
 *   while you scroll   <main>'s scrollTop + the strongest-props carousel's scrollLeft (+ `extra`,
 *                      e.g. the game screen's "Show all lines") are saved per URL in
 *                      sessionStorage (debounced, flushed on leave)
 *   Back to that URL   restored ONCE, after `ready` (the list's data has rendered)
 *   fresh visit        (bottom nav, a link, refresh, a view switch) → never restored; the URL's
 *                      entry is reset to the top
 *
 * "Back" = a popstate to this exact URL (router.back() and the iOS swipe both fire one). Pure
 * parts + storage rules: lib/leans/placeMemory.ts.
 */

'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { browserStore, readPlace, savePlace, shouldRestore, type PlaceEntry } from '@/lib/leans/placeMemory';

/** The URL the last history traversal landed on (set before the page re-renders). */
let poppedTo: string | null = null;
const currentUrl = () => window.location.pathname + window.location.search;
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    poppedTo = currentUrl();
  });
}

/** Writes wait for scrolling to settle. */
const SAVE_DELAY_MS = 150;

export interface KeepPlaceOptions {
  /** Extra state saved with the spot (read at save time). */
  extra?: () => Pick<PlaceEntry, 'showAll'>;
  /** Called on mount when coming Back, with the saved entry (restore extra state early). */
  onRestore?: (entry: PlaceEntry) => void;
}

export function useKeepPlace(mainRef: RefObject<HTMLElement | null>, ready: boolean, opts: KeepPlaceOptions = {}): void {
  const pending = useRef<PlaceEntry | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  // Mount: Back to this URL → remember what to restore; else start fresh (clear a stale spot).
  useEffect(() => {
    const url = currentUrl();
    const store = browserStore('session');
    const back = shouldRestore(poppedTo, url);
    poppedTo = null;
    if (back) {
      pending.current = readPlace(store, url);
      if (pending.current) optsRef.current.onRestore?.(pending.current);
    } else {
      savePlace(store, url, { top: 0, left: 0 });
    }
  }, []);

  // Save while scrolling (capture: the carousel's horizontal scroll doesn't bubble).
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const store = browserStore('session');
    let latest: { url: string; entry: PlaceEntry } | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const write = () => {
      timer = null;
      if (latest) savePlace(store, latest.url, latest.entry);
    };
    const onScroll = () => {
      const carousel = main.querySelector<HTMLElement>('[data-carousel-scroller]');
      // The URL now (a view switch replaces it without a remount).
      latest = { url: currentUrl(), entry: { top: main.scrollTop, left: carousel?.scrollLeft ?? 0, ...optsRef.current.extra?.() } };
      if (timer) clearTimeout(timer);
      timer = setTimeout(write, SAVE_DELAY_MS);
    };
    main.addEventListener('scroll', onScroll, { capture: true, passive: true });
    // A tap (a card, "Show all lines") records the spot + extra state even without a scroll.
    main.addEventListener('click', onScroll, { capture: true, passive: true });
    return () => {
      main.removeEventListener('scroll', onScroll, { capture: true });
      main.removeEventListener('click', onScroll, { capture: true });
      if (timer) clearTimeout(timer);
      // Leaving: flush with the URL captured while scrolling (the new route's URL is live by now).
      write();
    };
  }, [mainRef]);

  // Restore once the data has rendered.
  useEffect(() => {
    const entry = pending.current;
    const main = mainRef.current;
    if (!ready || !entry || !main) return;
    pending.current = null;
    main.scrollTop = entry.top;
    const carousel = main.querySelector<HTMLElement>('[data-carousel-scroller]');
    if (carousel) carousel.scrollLeft = entry.left;
  }, [ready, mainRef]);
}
