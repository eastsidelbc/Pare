/**
 * usePlace — a screen on document scroll keeps its spot (navigation contract rule 5,
 * docs/design-system.md §10). Used by `PageShell`, so every moved page gets it.
 *
 *   while you scroll    window.scrollY (+ a `[data-carousel-scroller]`'s scrollLeft, + each
 *                       `[data-pane-key]` pane's scrollTop on Compare, + `extra`) saved per URL
 *                       in sessionStorage (debounced, flushed on leave)
 *   return to that URL  (Back, swipe back, a bottom-nav tap back to the tab's last screen)
 *                       restored ONCE, after `ready` (the screen's data has rendered) — and so
 *                       after Next's own jump to the top, which runs while the screen mounts
 *   fresh visit         starts at the top; the URL's entry is reset
 *
 * Pure parts + storage rules: lib/navigation/place.ts.
 */

'use client';

import { useEffect, useRef } from 'react';
import { browserStore, consumeReturn, readPlace, savePlace, type PlaceEntry } from './place';
import { currentUrl } from './back';

/** Writes wait for scrolling to settle. */
const SAVE_DELAY_MS = 150;

export interface PlaceOptions {
  /** Extra state saved with the spot (read at save time). */
  extra?: () => Pick<PlaceEntry, 'showAll'>;
  /** Called on mount when returning, with the saved entry (restore extra state early). */
  onRestore?: (entry: PlaceEntry) => void;
}

const carousel = () => document.querySelector<HTMLElement>('[data-carousel-scroller]');

/** Fit-screen panes (Compare): `[data-pane-key]` is the pane, or holds its `[data-scroll-pane]`. */
function panes(): Map<string, HTMLElement> {
  const out = new Map<string, HTMLElement>();
  document.querySelectorAll<HTMLElement>('[data-pane-key]').forEach((el) => {
    const pane = el.matches('[data-scroll-pane]') ? el : el.querySelector<HTMLElement>('[data-scroll-pane]');
    if (pane && el.dataset.paneKey) out.set(el.dataset.paneKey, pane);
  });
  return out;
}

export function usePlace(ready: boolean, opts: PlaceOptions = {}): void {
  const pending = useRef<PlaceEntry | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  useEffect(() => {
    const store = browserStore('session');
    // Mount: a return to this URL → remember what to restore; else start fresh.
    const url = currentUrl();
    // Pane spots add up across the visit: a pane unmounted by the pager keeps its last spot.
    const paneTops: Record<string, number> = {};
    if (consumeReturn(url)) {
      pending.current = readPlace(store, url);
      if (pending.current) {
        Object.assign(paneTops, pending.current.panes);
        optsRef.current.onRestore?.(pending.current);
      }
    } else {
      savePlace(store, url, { top: 0, left: 0 });
    }

    // Only this screen's own scrolls count: once the next screen's URL is live, scroll events
    // (the old page clamping, Next's jump) belong to it. A query change (Leans' Games ⇄ Props
    // with history.replaceState) is still this screen, saved under the new URL.
    const ownPath = window.location.pathname;
    let latest: { url: string; entry: PlaceEntry } | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const write = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (latest) savePlace(store, latest.url, latest.entry);
    };
    const record = () => {
      if (window.location.pathname !== ownPath) return;
      const at = currentUrl();
      if (latest && latest.url !== at) write();
      panes().forEach((pane, key) => { paneTops[key] = pane.scrollTop; });
      latest = { url: at, entry: { top: window.scrollY, left: carousel()?.scrollLeft ?? 0, panes: { ...paneTops }, ...optsRef.current.extra?.() } };
      if (timer) clearTimeout(timer);
      timer = setTimeout(write, SAVE_DELAY_MS);
    };
    // Capture: a carousel's horizontal scroll doesn't bubble. A tap records extra state too.
    window.addEventListener('scroll', record, { capture: true, passive: true });
    window.addEventListener('click', record, { capture: true, passive: true });
    return () => {
      window.removeEventListener('scroll', record, { capture: true });
      window.removeEventListener('click', record, { capture: true });
      write();
    };
  }, []);

  // Restore once the data has rendered.
  useEffect(() => {
    const entry = pending.current;
    if (!ready || !entry) return;
    pending.current = null;
    window.scrollTo({ top: entry.top, behavior: 'instant' });
    const c = carousel();
    if (c) c.scrollLeft = entry.left;
    const saved = entry.panes ?? {};
    panes().forEach((pane, key) => {
      if (saved[key]) pane.scrollTop = saved[key];
    });
  }, [ready]);
}
