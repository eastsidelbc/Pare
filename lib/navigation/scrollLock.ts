/**
 * useScrollLock — the one scroll lock for overlays and sheets (navigation contract rule 9,
 * docs/design-system.md §10). While any overlay is open the page behind it doesn't scroll.
 *
 * How: `overflow: hidden` on <body>. With <html> left `visible`, body's overflow goes to the
 * viewport, so the window stops scrolling but keeps its spot, and sticky headers stay put (a
 * `position: fixed` body would jump the page). Recent iOS Safari is reported to honor it (older
 * versions ignored it for touch scrolling) — confirm on device. A counter lets
 * overlays stack (a sheet over the first-launch picker); the last one out restores the page.
 * Desktop scrollbars: the scrollbar's width is padded back so the page doesn't shift.
 */

'use client';

import { useEffect } from 'react';

interface LockTarget {
  style: { overflow: string; paddingRight: string };
}

/** Pure core (unit-tested with a fake body): returns `lock`, which returns its own release. */
export function createScrollLock(target: () => LockTarget, scrollbarWidth: () => number) {
  let count = 0;
  let saved: { overflow: string; paddingRight: string } | null = null;
  return function lock(): () => void {
    if (count++ === 0) {
      const { style } = target();
      saved = { overflow: style.overflow, paddingRight: style.paddingRight };
      const gap = scrollbarWidth();
      style.overflow = 'hidden';
      if (gap > 0) style.paddingRight = `${gap}px`;
    }
    let released = false;
    return () => {
      if (released) return;
      released = true;
      if (--count === 0 && saved) {
        const { style } = target();
        style.overflow = saved.overflow;
        style.paddingRight = saved.paddingRight;
        saved = null;
      }
    };
  };
}

const lockPage = createScrollLock(
  () => document.body,
  () => window.innerWidth - document.documentElement.clientWidth,
);

/** Locks the page while `active` (an overlay is open). */
export function useScrollLock(active: boolean): void {
  useEffect(() => (active ? lockPage() : undefined), [active]);
}
