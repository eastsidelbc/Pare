/**
 * ScheduleProvider — layout-persistent store for the schedule screen.
 *
 * MOUNTED IN layout.tsx (alongside ComparisonsProvider), so it survives
 * navigation between Home and Compare. That is what makes the schedule feel
 * "load once": weeks already fetched, the active week, the accordion, and the
 * scroll position all live here and are NOT thrown away when the Home route
 * unmounts. Coming back is instant with zero refetch. A loaded week older than
 * 5 min is quietly re-fetched + merged when it scrolls into view or the app
 * returns to the foreground (see `refreshStaleWeeks`) — so lines ESPN posts
 * after the week loaded still show up.
 *
 * Owns:
 *  • a CONTIGUOUS window of loaded weeks (`weeks[min..max]`), extended down as
 *    you scroll (append), up by the "↑ Week N−1" tap row (`loadEarlierWeek`),
 *    or jumped (reset far, extend adjacent);
 *  • the active (in-view) week that drives the header label;
 *  • the shared NFL stats (fetched once here for every inline compare peek);
 *  • the single-open accordion id, and which cards have their matchup notes opened (`notesOpen`);
 *  • the neighbor weeks just past each end of the window, loaded ahead in the
 *    background (`lib/scheduleWeekCache.ts`), so a fast scroll never reaches
 *    an empty area: the next week renders real cards at once.
 *
 * The scroll spot is not kept here: Home is on `PageShell` (document scroll)
 * and `usePlace` keeps it per URL like every other screen.
 *
 * No scroll DOM lives here — ScheduleScreen owns the scroller + refs and calls
 * these actions. Seeded from server-fetched initial data (see layout.tsx) so the
 * first paint is real content, not a skeleton.
 *
 * SCROLL SEEDING STRATEGY:
 *  layout.tsx pre-fetches week N-1 (prevWeekMatchups) alongside the current week
 *  so both are in state at first paint. The viewport starts at week N via
 *  pendingScrollWeek — ScheduleScreen snaps there instantly before the browser
 *  paints, so the user sees the current week and can scroll UP to week N-1
 *  without first needing to scroll down to create scroll room. Above N-1 sits
 *  the tap row; earlier weeks load only when it's tapped (nav-simplify D2).
 */

'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { MIN_WEEK, MAX_WEEK, type Matchup } from '@/lib/schedule';
import type { TeamData } from '@/lib/useNflStats';
import { useSharedNflStats } from '@/components/NflStatsProvider';
import { useLiveScores } from '@/lib/hooks/useLiveScores';
import { isDataStale } from '@/lib/hooks/useRefreshOnReturn';
import { startLiveFallback } from '@/lib/liveHealth';
import { mergeRefreshedWeek } from '@/lib/scheduleRefresh';
import { createWeekCache, type CachedWeek } from '@/lib/scheduleWeekCache';
import { APP_CONSTANTS } from '@/config/constants';

/**
 * A loaded week older than this is re-fetched (quietly) when it scrolls into
 * view or the app returns to the foreground. Matches the server's ESPN
 * scoreboard cache (5 min) — refetching sooner would just get the same copy.
 */
const WEEK_STALE_AFTER_MS = APP_CONSTANTS.CACHE.LIVE_REVALIDATE_SECONDS * 1000;

/** Load state of a single week in the window. */
export type WeekStatus = 'loading' | 'ready' | 'empty';

export interface WeekEntry {
  week: number;
  status: WeekStatus;
  matchups: Matchup[];
}

/** Matchup as it arrives over JSON from `/api/schedule` (kickoff is a string). */
interface SerializedMatchup extends Omit<Matchup, 'kickoff'> {
  kickoff: string;
}

interface ScheduleStats {
  offenseData: TeamData[];
  defenseData: TeamData[];
  isLoading: boolean;
  isLoadingOffense: boolean;
  isLoadingDefense: boolean;
}

export interface ScheduleContextValue {
  weeks: Record<number, WeekEntry>;
  /** Ordered [min..max] loaded week numbers. */
  orderedWeeks: number[];
  min: number;
  max: number;
  activeWeek: number;
  currentNflWeek: number;
  /** Every loaded matchup, ordered — used to gate the live-score poll. */
  allMatchups: Matchup[];
  stats: ScheduleStats;
  /** Single-open accordion row (persists across navigation). */
  openId: string | null;
  toggleOpen: (id: string) => void;
  /** Cards whose extra matchup notes are open ("+N" pill; persists like `openId`, §10 rule 6). */
  notesOpen: ReadonlySet<string>;
  toggleNotes: (id: string) => void;
  /** A week ScheduleScreen should scroll to once it's loaded+rendered. */
  pendingScrollWeek: number | null;
  clearPendingScroll: () => void;
  setActiveWeek: (w: number) => void;
  /** Load the next week (max+1) at the bottom of the window. */
  appendWeek: () => void;
  /**
   * Tap row: add week min-1 at the top of the window once its data is in (no skeleton, so
   * nothing above the row ever changes height). Resolves when added (or nothing to add);
   * rejects when the fetch fails, so the row can offer a retry.
   */
  loadEarlierWeek: () => Promise<void>;
  /** Go to a week: extend if adjacent, reset the window if far. */
  jumpToWeek: (w: number) => void;
  /** Merge live scoreboard data into the window (by matchup id). */
  patchLiveMatchups: (live: Matchup[]) => void;
}

const ScheduleContext = createContext<ScheduleContextValue | null>(null);

/** Fields the live poll is allowed to change — true if any differ. */
function differsLive(a: Matchup, b: Matchup): boolean {
  return (
    a.state !== b.state ||
    a.completed !== b.completed ||
    a.statusDetail !== b.statusDetail ||
    a.awayScore !== b.awayScore ||
    a.homeScore !== b.homeScore ||
    a.winner !== b.winner ||
    a.awayRecord !== b.awayRecord ||
    a.homeRecord !== b.homeRecord ||
    a.network !== b.network ||
    (a.situation?.down ?? null) !== (b.situation?.down ?? null) ||
    (a.situation?.possession ?? null) !== (b.situation?.possession ?? null) ||
    (a.situation?.spot ?? null) !== (b.situation?.spot ?? null) ||
    (a.situation?.redZone ?? null) !== (b.situation?.redZone ?? null) ||
    // Odds only count as a change when the poll HAS a line. A poll with no
    // line (ESPN often drops it once a game is final) must never erase the
    // closing line the server already attached.
    (b.odds != null &&
      ((a.odds?.spread ?? null) !== b.odds.spread ||
        (a.odds?.overUnder ?? null) !== b.odds.overUnder))
  );
}

/** Fetch + revive one week's matchups from the schedule API. */
async function fetchWeekMatchups(week: number): Promise<Matchup[]> {
  const res = await fetch(`/api/schedule?week=${week}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { week: number; matchups: SerializedMatchup[] };
  return data.matchups.map((m) => ({ ...m, kickoff: new Date(m.kickoff) }));
}

function clampWeek(w: number): number {
  return Math.min(MAX_WEEK, Math.max(MIN_WEEK, Math.trunc(w)));
}

export interface ScheduleProviderProps {
  initialWeek: number;
  initialMatchups: Matchup[];
  /** Week N-1 matchups pre-fetched server-side so the user can scroll up immediately. */
  prevWeekMatchups: Matchup[];
  currentNflWeek: number;
  children: React.ReactNode;
}

export function ScheduleProvider({
  initialWeek,
  initialMatchups,
  prevWeekMatchups,
  currentNflWeek,
  children,
}: ScheduleProviderProps) {
  const seedWeek = clampWeek(initialWeek);
  const seedPrevWeek = seedWeek - 1;
  const hasPrevWeek = prevWeekMatchups.length > 0 && seedPrevWeek >= MIN_WEEK;

  const [weeks, setWeeks] = useState<Record<number, WeekEntry>>(() => {
    const entries: Record<number, WeekEntry> = {
      [seedWeek]: {
        week: seedWeek,
        status: initialMatchups.length > 0 ? 'ready' : 'empty',
        matchups: initialMatchups,
      },
    };
    if (hasPrevWeek) {
      entries[seedPrevWeek] = {
        week: seedPrevWeek,
        status: 'ready',
        matchups: prevWeekMatchups,
      };
    }
    return entries;
  });
  const [min, setMin] = useState(hasPrevWeek ? seedPrevWeek : seedWeek);
  const [max, setMax] = useState(seedWeek);
  const [activeWeek, setActiveWeek] = useState(seedWeek);
  const [openId, setOpenId] = useState<string | null>(null);
  const [notesOpen, setNotesOpen] = useState<ReadonlySet<string>>(() => new Set());
  // When we seed week N-1, we start with min = N-1 so week N-1 is at the top
  // of the DOM. pendingScrollWeek=seedWeek tells ScheduleScreen to snap
  // instantly to week N before the first paint, giving the user immediate
  // upward scroll room without visible flash.
  const [pendingScrollWeek, setPendingScrollWeek] = useState<number | null>(
    hasPrevWeek ? seedWeek : null,
  );

  // Latest-value refs so callbacks don't need to re-create on every change.
  const minRef = useRef(min);
  minRef.current = min;
  const maxRef = useRef(max);
  maxRef.current = max;
  const loadingTopRef = useRef(false);
  const loadingBottomRef = useRef(false);
  const weeksRef = useRef(weeks);
  weeksRef.current = weeks;
  const activeWeekRef = useRef(activeWeek);
  activeWeekRef.current = activeWeek;

  // When each week's data was last fetched (ms). A ref, not state: stamping a
  // refresh that changed nothing must not re-render the schedule. No entry =
  // never loaded successfully → stale (retried on the next trigger).
  const fetchedAtRef = useRef(
    new Map<number, number>(hasPrevWeek ? [[seedWeek, Date.now()], [seedPrevWeek, Date.now()]] : [[seedWeek, Date.now()]]),
  );
  const refreshingRef = useRef<Set<number>>(new Set());

  // Neighbor weeks loaded ahead of the window (AUDIT C6). One cache for the session.
  const aheadRef = useRef<ReturnType<typeof createWeekCache<Matchup>> | null>(null);
  aheadRef.current ??= createWeekCache(fetchWeekMatchups, { min: MIN_WEEK, max: MAX_WEEK });
  const ahead = aheadRef.current;

  // Shared NFL stats for every inline compare peek — one app-wide copy from
  // <NflStatsProvider> (root layout), the same data the Compare tab reads.
  const {
    offenseData,
    defenseData,
    isLoading,
    isLoadingOffense,
    isLoadingDefense,
  } = useSharedNflStats();

  const toggleOpen = useCallback((id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  }, []);

  const toggleNotes = useCallback((id: string) => {
    setNotesOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);

  const clearPendingScroll = useCallback(() => setPendingScrollWeek(null), []);

  /** A loaded week as a window entry (and its fetch time stamped for the stale refresh). */
  const entryFrom = useCallback((w: number, week: CachedWeek<Matchup>): WeekEntry => {
    fetchedAtRef.current.set(w, week.at);
    return { week: w, status: 'ready', matchups: week.matchups };
  }, []);

  /**
   * Add week `target` at one end of the window. Already loaded ahead → real cards at once;
   * else a skeleton entry now (so a jump has a section to scroll to) and the data when it lands.
   */
  const extend = useCallback(
    (target: number, loadingRef: { current: boolean }, setEdge: (w: number) => void) => {
      const ready = ahead.take(target);
      if (ready) {
        setWeeks((prev) => ({ ...prev, [target]: entryFrom(target, ready) }));
        setEdge(target);
        return;
      }
      loadingRef.current = true;
      setWeeks((prev) => ({ ...prev, [target]: { week: target, status: 'loading', matchups: [] } }));
      setEdge(target);
      ahead
        .load(target)
        .then((week) => setWeeks((prev) => ({ ...prev, [target]: entryFrom(target, week) })))
        .catch(() =>
          setWeeks((prev) => ({ ...prev, [target]: { week: target, status: 'empty', matchups: [] } })),
        )
        .finally(() => {
          loadingRef.current = false;
        });
    },
    [ahead, entryFrom],
  );

  const appendWeek = useCallback(() => {
    if (loadingBottomRef.current) return;
    const target = maxRef.current + 1;
    if (target > MAX_WEEK) return;
    extend(target, loadingBottomRef, setMax);
  }, [extend]);

  /** A jump to week min-1 (chip / picker): skeleton at once, so the jump has a target. */
  const prependWeek = useCallback(() => {
    if (loadingTopRef.current) return;
    const target = minRef.current - 1;
    if (target < MIN_WEEK) return;
    extend(target, loadingTopRef, setMin);
  }, [extend]);

  const loadEarlierWeek = useCallback(async () => {
    const target = minRef.current - 1;
    if (target < MIN_WEEK || loadingTopRef.current) return;
    // Loaded ahead (the usual case) → added in this same tap, no loading state.
    const ready = ahead.take(target);
    if (ready) {
      setWeeks((prev) => ({ ...prev, [target]: entryFrom(target, ready) }));
      setMin(target);
      return;
    }
    loadingTopRef.current = true;
    try {
      const week = await ahead.load(target);
      if (minRef.current - 1 !== target) return; // the window was reset / moved meanwhile
      setWeeks((prev) => ({ ...prev, [target]: entryFrom(target, week) }));
      setMin(target);
    } finally {
      loadingTopRef.current = false;
    }
  }, [ahead, entryFrom]);

  const resetTo = useCallback((w: number) => {
    loadingTopRef.current = false;
    loadingBottomRef.current = false;
    fetchedAtRef.current.clear();
    setMin(w);
    setMax(w);
    setActiveWeek(w);
    setPendingScrollWeek(w);
    const ready = ahead.take(w);
    if (ready) {
      setWeeks({ [w]: entryFrom(w, ready) });
      return;
    }
    setWeeks({ [w]: { week: w, status: 'loading', matchups: [] } });
    ahead
      .load(w)
      .then((week) => setWeeks({ [w]: entryFrom(w, week) }))
      .catch(() => setWeeks({ [w]: { week: w, status: 'empty', matchups: [] } }));
  }, [ahead, entryFrom]);

  // Keep the weeks just past each end loading ahead, in the background once the screen is idle:
  // two below (scrolling down is the common way), one above (the tap row's week, so a tap adds it
  // at once). Schedule data is small and the server caches it for 5 min.
  useEffect(() => {
    const run = () => {
      ahead.prefetch(max + 1);
      ahead.prefetch(max + 2);
      ahead.prefetch(min - 1);
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(run, 300);
    return () => window.clearTimeout(id);
  }, [ahead, min, max]);

  const jumpToWeek = useCallback(
    (wRaw: number) => {
      const w = clampWeek(wRaw);
      const curMin = minRef.current;
      const curMax = maxRef.current;
      // Label is NOT set here for in-window / adjacent jumps — the scroll handler
      // updates it as the target scrolls into view (climbs in order, no flicker).
      // Only a full reset (far jump, no scroll travel) sets it directly.
      if (w >= curMin && w <= curMax) {
        setPendingScrollWeek(w);
        return;
      }
      if (w === curMin - 1) {
        prependWeek();
        setPendingScrollWeek(w);
        return;
      }
      if (w === curMax + 1) {
        appendWeek();
        setPendingScrollWeek(w);
        return;
      }
      resetTo(w);
    },
    [appendWeek, prependWeek, resetTo],
  );

  /**
   * Quietly re-fetch the in-view week (±1) if its data is older than
   * WEEK_STALE_AFTER_MS — no skeleton, merged in place. Without this a week
   * loaded before ESPN posted its lines stays blank for the whole session (the
   * live poll only covers the current week). Failures keep what's on screen.
   */
  // Is the 5s live poll landing? Set from useLiveScores below; read by the merge (a ref, so
  // refreshWeek stays stable). While it's down, in-progress games take the refreshed copy.
  const liveHealthyRef = useRef(true);

  /** Re-fetch one loaded week now and merge it in place. Failures keep what's on screen. */
  const refreshWeek = useCallback((w: number) => {
    const entry = weeksRef.current[w];
    if (!entry || entry.status === 'loading' || refreshingRef.current.has(w)) return;

    refreshingRef.current.add(w);
    fetchWeekMatchups(w)
      .then((fresh) => {
        if (fresh.length === 0) return; // ESPN failure → keep, retry next trigger
        fetchedAtRef.current.set(w, Date.now());
        setWeeks((prev) => {
          const cur = prev[w];
          // Window was reset / week is reloading meanwhile → that fetch wins.
          if (!cur || cur.status === 'loading') return prev;
          const merged = mergeRefreshedWeek(cur.matchups, fresh, { trustLivePoll: liveHealthyRef.current });
          if (!merged) return prev;
          return { ...prev, [w]: { week: w, status: 'ready', matchups: merged } };
        });
      })
      .catch(() => {
        // Best-effort — keep what's on screen.
      })
      .finally(() => {
        refreshingRef.current.delete(w);
      });
  }, []);

  const refreshStaleWeeks = useCallback((around: number) => {
    const now = Date.now();
    for (let w = around - 1; w <= around + 1; w++) {
      const fetchedAt = fetchedAtRef.current.get(w);
      if (fetchedAt !== undefined && !isDataStale(fetchedAt, now, WEEK_STALE_AFTER_MS)) continue;
      refreshWeek(w);
    }
  }, [refreshWeek]);

  // Check the in-view week whenever it changes (scrolling / jumping) …
  useEffect(() => {
    refreshStaleWeeks(activeWeek);
  }, [activeWeek, refreshStaleWeeks]);

  // … and when the app comes back to the foreground. The installed iPhone app
  // resumes the same page for days instead of reloading it; `pageshow` covers
  // iOS restoring it from the back/forward cache.
  useEffect(() => {
    const onResume = () => {
      if (document.visibilityState === 'visible') refreshStaleWeeks(activeWeekRef.current);
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) onResume();
    };
    document.addEventListener('visibilitychange', onResume);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onResume);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [refreshStaleWeeks]);

  const patchLiveMatchups = useCallback((live: Matchup[]) => {
    if (live.length === 0) return;
    const byId = new Map(live.map((m) => [m.id, m]));
    setWeeks((prev) => {
      let changed = false;
      const next: Record<number, WeekEntry> = {};
      for (const key of Object.keys(prev)) {
        const wk = Number(key);
        const entry = prev[wk];
        let entryChanged = false;
        const newMatchups = entry.matchups.map((m) => {
          const l = byId.get(m.id);
          if (!l || !differsLive(m, l)) return m;
          entryChanged = true;
          changed = true;
          return {
            ...m,
            state: l.state,
            completed: l.completed,
            statusDetail: l.statusDetail,
            awayScore: l.awayScore,
            homeScore: l.homeScore,
            winner: l.winner,
            // Update a line, never erase one (keeps server closing odds on finals).
            odds: l.odds ?? m.odds,
            awayRecord: l.awayRecord,
            homeRecord: l.homeRecord,
            network: l.network,
            // Live down & distance; gone once the game isn't live.
            situation: l.state === 'in' ? l.situation ?? null : null,
          };
        });
        next[wk] = entryChanged ? { ...entry, matchups: newMatchups } : entry;
      }
      return changed ? next : prev;
    });
  }, []);

  const orderedWeeks = useMemo(() => {
    const out: number[] = [];
    for (let w = min; w <= max; w++) out.push(w);
    return out;
  }, [min, max]);

  const allMatchups = useMemo(() => {
    const out: Matchup[] = [];
    for (const w of orderedWeeks) {
      const entry = weeks[w];
      if (entry) out.push(...entry.matchups);
    }
    return out;
  }, [orderedWeeks, weeks]);

  // Live scores — polls the current NFL week while any loaded game is live and
  // merges by id. Lives HERE (layout-mounted), not in ScheduleScreen, so it
  // keeps running on every tab: Home cards and the Compare preset pills both
  // read this one store. Goes through our /api/live/scoreboard (never ESPN).
  const { liveHealthy } = useLiveScores(currentNflWeek, allMatchups, patchLiveMatchups);
  liveHealthyRef.current = liveHealthy;

  // Poll down (3 failures in a row) → re-fetch the current week every 60s through
  // /api/schedule until it recovers, so a live game is at most ~1–5 min behind instead of
  // frozen at page load (lib/liveHealth.ts; the 2026-11-26 live audit).
  useEffect(() => {
    if (liveHealthy) return;
    return startLiveFallback(() => refreshWeek(currentNflWeek), { hidden: () => document.hidden });
  }, [liveHealthy, currentNflWeek, refreshWeek]);

  const stats = useMemo<ScheduleStats>(
    () => ({ offenseData, defenseData, isLoading, isLoadingOffense, isLoadingDefense }),
    [offenseData, defenseData, isLoading, isLoadingOffense, isLoadingDefense],
  );

  const value = useMemo<ScheduleContextValue>(
    () => ({
      weeks,
      orderedWeeks,
      min,
      max,
      activeWeek,
      currentNflWeek,
      allMatchups,
      stats,
      openId,
      toggleOpen,
      notesOpen,
      toggleNotes,
      pendingScrollWeek,
      clearPendingScroll,
      setActiveWeek,
      appendWeek,
      loadEarlierWeek,
      jumpToWeek,
      patchLiveMatchups,
    }),
    [
      weeks,
      orderedWeeks,
      min,
      max,
      activeWeek,
      currentNflWeek,
      allMatchups,
      stats,
      openId,
      toggleOpen,
      notesOpen,
      toggleNotes,
      pendingScrollWeek,
      clearPendingScroll,
      appendWeek,
      loadEarlierWeek,
      jumpToWeek,
      patchLiveMatchups,
    ],
  );

  return <ScheduleContext.Provider value={value}>{children}</ScheduleContext.Provider>;
}

export function useSchedule(): ScheduleContextValue {
  const ctx = useContext(ScheduleContext);
  if (!ctx) {
    throw new Error('useSchedule must be used within a <ScheduleProvider>');
  }
  return ctx;
}
