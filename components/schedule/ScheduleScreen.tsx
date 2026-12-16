/**
 * ScheduleScreen — the Home screen + the continuous multi-week scroll.
 *
 * State lives in <ScheduleProvider> (in layout.tsx) so it survives navigation; this component
 * owns only the DOM and the scroll mechanics. It sits on `PageShell` (navigation contract,
 * docs/design-system.md §10): the document scrolls, the header is sticky, and `usePlace` keeps
 * Home's spot per URL like every other screen (Back, a tab return, Home tapped on a pushed screen).
 *
 * The header is two rows:
 *   row 1 (pinned)      Pare NFL · [Standings] · ★ · gear
 *   row 2 (collapsing)  WeekStrip (swipeable chips) + the "Weeks ▾" picker
 * Row 2 slides up under row 1 on scroll down and returns on scroll up (see `STRIP_*` below). It
 * is an OVERLAY hanging below the sticky header — never part of the page's layout — so hiding it
 * can't shift the games (the prepend-anchor math below depends on that). The list's top padding
 * clears it; each week's `scroll-margin-top` lands a jump just below it.
 *
 * Scroll mechanics (one rAF-throttled window scroll handler):
 *   • detect the in-view week → drives the header label;
 *   • collapse / return the week strip;
 *   • near the bottom → add the next week (append) at once;
 *   • near the top → add the previous week (prepend) once scrolling SETTLES. Prepending inserts
 *     content above the viewport, so the scroll is anchored (same games under the user's eyes),
 *     and setting the scroll mid-motion would cancel a fling, a status-bar tap or the tab-tap
 *     scroll to the top. Never for deliberate jumps.
 * Neighbor weeks are loaded ahead in the background (ScheduleProvider), so an added week usually
 * renders ready, with real cards.
 *
 * INITIAL SNAP:
 *  When ScheduleProvider seeds week N-1 server-side (min = N-1), the page starts at the top
 *  showing week N-1. pendingScrollWeek = N: the mount layout effect snaps to week N before the
 *  browser paints (a cold launch), and the pending-jump effect snaps again after Next's own jump
 *  to the top (a first Home visit by a link) and clears it. The user lands on the current week
 *  and can scroll straight up to N-1.
 */

'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ListOrdered, Star } from 'lucide-react';
import { useSchedule, type WeekStatus } from './ScheduleProvider';
import WeekControl from './WeekControl';
import WeekStrip, { WEEK_STRIP_H } from './WeekStrip';
import WeekSection from './WeekSection';
import SettingsGearButton from './SettingsGearButton';
import { endHomeIntro } from './MatchupAccordion';
import { useFavorites } from '@/components/FavoritesProvider';
import { useSharedLast4Stats } from '@/components/Last4StatsProvider';
import { buildSimpleTables } from '@/lib/matchupNotes/simple/notes';
import PageShell from '@/components/navigation/PageShell';

// Layout effects must run before paint on the client (initial snap / prepend anchor), but
// useLayoutEffect warns during SSR — pick the safe one per environment.
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/** Distance (px) from an edge at which the neighbor week is added (its data is usually loaded already). */
const EDGE_PX = 1600;
/** Trigger line (px below the header) that decides the "active" week. */
const ACTIVE_BAND = 90;
/** Scrolling this far (px) one way, from the last high/low point, hides / returns the week strip. */
const STRIP_TOGGLE_PX = 10;
/** Within this many px of the top the strip is always shown. */
const STRIP_TOP_PX = 24;
/** A move bigger than this share of the screen in one frame is not a finger (a restore, a jump, Next's top jump). */
const PROGRAMMATIC_JUMP = 0.8;
/** Scrolling counts as settled (safe to prepend + anchor) after this long without a scroll event. */
const SETTLE_MS = 140;

const docHeight = () => document.documentElement.scrollHeight;
const scrollToY = (top: number) => window.scrollTo({ top, behavior: 'instant' });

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
    notesOpen,
    toggleNotes,
    pendingScrollWeek,
    clearPendingScroll,
    setActiveWeek,
    appendWeek,
    prependWeek,
    jumpToWeek,
  } = useSchedule();

  // Matchup notes: the league ranked once for every card, only once both stat tables are in
  // (no note row until then; on a return they're already in memory → no layout jump). Momentum
  // notes join when the last-4 rows arrive (idle prefetch) — never a spinner for them.
  const { offense: last4Offense } = useSharedLast4Stats();
  const notesTables = useMemo(
    () =>
      stats.offenseData.length && stats.defenseData.length
        ? buildSimpleTables({ offense: stats.offenseData, defense: stats.defenseData, last4Offense })
        : undefined,
    [stats.offenseData, stats.defenseData, last4Offense],
  );

  // Header star → Your-teams sheet. Filled gold once at least one team is picked.
  const { teams: favTeams, openSheet } = useFavorites();

  /** Header row 1: its bottom edge is the top of the visible list. Null once unmounted. */
  const rowRef = useRef<HTMLDivElement>(null);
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

  // Last scroll offset, to detect direction. The top edge-loader only arms when actually
  // scrolling UP toward the top — never on the first downward touch from the resting seed.
  const lastScrollTopRef = useRef(0);

  // Prepend: armed by scrolling up near the top, fired once scrolling settles; the anchor (page
  // height + offset at that moment) is captured right before the prepend.
  const prependArmedRef = useRef(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const anchorRef = useRef<{ h: number; t: number } | null>(null);
  const prevMinRef = useRef(min);

  // While a jump is animating, the edge auto-loader is paused so a prepend + anchor can't hijack
  // the scroll and cancel it. Released shortly after scrolling settles.
  const jumpingRef = useRef(false);
  const jumpEndTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endJumpSoon = useCallback((delay: number) => {
    if (jumpEndTimer.current) clearTimeout(jumpEndTimer.current);
    jumpEndTimer.current = setTimeout(() => {
      jumpingRef.current = false;
      setJumpTarget(null);
    }, delay);
  }, []);

  // The first pending jump of this mount is the initial snap (instant); later ones are smooth.
  const isInitialMount = useRef(true);

  // Captures the page height after a skeleton prepend so we can correct again when the skeleton
  // inflates into real content (Fix C).
  const postSkeletonScrollHeightRef = useRef<number | null>(null);
  const prevMinStatusRef = useRef<WeekStatus | null>(null);

  const registerSection = useCallback((week: number, el: HTMLElement | null) => {
    if (el) sectionEls.current.set(week, el);
    else sectionEls.current.delete(week);
  }, []);

  // Cards fade up in Home's first paint of the session only (AUDIT C5).
  useEffect(endHomeIntro, []);

  // Initial snap, before the first paint (cold launch). Not cleared here: the pending-jump effect
  // below snaps once more after Next's jump to the top, then clears it.
  useIsoLayoutEffect(() => {
    if (pendingScrollWeek == null) return;
    sectionEls.current.get(pendingScrollWeek)?.scrollIntoView({ block: 'start', behavior: 'instant' });
    stripAnchorRef.current = window.scrollY; // the snap is not a user scroll → don't hide the strip
  }, []);

  // Anchor the scroll when a scroll-driven prepend added content above.
  useIsoLayoutEffect(() => {
    if (min < prevMinRef.current && anchorRef.current) {
      const { h, t } = anchorRef.current;
      scrollToY(t + (docHeight() - h));
      stripAnchorRef.current = window.scrollY; // programmatic correction, not a scroll direction
      // Record the height at skeleton time so we can correct again when the skeleton inflates (Fix C).
      postSkeletonScrollHeightRef.current = docHeight();
      anchorRef.current = null;
    }
    prevMinRef.current = min;
  }, [min]);

  // Fix C: when the top week goes skeleton → ready, the content grows and the view jumps up.
  // Correct by the height delta.
  const minWeekStatus = weeks[min]?.status ?? null;
  useIsoLayoutEffect(() => {
    if (
      minWeekStatus === 'ready' &&
      prevMinStatusRef.current === 'loading' &&
      postSkeletonScrollHeightRef.current !== null
    ) {
      scrollToY(window.scrollY + docHeight() - postSkeletonScrollHeightRef.current);
      stripAnchorRef.current = window.scrollY;
      postSkeletonScrollHeightRef.current = null;
    }
    prevMinStatusRef.current = minWeekStatus;
  }, [minWeekStatus]);

  // Jump (arrows / dropdown / initial snap) → scroll to the target. The first one of this mount
  // is the initial snap ('instant'); later ones are 'smooth'. Retries across a few frames until
  // the section is mounted, then ALWAYS clears the request.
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
        if (behavior === 'instant') stripAnchorRef.current = window.scrollY;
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

  // Release the timers on unmount.
  useEffect(() => () => {
    if (jumpEndTimer.current) clearTimeout(jumpEndTimer.current);
    if (settleTimer.current) clearTimeout(settleTimer.current);
  }, []);

  /** Scrolling has settled: add the previous week if scrolling up near the top armed it. */
  const prependIfArmed = useCallback(() => {
    if (!prependArmedRef.current || jumpingRef.current || !rowRef.current) return;
    prependArmedRef.current = false;
    if (window.scrollY >= EDGE_PX) return; // scrolled back down meanwhile
    anchorRef.current = { h: docHeight(), t: window.scrollY };
    prependWeek();
  }, [prependWeek]);

  const onScroll = useCallback(() => {
    if (tickingRef.current) return;
    tickingRef.current = true;
    requestAnimationFrame(() => {
      tickingRef.current = false;
      const row = rowRef.current;
      if (!row) return; // Home has unmounted: the next screen's scrolls aren't ours

      // 1) Direction.
      const top = window.scrollY;
      const prevTop = lastScrollTopRef.current;
      const scrollingUp = top < prevTop;
      lastScrollTopRef.current = top;

      // 1b) Collapsing week strip: scroll down → hide, scroll up → show. Measured from the last
      // high/low point so a wobble never flips it; always shown near the top; a deliberate jump
      // (chip / picker) never hides it, and programmatic scrolls (a restored spot, Next's jump to
      // the top) re-anchor instead of toggling.
      const programmatic = Math.abs(top - prevTop) > window.innerHeight * PROGRAMMATIC_JUMP;
      if (jumpingRef.current || programmatic) {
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
      const listTop = row.getBoundingClientRect().bottom;
      let active = orderedWeeks[0];
      for (const w of orderedWeeks) {
        const node = sectionEls.current.get(w);
        if (!node) continue;
        if (node.getBoundingClientRect().top - listTop <= ACTIVE_BAND) active = w;
        else break;
      }
      if (active != null && active !== activeWeekRef.current) setActiveWeek(active);

      // While a jump is animating, pause edge-loading so a prepend/anchor can't hijack the
      // scroll; keep pushing the release out until scrolling settles.
      if (jumpingRef.current) {
        endJumpSoon(150);
        return;
      }

      // 3) Edges. Below: add the next week now (nothing moves under you). Above: arm the prepend;
      // it fires once scrolling settles (each scroll event pushes the timer out).
      if (scrollingUp && top < EDGE_PX) prependArmedRef.current = true;
      if (settleTimer.current) clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(prependIfArmed, SETTLE_MS);
      if (docHeight() - top - window.innerHeight < EDGE_PX) appendWeek();
    });
  }, [orderedWeeks, setActiveWeek, appendWeek, endJumpSoon, setStrip, prependIfArmed]);

  useEffect(() => {
    // Start from where the window is now: the initial snap / a restore may have scrolled before
    // this listener existed, and a stale offset would make the next finger scroll look programmatic.
    lastScrollTopRef.current = window.scrollY;
    window.addEventListener('scroll', onScroll, { passive: true });
    // Check the edges once now (and after each added week): keeps a week ready below even before
    // the first scroll.
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [onScroll]);

  // Chip tap or picker row → jump. Reveal the strip first so the jump never lands with it hidden.
  const handleJump = useCallback(
    (w: number) => {
      setStrip(false);
      stripAnchorRef.current = window.scrollY;
      // A deliberate jump never anchors: drop a pending scroll-driven prepend and its anchor.
      prependArmedRef.current = false;
      anchorRef.current = null;
      setJumpTarget(w);
      jumpToWeek(w);
    },
    [jumpToWeek, setStrip],
  );
  const displayWeek = jumpTarget ?? activeWeek;

  let idxBase = 0;

  const header = (
    <>
      {/* Row 1 (pinned): Pare · Standings · ★ · gear. Row 2 (collapsing): week strip + picker, an
          overlay under row 1 (z-0 vs row 1's z-10, so it slides out from beneath it). */}
      <div
        ref={rowRef}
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

      {/* Row 2 — hangs below the sticky header and slides under row 1 when hidden (transform only;
          see .week-strip-row in globals.css). Its own bottom hairline replaces row 1's while showing. */}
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
    </>
  );

  return (
    <PageShell header={header}>
      {/* Top padding clears the strip overlay (it scrolls away with the content). */}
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
              notesOpen={notesOpen}
              onToggleNotes={toggleNotes}
              notesTables={notesTables}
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
    </PageShell>
  );
}
