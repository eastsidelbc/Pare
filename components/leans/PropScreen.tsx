/**
 * PropScreen — /leans/prop/[propId] container. The id names game · player · stat
 * (`propIdOf`); the line comes from the book feed for that week (/api/leans/props),
 * the Leans bundle (the player's team) supplies his games + the opponent's tier.
 * Under the card, two tap-to-open rows keep you on the page (Kobe 2026-10-23): "<Player> vs <OPP>"
 * (the player screen's matchup view, embedded) and "<AWAY> vs <HOME> · team compare" (the game
 * screen's inline Compare pane). On a graded week a result bar sits on top (PropResultBar, 2026-12-06).
 * Round 03 (2026-12-13): markets with a checks config (RB receptions) get PropChecksView (2 columns on
 * iPad); every odds-derived number reads the PREGAME line (`pregameOdds`: the book's opener).
 * Round 04: + the Market card (`marketFor`: the prop's book line, 2+ TDs for anytime TD).
 */

'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import ComparePane from '@/components/compare/ComparePane';
import { useSharedNflStats } from '@/components/NflStatsProvider';
import { dateRangeText } from '@/components/myteam/style';
import type { RatingWindow } from '@/lib/myteam/types';
import { DEFAULT_DEFENSE_METRICS, DEFAULT_OFFENSE_METRICS } from '@/lib/metricsConfig';
import { buildGameProps, evaluateAutoProp } from '@/lib/leans/autoProps';
import { useGameMarket, useLeansBundle, useWeekPropLines, weekOfGameId } from '@/lib/leans/client';
import { weatherFact } from '@/lib/leans/weather';
import { propWhy } from '@/lib/leans/evaluate';
import { PROP_STAT_LABEL } from '@/lib/leans/format';
import { gradeProp } from '@/lib/leans/grade';
import { propMatchupData } from '@/lib/leans/matchupData';
import { hasChecks, marketFor, pregameOdds, propChecks } from '@/lib/leans/propChecks';
import { parsePropId } from '@/lib/leans/propLines';
import { useViewState } from '@/lib/navigation/viewState';
import LeansFooter from './LeansFooter';
import { leansHref } from '@/lib/leans/url';
import { LeansShell, LeansTitleBar } from './LeansShell';
import ExpandRow from './ExpandRow';
import { gameHref } from './GameCard';
import PlayerVsDefenseView from './PlayerVsDefenseView';
import PropChecksView from './PropChecksView';
import PropDetailView from './PropDetailView';
import PropResultBar from './PropResultBar';
import { usePlayerVsDefense } from './usePlayerVsDefense';
import { useWeekGames } from './useWeekGames';

export default function PropScreen({ propId }: { propId: string }) {
  const ref = useMemo(() => parsePropId(propId), [propId]);
  const week = ref ? weekOfGameId(ref.gameId) : null;
  const { matchups, status } = useWeekGames(week);
  const matchup = matchups.find((m) => m.id === ref?.gameId) ?? null;
  const { lines, state: linesState } = useWeekPropLines(week);
  const { bundle, state } = useLeansBundle(useMemo(() => (matchup ? [matchup.away.abbr, matchup.home.abbr] : []), [matchup]));

  const prop = useMemo(
    () => (ref && matchup ? buildGameProps(matchup, lines?.[matchup.id], bundle).find((p) => p.playerId === ref.playerId && p.stat === ref.stat) ?? null : null),
    [ref, matchup, lines, bundle],
  );
  const e = useMemo(() => (prop ? evaluateAutoProp(prop, bundle) : null), [prop, bundle]);
  const why = useMemo(() => (e ? propWhy(e, bundle) : []), [e, bundle]);
  const market = useGameMarket(matchup?.espnEventId ?? null);
  // Pregame only: the opener the research measured on (the scoreboard line moves until kickoff).
  const odds = useMemo(() => (matchup ? pregameOdds(market, matchup.odds, matchup.away.abbr, matchup.home.abbr) : null), [market, matchup]);
  const data = useMemo(() => (e ? propMatchupData(e, bundle, odds) : null), [e, bundle, odds]);
  const checks = useMemo(() => (e ? propChecks(e, bundle, odds) : null), [e, bundle, odds]);
  const checksLayout = !!e && hasChecks(e);
  // Market card: this prop's book line (open → now; `current` is never read after kickoff) + 2+ TDs.
  const marketData = useMemo(
    () => (checks && e && matchup ? marketFor(checks, e.prop.playerId, lines?.[matchup.id], matchup.state !== 'pre') : null),
    [checks, e, matchup, lines],
  );
  // Graded week: the result on the side shown (the lean's side when there is one).
  const result = useMemo(() => (e ? gradeProp(e, e.prop.side, bundle?.completedWeeks ?? [], bundle?.live) : null), [e, bundle]);
  const leaned = e?.lean?.verdict === 'over' || e?.lean?.verdict === 'under';

  // Kept for the session (contract rule 6): they change the page's height, so a tab return
  // restores the spot onto the same rows only if they come back too.
  const [playerOpen, setPlayerOpen] = useViewState(`leans:prop:${propId}:player`, false);
  const [compareOpen, setCompareOpen] = useViewState(`leans:prop:${propId}:compare`, false);
  const [window, setWindow] = useViewState<RatingWindow>(`leans:prop:${propId}:window`, 'season');
  const [offMetrics, setOffMetrics] = useViewState<string[]>(`leans:prop:${propId}:off`, DEFAULT_OFFENSE_METRICS);
  const [defMetrics, setDefMetrics] = useViewState<string[]>(`leans:prop:${propId}:def`, DEFAULT_DEFENSE_METRICS);
  const stats = useSharedNflStats();
  const player = e?.player ?? null;
  const pvd = usePlayerVsDefense(bundle, player, matchup, week, window);
  const weekRange = useMemo(() => {
    if (matchups.length === 0) return null;
    const times = matchups.map((m) => m.kickoff.toISOString()).sort();
    return dateRangeText({ first: times[0], last: times[times.length - 1] });
  }, [matchups]);

  const first = prop?.playerName.split(/\s+/)[0] ?? 'Prop';
  const header = <LeansTitleBar title={prop ? `${first} · ${PROP_STAT_LABEL[prop.stat]}` : 'Prop'} sub={week != null ? `Week ${week}` : undefined} backHref={leansHref('props')} />;
  const loading = !!ref && (status === 'loading' || linesState === 'loading' || state === 'loading');

  if (!prop || !e) {
    return (
      <LeansShell header={header} ready={!loading}>
        <div className="flex flex-col px-3" style={{ gap: 8, paddingTop: 8 }}>
          <div className="text-center" style={{ padding: '40px 16px', fontSize: 13, color: 'var(--subtext)' }}>
            {loading ? (
              'Loading…'
            ) : (
              <>
                This prop line isn&apos;t posted any more.{' '}
                <Link href="/leans" style={{ color: 'var(--gold-bright)', fontWeight: 700 }}>
                  Back to Leans
                </Link>
              </>
            )}
          </div>
          <LeansFooter />
        </div>
      </LeansShell>
    );
  }

  const below = matchup && (
    <>
      {player && pvd && (
        <ExpandRow id="player-vs-defense" title={`${player.name} vs ${prop.opp}`} note="player vs defense" open={playerOpen} onToggle={() => setPlayerOpen(!playerOpen)}>
          <PlayerVsDefenseView
            embedded
            player={player}
            matchup={matchup}
            window={window}
            onWindow={setWindow}
            rating={pvd.rating}
            of={pvd.of}
            why={pvd.why}
            cells={pvd.cells}
            weekRange={weekRange}
            bars={pvd.bars}
            propsHref={`${gameHref(matchup.id)}#props`}
            tables={bundle?.tables ?? null}
          />
        </ExpandRow>
      )}
      <ExpandRow id="team-compare" title={`${matchup.away.abbr} vs ${matchup.home.abbr}`} note="team compare" open={compareOpen} onToggle={() => setCompareOpen(!compareOpen)}>
        <div data-team-stats style={{ margin: '0 -12px' }}>
          <ComparePane
            inline
            isMobile
            showHero={false}
            teamA={matchup.away.name}
            teamB={matchup.home.name}
            offenseData={stats.offenseData}
            defenseData={stats.defenseData}
            selectedOffenseMetrics={offMetrics}
            selectedDefenseMetrics={defMetrics}
            isLoading={stats.isLoading}
            isLoadingOffense={stats.isLoadingOffense}
            isLoadingDefense={stats.isLoadingDefense}
            onTeamAChange={() => {}}
            onTeamBChange={() => {}}
            onOffenseMetricsChange={setOffMetrics}
            onDefenseMetricsChange={setDefMetrics}
          />
        </div>
      </ExpandRow>
    </>
  );
  const weather = weatherFact(market, !matchup || matchup.state !== 'pre');
  const top = result && <PropResultBar result={result} leaned={leaned} side={e.prop.side} line={e.prop.line} stat={e.prop.stat} />;

  return (
    <LeansShell header={header} twoColumn={checksLayout} ready={!loading}>
      {checksLayout ? (
        <PropChecksView e={e} checks={checks} market={marketData} weather={weather} loading={state === 'loading'} top={top} below={below} />
      ) : (
        <PropDetailView e={e} why={why} loading={state === 'loading'} data={data} top={top} below={below} weather={weather} />
      )}
    </LeansShell>
  );
}
