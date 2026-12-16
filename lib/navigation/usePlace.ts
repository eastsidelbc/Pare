/**
 * usePlace — a screen on document scroll keeps its spot (navigation contract rule 5,
 * docs/design-system.md §10). Used by `PageShell`, so every page gets it.
 *
 *   scroll or tap      window.scrollY (+ a `[data-carousel-scroller]`'s scrollLeft, + each
 *                      `[data-pane-key]` pane's scrollTop on Compare) kept per URL in memory
 *   tab return         the nav navigates with `scroll: false`, so the spot comes back before
 *                      paint: right in the mount's layout effect when `ready` on the first render
 *                      (kept data). Not ready yet → the top first (never the old tab's offset),
 *                      the spot once `ready`.
 *   Back / forward     the browser restores the window; the carousel and panes come back here
 *   fresh visit        starts at the top (Next's own jump); the URL's entry is dropped
 *
 * Memory + return mark: lib/navigation/place.ts.
 */

'use client';

import { useLayoutEffect, useRef } from 'react';
import { consumeReturn, places, type PlaceEntry } from './place';
import { currentUrl } from './back';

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

export function usePlace(ready: boolean): void {
  const pending = useRef<{ entry: PlaceEntry; window: boolean } | null>(null);
  const readyOnMount = useRef(ready);

  useLayoutEffect(() => {
    const url = currentUrl();
    const back = consumeReturn(url);
    const saved = back ? places.get(url) : undefined;
    if (!back) places.delete(url);
    if (back === 'tab' && !(readyOnMount.current && saved)) window.scrollTo({ top: 0, behavior: 'instant' });
    if (saved) pending.current = { entry: saved, window: back === 'tab' };

    // Only this screen's own scrolls count: once the next screen's URL is live, scroll events
    // belong to it. A query change (Leans' Games ⇄ Props) is still this screen, kept under the new URL.
    // Pane spots add up across the visit: a pane unmounted by the pager keeps its last spot.
    const ownPath = window.location.pathname;
    const paneTops: Record<string, number> = { ...saved?.panes };
    const record = () => {
      if (window.location.pathname !== ownPath) return;
      panes().forEach((pane, key) => { paneTops[key] = pane.scrollTop; });
      places.set(currentUrl(), { top: window.scrollY, left: carousel()?.scrollLeft ?? 0, panes: { ...paneTops } });
    };
    // Capture: a carousel's or pane's scroll doesn't bubble. A tap (the nav's included) records the
    // spot too, in case the page was scrolled before this listener existed (before hydration).
    window.addEventListener('scroll', record, { capture: true, passive: true });
    window.addEventListener('click', record, { capture: true, passive: true });
    return () => {
      window.removeEventListener('scroll', record, { capture: true });
      window.removeEventListener('click', record, { capture: true });
    };
  }, []);

  // Restore once the data has rendered: in the same pre-paint pass as the mount when it already has.
  useLayoutEffect(() => {
    const p = pending.current;
    if (!ready || !p) return;
    pending.current = null;
    if (p.window) window.scrollTo({ top: p.entry.top, behavior: 'instant' });
    const c = carousel();
    if (c) c.scrollLeft = p.entry.left;
    panes().forEach((pane, key) => {
      if (p.entry.panes[key]) pane.scrollTop = p.entry.panes[key];
    });
  }, [ready]);
}
