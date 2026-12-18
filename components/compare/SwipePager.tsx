/**
 * SwipePager — the one horizontal pager Compare uses on phone (a page = one comparison) and on
 * iPad (a page = four quadrants). Compare-audit phase 1, finding O1
 * (docs/plans/2026-12-17-compare-audit.md): the two layouts used to carry their own copy.
 *
 * Controlled: the parent owns `index` and hears `onIndexChange` when a swipe commits. Pages mount
 * around the index the track last LANDED on (±1, plus the target), so the next neighbor is built
 * after the slide, inside startTransition. A jump of more than one page snaps instantly (the
 * pages between are not mounted); one page springs.
 *
 * Document scroll (compare-audit phase 2, H1 + S-A): the window scrolls, not the pages. The page
 * on `index` is in flow and alone sets the height; the others are `height: 0` with their content
 * overflowing, cut at the wrapper's edge by `overflow: clip` (not `hidden`: that makes a scroll box
 * a focus could scroll sideways), and `inert` (no focus, taps or VoiceOver off screen). The wrapper
 * fills the screen down to `<main>`'s nav padding (`--nav-reserve` + 16), so a short page never cuts
 * a taller neighbor mid-swipe and adds no empty scroll (web: only the footer scrolls; app: none).
 * `svh` on purpose: Safari's toolbar collapsing (dvh) would resize the page mid-scroll. One window spot for every page: a swipe shows the next page at the
 * same scrollY and the browser clamps when it's shorter (no per-page spots, no scrollTo).
 *
 * `touch-action: pan-y` on each page: the browser keeps vertical scrolling, the pager owns x.
 * While the track moves, the looping ambient effects pause (lib/ambientFx).
 */

'use client';

import { startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useMotionValue, animate, type PanInfo } from 'framer-motion';
import { pauseAmbientFor, resumeAmbient } from '@/lib/ambientFx';
import { swipeTarget } from '@/lib/comparisons/pager';

const SPRING = { type: 'spring', stiffness: 320, damping: 34 } as const;
// useLayoutEffect warns during SSR; the pager only measures in the browser.
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export interface SwipePagerProps {
  /** Number of pages. */
  count: number;
  /** The page on screen (controlled). */
  index: number;
  /** A swipe committed to another page. */
  onIndexChange: (index: number) => void;
  /** Stable React key per page (the comparison id on phone). */
  pageKey: (index: number) => string;
  /** Page content; `mounted` is false for pages outside the window (render nothing heavy). */
  renderPage: (index: number, mounted: boolean) => ReactNode;
  /** A swipe commits past max(min, width × ratio) px, or on a flick (> 500 px/s). */
  swipeMin: number;
  swipeRatio: number;
}

export default function SwipePager({
  count,
  index,
  onIndexChange,
  pageKey,
  renderPage,
  swipeMin,
  swipeRatio,
}: SwipePagerProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  // 0 until measured (same on server and client, so hydration matches). The layout-effect measure
  // runs before paint and the snap effect then places the track on `index` without a slide, so a
  // remount (tab return) never springs in from page 0.
  const [width, setWidth] = useState(0);
  const x = useMotionValue(0);

  // Width of the viewport, from a ResizeObserver (width only: Safari's toolbar changes height).
  useIsoLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => setWidth(el.offsetWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The track moving (drag, spring, jump) pauses the looping ambient effects.
  useEffect(() => {
    const stop = x.on('change', () => pauseAmbientFor('swipe'));
    return () => {
      stop();
      resumeAmbient('swipe');
    };
  }, [x]);

  // Windowing center that only moves once the slide has LANDED (perf Pass 3).
  const [settledIndex, setSettledIndex] = useState(index);
  const settle = useCallback((i: number) => {
    startTransition(() => setSettledIndex(i));
  }, []);

  // Snap the track to `index` on committed changes (never mid-drag).
  // Layout effect: the first placement (and a long jump) land before paint.
  const prev = useRef({ index, width });
  useIsoLayoutEffect(() => {
    const distance = Math.abs(index - prev.current.index);
    // First measure, resize or rotate: re-place, never slide.
    const resized = width !== prev.current.width && distance === 0;
    prev.current = { index, width };
    if (distance > 1 || resized) {
      // Long jump: the pages between aren't mounted, so no slide past empty cells.
      x.set(-index * width);
      setSettledIndex(index);
      return;
    }
    const controls = animate(x, -index * width, { ...SPRING, onComplete: () => settle(index) });
    return controls.stop;
  }, [index, width, count, x, settle]);

  const handleDragEnd = useCallback(
    (_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      const target = swipeTarget({
        index,
        count,
        offsetX: info.offset.x,
        velocityX: info.velocity.x,
        threshold: Math.max(swipeMin, width * swipeRatio),
      });
      if (target !== index) onIndexChange(target); // → parent moves `index` → snap effect
      else animate(x, -index * width, SPRING);
    },
    [index, width, count, swipeMin, swipeRatio, onIndexChange, x],
  );

  const canDrag = count > 1 && width > 0;

  return (
    <div
      ref={viewportRef}
      data-swipe-pager
      className="relative overflow-clip"
      style={{ minHeight: 'calc(100svh - var(--header-h, 0px) - var(--nav-reserve) - 16px)' }}
    >
      <motion.div
        className="flex items-start"
        style={{ x }}
        drag={canDrag ? 'x' : false}
        dragDirectionLock
        dragConstraints={{ left: -(count - 1) * width, right: 0 }}
        dragElastic={0.12}
        onDragEnd={handleDragEnd}
      >
        {Array.from({ length: count }, (_, i) => {
          const mounted = i === index || Math.abs(i - settledIndex) <= 1;
          return (
            <div
              key={pageKey(i)}
              data-page-index={i}
              // Only the page on screen takes focus, taps and VoiceOver; the clipped neighbors are inert.
              inert={i !== index}
              className="relative shrink-0"
              style={{ width: width || '100%', height: i === index ? undefined : 0, touchAction: 'pan-y' }}
            >
              {renderPage(i, mounted)}
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}
