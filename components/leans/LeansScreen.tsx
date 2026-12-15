/**
 * LeansScreen — the Leans tab (/leans; Leans reorg 2026-11-24).
 *
 * Container only: picks the week (WeekControl, remembered for the session) and the view
 * (`?view=props`, default Games — kept in the URL so Back / refresh return to it), reads the
 * week's games (shared schedule store), the book's prop lines (/api/leans/props) and the Leans
 * bundle, evaluates every prop client-side and builds the board (lib/leans/board.ts), then
 * hands plain props to <LeansListView>. Needs a <Suspense> parent (useSearchParams).
 */

'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { MAX_WEEK, MIN_WEEK } from '@/lib/schedule';
import { useSchedule } from '@/components/schedule/ScheduleProvider';
import { buildGameProps, evaluateAutoProp } from '@/lib/leans/autoProps';
import { buildBoard, type BoardFilter } from '@/lib/leans/board';
import { gradeGameLeans, weekRecord } from '@/lib/leans/grade';
import { leansHref, leansQuery } from '@/lib/leans/url';
import { propsLoadState, useLeansBundle, useLeansWeek, useWeekPropLines } from '@/lib/leans/client';
import { leagueFormFor, leansForGame } from '@/lib/leans/evaluate';
import LeansHeader, { type LeansView } from './LeansHeader';
import LeansListView, { groupByDay } from './LeansListView';
import { LeansShell } from './LeansShell';
import { useKeepPlace } from './useKeepPlace';
import { useWeekGames } from './useWeekGames';

const clamp = (w: number) => Math.min(MAX_WEEK, Math.max(MIN_WEEK, w));

/** Typed prop lines lived here until 2026-10-23 (retired: lines come from the book feed). */
const RETIRED_PROPS_KEY = 'pare:leans-props:v1';

export default function LeansScreen() {
  const router = useRouter();
  const { view, side } = leansQuery(useSearchParams());
  const mainRef = useRef<HTMLElement>(null);
  const { currentNflWeek } = useSchedule();
  const [week, setWeek] = useLeansWeek(currentNflWeek);
  const { status, matchups } = useWeekGames(week);
  const { lines, state: linesState } = useWeekPropLines(week);

  // Clean up the retired device-only store once (privacy: nothing left behind).
  useEffect(() => {
    try {
      window.localStorage.removeItem(RETIRED_PROPS_KEY);
    } catch {
      // storage blocked — nothing stored either
    }
  }, []);

  const onView = useCallback(
    (v: LeansView) => {
      if (v === view) return;
      router.replace(leansHref(v), { scroll: false });
      // The list scrolls inside <main>, not the window: start the other view at its top.
      mainRef.current?.scrollTo({ top: 0 });
    },
    [router, view],
  );

  // The Over / Under filter rides in the URL too, so Back from a prop keeps it.
  const onSide = useCallback((f: BoardFilter) => router.replace(leansHref('props', f), { scroll: false }), [router]);

  const teams = useMemo(
    () => matchups.filter((m) => lines?.[m.id]?.length).flatMap((m) => [m.away.abbr, m.home.abbr]),
    [matchups, lines],
  );
  const { bundle, state: bundleState } = useLeansBundle(teams);

  const items = useMemo(() => {
    const league = bundle ? leagueFormFor(bundle, week) : null;
    return matchups.map((m) => {
      const leans = bundle && league ? leansForGame(bundle, m, league) : null;
      return { matchup: m, leans, results: leans ? gradeGameLeans(m, leans) : [] };
    });
  }, [bundle, matchups, week]);
  const groups = useMemo(() => groupByDay(items), [items]);

  const propsState = propsLoadState({ gamesStatus: status, linesState, bundleState });
  const board = useMemo(() => {
    if (propsState !== 'ready') return null;
    const evaluated = matchups.flatMap((m) => buildGameProps(m, lines?.[m.id], bundle).map((p) => evaluateAutoProp(p, bundle)));
    return buildBoard(evaluated, new Map(matchups.map((m) => [m.id, m.kickoff.getTime()])), bundle?.completedWeeks ?? [], bundle?.live);
  }, [propsState, matchups, lines, bundle]);

  // Back from a game / prop: the list's scroll + carousel spot come back once both views'
  // data (games, lines, bundle → board + carousel) has rendered.
  useKeepPlace(mainRef, propsState !== 'loading');

  // Results: game leans once each game is final, props ~30–40 min later (bundle.live), re-graded after the week flips.
  const record = useMemo(
    () => weekRecord([...(board?.strongest ?? []), ...(board?.solid ?? [])].map((r) => r.result), items.flatMap((i) => i.results)),
    [board, items],
  );

  // Dev only: the board's counts once per change (Strongest + Solid must equal Over + Under).
  const countsKey = board ? JSON.stringify(board.counts) : '';
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' && countsKey) console.info(`[leans] week ${week} board`, JSON.parse(countsKey));
  }, [countsKey, week]);

  return (
    <LeansShell
      wide
      mainRef={mainRef}
      header={<LeansHeader week={week} view={view} onView={onView} onStep={(d) => setWeek(clamp(week + d))} onJump={(w) => setWeek(clamp(w))} />}
    >
      <LeansListView week={week} view={view} status={status} groups={groups} board={board} propsState={propsState} side={side} onSide={onSide} record={record} />
    </LeansShell>
  );
}
