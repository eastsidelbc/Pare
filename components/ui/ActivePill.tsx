/**
 * ActivePill — the sliding gold neon outline behind the active item of a glass toggle
 * (bottom nav, Standings view, Fantasy TOT/PPG, Leaders jump capsule, Leans views, My Team window).
 *
 * One pill per control, always mounted: render it as the control's FIRST child (the control
 * must be positioned: `relative`, or the nav's `fixed`) and mark the active item
 * `data-pill-on`. Each time `active` changes, the pill moves onto that item and a CSS
 * transition (`.pare-pill`, globals.css) slides it there. It is placed in the control's own
 * coordinates, never the page's, so a switch that scrolls the window can't move it up or down.
 * First placement and any resize (orientation, font load) jump there without the slide.
 * Reduced motion → no slide (CSS @media).
 */

'use client';

import { useLayoutEffect, useRef, useState } from 'react';

/** Puts the pill over its control's active item; `slide` false = no transition. */
function place(pill: HTMLElement, slide: boolean) {
  const control = pill.parentElement;
  const item = control?.querySelector<HTMLElement>(':scope > [data-pill-on]');
  if (!control || !item) {
    pill.style.visibility = 'hidden';
    return;
  }
  const box = control.getBoundingClientRect();
  const r = item.getBoundingClientRect();
  if (!slide) pill.style.transition = 'none';
  pill.style.width = `${r.width}px`;
  pill.style.height = `${r.height}px`;
  pill.style.transform = `translate(${r.left - box.left - control.clientLeft}px, ${r.top - box.top - control.clientTop}px)`;
  pill.style.visibility = 'visible';
  if (!slide) {
    void pill.offsetWidth; // commit the jump before the transition comes back
    pill.style.transition = '';
  }
}

function Pill({ active }: { active: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  // A changed `active` slides; the first placement (still hidden) doesn't.
  useLayoutEffect(() => {
    const pill = ref.current;
    if (pill) place(pill, pill.style.visibility === 'visible');
  }, [active]);

  // Resize, orientation change, font load: re-place without the slide.
  useLayoutEffect(() => {
    const pill = ref.current;
    const control = pill?.parentElement;
    if (!pill || !control) return;
    // Only a real size change: the observer's first call (next frame) would cut a slide begun
    // by a tap made right after mount.
    let size = `${control.offsetWidth}x${control.offsetHeight}`;
    const ro = new ResizeObserver(() => {
      const now = `${control.offsetWidth}x${control.offsetHeight}`;
      if (now === size) return;
      size = now;
      place(pill, false);
    });
    ro.observe(control);
    return () => ro.disconnect();
  }, []);

  // Hidden until its first placement (the layout effect, before paint).
  return (
    <span
      ref={ref}
      aria-hidden
      className="pare-pill pointer-events-none absolute left-0 top-0 rounded-full"
      style={{ visibility: 'hidden' }}
    />
  );
}

/**
 * Client only: the server HTML has no pill (it can't be measured there), so nothing sits at the
 * control's corner before hydration. The flag flips in a layout effect, so the pill is placed in
 * the same commit as hydration (before paint, and before a tap made during hydration replays).
 */
export default function ActivePill({ active }: { active: string }) {
  const [client, setClient] = useState(false);
  useLayoutEffect(() => setClient(true), []);
  return client ? <Pill active={active} /> : null;
}
