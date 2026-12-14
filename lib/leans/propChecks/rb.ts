/**
 * RB prop checks (Round 04 registry, group "rb"). RB receptions = the Round 03 template, moved here
 * from the old single-file `lib/leans/propChecks.ts` with the same rows, signals and words; Round 04
 * adds the shared look (season on line 1, a 4th preview line, badges, bars, Market card).
 *
 * Part B (B-rb) adds: RB rush yds · rush attempts · rush + rec yds · rec yds · anytime TD
 * (DECIDED blocks in docs/plans/leans/PROP_PROPOSALS.md). Only edit this file + its tests / fixtures.
 */

import { RB_FROZEN } from '../research/rbFrozen';
import { backfieldShareFact, defVsBackfieldFact, RB_CFG, type RankFact, type ShareFact } from '../research/rbSignals';
import { cellValue, type MatchupFacts, type PropContext } from '../propSignals';
import type { PlayerGame, PropSide } from '../types';
import {
  allowed,
  avg1,
  avgLine,
  LAST,
  leagueAvg,
  num,
  one,
  pct,
  pctTrend,
  rankWords,
  RECENT,
  receiverBars,
  topOfRoles,
  type ChartBar,
  type MarketConfig,
  type PropFacts,
  type RowSpec,
  type TopWeek,
  type WatchStrength,
} from './core';

// ── RB receptions facts (the Round 03 Facts, memoized per prop) ─────────

interface RecFacts {
  ctx: PropContext;
  mf: MatchupFacts;
  tgt: { season: number; recent: number } | null;
  c1: RankFact | null;
  c2: ShareFact | null;
  catchRate: { rate: number; drops: number } | null;
  topRb: TopWeek[];
}

const recMemo = new WeakMap<PropFacts, RecFacts | null>();

function recFacts(f: PropFacts): RecFacts | null {
  if (recMemo.has(f)) return recMemo.get(f) ?? null;
  const v = f.v2('rec');
  let out: RecFacts | null = null;
  if (v) {
    const { ctx, mf } = v;
    const games = f.games;
    const avgOf = (gs: readonly PlayerGame[]) => (gs.length > 0 ? gs.reduce((s, g) => s + (g.tgt ?? 0), 0) / gs.length : null);
    const tgtSeason = avgOf(games);
    const tgtRecent = avgOf(games.slice(-LAST));
    const tgtSum = games.reduce((s, g) => s + (g.tgt ?? 0), 0);
    const recSum = games.reduce((s, g) => s + g.rec, 0);
    out = {
      ctx,
      mf,
      tgt: tgtSeason !== null && tgtRecent !== null ? { season: tgtSeason, recent: tgtRecent } : null,
      c1: defVsBackfieldFact(ctx),
      c2: backfieldShareFact(ctx),
      catchRate: tgtSum > 0 ? { rate: recSum / tgtSum, drops: games.reduce((s, g) => s + (g.drop ?? 0), 0) } : null,
      topRb: topOfRoles(f, ['RB1', 'RB2'], 'RB', (c) => cellValue(c, 'rec'), (c) => cellValue(c, 'rec'), (w) => w.rec, RB_CFG.backfieldWindow),
    };
  }
  recMemo.set(f, out);
  return out;
}

/** Builds a row from the RB receptions facts (null when the prop has none). */
const withRec =
  <T>(build: (f: PropFacts, r: RecFacts) => T | null) =>
  (f: PropFacts): T | null => {
    const r = recFacts(f);
    return r ? build(f, r) : null;
  };

/** Watch-row strength = |x| ÷ its frozen Round 02 θ for that side (0 when no θ). */
const frozenStrength =
  (market: string): WatchStrength =>
  ({ signal, x }) => {
    if (!signal || x === null || x === 0) return 0;
    const side: PropSide = x > 0 ? 'over' : 'under';
    const bySide: Partial<Record<string, number>> | undefined = RB_FROZEN[signal];
    const theta = bySide?.[`${market}:${side}`];
    return typeof theta === 'number' && theta > 0 ? Math.abs(x) / theta : 0;
  };

// ── RB receptions ───────────────────────────────────────────────────────

const recAvg: RowSpec = {
  key: 'avg',
  kind: 'claim',
  dir: { by: 'signal', signal: 'l4Hits' },
  build: (f) => {
    const a = f.games.slice(-LAST);
    if (a.length < LAST) return null;
    return { label: `Receptions, last ${LAST} avg`, value: avg1(a.reduce((s, g) => s + g.rec, 0) / a.length) };
  },
};

const recSnaps: RowSpec = {
  key: 'snaps',
  kind: 'claim',
  dir: { by: 'signal', signal: 'snapTrend' },
  build: withRec((_f, r) => (r.mf.snaps && r.mf.snaps.recent !== null ? { label: `Snaps, season → last ${RECENT}`, value: pctTrend(r.mf.snaps.season, r.mf.snaps.recent) } : null)),
};

export const REC_RB: MarketConfig = {
  stat: 'rec',
  position: 'RB',
  title: 'RB receptions checks',
  leanMode: 'lean',
  watchStrength: frozenStrength('rec:RB'),
  groups: [
    {
      title: 'Him',
      rows: [
        recAvg,
        { key: 'median', kind: 'claim', dir: { by: 'signal', signal: 'medianEdge' }, build: withRec((_f, r) => (r.mf.median === null ? null : { label: 'Median this season', value: one(r.mf.median) })) },
        {
          key: 'tgt',
          kind: 'fact',
          build: withRec((_f, r) => (r.tgt ? { label: `Targets / game, season → last ${LAST}`, value: `${avg1(r.tgt.season)} → ${avg1(r.tgt.recent)}` } : null)),
        },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        {
          key: 'allowS',
          kind: 'claim',
          dir: { by: 'signal', signal: 'oppAllow' },
          build: withRec((f, r) => (r.mf.allow ? { label: `${f.opp} RB catches allowed, season`, value: `${avg1(r.mf.allow.perGame)} · ${rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense')}` } : null)),
        },
        {
          key: 'allowR',
          kind: 'claim',
          dir: { by: 'signal', signal: 'defVsBackfield' },
          build: withRec((f, r) => (r.c1 ? { label: `${f.opp} RB catches allowed, last ${r.c1.games}`, value: `${avg1(r.c1.perGame)} · ${rankWords(r.c1.rank, r.c1.n, 'defense')}` } : null)),
        },
        {
          key: 'catchA',
          kind: 'claim',
          dir: { by: 'signal', signal: 'oppEff' },
          build: withRec((f, r) => (r.mf.eff ? { label: `${f.opp} catch rate allowed to RBs`, value: `${pct(r.mf.eff.rate)} · ${rankWords(r.mf.eff.rank, r.mf.eff.n, 'defense')}` } : null)),
        },
        {
          key: 'implied',
          kind: 'claim',
          dir: { by: 'signal', signal: 'impliedTotal' },
          build: withRec((f, r) =>
            r.mf.implied ? { label: `${f.team} implied points${r.mf.implied.ppg === null ? '' : ` (avg ${avg1(r.mf.implied.ppg)})`}`, value: avg1(r.mf.implied.points) } : null,
          ),
        },
      ],
    },
    {
      title: 'What changed',
      rows: [
        {
          key: 'share',
          kind: 'claim',
          dir: { by: 'signal', signal: 'usageTrend' },
          build: withRec((f, r) => (r.mf.share && r.mf.share.recent !== null ? { label: `Share of ${f.team} targets, season → last ${RECENT}`, value: pctTrend(r.mf.share.season, r.mf.share.recent) } : null)),
        },
        recSnaps,
        { key: 'back', kind: 'fact', build: withRec((f, r) => (r.c2 ? { label: `Share of ${f.team} RB targets, season → last ${RECENT}`, value: pctTrend(r.c2.season, r.c2.recent) } : null)) },
      ],
    },
  ],
  preview: [
    { key: 'avg', kind: 'claim', dir: { by: 'signal', signal: 'l4Hits' }, build: (f) => avgLine(f, 'rec') },
    {
      key: 'allowS',
      kind: 'fact',
      build: withRec((f, r) => {
        if (!r.mf.allow) return null;
        const recent = r.c1 ? ` · **${avg1(r.c1.perGame)}** last ${r.c1.games}` : '';
        return { label: `${f.opp} allows **${avg1(r.mf.allow.perGame)}** RB rec / game, ${rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense')}${recent}` };
      }),
    },
    {
      key: 'snaps',
      kind: 'claim',
      dir: { by: 'signal', signal: 'snapTrend' },
      build: withRec((_f, r) => (r.mf.snaps && r.mf.snaps.recent !== null ? { label: `Snaps **${pctTrend(r.mf.snaps.season, r.mf.snaps.recent)}**, last ${RECENT}` } : null)),
    },
    { key: 'back', kind: 'fact', build: withRec((f, r) => (r.c2 ? { label: `**${pct(r.c2.recent)}** of ${f.team} RB targets, last ${RECENT}` } : null)) },
  ],
  more: [
    {
      key: 'pass',
      kind: 'fact',
      build: withRec((f, r) => (r.mf.passRate ? { label: `${f.team} pass rate`, value: `${pct(r.mf.passRate.rate)} · ${rankWords(r.mf.passRate.rank, r.mf.passRate.n, 'passRate')}` } : null)),
    },
    { key: 'catchR', kind: 'fact', build: withRec((_f, r) => (r.catchRate ? { label: 'Catch rate · drops', value: `${pct(r.catchRate.rate)} · ${r.catchRate.drops}` } : null)) },
  ],
  charts: [
    {
      key: 'oppRb',
      build: (f) => {
        const r = recFacts(f);
        if (!r) return null;
        const bars: ChartBar[] = [];
        if (r.mf.allow) bars.push({ label: 'Season', value: r.mf.allow.perGame, display: avg1(r.mf.allow.perGame), rank: rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense'), rowKey: 'allowS' });
        if (r.c1) bars.push({ label: `Last ${r.c1.games}`, value: r.c1.perGame, display: avg1(r.c1.perGame), rank: rankWords(r.c1.rank, r.c1.n, 'defense'), rowKey: 'allowR' });
        const n = r.mf.allow?.n ?? r.c1?.n ?? null;
        return {
          key: 'oppRb',
          title: `${f.opp} vs all RBs · catches / game`,
          bars,
          tick: leagueAvg(f, { positions: 'RB', num: (w) => allowed(w.RB, 'rec') }),
          note: `Line is ${f.prop.line} for ${f.first} alone.${n === null ? '' : ` Ranks are out of ${n} defenses.`}`,
        };
      },
    },
    {
      key: 'receivers',
      build: (f) => {
        const r = recFacts(f);
        if (!r) return null;
        const bars = receiverBars(f, (c) => cellValue(c, 'rec'), { group: r.c1 ? { label: 'RBs (all)', value: r.c1.perGame } : null });
        return {
          key: 'receivers',
          title: `${f.opp} vs each receiver · catches / game, last ${RB_CFG.backfieldWindow}`,
          bars,
          note: `WR / TE bars = one player in that role. RBs = all backs combined (${f.first}’s group).`,
        };
      },
    },
  ],
  weeks: {
    his: [
      { label: 'Tgt', cell: ({ g }) => String(g.tgt ?? 0) },
      { label: 'Snap', cell: ({ g }) => (typeof g.snp === 'number' && typeof g.tmSnp === 'number' && g.tmSnp > 0 ? pct(g.snp / g.tmSnp) : '—') },
    ],
    def: {
      allowedLabel: 'RB rec',
      allowed: (c) => num(allowed(c.rows.RB, 'rec')),
      whoLabel: 'Top RB that game',
      who: (c) => {
        const t = recFacts(c.f)?.topRb.find((w) => w.week === c.week)?.top;
        return t ? { value: t.value, over: t.over, name: t.sure ? t.name : null } : null;
      },
    },
  },
  watchText: {
    avg: (f) => {
      const a = f.games.slice(-LAST);
      return a.length < LAST ? null : `${f.first} has averaged ${avg1(a.reduce((s, g) => s + g.rec, 0) / a.length)} catches over his last ${LAST} games.`;
    },
    median: (f) => {
      const m = recFacts(f)?.mf.median ?? null;
      return m === null ? null : `His median this season is ${one(m)}, ${m > f.line ? 'above' : 'below'} the ${f.line} line.`;
    },
    allowS: withRec((f, r) => (r.mf.allow ? `${f.opp} allows the ${rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense')} RB catches this season (${avg1(r.mf.allow.perGame)} a game).` : null)),
    allowR: withRec((f, r) => (r.c1 ? `Over its last ${r.c1.games} games, ${f.opp} allows ${avg1(r.c1.perGame)} RB catches a game (${rankWords(r.c1.rank, r.c1.n, 'defense')}).` : null)),
    catchA: withRec((f, r) => (r.mf.eff ? `RBs catch ${pct(r.mf.eff.rate)} of their targets against ${f.opp} (${rankWords(r.mf.eff.rank, r.mf.eff.n, 'defense')}).` : null)),
    implied: withRec((f, r) =>
      r.mf.implied && r.mf.implied.ppg !== null
        ? `${f.team} is expected to score ${avg1(r.mf.implied.points)}, ${r.mf.implied.points > r.mf.implied.ppg ? 'above' : 'below'} its ${avg1(r.mf.implied.ppg)} average.`
        : null,
    ),
    share: withRec((f, r) =>
      r.mf.share && r.mf.share.recent !== null ? `His share of ${f.team} targets went from ${pct(r.mf.share.season)} to ${pct(r.mf.share.recent)} the last ${RECENT} games.` : null,
    ),
    snaps: withRec((_f, r) => (r.mf.snaps && r.mf.snaps.recent !== null ? `His snaps went from ${pct(r.mf.snaps.season)} to ${pct(r.mf.snaps.recent)} the last ${RECENT} games.` : null)),
  },
  info: (f) => {
    const r = recFacts(f);
    const overNeeds = Math.floor(f.line) + 1;
    const underNeeds = Math.ceil(f.line) - 1;
    const window = r?.c1?.games ?? RB_CFG.backfieldWindow;
    return {
      avg: { title: `Receptions, last ${LAST}`, text: `His average catches over his last ${LAST} games. The line is ${f.line}: the over needs ${overNeeds} or more, the under ${underNeeds} or fewer.` },
      median: { title: 'Median', text: 'The middle number of his games this season: half above, half below. One big game moves it less than an average.' },
      tgt: { title: 'Targets per game', text: 'Passes thrown his way each game. Receptions come from targets.' },
      share: { title: 'Share of team targets', text: `Of all passes ${f.team} throws, the percent aimed at him. Season vs his last ${RECENT} shows if his role is growing.` },
      snaps: { title: 'Snap share', text: `Percent of ${f.team} offensive plays he is on the field for. A jump usually means a bigger role.` },
      back: { title: 'RB target share', text: `Of the passes ${f.team} throws to running backs, the percent that go to him: his slice of the RB pie.` },
      allowS: { title: 'RB catches allowed, season', text: `Catches ${f.opp} gives up to all running backs per game this season, ranked against the other defenses.` },
      allowR: {
        title: `RB catches allowed, last ${window}`,
        text: `Same number, only ${f.opp}’s last ${window} games. Lower than the season means ${f.opp} has gotten tougher on RBs lately; higher means easier.`,
      },
      catchA: { title: 'Catch rate allowed to RBs', text: `When a pass goes to a running back against ${f.opp}, the percent that get caught.` },
      implied: {
        title: 'Implied points',
        text: `Points the pregame line expects ${f.team} to score (from the spread and total), next to what ${f.team} averages. More points expected usually means more plays.`,
      },
      pass: { title: 'Pass rate', text: `Percent of ${f.team} plays that are passes. A pass-heavy team gives backs more chances to catch.` },
      catchR: { title: 'Catch rate · drops', text: 'Percent of his targets he catches, and catchable balls he dropped.' },
    };
  },
};

/** Every RB market this group builds. Part B (B-rb) appends its configs here. */
export const RB_CONFIGS: readonly MarketConfig[] = [REC_RB];
