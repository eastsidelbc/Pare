/**
 * ScheduleScreen — the Home screen shell + the continuous multi-week scroll.
 *
 * State lives in <ScheduleProvider> (in layout.tsx) so it survives navigation;
 * this component owns only the DOM: the fixed header, the single scroll region, and the scroll
 * mechanics. The header is two rows:
 *   row 1 (pinned)      Pare NFL · [Standings] · ★ · gear
 *   row 2 (collapsing)  WeekStrip (swipeable chips) + the "Weeks ▾" picker
 * Row 2 slides up under row 1 on scroll down and returns on scroll up (see `STRIP_*` below). It
 * is an OVERLAY on top of the scroller — never part of its layout — so hiding it can't resize the
 * scroll area or shift the games (the prepend-anchor math below depends on that).
 *
 * Scroll mechanics (one rAF-throttled handler):
 *   • save scroll offset (for restore after navigating away and back);
 *   • detect the in-view week → drives the header label;
 *   • near the top/bottom → lazy-load the neighbor week (append / prepend).
 * Prepending inserts content ABOVE the viewport, so we anchor the scroll (keep
 * the same games under the user's eyes) — but ONLY for scroll-driven prepends,
 * not when the user deliberately jumped there.
 *
 * Respects the global shell rule: header + footer fixed, only this <main>
 * scrolls, no page scroll / bounce.
 *
 * INITIAL SNAP:
 *  When ScheduleProvider seeds week N-1 server-side (min = N-1), the DOM starts
 *  at the top showing week N-1. pendingScrollWeek = N, and the mount
 *  useIsoLayoutEffect snaps instantly to week N before the browser paints.
 *  The user lands on the current week and can immediately scroll up to N-1
 *  without a visible flash or jump.
 */

'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

// Layout effects must run before paint on the client (scroll restore/anchor),
// but useLayoutEffect warns during SSR — pick the safe one per environment.
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
import { useSchedule, type WeekStatus } from './ScheduleProvider';
import WeekControl from './WeekControl';
import WeekStrip, { WEEK_STRIP_H } from './WeekStrip';
import WeekSection from './WeekSection';
import SettingsGearButton from './SettingsGearButton';
import Link from 'next/link';
import { ListOrdered, Star } from 'lucide-react';
import { useFavorites } from '@/components/FavoritesProvider';
import SiteFooter from '@/components/SiteFooter';

/** Distance (px) from an edge at which we start loading the neighbor week. */
const EDGE_PX = 700;
/** Trigger line (px below the scroller top) that decides the "active" week. */
const ACTIVE_BAND = 90;
/** Scrolling this far (px) one way, from the last high/low point, hides / returns the week strip. */
const STRIP_TOGGLE_PX = 10;
/** Within this many px of the top the strip is always shown. */
const STRIP_TOP_PX = 24;

export default function ScheduleScreen() {
  const {
    weeks,
    orderedWeeks,
    min,
    activeWeek,
    currentNflWeek,
    stats,
    openId,
    toggleOpen,
    scrollTopRef,
    pendingScrollWeek,
    clearPendingScroll,
    setActiveWeek,
    appendWeek,
    prependWeek,
    jumpToWeek,
  } = useSchedule();

  // Header star → Your-teams sheet. Filled gold once at least one team is picked.
  const { teams: favTeams, openSheet } = useFavorites();

  const mainRef = useRef<HTMLElement>(null);
  const sectionEls = useRef<Map<number, HTMLElement>>(new Map());
  const tickingRef = useRef(false);
  const activeWeekRef = useRef(activeWeek);
  activeWeekRef.current = activeWeek;

  // Collapsing week strip (header row 2). The ref mirrors the state so the rAF scroll handler never
  // reads a stale value; the anchor is the last high/low scroll point the toggle is measured from.
  const [stripHidden, setStripHidden] = useState(false);
  const stripHiddenRef = useRef(false);
  const stripAnchorRef = useRef(0);
  const setStrip = useCallback((hidden: boolean) => {
    if (stripHiddenRef.current === hidden) return;
    stripHiddenRef.current = hidden;
    setStripHidden(hidden);
  }, []);
  // The chip/row the user just tapped. The in-view week climbs through every week in between as the
  // list scrolls; showing the target at once keeps the strip from flickering along the way.
  const [jumpTarget, setJumpTarget] = useState<number | null>(null);

  // Last scroll offset, to detect direction. The top edge-loader only fires
  // when actually scrolling UP toward the top — never on the first downward
  // touch from the resting seed, which used to yank in the previous week.
  const lastScrollTopRef = useRef(0);

  // Prepend anchoring: captured ONLY on scroll-driven prepends.
  const anchorRef = useRef<{ h: number; t: number } | null>(null);
  const prevMinRef = useRef(min);

  // While a jump is animating, the edge auto-loader is paused so a prepend +
  // anchor can't hijack the scroll and cancel it. Released shortly after
  // scrolling settles.
  const jumpingRef = useRef(false);
  const jumpEndTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endJumpSoon = useCallback((delay: number) => {
    if (jumpEndTimer.current) clearTimeout(jumpEndTimer.current);
    jumpEndTimer.current = setTimeout(() => {
      jumpingRef.current = false;
      setJumpTarget(null);
    }, delay);
  }, []);

  // Tracks whether the mount useIsoLayoutEffect has already handled the initial
  // snap — so the pendingScrollWeek useEffect doesn't fire smooth on first run.
  const isInitialMount = useRef(true);

  // Captures scroll height after a skeleton prepend so we can correct again
  // when the skeleton inflates into real content (Fix C).
  const postSkeletonScrollHeightRef = useRef<number | null>(null);
  const prevMinStatusRef = useRef<WeekStatus | null>(null);

  // Live scores now poll inside <ScheduleProvider> (layout-mounted) so they
  // keep updating on every screen — Home cards AND the Compare preset pills.

  const registerSection = useCallback((week: number, el: HTMLElement | null) => {
    if (el) sectionEls.current.set(week, el);
    else sectionEls.current.delete(week);
  }, []);

  // On mount: restore a saved scroll offset, OR snap instantly to the pending
  // week (current week N when N-1 is seeded above it). Runs before paint so
  // there is no visible flash of the wrong week.
  useIsoLayoutEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    // Navigation restore takes precedence (user is returning from Compare).
    if (scrollTopRef.current > 0) {
      el.scrollTop = scrollTopRef.current;
      stripAnchorRef.current = el.scrollTop;
      return;
    }
    // Initial seed: snap to the current week instantly before first paint.
    if (pendingScrollWeek != null) {
      const node = sectionEls.current.get(pendingScrollWeek);
      if (node) {
        node.scrollIntoView({ block: 'start', behavior: 'instant' });
        stripAnchorRef.current = el.scrollTop; // the snap is not a user scroll → don't hide the strip
        isInitialMount.current = false;
        clearPendingScroll();
      }
    }
  }, []);

  // Anchor the scroll when a scroll-driven prepend added content above.
  useIsoLayoutEffect(() => {
    const el = mainRef.current;
    if (el && min < prevMinRef.current && anchorRef.current) {
      const { h, t } = anchorRef.current;
      el.scrollTop = t + (el.scrollHeight - h);
      stripAnchorRef.current = el.scrollTop; // programmatic correction, not a scroll direction
      // Record height at skeleton time so we can correct again when the
      // skeleton inflates to real content (Fix C).
      postSkeletonScrollHeightRef.current = el.scrollHeight;
      anchorRef.current = null;
    }
    prevMinRef.current = min;
  }, [min]);

  // Fix C: when the top week transitions from skeleton→ready, the content
  // grows and the viewport jumps up. Correct by adding the height delta.
  const minWeekStatus = weeks[min]?.status ?? null;
  useIsoLayoutEffect(() => {
    const el = mainRef.current;
    if (
      el &&
      minWeekStatus === 'ready' &&
      prevMinStatusRef.current === 'loading' &&
      postSkeletonScrollHeightRef.current !== null
    ) {
      el.scrollTop += el.scrollHeight - postSkeletonScrollHeightRef.current;
      stripAnchorRef.current = el.scrollTop;
      postSkeletonScrollHeightRef.current = null;
    }
    prevMinStatusRef.current = minWeekStatus;
  }, [minWeekStatus]);

  // Jump (arrows / dropdown) → scroll to the target. On the very first jump
  // (initial mount snap that the useIsoLayoutEffect above didn't catch because
  // WeekSection refs weren't registered in time), use 'instant'. All subsequent
  // jumps use 'smooth'. Retries across a few frames until the section is
  // mounted, then ALWAYS clears the request.
  useEffect(() => {
    if (pendingScrollWeek == null) return;
    let tries = 0;
    let raf = 0;
    const attempt = () => {
      const node = sectionEls.current.get(pendingScrollWeek);
      if (node) {
        const behavior: ScrollBehavior = isInitialMount.current ? 'instant' : 'smooth';
        isInitialMount.current = false;
        if (behavior === 'smooth') {
          jumpingRef.current = true;
          endJumpSoon(700);
        }
        node.scrollIntoView({ block: 'start', behavior });
        if (behavior === 'instant' && mainRef.current) stripAnchorRef.current = mainRef.current.scrollTop;
        clearPendingScroll();
      } else if (tries++ < 20) {
        raf = requestAnimationFrame(attempt); // wait for the section to mount
      } else {
        clearPendingScroll(); // give up cleanly — never leave it stuck
        setJumpTarget(null);
      }
    };
    attempt();
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [pendingScrollWeek, clearPendingScroll, endJumpSoon]);

  // Release the jump timer on unmount.
  useEffect(() => () => {
    if (jumpEndTimer.current) clearTimeout(jumpEndTimer.current);
  }, []);

  const onScroll = useCallback(() => {
    if (tickingRef.current) return;
    tickingRef.current = true;
    requestAnimationFrame(() => {
      tickingRef.current = false;
      const el = mainRef.current;
      if (!el) return;

      // 1) Remember where we are (for restore across navigation) + direction.
      const prevTop = lastScrollTopRef.current;
      const scrollingUp = el.scrollTop < prevTop;
      lastScrollTopRef.current = el.scrollTop;
      scrollTopRef.current = el.scrollTop;

      // 1b) Collapsing week strip: scroll down → hide, scroll up → show. Measured from the last
      // high/low point so a wobble never flips it; always shown near the top; a deliberate jump
      // (chip / picker) never hides it, and programmatic scrolls re-anchor instead of toggling.
      const top = el.scrollTop;
      if (jumpingRef.current) {
        stripAnchorRef.current = top;
      } else if (top <= STRIP_TOP_PX) {
        setStrip(false);
        stripAnchorRef.current = top;
      } else if (stripHiddenRef.current) {
        if (top > stripAnchorRef.current) stripAnchorRef.current = top;
        else if (stripAnchorRef.current - top > STRIP_TOGGLE_PX) {
          setStrip(false);
          stripAnchorRef.current = top;
        }
      } else if (top < stripAnchorRef.current) {
        stripAnchorRef.current = top;
      } else if (top - stripAnchorRef.current > STRIP_TOGGLE_PX) {
        setStrip(true);
        stripAnchorRef.current = top;
      }

      // 2) Which week is under the trigger line? (sections are ascending)
      const contTop = el.getBoundingClientRect().top;
      let active = orderedWeeks[0];
      for (const w of orderedWeeks) {
        const node = sectionEls.current.get(w);
        if (!node) continue;
        const top = node.getBoundingClientRect().top - contTop;
        if (top <= ACTIVE_BAND) active = w;
        else break;
      }
      if (active != null && active !== activeWeekRef.current) setActiveWeek(active);

      // While a jump is animating, pause edge-loading so a prepend/anchor can't
      // hijack the scroll; keep pushing the release out until scrolling settles.
      if (jumpingRef.current) {
        endJumpSoon(150);
        return;
      }

      // 3) Edge → lazy-load neighbor weeks (both self-guard against re-entry).
      if (scrollingUp && el.scrollTop < EDGE_PX) {
        // Guard: only capture anchor ONCE per prepend cycle — overwriting it on
        // every rAF frame during a continuous upward swipe corrupts the delta
        // calculation (Fix B).
        if (!anchorRef.current) {
          anchorRef.current = { h: el.scrollHeight, t: el.scrollTop };
        }
        prependWeek();
      }
      if (el.scrollHeight - el.scrollTop - el.clientHeight < EDGE_PX) {
        appendWeek();
      }
    });
  }, [orderedWeeks, scrollTopRef, setActiveWeek, prependWeek, appendWeek, endJumpSoon, setStrip]);

  // Chip tap or picker row → jump. Reveal the strip first so the jump never lands with it hidden.
  const handleJump = useCallback(
    (w: number) => {
      setStrip(false);
      stripAnchorRef.current = mainRef.current?.scrollTop ?? 0;
      setJumpTarget(w);
      jumpToWeek(w);
    },
    [jumpToWeek, setStrip],
  );
  const displayWeek = jumpTarget ?? activeWeek;

  let idxBase = 0;

  return (
    <div className="flex flex-col overflow-hidden" style={{ height: 'var(--app-h, 100dvh)', background: 'var(--bg-deep)' }}>
      {/* Fixed header. Row 1 (pinned): Pare · Standings · ★ · gear. Row 2 (collapsing): week strip +
          picker, an overlay under row 1 (z-0 vs row 1's z-10, so it slides out from beneath it). */}
      <header
        className="relative z-20 flex-none"
        style={{ background: 'var(--bg-deep)', paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div
          className="relative z-10 border-b"
          style={{ background: 'var(--bg-deep)', borderColor: stripHidden ? 'var(--hairline)' : 'transparent' }}
        >
        <div className="mx-auto flex h-[52px] w-full max-w-[600px] items-center justify-between px-4">
          <h1 className="font-black tracking-tight" style={{ fontSize: '20px', color: 'var(--text)' }}>
            Pare
            <span
              className="ml-1.5 font-bold"
              style={{ fontSize: '9.5px', letterSpacing: '0.26em', textTransform: 'uppercase', color: 'var(--gold-bright)' }}
            >
              NFL
            </span>
          </h1>
          <div className="flex items-center" style={{ gap: 2 }}>
            {/* Standings: a labeled pill, not a bare icon — it's a destination, not a control. Lives in
                the pinned row so it stays one tap away while the week strip is collapsed. */}
            <Link
              href="/standings"
              className="flex h-9 items-center rounded-full touch-optimized active:opacity-70"
              style={{
                gap: 6,
                marginRight: 4,
                padding: '0 12px 0 10px',
                fontSize: 12,
                fontWeight: 700,
                color: 'var(--text)',
                background: 'var(--nav-bg)',
                border: '1px solid var(--glass-edge)',
              }}
            >
              <ListOrdered size={16} strokeWidth={1.8} aria-hidden />
              Standings
            </Link>
            <button
              type="button"
              onClick={openSheet}
              aria-label={favTeams.length ? `Your teams (${favTeams.length})` : 'Pick your teams'}
              className="flex items-center justify-center rounded-full touch-optimized active:opacity-70"
              style={{ width: 44, height: 44 }}
            >
              <Star
                size={20}
                strokeWidth={1.8}
                fill={favTeams.length ? 'currentColor' : 'none'}
                style={{ color: 'var(--gold-bright)' }}
                aria-hidden
              />
            </button>
            <SettingsGearButton />
          </div>
        </div>
        </div>

        {/* Row 2 — slides under row 1 when hidden (transform only; see .week-strip-row in
            globals.css). Its own bottom hairline replaces row 1's while it is showing. */}
        <div
          className="week-strip-row absolute inset-x-0 top-full"
          data-hidden={stripHidden}
          style={{ zIndex: 0, background: 'var(--bg-deep)', borderBottom: '1px solid var(--hairline)' }}
        >
          <div className="mx-auto flex w-full max-w-[600px] items-center px-4" style={{ height: WEEK_STRIP_H, gap: 8 }}>
            <WeekStrip activeWeek={displayWeek} currentNflWeek={currentNflWeek} onSelect={handleJump} />
            <WeekControl activeWeek={displayWeek} onJump={handleJump} />
          </div>
        </div>
      </header>

      {/* The ONLY scroll region. */}
      <main
        ref={mainRef}
        onScroll={onScroll}
        className="flex-1 min-h-0 overflow-y-auto"
        style={{
          touchAction: 'pan-y',
          overscrollBehavior: 'contain',
          paddingBottom: 'calc(var(--nav-reserve) + 16px)',
          // Jumps align a week's divider just BELOW the strip overlay, not under it.
          scrollPaddingTop: WEEK_STRIP_H,
        }}
      >
        {/* Top padding clears the strip overlay (it scrolls away with the content, as pt-4 did). */}
        <div className="mx-auto w-full max-w-[600px] px-4" style={{ paddingTop: WEEK_STRIP_H + 16 }}>
          {orderedWeeks.map((w) => {
            const entry = weeks[w];
            if (!entry) return null;
            const base = idxBase;
            idxBase += entry.matchups.length;
            return (
              <WeekSection
                key={w}
                entry={entry}
                indexBase={base}
                openId={openId}
                onToggle={toggleOpen}
                offenseData={stats.offenseData}
                defenseData={stats.defenseData}
                statsLoading={stats.isLoading}
                offenseLoading={stats.isLoadingOffense}
                defenseLoading={stats.isLoadingDefense}
                registerSection={registerSection}
                isCurrentWeek={w === currentNflWeek}
              />
            );
          })}
        </div>
        <SiteFooter />
      </main>
    </div>
  );
}
