/**
 * ActivePill — the sliding gold neon outline behind the active item of a glass
 * toggle (bottom nav, Standings view, Fantasy TOT/PPG, Leaders jump capsule, Leans views).
 *
 * A switch SLIDES the pill from the old item to the new one. The slide is measured inside
 * the control (each item's offset in its row), never on the page: these controls are fixed
 * or sticky, and a switch often moves the window (a tab's spot restored, a view going back to
 * the top), which a page-measured slide (framer `layoutId`) read as a vertical move — the
 * outline flew in from off-screen (2026-12-15 review). Only transform + the pill's own size
 * animate (it's absolutely positioned, so nothing around it re-lays out).
 *
 * `layoutId` names the control and must be unique per control — two controls sharing one
 * would make the pill fly between them. The bottom nav owns 'nav-active-pill'.
 * Reduced motion → instant swap.
 *
 * Render it as the first child of a `relative` item, only while that item is active;
 * the item's label sits above it (`GlassLabel` / z-index 1).
 */

'use client';

import { animate, useReducedMotion } from 'framer-motion';
import { useLayoutEffect, useRef } from 'react';

const SPRING = { type: 'spring', stiffness: 420, damping: 34 } as const;
/** The old pill leaves and the new one arrives in the same React commit; older = a fresh visit. */
const HANDOFF_MS = 100;

interface Spot {
  left: number;
  top: number;
  width: number;
  height: number;
  at: number;
}

/** Where each control's pill was drawn when it left its item (layoutId → spot inside the control). */
const lastSpot = new Map<string, Spot>();

/**
 * The pill's drawn box in its control's coordinates: its item's offset plus any slide in
 * progress. Reads inline styles only (what `animate` writes), so it works while the pill is
 * being removed from the page.
 */
function spotOf(pill: HTMLElement, item: HTMLElement): Spot {
  const slide = pill.style.transform && pill.style.transform !== 'none' ? new DOMMatrixReadOnly(pill.style.transform) : null;
  return {
    left: item.offsetLeft + (slide?.m41 ?? 0),
    top: item.offsetTop + (slide?.m42 ?? 0),
    width: parseFloat(pill.style.width) || item.offsetWidth,
    height: parseFloat(pill.style.height) || item.offsetHeight,
    at: performance.now(),
  };
}

export default function ActivePill({ layoutId }: { layoutId: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduceMotion = useReducedMotion();
  const reduceRef = useRef(reduceMotion);
  reduceRef.current = reduceMotion;

  useLayoutEffect(() => {
    const pill = ref.current;
    const item = pill?.parentElement;
    if (!pill || !item) return;
    const from = lastSpot.get(layoutId);
    lastSpot.delete(layoutId);
    let slide: ReturnType<typeof animate> | undefined;
    if (from && !reduceRef.current && performance.now() - from.at < HANDOFF_MS) {
      const to = spotOf(pill, item);
      slide = animate(
        pill,
        {
          x: [from.left - to.left, 0],
          y: [from.top - to.top, 0],
          width: [from.width, to.width],
          height: [from.height, to.height],
        },
        SPRING,
      );
      // Back to the CSS size (inset-0) once it lands, so a later resize still fits the item.
      slide.then(() => {
        pill.style.width = '';
        pill.style.height = '';
      });
    }
    return () => {
      lastSpot.set(layoutId, spotOf(pill, item));
      slide?.stop();
    };
  }, [layoutId]);

  return (
    <span
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-full"
      style={{
        border: '1.5px solid var(--gold-bright)',
        background: 'color-mix(in srgb, var(--gold-bright) 8%, transparent)',
        boxShadow: '0 0 12px color-mix(in srgb, var(--gold-bright) 35%, transparent)',
        willChange: 'transform',
      }}
    />
  );
}
