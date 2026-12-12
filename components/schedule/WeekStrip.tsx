/**
 * WeekStrip — the swipeable week chips in row 2 of the Home header.
 *
 *   12   13  [14]  15   16   17   18  ┃ Weeks ▾
 *  11/25 12/3 12/10 12/17 …
 *
 * All 18 regular-season weeks sit in one horizontally scrolling row that snaps to a chip.
 * The edge fade follows the design-system rule used by My Team's position pills (§9.4, FilterRow):
 * a 28px alpha mask on the edge that has more chips past it (right at the start, left at the end,
 * both mid-way, none when everything fits), so a clipped chip reads as "more this way".
 *
 * ACTIVE chip (gold) follows the week in view as the games scroll, and the strip glides to keep
 * it centered — unless the finger is on the strip, so it never fights a swipe. Tapping a chip
 * jumps the list there (ScheduleScreen owns the scroller; this is presentational).
 *
 * The "Weeks ▾" dropdown (WeekControl) sits to its right and stays put. The tiny dot marks the
 * live NFL week when you're looking at another one.
 *
 * A11y (WCAG 2.5.3): a chip's name is its visible text ("14 12/10") with a screen-reader-only
 * "Week" in front — no aria-label override (axe label-content-name-mismatch is a serious
 * failure in e2e/home.spec.ts). Date text uses --subtext, not --muted (4.5:1 on --bg-deep).
 */

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MIN_WEEK, MAX_WEEK, WEEK_DATE_RANGES } from '@/lib/schedule';

/** Height (px) of the strip row. ScheduleScreen reserves this much room under the title row. */
export const WEEK_STRIP_H = 52;

/** Chip box: 52 wide clears Apple's 44pt target; 44 tall fits the 52px row. */
const CHIP_W = 52;
const CHIP_H = 44;

const ALL_WEEKS = Array.from({ length: MAX_WEEK - MIN_WEEK + 1 }, (_, i) => MIN_WEEK + i);

/** "9/24 – 9/28" → "9/24". A one-day week ("1/9") stays as it is. */
function startOf(range: string | undefined): string {
  return range ? range.split(' – ')[0] : '';
}

/** Which edges have chips hidden past them (same shape as components/myteam/FilterRow.tsx). */
type Fade = 'none' | 'left' | 'right' | 'both';
const FADE_PX = 28;
/** Mask (alpha only) — opaque in the middle, transparent at a faded edge. */
const MASK: Record<Exclude<Fade, 'none'>, string> = {
  right: `linear-gradient(to right, black calc(100% - ${FADE_PX}px), transparent)`,
  left: `linear-gradient(to right, transparent, black ${FADE_PX}px)`,
  both: `linear-gradient(to right, transparent, black ${FADE_PX}px, black calc(100% - ${FADE_PX}px), transparent)`,
};

interface WeekStripProps {
  /** The week to highlight (the in-view week, or the tapped target while a jump is animating). */
  activeWeek: number;
  /** The live NFL week — gets a dot when it isn't the active one. */
  currentNflWeek: number;
  onSelect: (week: number) => void;
}

export default function WeekStrip({ activeWeek, currentNflWeek, onSelect }: WeekStripProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const chipRefs = useRef(new Map<number, HTMLButtonElement>());
  // True while a finger is on the strip (+ a moment for the fling) → don't auto-center under it.
  const touchingRef = useRef(false);
  const touchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstRef = useRef(true);
  const [fade, setFade] = useState<Fade>('none');

  const measure = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const left = el.scrollLeft > 1;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setFade(left && right ? 'both' : left ? 'left' : right ? 'right' : 'none');
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener('scroll', measure, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, [measure]);

  const mask = fade === 'none' ? undefined : MASK[fade];

  // Keep the active chip centered. First run is instant (no glide on load).
  useEffect(() => {
    const scroller = scrollerRef.current;
    const chip = chipRefs.current.get(activeWeek);
    if (!scroller || !chip || touchingRef.current) return;
    const left = Math.max(0, chip.offsetLeft - (scroller.clientWidth - chip.offsetWidth) / 2);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroller.scrollTo({ left, behavior: firstRef.current || reduce ? 'auto' : 'smooth' });
    firstRef.current = false;
  }, [activeWeek]);

  useEffect(
    () => () => {
      if (touchTimer.current) clearTimeout(touchTimer.current);
    },
    [],
  );

  const onTouchStart = () => {
    touchingRef.current = true;
    if (touchTimer.current) clearTimeout(touchTimer.current);
  };
  const onTouchEnd = () => {
    if (touchTimer.current) clearTimeout(touchTimer.current);
    // Let the fling settle before the strip is allowed to re-center itself.
    touchTimer.current = setTimeout(() => {
      touchingRef.current = false;
    }, 600);
  };

  return (
    <div
      ref={scrollerRef}
      role="group"
      aria-label="Weeks"
      data-fade={fade}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      className="no-scrollbar relative flex min-w-0 flex-1 items-center overflow-x-auto"
      style={{
        height: WEEK_STRIP_H,
        gap: 4,
        scrollSnapType: 'x proximity',
        overscrollBehaviorX: 'contain',
        WebkitMaskImage: mask,
        maskImage: mask,
      }}
    >
      {ALL_WEEKS.map((w) => {
        const on = w === activeWeek;
        const now = w === currentNflWeek && !on;
        return (
          <button
            key={w}
            ref={(el) => {
              if (el) chipRefs.current.set(w, el);
              else chipRefs.current.delete(w);
            }}
            type="button"
            aria-pressed={on}
            onClick={(e) => {
              onSelect(w);
              // A tapped chip half under the fade slides fully into view.
              e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }}
            className="relative flex flex-none flex-col items-center justify-center touch-optimized active:opacity-70"
            style={{
              width: CHIP_W,
              height: CHIP_H,
              gap: 1,
              scrollSnapAlign: 'center',
              borderRadius: 'var(--radius-md)',
              border: `1px solid ${on ? 'color-mix(in srgb, var(--gold-bright) 50%, transparent)' : 'transparent'}`,
              background: on ? 'color-mix(in srgb, var(--gold-bright) 10%, transparent)' : 'transparent',
              color: on ? 'var(--gold-bright)' : 'var(--subtext)',
            }}
          >
            <span className="sr-only">Week </span>
            <span className="tabular-nums" style={{ fontSize: 15, lineHeight: 1.1, fontWeight: on ? 800 : 700 }}>
              {w}
            </span>{' '}
            <span
              className="tabular-nums"
              style={{ fontSize: 10, lineHeight: 1.1, fontWeight: 600, color: on ? 'var(--text)' : 'var(--subtext)' }}
            >
              {startOf(WEEK_DATE_RANGES[w])}
            </span>
            {now && (
              <>
                <span className="sr-only">, this week</span>
                <span
                  aria-hidden
                  className="absolute"
                  style={{ top: 4, right: 6, width: 5, height: 5, borderRadius: '50%', background: 'var(--gold-bright)' }}
                />
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
