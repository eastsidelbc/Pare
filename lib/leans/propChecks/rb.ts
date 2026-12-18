/**
 * RB prop checks (Round 04 registry, group "rb"). RB receptions = the Round 03 template, moved here
 * from the old single-file `lib/leans/propChecks.ts` with the same rows, signals and words; Round 04
 * adds the shared look (season on line 1, a 4th preview line, badges, bars, Market card).
 *
 * Part B (B-rb) adds: RB rush yds · rush attempts · rush + rec yds · rec yds · anytime TD
 * (DECIDED blocks in docs/plans/leans/PROP_PROPOSALS.md). Only edit this file + its tests / fixtures.
 */

import { rankAll } from '@/lib/ranking';
import { shortPlayerName } from '@/lib/playerName';
import { LEAN_CONFIG } from '../config';
import { RB_FROZEN } from '../research/rbFrozen';
import { backfieldShareFact, defVsBackfieldFact, RB_CFG, type RankFact, type ShareFact } from '../research/rbSignals';
import { cellValue, type LineStat, type MatchupFacts, type PropContext } from '../propSignals';
import type { AllowWeek, RoleCell } from '../tables';
import type { PlayerGame, PropPosition, PropSide } from '../types';
import {
  allowed,
  avg1,
  avgLine,
  avgWindow,
  cellOf,
  countLine,
  DEF_WINDOW,
  defFact,
  gameScript,
  hitCount,
  LAST,
  leagueAvg,
  medianOf,
  num,
  numTrend,
  one,
  pct,
  pctTrend,
  per,
  rankWords,
  rateTrend,
  RECENT,
  receiverBars,
  redZoneTdPct,
  resultText,
  shareTrend,
  tdsAllowed,
  teamWeeks,
  topOfRoles,
  valuesOf,
  whole,
  type AllowKey,
  type Chart,
  type ChartBar,
  type DefQuery,
  type DefWeekCtx,
  type GameScript,
  type HisWeekCtx,
  type MarketConfig,
  type PropFacts,
  type RowOut,
  type RowSpec,
  type TopWeek,
  type WatchStrength,
  type WeekCol,
  type WhoCell,
  SCORING_RULE_TEXT,
  TYPICAL_RULE_TEXT,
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
  idea: 'typical', dir: { by: 'typical' },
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
        { key: 'median', kind: 'claim', idea: 'typical', dir: { by: 'typical' }, build: withRec((_f, r) => (r.mf.median === null ? null : { label: 'Median this season', value: one(r.mf.median) })) },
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
    { key: 'avg', kind: 'claim', idea: 'typical', dir: { by: 'typical' }, build: (f) => avgLine(f, 'rec') },
    {
      key: 'allowS',
      kind: 'claim',
      // Season + last 6 agree → that way; disagree → ⚠ mixed (A5).
      dir: { by: 'windows' },
      build: withRec((f, r) => {
        if (!r.mf.allow) return null;
        const recent = r.c1 ? ` · **${avg1(r.c1.perGame)}** last ${r.c1.games}` : '';
        return { label: `${f.opp} allows **${avg1(r.mf.allow.perGame)}** RB rec / game, ${rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense')}${recent}`, windows: { season: rankOf(r.mf.allow), recent: rankOf(r.c1) } };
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
      avg: { title: `Receptions, last ${LAST}`, text: `His average catches over his last ${LAST} games. The line is ${f.line}: the over needs ${overNeeds} or more, the under ${underNeeds} or fewer. ${TYPICAL_RULE_TEXT}` },
      median: { title: 'Median', text: `The middle number of his games this season: half above, half below. One big game moves it less than an average. ${TYPICAL_RULE_TEXT}` },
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

// ═══ Round 04 Part B (B-rb): rush yds · rush attempts · rush + rec yds · rec yds · anytime TD ═══
//
// DECIDED blocks: docs/plans/leans/PROP_PROPOSALS.md ("RB rushing", "RB combo + other"). No RB1 /
// RB2 split in any check: matchup rows read ALL RBs combined, his part is a share. Role cells are
// only used to name the lead back / who scored in the defense's week view.

// ── shared RB helpers ───────────────────────────────────────────────────

const attOf = (g: PlayerGame) => g.att ?? 0;
const tgtOf = (g: PlayerGame) => g.tgt ?? 0;
/** Touches = carries + catches (the "Touches" counts; shares use carries + targets, as v2 does). */
const touchesOf = (g: PlayerGame) => attOf(g) + g.rec;
const sumOf = <T>(xs: readonly T[], v: (x: T) => number) => xs.reduce((s, x) => s + v(x), 0);

/** v2 facts for one RB stat + Round 02's all-RB numbers (C1 last 6, C2 backfield share), memoized per prop. */
interface RbFacts {
  ctx: PropContext;
  mf: MatchupFacts;
  /** Tonight's defense vs all RBs, last 6 (rank among defenses). */
  c1: RankFact | null;
  /** His share of his team's RB volume (carries / targets / carries + targets), season → last 3. */
  c2: ShareFact | null;
}

const rbMemo = new WeakMap<PropFacts, Map<LineStat, RbFacts | null>>();

/** Rush attempts + anytime TD borrow rush yds' v2 facts (carry share, YPC allowed, pass rate). */
function rbFacts(f: PropFacts, stat: LineStat): RbFacts | null {
  let byStat = rbMemo.get(f);
  if (!byStat) {
    byStat = new Map();
    rbMemo.set(f, byStat);
  }
  if (byStat.has(stat)) return byStat.get(stat) ?? null;
  const v = f.v2(stat);
  const out = v ? { ctx: v.ctx, mf: v.mf, c1: defVsBackfieldFact(v.ctx), c2: backfieldShareFact(v.ctx) } : null;
  byStat.set(stat, out);
  return out;
}

const withRb =
  <T>(stat: LineStat, build: (f: PropFacts, r: RbFacts) => T | null) =>
  (f: PropFacts): T | null => {
    const r = rbFacts(f, stat);
    return r ? build(f, r) : null;
  };

/** His team's opponent that week (final-score log). */
const oppOfTeam = (f: PropFacts, team: string, week: number): string | null => f.bundle.teamLog.find((t) => t.team === team && t.week === week)?.opp ?? null;

/** What his team did at one position that week: the allowance row of the defense it faced. */
function teamPosRow(f: PropFacts, position: PropPosition, week: number, team: string = f.team): AllowWeek | null {
  const opp = oppOfTeam(f, team, week);
  if (!opp) return null;
  return (f.tables.allowWeeks[opp]?.[position] ?? []).find((w) => w.week === week && w.team === team) ?? null;
}

/** Share of his team's carries that went to its QBs (season, weeks before the prop). */
function qbCarryShare(f: PropFacts): number | null {
  let qb = 0;
  let team = 0;
  for (const { week, v } of teamWeeks(f)) {
    const row = teamPosRow(f, 'QB', week);
    if (!row) continue;
    qb += row.rushAtt;
    team += v.rushAtt;
  }
  return per(qb, team);
}

/** His team's carries / game (season → last 4) and its rank among every team (#1 = the most). */
function teamCarries(f: PropFacts): { perGame: number; recent: number | null; rank: number; n: number } | null {
  const vals: Array<readonly [string, number]> = [];
  for (const team of Object.keys(f.tables.teamWeek)) {
    const ws = teamWeeks(f, team);
    if (ws.length < LEAN_CONFIG.propV2.minTeamGames) continue;
    vals.push([team, sumOf(ws, (w) => w.v.rushAtt) / ws.length]);
  }
  const mine = vals.find(([t]) => t === f.team);
  const r = rankAll(vals, true).get(f.team);
  if (!mine || !r) return null;
  const last = teamWeeks(f).slice(-LAST);
  return { perGame: mine[1], recent: last.length >= LAST ? sumOf(last, (w) => w.v.rushAtt) / last.length : null, rank: r.rank, n: vals.length };
}

/** His team's red-zone trips / game: the red-zone trips its opponents' box scores allowed. */
function teamRedZoneTrips(f: PropFacts): number | null {
  const trips = teamWeeks(f).flatMap(({ week }) => {
    const opp = oppOfTeam(f, f.team, week);
    const g = opp ? f.bundle.defenseLog.find((d) => d.team === opp && d.week === week) : undefined;
    return g ? [g.red_zone_att] : [];
  });
  return trips.length > 0 ? sumOf(trips, (t) => t) / trips.length : null;
}

/** His team's points / game before the week. */
function teamPoints(f: PropFacts): number | null {
  const games = f.bundle.teamLog.filter((t) => t.team === f.team && t.week < f.week);
  return games.length > 0 ? sumOf(games, (g) => g.points) / games.length : null;
}

/** Team rush rate (1 − pass rate) and its rank (#1 = the most run-heavy). */
function rushRate(mf: MatchupFacts): { rate: number; words: string } | null {
  const p = mf.passRate;
  return p ? { rate: 1 - p.rate, words: rankWords(p.n + 1 - p.rank, p.n, 'most') } : null;
}

/** All RBs' allowance per game (season, or the last `last` games) — a `DefQuery`. */
const rbQuery = (num: (w: AllowWeek | undefined) => number, last?: number): DefQuery => ({ positions: 'RB', num: (r) => num(r.RB), last });
const rbKey = (k: AllowKey) => (w: AllowWeek | undefined) => allowed(w, k);

/**
 * "Split" chart: his team's last 3 games, each RB's share of `vol` (carries, or carries +
 * targets) + every other RB, its QBs and everyone else. His bar is gold. Named backs = the RBs in
 * the bundle; the RB / QB totals come from the allowance rows (every player of the position).
 */
function backfieldSplit(f: PropFacts, key: string, what: string, vol: (v: { att: number; tgt: number }) => number): Chart | null {
  const weeks = teamWeeks(f).slice(-RECENT);
  if (weeks.length === 0) return null;
  const named = new Map<string, { name: string; value: number; mine: boolean }>();
  let team = 0;
  let rb = 0;
  let qb = 0;
  for (const { week, v } of weeks) {
    team += vol({ att: v.rushAtt, tgt: v.tgt });
    const rbRow = teamPosRow(f, 'RB', week);
    const qbRow = teamPosRow(f, 'QB', week);
    if (rbRow) rb += vol({ att: rbRow.rushAtt, tgt: rbRow.tgt });
    if (qbRow) qb += vol({ att: qbRow.rushAtt, tgt: qbRow.tgt });
    for (const p of f.bundle.players) {
      if (p.position !== 'RB') continue;
      const g = p.games.find((x) => x.week === week && (x.team ?? p.team) === f.team);
      if (!g) continue;
      const cur = named.get(p.id) ?? { name: p.name, value: 0, mine: p.id === f.prop.playerId };
      cur.value += vol({ att: attOf(g), tgt: tgtOf(g) });
      named.set(p.id, cur);
    }
  }
  if (team <= 0) return null;
  const backs = [...named.values()].filter((x) => x.value > 0 || x.mine);
  const share = (v: number): ChartBar['value'] => v / team;
  const bars: ChartBar[] = backs.map((x) => ({ label: shortPlayerName(x.name), value: share(x.value), display: pct(share(x.value)), mine: x.mine }));
  const namedSum = sumOf(backs, (x) => x.value);
  const otherRb = rb - namedSum;
  if (otherRb > 0) bars.push({ label: 'Other RBs', value: share(otherRb), display: pct(share(otherRb)) });
  if (qb > 0) bars.push({ label: 'QBs', value: share(qb), display: pct(share(qb)) });
  const rest = team - Math.max(rb, namedSum) - qb;
  if (rest > 0) bars.push({ label: 'Others', value: share(rest), display: pct(share(rest)) });
  bars.sort((a, b) => b.value - a.value);
  return { key, title: `${f.team} backfield · share of ${what}, last ${weeks.length}`, bars, note: `${f.team}’s last ${weeks.length} games, every player who ${what === 'carries' ? 'ran it' : 'ran it or was thrown to'}.` };
}

/** The defense's lead back each of its last 6 games (most of `pick`), showing `shown` vs tonight's line. */
function leadBackCell(c: DefWeekCtx, pick: (x: RoleCell) => number, shown: (x: RoleCell) => number, total: (w: AllowWeek) => number): WhoCell {
  const t = topOfRoles(c.f, ['RB1', 'RB2'], 'RB', pick, shown, total, DEF_WINDOW).find((w: TopWeek) => w.week === c.week)?.top;
  return t ? { value: t.value, over: t.over, name: t.sure ? t.name : null } : null;
}

/** "Result" week column: his team's final score that week. */
const RESULT_COL: WeekCol<HisWeekCtx> = { label: 'Result', cell: ({ g, f }) => resultText(f.bundle.teamLog, g.team ?? f.team, g.week) ?? '—' };
const shareCell = (own: number, team: number | undefined) => (team && team > 0 ? pct(own / team) : '—');

/** Game script words: favored → leads → more runs; getting points → chasing → fewer runs. */
function scriptLine(f: PropFacts, gs: GameScript, tail: { fav: string; dog: string }): string {
  const pts = `implied **${avg1(gs.implied)}**`;
  if (gs.teamLine < 0) return `${f.team} favored by **${one(-gs.teamLine)}**, ${pts} → ${tail.fav}`;
  if (gs.teamLine > 0) return `${f.team} getting **${one(gs.teamLine)}**, ${pts} → ${tail.dog}`;
  return `${f.team} pick’em, ${pts}`;
}
const scriptValue = (gs: GameScript, words: { fav: string; dog: string }) => (gs.teamLine < 0 ? words.fav : gs.teamLine > 0 ? words.dog : 'even');
const RUN_WORDS = { fav: 'leads → runs', dog: 'chasing → throws' } as const;

/** Defense fact text: "112 · 9th-most" with a number format. */
const defWords = (d: { perGame: number; rank: number; n: number }, fmt: (n: number) => string = avg1) => `${fmt(d.perGame)} · ${rankWords(d.rank, d.n, 'defense')}`;
const rankOf = (d: { rank: number; n: number } | null | undefined) => (d ? { rank: d.rank, n: d.n } : null);

/** Season hit % vs the line in words: "8 of 12 under" / "7 of 12 over". */
function seasonHitRow(f: PropFacts): RowOut | null {
  const h = hitCount(f);
  if (h.games === 0) return null;
  const value = h.over * 2 > h.games ? `${h.over} of ${h.games} over` : `${h.games - h.over} of ${h.games} under`;
  return { label: 'Season hit % vs line', value };
}

const lineInfo = (f: PropFacts, what: string) => {
  const over = Math.floor(f.line) + 1;
  const under = Math.ceil(f.line) - 1;
  return `The line is ${f.line}: the over needs ${over} or more ${what}, the under ${under} or fewer.`;
};

// ── RB rush yds (lean) ──────────────────────────────────────────────────

const RUSH: LineStat = 'rush_yd';

export const RUSH_RB: MarketConfig = {
  stat: 'rush_yd',
  position: 'RB',
  title: 'RB rush yds checks',
  leanMode: 'lean',
  watchStrength: frozenStrength('rush_yd:RB'),
  preview: [
    { key: 'avg', kind: 'claim', idea: 'typical', dir: { by: 'typical' }, build: (f) => avgLine(f, 'rush yds', whole) },
    {
      key: 'allow',
      kind: 'claim',
      // Season + last 6 agree → that way; disagree → ⚠ mixed (A5; was "split → no badge").
      dir: { by: 'windows' },
      build: withRb(RUSH, (f, r) => {
        if (!r.mf.allow) return null;
        const recent = r.c1 ? ` · **${whole(r.c1.perGame)}** last ${r.c1.games}` : '';
        return {
          label: `${f.opp} allows **${whole(r.mf.allow.perGame)}** RB rush yds / game, ${rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense')}${recent}`,
          windows: { season: rankOf(r.mf.allow), recent: rankOf(r.c1) },
        };
      }),
    },
    {
      key: 'script',
      kind: 'claim',
      dir: { by: 'signal', signal: 'spreadScript' },
      build: (f) => {
        const gs = gameScript(f);
        return gs ? { label: scriptLine(f, gs, { fav: 'leading teams run more', dog: 'trailing teams run less' }) } : null;
      },
    },
    {
      key: 'car',
      kind: 'claim',
      dir: { by: 'trend' },
      build: (f) => {
        const a = avgWindow(f, attOf);
        return a.recent === null ? null : { label: `Carries **${numTrend(a.season, a.recent)}** / game, last ${LAST}`, from: a.season, to: a.recent };
      },
    },
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        {
          key: 'avg',
          kind: 'claim',
          idea: 'typical', dir: { by: 'typical' },
          build: (f) => {
            const a = avgWindow(f);
            return a.recent === null ? null : { label: `Rush yds, last ${LAST} avg`, value: whole(a.recent) };
          },
        },
        { key: 'median', kind: 'claim', idea: 'typical', dir: { by: 'typical' }, build: withRb(RUSH, (_f, r) => (r.mf.median === null ? null : { label: 'Median this season', value: whole(r.mf.median) })) },
        {
          key: 'car',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const a = avgWindow(f, attOf);
            return a.recent === null ? null : { label: `Carries / game, season → last ${LAST}`, value: numTrend(a.season, a.recent), from: a.season, to: a.recent };
          },
        },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        {
          key: 'allowS',
          kind: 'claim',
          idea: 'defAllow',
          dir: { by: 'signal', signal: 'oppAllow' },
          build: withRb(RUSH, (f, r) => (r.mf.allow ? { label: `${f.opp} RB rush yds allowed, season`, value: defWords(r.mf.allow, whole) } : null)),
        },
        {
          key: 'allowR',
          kind: 'claim',
          idea: 'defAllow',
          dir: { by: 'signal', signal: 'defVsBackfield' },
          build: withRb(RUSH, (f, r) => (r.c1 ? { label: `${f.opp} RB rush yds allowed, last ${r.c1.games}`, value: defWords(r.c1, whole) } : null)),
        },
        {
          key: 'ypc',
          kind: 'claim',
          dir: { by: 'signal', signal: 'oppEff' },
          build: withRb(RUSH, (f, r) => (r.mf.eff ? { label: `${f.opp} yds per carry allowed to RBs`, value: `${avg1(r.mf.eff.rate)} · ${rankWords(r.mf.eff.rank, r.mf.eff.n, 'defense')}` } : null)),
        },
        {
          key: 'script',
          kind: 'claim',
          dir: { by: 'signal', signal: 'spreadScript' },
          build: (f) => {
            const gs = gameScript(f);
            return gs ? { label: `Game script: ${gs.spreadText}, implied ${avg1(gs.implied)}`, value: scriptValue(gs, RUN_WORDS) } : null;
          },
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
          build: withRb(RUSH, (f, r) => (r.mf.share && r.mf.share.recent !== null ? { label: `Share of ${f.team} carries, season → last ${RECENT}`, value: pctTrend(r.mf.share.season, r.mf.share.recent) } : null)),
        },
        { key: 'back', kind: 'fact', build: withRb(RUSH, (f, r) => (r.c2 ? { label: `Share of ${f.team} RB carries, season → last ${RECENT}`, value: pctTrend(r.c2.season, r.c2.recent) } : null)) },
      ],
    },
  ],
  more: [
    { key: 'rushRate', kind: 'fact', build: withRb(RUSH, (f, r) => { const rr = rushRate(r.mf); return rr ? { label: `${f.team} rush rate`, value: `${pct(rr.rate)} · ${rr.words}` } : null; }) },
    {
      key: 'ypcHim',
      kind: 'fact',
      build: (f) => {
        const t = rateTrend(f, (g) => g.rush_yd, attOf, LAST);
        return t && t.recent !== null ? { label: `His yds per carry, season → last ${LAST}`, value: numTrend(t.season, t.recent) } : null;
      },
    },
    { key: 'yac', kind: 'fact', build: (f) => { const y = per(sumOf(f.games, (g) => g.rushYac ?? 0), sumOf(f.games, attOf)); return y === null ? null : { label: 'Yds after contact / carry', value: avg1(y) }; } },
    { key: 'btkl', kind: 'fact', build: (f) => ({ label: 'Broken tackles / game', value: avg1(sumOf(f.games, (g) => g.btkl ?? 0) / f.games.length) }) },
    { key: 'fd', kind: 'fact', build: (f) => ({ label: 'Rushing 1st downs / game', value: avg1(sumOf(f.games, (g) => g.rushFd ?? 0) / f.games.length) }) },
    { key: 'qbShare', kind: 'fact', build: (f) => { const q = qbCarryShare(f); return q === null ? null : { label: `QB share of ${f.team} carries`, value: pct(q) }; } },
  ],
  charts: [
    {
      key: 'oppRb',
      build: (f) => {
        const r = rbFacts(f, RUSH);
        if (!r) return null;
        const bars: ChartBar[] = [];
        if (r.mf.allow) bars.push({ label: 'Season', value: r.mf.allow.perGame, display: whole(r.mf.allow.perGame), rank: rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense'), rowKey: 'allowS' });
        if (r.c1) bars.push({ label: `Last ${r.c1.games}`, value: r.c1.perGame, display: whole(r.c1.perGame), rank: rankWords(r.c1.rank, r.c1.n, 'defense'), rowKey: 'allowR' });
        const n = r.mf.allow?.n ?? r.c1?.n ?? null;
        return {
          key: 'oppRb',
          title: `${f.opp} vs all RBs · rush yds / game`,
          bars,
          tick: leagueAvg(f, rbQuery(rbKey('rushYd'))),
          note: `Line is ${f.prop.line} for ${f.first} alone.${n === null ? '' : ` Ranks are out of ${n} defenses.`}`,
        };
      },
    },
    { key: 'split', build: (f) => backfieldSplit(f, 'split', 'carries', (v) => v.att) },
  ],
  weeks: {
    his: [
      { label: 'Car', cell: ({ g }) => String(attOf(g)) },
      { label: 'YPC', cell: ({ g }) => (attOf(g) > 0 ? avg1(g.rush_yd / attOf(g)) : '—') },
      { label: 'Car share', cell: ({ g, tw }) => shareCell(attOf(g), tw?.rushAtt) },
      RESULT_COL,
    ],
    def: {
      allowedLabel: 'RB car',
      allowed: (c) => num(allowed(c.rows.RB, 'rushAtt')),
      extra: [{ label: 'RB yds', cell: (c) => num(allowed(c.rows.RB, 'rushYd')) }],
      whoLabel: 'Lead back',
      who: (c) => leadBackCell(c, (x) => cellOf(x, 'att'), (x) => x.rushYd, (w) => w.rushAtt),
    },
  },
  watchText: {
    avg: (f) => {
      const a = avgWindow(f);
      return a.recent === null ? null : `${f.first} has averaged ${whole(a.recent)} rush yds over his last ${LAST} games.`;
    },
    median: withRb(RUSH, (f, r) => (r.mf.median === null ? null : `His median this season is ${whole(r.mf.median)}, ${r.mf.median > f.line ? 'above' : 'below'} the ${f.line} line.`)),
    car: (f) => {
      const a = avgWindow(f, attOf);
      return a.recent === null ? null : `His carries went from ${avg1(a.season)} to ${avg1(a.recent)} a game the last ${LAST} games.`;
    },
    allowS: withRb(RUSH, (f, r) => (r.mf.allow ? `${f.opp} allows the ${rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense')} RB rush yds this season (${whole(r.mf.allow.perGame)} a game).` : null)),
    allowR: withRb(RUSH, (f, r) => (r.c1 ? `Over its last ${r.c1.games} games, ${f.opp} allows ${whole(r.c1.perGame)} RB rush yds a game (${rankWords(r.c1.rank, r.c1.n, 'defense')}).` : null)),
    ypc: withRb(RUSH, (f, r) => (r.mf.eff ? `RBs gain ${avg1(r.mf.eff.rate)} yds a carry against ${f.opp} (${rankWords(r.mf.eff.rank, r.mf.eff.n, 'defense')}): the volume has to carry him.` : null)),
    script: (f) => {
      const gs = gameScript(f);
      return gs ? (gs.teamLine > 0 ? `${f.team} is getting ${one(gs.teamLine)} points: a team that trails runs less.` : `${f.team} is favored by ${one(-gs.teamLine)}: if it leads, it runs more.`) : null;
    },
    share: withRb(RUSH, (f, r) =>
      r.mf.share && r.mf.share.recent !== null ? `His share of ${f.team} carries went from ${pct(r.mf.share.season)} to ${pct(r.mf.share.recent)} the last ${RECENT} games.` : null,
    ),
  },
  info: (f) => ({
    avg: { title: `Rush yds, last ${LAST}`, text: `His average rushing yards over his last ${LAST} games. ${lineInfo(f, 'yards')} ${TYPICAL_RULE_TEXT}` },
    median: { title: 'Median', text: `The middle number of his games this season: half above, half below. One long run moves it less than an average. ${TYPICAL_RULE_TEXT}` },
    car: { title: 'Carries per game', text: `Times he ran the ball each game, season vs his last ${LAST}. Yards follow carries.` },
    allowS: { title: 'RB rush yds allowed, season', text: `Rushing yards ${f.opp} gives up to all running backs combined per game this season, ranked against the other defenses. A committee backfield still counts.` },
    allowR: { title: `RB rush yds allowed, last ${DEF_WINDOW}`, text: `Same number, only ${f.opp}’s last ${DEF_WINDOW} games: how the run defense looks lately.` },
    ypc: { title: 'Yds per carry allowed to RBs', text: `How far each running back carry goes against ${f.opp}, on average.` },
    script: {
      title: 'Game script',
      text: `The pregame spread and the points it implies for ${f.team}. Teams that lead run to burn the clock; teams that trail throw. The opposite of receptions.`,
    },
    share: { title: 'Share of team carries', text: `Of all ${f.team} carries (QB runs included), the percent that are his. Season vs his last ${RECENT} shows if his role is growing.` },
    back: { title: 'Share of RB carries', text: `Of the carries ${f.team} gives its running backs (QB runs left out), the percent that are his: his slice of the backfield.` },
    rushRate: { title: 'Rush rate', text: `Percent of ${f.team} plays that are runs.` },
    ypcHim: { title: 'His yds per carry', text: `His rushing yards per carry, season vs his last ${LAST}.` },
    yac: { title: 'Yds after contact', text: 'Rushing yards he gains after the first hit, per carry.' },
    btkl: { title: 'Broken tackles', text: 'Tackles he broke per game (rushing + receiving).' },
    fd: { title: 'Rushing 1st downs', text: 'Carries that moved the chains, per game.' },
    qbShare: { title: 'QB share of carries', text: `Percent of ${f.team} carries its quarterbacks take. A running QB eats carries.` },
  }),
};

// ── RB rush attempts ("Data only") ──────────────────────────────────────

/** All RBs' carries vs tonight's defense: season + last 6, ranked. */
const carriesQ = rbQuery(rbKey('rushAtt'));
const carriesQLast = rbQuery(rbKey('rushAtt'), DEF_WINDOW);

export const CARRIES_RB: MarketConfig = {
  stat: 'rush_att',
  position: 'RB',
  title: 'RB rush attempts checks',
  leanMode: 'data',
  dataNote: 'Not tested yet: sandbox test planned.',
  preview: [
    { key: 'avg', kind: 'claim', dir: { by: 'typical' }, build: (f) => avgLine(f, 'carries') },
    {
      key: 'allow',
      kind: 'claim',
      dir: { by: 'windows' },
      build: (f) => {
        const s = defFact(f, carriesQ);
        if (!s) return null;
        const r = defFact(f, carriesQLast);
        const recent = r ? ` · **${avg1(r.perGame)}** last ${r.games}` : '';
        return {
          label: `Teams run **${avg1(s.perGame)}** RB carries / game vs ${f.opp}, ${rankWords(s.rank, s.n, 'defense', s.tied)}${recent}`,
          windows: { season: rankOf(s), recent: rankOf(r) },
        };
      },
    },
    {
      key: 'share',
      kind: 'claim',
      dir: { by: 'trend' },
      build: withRb(RUSH, (_f, r) => (r.mf.share && r.mf.share.recent !== null ? { label: `Carry share **${pctTrend(r.mf.share.season, r.mf.share.recent)}**, last ${RECENT}`, from: r.mf.share.season, to: r.mf.share.recent } : null)),
    },
    {
      key: 'team',
      kind: 'fact',
      build: (f) => {
        const t = teamCarries(f);
        return t ? { label: `${f.team} runs **${avg1(t.perGame)}** carries / game (team)` } : null;
      },
    },
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        {
          key: 'avg',
          kind: 'claim',
          idea: 'typical',
          dir: { by: 'typical' },
          build: (f) => {
            const a = avgWindow(f);
            return a.recent === null ? null : { label: `Carries, last ${LAST} avg`, value: avg1(a.recent), at: a.recent };
          },
        },
        {
          key: 'median',
          kind: 'claim',
          idea: 'typical',
          dir: { by: 'typical' },
          build: (f) => {
            const m = medianOf(valuesOf(f));
            return m === null ? null : { label: 'Median carries this season', value: one(m), at: m };
          },
        },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        {
          key: 'allowS',
          kind: 'claim',
          idea: 'defCarries',
          dir: { by: 'rank' },
          build: (f) => {
            const d = defFact(f, carriesQ);
            return d ? { label: `RB carries vs ${f.opp}, season`, value: defWords(d), rank: rankOf(d) } : null;
          },
        },
        {
          key: 'allowR',
          kind: 'claim',
          idea: 'defCarries',
          dir: { by: 'rank' },
          build: (f) => {
            const d = defFact(f, carriesQLast);
            return d ? { label: `RB carries vs ${f.opp}, last ${d.games}`, value: defWords(d), rank: rankOf(d) } : null;
          },
        },
        {
          key: 'script',
          kind: 'claim',
          dir: { by: 'sign' },
          build: (f) => {
            const gs = gameScript(f);
            return gs ? { label: `Game script: ${gs.spreadText}, implied ${avg1(gs.implied)}`, value: scriptValue(gs, RUN_WORDS), x: -gs.teamLine } : null;
          },
        },
        {
          key: 'team',
          kind: 'fact',
          build: (f) => {
            const t = teamCarries(f);
            return t ? { label: `${f.team} team carries / game`, value: `${avg1(t.perGame)} · ${rankWords(t.rank, t.n, 'most')}` } : null;
          },
        },
      ],
    },
    {
      title: 'What changed',
      rows: [
        {
          key: 'share',
          kind: 'claim',
          dir: { by: 'trend' },
          build: withRb(RUSH, (f, r) => (r.mf.share && r.mf.share.recent !== null ? { label: `Share of ${f.team} carries, season → last ${RECENT}`, value: pctTrend(r.mf.share.season, r.mf.share.recent), from: r.mf.share.season, to: r.mf.share.recent } : null)),
        },
        { key: 'back', kind: 'fact', build: withRb(RUSH, (f, r) => (r.c2 ? { label: `Share of ${f.team} RB carries, season → last ${RECENT}`, value: pctTrend(r.c2.season, r.c2.recent) } : null)) },
      ],
    },
  ],
  more: [
    { key: 'rushRate', kind: 'fact', build: withRb(RUSH, (f, r) => { const rr = rushRate(r.mf); return rr ? { label: `${f.team} rush rate`, value: `${pct(rr.rate)} · ${rr.words}` } : null; }) },
    { key: 'qbShare', kind: 'fact', build: (f) => { const q = qbCarryShare(f); return q === null ? null : { label: `QB share of ${f.team} carries`, value: pct(q) }; } },
    { key: 'ypcAllowed', kind: 'fact', build: withRb(RUSH, (f, r) => (r.mf.eff ? { label: `${f.opp} yds per carry allowed to RBs`, value: `${avg1(r.mf.eff.rate)} · ${rankWords(r.mf.eff.rank, r.mf.eff.n, 'defense')}` } : null)) },
    { key: 'ypcHim', kind: 'fact', build: (f) => { const y = per(sumOf(f.games, (g) => g.rush_yd), sumOf(f.games, attOf)); return y === null ? null : { label: 'His yds per carry', value: avg1(y) }; } },
  ],
  charts: [
    {
      key: 'oppRb',
      build: (f) => {
        const s = defFact(f, carriesQ);
        const r = defFact(f, carriesQLast);
        const bars: ChartBar[] = [];
        if (s) bars.push({ label: 'Season', value: s.perGame, display: avg1(s.perGame), rank: rankWords(s.rank, s.n, 'defense', s.tied), rowKey: 'allowS' });
        if (r) bars.push({ label: `Last ${r.games}`, value: r.perGame, display: avg1(r.perGame), rank: rankWords(r.rank, r.n, 'defense', r.tied), rowKey: 'allowR' });
        const n = s?.n ?? r?.n ?? null;
        return {
          key: 'oppRb',
          title: `${f.opp} vs all RBs · carries faced / game`,
          bars,
          tick: leagueAvg(f, carriesQ),
          note: `Line is ${f.prop.line} for ${f.first} alone.${n === null ? '' : ` Ranks are out of ${n} defenses.`}`,
        };
      },
    },
    { key: 'split', build: (f) => backfieldSplit(f, 'split', 'carries', (v) => v.att) },
  ],
  weeks: {
    his: [
      { label: 'Team car', cell: ({ tw }) => (tw ? String(tw.rushAtt) : '—') },
      { label: 'Car share', cell: ({ g, tw }) => shareCell(attOf(g), tw?.rushAtt) },
      RESULT_COL,
    ],
    def: {
      allowedLabel: 'RB car',
      allowed: (c) => num(allowed(c.rows.RB, 'rushAtt')),
      whoLabel: 'Lead back',
      who: (c) => leadBackCell(c, (x) => cellOf(x, 'att'), (x) => cellOf(x, 'att'), (w) => w.rushAtt),
    },
  },
  info: (f) => ({
    avg: { title: `Carries, last ${LAST}`, text: `How many times he ran it in his last ${LAST} games, on average. ${lineInfo(f, 'carries')} ${TYPICAL_RULE_TEXT}` },
    median: { title: 'Median carries', text: `His normal workload: half his games above, half below. ${TYPICAL_RULE_TEXT}` },
    allowS: { title: 'RB carries vs this defense', text: `Carries teams give their running backs against ${f.opp} per game. Teams that lead run more, so this partly measures game script.` },
    allowR: { title: `RB carries, last ${DEF_WINDOW}`, text: `Same number, only ${f.opp}’s last ${DEF_WINDOW} games.` },
    script: { title: 'Game script', text: `The pregame spread and the points it implies for ${f.team}. A team that leads keeps running; a team that trails throws.` },
    team: { title: 'Team carries', text: `Carries ${f.team} runs per game (every player), ranked against the other teams. His carries ≈ his share × this.` },
    share: { title: 'Share of team carries', text: `Of all ${f.team} carries (QB runs included), the percent that are his, season vs his last ${RECENT}.` },
    back: { title: 'Share of RB carries', text: `Of the carries ${f.team} gives its running backs, the percent that are his.` },
    rushRate: { title: 'Rush rate', text: `Percent of ${f.team} plays that are runs.` },
    qbShare: { title: 'QB share of carries', text: `Percent of ${f.team} carries its quarterbacks take.` },
    ypcAllowed: { title: 'Yds per carry allowed', text: `How far each RB carry goes against ${f.opp}. About distance, not volume, so it isn’t a check here.` },
    ypcHim: { title: 'His yds per carry', text: 'His rushing yards per carry this season.' },
  }),
};

// ── RB rush + rec yds (lean) ────────────────────────────────────────────

const COMBO: LineStat = 'rush_rec_yd';
const scrimmage = (w: AllowWeek | undefined) => allowed(w, 'rushYd') + allowed(w, 'recYd');

export const RUSH_REC_RB: MarketConfig = {
  stat: 'rush_rec_yd',
  position: 'RB',
  title: 'RB rush + rec yds checks',
  leanMode: 'lean',
  watchStrength: frozenStrength('rush_rec_yd:RB'),
  preview: [
    { key: 'avg', kind: 'claim', idea: 'typical', dir: { by: 'typical' }, build: (f) => avgLine(f, 'total yds', whole) },
    {
      key: 'allowS',
      kind: 'claim',
      dir: { by: 'signal', signal: 'oppAllow' },
      build: withRb(COMBO, (f, r) => (r.mf.allow ? { label: `${f.opp} allows **${whole(r.mf.allow.perGame)}** RB scrimmage yds / game, ${rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense')}` } : null)),
    },
    {
      key: 'share',
      kind: 'claim',
      dir: { by: 'signal', signal: 'usageTrend' },
      build: withRb(COMBO, (_f, r) => (r.mf.share && r.mf.share.recent !== null ? { label: `Touch share **${pctTrend(r.mf.share.season, r.mf.share.recent)}**, last ${RECENT}` } : null)),
    },
    {
      key: 'allowR',
      kind: 'claim',
      dir: { by: 'signal', signal: 'defVsBackfield' },
      build: withRb(COMBO, (f, r) => (r.c1 ? { label: `${f.opp} last ${r.c1.games}: **${whole(r.c1.perGame)}** RB scrimmage yds / game, ${rankWords(r.c1.rank, r.c1.n, 'defense')}` } : null)),
    },
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        {
          key: 'avg',
          kind: 'claim',
          idea: 'typical', dir: { by: 'typical' },
          build: (f) => {
            const a = avgWindow(f);
            return a.recent === null ? null : { label: `Total yds, last ${LAST} avg`, value: whole(a.recent) };
          },
        },
        { key: 'season', kind: 'claim', dir: { by: 'signal', signal: 'seasonHit' }, build: seasonHitRow },
        {
          key: 'touches',
          kind: 'fact',
          build: (f) => {
            const a = avgWindow(f, touchesOf);
            return a.recent === null ? null : { label: `Touches / game, season → last ${LAST}`, value: numTrend(a.season, a.recent) };
          },
        },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        {
          key: 'allowS',
          kind: 'claim',
          idea: 'defAllow',
          dir: { by: 'signal', signal: 'oppAllow' },
          build: withRb(COMBO, (f, r) => (r.mf.allow ? { label: `${f.opp} RB scrimmage yds allowed, season`, value: defWords(r.mf.allow, whole) } : null)),
        },
        {
          key: 'allowR',
          kind: 'claim',
          idea: 'defAllow',
          dir: { by: 'signal', signal: 'defVsBackfield' },
          build: withRb(COMBO, (f, r) => (r.c1 ? { label: `${f.opp} RB scrimmage yds allowed, last ${r.c1.games}`, value: defWords(r.c1, whole) } : null)),
        },
        {
          key: 'ypt',
          kind: 'claim',
          dir: { by: 'signal', signal: 'oppEff' },
          build: withRb(COMBO, (f, r) => (r.mf.eff ? { label: `${f.opp} yds per touch allowed to RBs`, value: `${avg1(r.mf.eff.rate)} · ${rankWords(r.mf.eff.rank, r.mf.eff.n, 'defense')}` } : null)),
        },
        {
          key: 'script',
          kind: 'fact',
          build: (f) => {
            const gs = gameScript(f);
            return gs ? { label: `Game script: mixed (implied ${avg1(gs.implied)})`, value: gs.spreadText } : null;
          },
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
          build: withRb(COMBO, (f, r) => (r.mf.share && r.mf.share.recent !== null ? { label: `Touch share of ${f.team}, season → last ${RECENT}`, value: pctTrend(r.mf.share.season, r.mf.share.recent) } : null)),
        },
        { key: 'back', kind: 'fact', build: withRb(COMBO, (f, r) => (r.c2 ? { label: `Share of ${f.team} RB work, season → last ${RECENT}`, value: pctTrend(r.c2.season, r.c2.recent) } : null)) },
      ],
    },
  ],
  more: [
    {
      key: 'split',
      kind: 'fact',
      build: (f) => ({ label: 'Rush · rec yds / game', value: `${avg1(sumOf(f.games, (g) => g.rush_yd) / f.games.length)} · ${avg1(sumOf(f.games, (g) => g.rec_yd) / f.games.length)}` }),
    },
    { key: 'pass', kind: 'fact', build: withRb(COMBO, (f, r) => (r.mf.passRate ? { label: `${f.team} pass rate`, value: `${pct(r.mf.passRate.rate)} · ${rankWords(r.mf.passRate.rank, r.mf.passRate.n, 'passRate')}` } : null)) },
    {
      key: 'eff',
      kind: 'fact',
      build: (f) => {
        const ypc = per(sumOf(f.games, (g) => g.rush_yd), sumOf(f.games, attOf));
        const ypr = per(sumOf(f.games, (g) => g.rec_yd), sumOf(f.games, (g) => g.rec));
        return { label: 'Yds per carry · per catch', value: `${ypc === null ? '—' : avg1(ypc)} · ${ypr === null ? '—' : avg1(ypr)}` };
      },
    },
    { key: 'btkl', kind: 'fact', build: (f) => ({ label: 'Broken tackles / game', value: avg1(sumOf(f.games, (g) => g.btkl ?? 0) / f.games.length) }) },
    { key: 'fd', kind: 'fact', build: (f) => ({ label: '1st downs / game (rush + rec)', value: avg1(sumOf(f.games, (g) => (g.rushFd ?? 0) + (g.recFd ?? 0)) / f.games.length) }) },
  ],
  charts: [
    {
      key: 'oppRb',
      build: (f) => {
        const r = rbFacts(f, COMBO);
        if (!r) return null;
        const bars: ChartBar[] = [];
        if (r.mf.allow) bars.push({ label: 'Season', value: r.mf.allow.perGame, display: whole(r.mf.allow.perGame), rank: rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense'), rowKey: 'allowS' });
        if (r.c1) bars.push({ label: `Last ${r.c1.games}`, value: r.c1.perGame, display: whole(r.c1.perGame), rank: rankWords(r.c1.rank, r.c1.n, 'defense'), rowKey: 'allowR' });
        const n = r.mf.allow?.n ?? r.c1?.n ?? null;
        return {
          key: 'oppRb',
          title: `${f.opp} vs all RBs · scrimmage yds / game`,
          bars,
          tick: leagueAvg(f, rbQuery(scrimmage)),
          note: `Line is ${f.prop.line} for ${f.first} alone.${n === null ? '' : ` Ranks are out of ${n} defenses.`}`,
        };
      },
    },
    { key: 'split', build: (f) => backfieldSplit(f, 'split', 'touches', (v) => v.att + v.tgt) },
  ],
  weeks: {
    his: [
      { label: 'Rush', cell: ({ g }) => String(g.rush_yd) },
      { label: 'Rec', cell: ({ g }) => String(g.rec_yd) },
      { label: 'Touches', cell: ({ g }) => String(touchesOf(g)) },
      { label: 'Share', cell: ({ g, tw }) => shareCell(attOf(g) + tgtOf(g), tw ? tw.rushAtt + tw.tgt : undefined) },
      RESULT_COL,
    ],
    def: {
      allowedLabel: 'RB yds',
      allowed: (c) => num(scrimmage(c.rows.RB)),
      whoLabel: 'Lead back',
      who: (c) => leadBackCell(c, (x) => cellOf(x, 'att') + x.rec, (x) => x.rushYd + x.recYd, (w) => w.rushAtt + w.rec),
    },
  },
  watchText: {
    avg: (f) => {
      const a = avgWindow(f);
      return a.recent === null ? null : `${f.first} has averaged ${whole(a.recent)} total yds over his last ${LAST} games.`;
    },
    season: (f) => {
      const h = hitCount(f);
      return h.games === 0 ? null : `He went over ${f.line} in ${h.over} of ${h.games} games this season.`;
    },
    allowS: withRb(COMBO, (f, r) => (r.mf.allow ? `${f.opp} allows the ${rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense')} RB scrimmage yds this season (${whole(r.mf.allow.perGame)} a game).` : null)),
    allowR: withRb(COMBO, (f, r) => (r.c1 ? `Over its last ${r.c1.games} games, ${f.opp} allows ${whole(r.c1.perGame)} RB scrimmage yds a game (${rankWords(r.c1.rank, r.c1.n, 'defense')}).` : null)),
    ypt: withRb(COMBO, (f, r) => (r.mf.eff ? `RBs gain ${avg1(r.mf.eff.rate)} yds a touch against ${f.opp} (${rankWords(r.mf.eff.rank, r.mf.eff.n, 'defense')}).` : null)),
    share: withRb(COMBO, (f, r) =>
      r.mf.share && r.mf.share.recent !== null ? `His touch share jumped from ${pct(r.mf.share.season)} to ${pct(r.mf.share.recent)} the last ${RECENT} games.` : null,
    ),
  },
  info: (f) => ({
    avg: { title: `Total yds, last ${LAST}`, text: `His rushing + receiving yards over his last ${LAST} games, on average. ${lineInfo(f, 'yards')} ${TYPICAL_RULE_TEXT}` },
    season: { title: 'Season hit % vs line', text: `How many of his games this season went over / under ${f.line}.` },
    touches: { title: 'Touches per game', text: 'Carries + catches each game: volume is most of this prop.' },
    allowS: { title: 'RB scrimmage yds allowed, season', text: `Rushing + receiving yards ${f.opp} gives up to all running backs combined per game, ranked against the other defenses.` },
    allowR: { title: `RB scrimmage yds allowed, last ${DEF_WINDOW}`, text: `Same number, only ${f.opp}’s last ${DEF_WINDOW} games.` },
    ypt: { title: 'Yds per touch allowed', text: `Yards backs gain per carry or target against ${f.opp}.` },
    script: { title: 'Game script (mixed)', text: 'Leading helps the rushing half, chasing helps the receiving half, so the spread points both ways here.' },
    share: { title: 'Touch share', text: `His carries + targets as a share of all ${f.team} carries + targets, season vs his last ${RECENT}. A target counts even when it isn’t caught.` },
    back: { title: 'Share of RB work', text: `Of the carries + targets ${f.team} gives its running backs, the percent that are his.` },
    split: { title: 'Rush vs rec split', text: 'Where his yards come from: on the ground vs through the air, per game this season.' },
    pass: { title: 'Pass rate', text: `Percent of ${f.team} plays that are passes.` },
    eff: { title: 'Yds per carry · per catch', text: 'His rushing yards per carry and receiving yards per catch this season.' },
    btkl: { title: 'Broken tackles', text: 'Tackles he broke per game.' },
    fd: { title: '1st downs', text: 'Carries + catches that moved the chains, per game.' },
  }),
};

// ── RB rec yds (lean; the receptions page in yards) ─────────────────────

const RECYD: LineStat = 'rec_yd';

export const REC_YD_RB: MarketConfig = {
  stat: 'rec_yd',
  position: 'RB',
  title: 'RB rec yds checks',
  leanMode: 'lean',
  watchStrength: frozenStrength('rec_yd:RB'),
  preview: [
    { key: 'avg', kind: 'claim', idea: 'typical', dir: { by: 'typical' }, build: (f) => avgLine(f, 'rec yds', whole) },
    {
      key: 'allowS',
      kind: 'claim',
      // Season + last 6 agree → that way; disagree → ⚠ mixed (A5).
      dir: { by: 'windows' },
      build: withRb(RECYD, (f, r) => {
        if (!r.mf.allow) return null;
        const recent = r.c1 ? ` · **${whole(r.c1.perGame)}** last ${r.c1.games}` : '';
        return { label: `${f.opp} allows **${whole(r.mf.allow.perGame)}** RB rec yds / game, ${rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense')}${recent}`, windows: { season: rankOf(r.mf.allow), recent: rankOf(r.c1) } };
      }),
    },
    {
      key: 'snaps',
      kind: 'claim',
      dir: { by: 'signal', signal: 'snapTrend' },
      build: withRb(RECYD, (_f, r) => (r.mf.snaps && r.mf.snaps.recent !== null ? { label: `Snaps **${pctTrend(r.mf.snaps.season, r.mf.snaps.recent)}**, last ${RECENT}` } : null)),
    },
    {
      key: 'yac',
      kind: 'fact',
      build: (f) => {
        const y = per(sumOf(f.games, (g) => g.yac ?? 0), sumOf(f.games, (g) => g.rec));
        return y === null ? null : { label: `**${avg1(y)}** yds after catch / catch` };
      },
    },
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        {
          key: 'avg',
          kind: 'claim',
          idea: 'typical', dir: { by: 'typical' },
          build: (f) => {
            const a = avgWindow(f);
            return a.recent === null ? null : { label: `Rec yds, last ${LAST} avg`, value: whole(a.recent) };
          },
        },
        { key: 'median', kind: 'claim', idea: 'typical', dir: { by: 'typical' }, build: withRb(RECYD, (_f, r) => (r.mf.median === null ? null : { label: 'Median this season', value: whole(r.mf.median) })) },
        {
          key: 'tgt',
          kind: 'fact',
          build: (f) => {
            const a = avgWindow(f, tgtOf);
            return a.recent === null ? null : { label: `Targets / game, season → last ${LAST}`, value: numTrend(a.season, a.recent) };
          },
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
          build: withRb(RECYD, (f, r) => (r.mf.allow ? { label: `${f.opp} RB rec yds allowed, season`, value: defWords(r.mf.allow, whole) } : null)),
        },
        {
          key: 'allowR',
          kind: 'claim',
          dir: { by: 'signal', signal: 'defVsBackfield' },
          build: withRb(RECYD, (f, r) => (r.c1 ? { label: `${f.opp} RB rec yds allowed, last ${r.c1.games}`, value: defWords(r.c1, whole) } : null)),
        },
        {
          key: 'ypt',
          kind: 'claim',
          dir: { by: 'signal', signal: 'oppEff' },
          build: withRb(RECYD, (f, r) => (r.mf.eff ? { label: `${f.opp} yds per target allowed to RBs`, value: `${avg1(r.mf.eff.rate)} · ${rankWords(r.mf.eff.rank, r.mf.eff.n, 'defense')}` } : null)),
        },
        {
          key: 'implied',
          kind: 'claim',
          dir: { by: 'signal', signal: 'impliedTotal' },
          build: withRb(RECYD, (f, r) =>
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
          build: withRb(RECYD, (f, r) => (r.mf.share && r.mf.share.recent !== null ? { label: `Share of ${f.team} targets, season → last ${RECENT}`, value: pctTrend(r.mf.share.season, r.mf.share.recent) } : null)),
        },
        {
          key: 'snaps',
          kind: 'claim',
          dir: { by: 'signal', signal: 'snapTrend' },
          build: withRb(RECYD, (_f, r) => (r.mf.snaps && r.mf.snaps.recent !== null ? { label: `Snaps, season → last ${RECENT}`, value: pctTrend(r.mf.snaps.season, r.mf.snaps.recent) } : null)),
        },
        { key: 'back', kind: 'fact', build: withRb(RECYD, (f, r) => (r.c2 ? { label: `Share of ${f.team} RB targets, season → last ${RECENT}`, value: pctTrend(r.c2.season, r.c2.recent) } : null)) },
      ],
    },
  ],
  more: [
    { key: 'pass', kind: 'fact', build: withRb(RECYD, (f, r) => (r.mf.passRate ? { label: `${f.team} pass rate`, value: `${pct(r.mf.passRate.rate)} · ${rankWords(r.mf.passRate.rank, r.mf.passRate.n, 'passRate')}` } : null)) },
    {
      key: 'catchR',
      kind: 'fact',
      build: (f) => {
        const t = sumOf(f.games, tgtOf);
        return t > 0 ? { label: 'Catch rate · drops', value: `${pct(sumOf(f.games, (g) => g.rec) / t)} · ${sumOf(f.games, (g) => g.drop ?? 0)}` } : null;
      },
    },
  ],
  charts: [
    {
      key: 'oppRb',
      build: (f) => {
        const r = rbFacts(f, RECYD);
        if (!r) return null;
        const bars: ChartBar[] = [];
        if (r.mf.allow) bars.push({ label: 'Season', value: r.mf.allow.perGame, display: whole(r.mf.allow.perGame), rank: rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense'), rowKey: 'allowS' });
        if (r.c1) bars.push({ label: `Last ${r.c1.games}`, value: r.c1.perGame, display: whole(r.c1.perGame), rank: rankWords(r.c1.rank, r.c1.n, 'defense'), rowKey: 'allowR' });
        const n = r.mf.allow?.n ?? r.c1?.n ?? null;
        return {
          key: 'oppRb',
          title: `${f.opp} vs all RBs · rec yds / game`,
          bars,
          tick: leagueAvg(f, rbQuery(rbKey('recYd'))),
          note: `Line is ${f.prop.line} for ${f.first} alone.${n === null ? '' : ` Ranks are out of ${n} defenses.`}`,
        };
      },
    },
    {
      key: 'receivers',
      build: (f) => {
        const r = rbFacts(f, RECYD);
        if (!r) return null;
        const bars = receiverBars(f, (c) => cellValue(c, 'rec_yd'), { group: r.c1 ? { label: 'RBs (all)', value: r.c1.perGame } : null }).map((b) => ({ ...b, display: whole(b.value) }));
        return {
          key: 'receivers',
          title: `${f.opp} vs each receiver · rec yds / game, last ${RB_CFG.backfieldWindow}`,
          bars,
          note: `WR / TE bars = one player in that role. RBs = all backs combined (${f.first}’s group).`,
        };
      },
    },
  ],
  weeks: {
    his: [
      { label: 'Rec', cell: ({ g }) => String(g.rec) },
      { label: 'Tgt', cell: ({ g }) => String(tgtOf(g)) },
      { label: 'Snap', cell: ({ g }) => (typeof g.snp === 'number' && typeof g.tmSnp === 'number' && g.tmSnp > 0 ? pct(g.snp / g.tmSnp) : '—') },
    ],
    def: {
      allowedLabel: 'RB rec yds',
      allowed: (c) => num(allowed(c.rows.RB, 'recYd')),
      whoLabel: 'Top RB that game',
      // Top RB = the most catches (Round 03's rule), his rec yds vs tonight's line.
      who: (c) => leadBackCell(c, (x) => x.rec, (x) => x.recYd, (w) => w.rec),
    },
  },
  watchText: {
    avg: (f) => {
      const a = avgWindow(f);
      return a.recent === null ? null : `${f.first} has averaged ${whole(a.recent)} rec yds over his last ${LAST} games.`;
    },
    median: withRb(RECYD, (f, r) => (r.mf.median === null ? null : `His median this season is ${whole(r.mf.median)}, ${r.mf.median > f.line ? 'above' : 'below'} the ${f.line} line.`)),
    allowS: withRb(RECYD, (f, r) => (r.mf.allow ? `${f.opp} allows the ${rankWords(r.mf.allow.rank, r.mf.allow.n, 'defense')} RB rec yds this season (${whole(r.mf.allow.perGame)} a game).` : null)),
    allowR: withRb(RECYD, (f, r) => (r.c1 ? `Over its last ${r.c1.games} games, ${f.opp} allows ${whole(r.c1.perGame)} RB rec yds a game (${rankWords(r.c1.rank, r.c1.n, 'defense')}).` : null)),
    ypt: withRb(RECYD, (f, r) => (r.mf.eff ? `Each RB target gains ${avg1(r.mf.eff.rate)} yds against ${f.opp} (${rankWords(r.mf.eff.rank, r.mf.eff.n, 'defense')}).` : null)),
    implied: withRb(RECYD, (f, r) =>
      r.mf.implied && r.mf.implied.ppg !== null
        ? `${f.team} is expected to score ${avg1(r.mf.implied.points)}, ${r.mf.implied.points > r.mf.implied.ppg ? 'above' : 'below'} its ${avg1(r.mf.implied.ppg)} average.`
        : null,
    ),
    share: withRb(RECYD, (f, r) =>
      r.mf.share && r.mf.share.recent !== null ? `His share of ${f.team} targets went from ${pct(r.mf.share.season)} to ${pct(r.mf.share.recent)} the last ${RECENT} games.` : null,
    ),
    snaps: withRb(RECYD, (_f, r) => (r.mf.snaps && r.mf.snaps.recent !== null ? `His snaps went from ${pct(r.mf.snaps.season)} to ${pct(r.mf.snaps.recent)} the last ${RECENT} games.` : null)),
  },
  info: (f) => ({
    avg: { title: `Rec yds, last ${LAST}`, text: `His average receiving yards over his last ${LAST} games. ${lineInfo(f, 'yards')} ${TYPICAL_RULE_TEXT}` },
    median: { title: 'Median', text: `The middle number of his games this season: half above, half below. One long screen moves it less than an average. ${TYPICAL_RULE_TEXT}` },
    tgt: { title: 'Targets per game', text: 'Passes thrown his way each game. Receiving yards come from targets.' },
    share: { title: 'Share of team targets', text: `Of all passes ${f.team} throws, the percent aimed at him. Season vs his last ${RECENT} shows if his role is growing.` },
    snaps: { title: 'Snap share', text: `Percent of ${f.team} offensive plays he is on the field for. A jump usually means a bigger role.` },
    back: { title: 'RB target share', text: `Of the passes ${f.team} throws to running backs, the percent that go to him.` },
    allowS: { title: 'RB rec yds allowed, season', text: `Receiving yards ${f.opp} gives up to all running backs per game this season, ranked against the other defenses.` },
    allowR: { title: `RB rec yds allowed, last ${DEF_WINDOW}`, text: `Same number, only ${f.opp}’s last ${DEF_WINDOW} games.` },
    ypt: { title: 'Yds per target allowed to RBs', text: `When a pass goes to a running back against ${f.opp}, the yards it gains on average (catch or not).` },
    implied: { title: 'Implied points', text: `Points the pregame line expects ${f.team} to score (from the spread and total), next to what ${f.team} averages.` },
    yac: { title: 'Yds after catch', text: 'Most RB receiving yards come after the catch: his yards after the catch per catch this season.' },
    pass: { title: 'Pass rate', text: `Percent of ${f.team} plays that are passes.` },
    catchR: { title: 'Catch rate · drops', text: 'Percent of his targets he catches, and catchable balls he dropped.' },
  }),
};

// ── RB anytime TD ("Data only", yes / no) ───────────────────────────────

const rbTds = (w: AllowWeek | undefined) => allowed(w, 'rushTd') + allowed(w, 'recTd');
const rzTouchesOf = (g: PlayerGame) => (g.rzAtt ?? 0) + (g.rzTgt ?? 0);

/** Games with a TD over his last `n` games vs the season (x = recent rate − season rate). */
function tdGames(f: PropFacts, n: number = DEF_WINDOW): { k: number; last: number; s: number; games: number; x: number } | null {
  const vals = valuesOf(f);
  if (vals.length === 0) return null;
  const last = vals.slice(-n);
  const k = last.filter((v) => v > f.line).length;
  const s = vals.filter((v) => v > f.line).length;
  return { k, last: last.length, s, games: vals.length, x: k / last.length - s / vals.length };
}

/** Implied points vs his team's average (x = implied − average). */
function impliedRow(f: PropFacts, short: boolean): RowOut | null {
  const gs = gameScript(f);
  if (!gs) return null;
  const avg = gs.ppg === null ? '' : ` (avg ${avg1(gs.ppg)})`;
  const x = gs.ppg === null ? null : gs.implied - gs.ppg;
  return short ? { label: `${f.team} implied **${avg1(gs.implied)}** pts${avg}`, x } : { label: `${f.team} implied points${avg}`, value: avg1(gs.implied), x };
}

export const TD_RB: MarketConfig = {
  stat: 'anytime_td',
  position: 'RB',
  title: 'RB anytime TD checks',
  leanMode: 'data',
  yes: { word: 'td' },
  dataNote: 'One-way price: no over / under.',
  preview: [
    { key: 'scored', kind: 'claim', dir: { by: 'scoring' }, build: (f) => countLine(f, 'Scored in') },
    {
      key: 'defTd',
      kind: 'claim',
      dir: { by: 'windows' },
      build: (f) => {
        const s = defFact(f, tdsAllowed('RB'));
        if (!s) return null;
        const r = defFact(f, tdsAllowed('RB', DEF_WINDOW));
        const recent = r ? ` · **${avg1(r.perGame)}** last ${r.games}` : '';
        return { label: `${f.opp} allows **${avg1(s.perGame)}** RB TDs / game, ${rankWords(s.rank, s.n, 'defense', s.tied)}${recent}`, windows: { season: rankOf(s), recent: rankOf(r) } };
      },
    },
    {
      key: 'rzCar',
      kind: 'claim',
      dir: { by: 'trend' },
      build: (f) => {
        const t = shareTrend(f, (g) => g.rzAtt ?? 0, (tw) => tw.rzAtt);
        return t && t.recent !== null ? { label: `Red-zone carry share **${pctTrend(t.season, t.recent)}**, last ${RECENT}`, from: t.season, to: t.recent } : null;
      },
    },
    // Key line: goal-line (inside-10 / inside-5) carries aren't in Pare's data → the DECIDED fallback, implied points.
    { key: 'implied', kind: 'claim', dir: { by: 'sign' }, build: (f) => impliedRow(f, true) },
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        {
          key: 'tdLast',
          kind: 'claim',
          dir: { by: 'scoring' },
          build: (f) => {
            const t = tdGames(f);
            return t ? { label: `Games with a TD, last ${t.last}`, value: `${t.k} of ${t.last}`, x: t.x } : null;
          },
        },
        {
          key: 'tdSeason',
          kind: 'fact',
          build: (f) => {
            const t = tdGames(f);
            return t ? { label: 'Games with a TD, season', value: `${t.s} of ${t.games} · ${pct(t.s / t.games)}` } : null;
          },
        },
        {
          key: 'rzTouch',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const a = avgWindow(f, rzTouchesOf);
            return a.recent === null ? null : { label: `Red-zone touches / game, season → last ${LAST}`, value: numTrend(a.season, a.recent), from: a.season, to: a.recent };
          },
        },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        {
          key: 'defTdS',
          kind: 'claim',
          idea: 'defTd',
          dir: { by: 'rank' },
          build: (f) => {
            const d = defFact(f, tdsAllowed('RB'));
            return d ? { label: `${f.opp} RB TDs allowed / game, season`, value: defWords(d), rank: rankOf(d) } : null;
          },
        },
        {
          key: 'defTdR',
          kind: 'claim',
          idea: 'defTd',
          dir: { by: 'rank' },
          build: (f) => {
            const d = defFact(f, tdsAllowed('RB', DEF_WINDOW));
            return d ? { label: `${f.opp} RB TDs allowed / game, last ${d.games}`, value: defWords(d), rank: rankOf(d) } : null;
          },
        },
        {
          key: 'rzPct',
          kind: 'claim',
          dir: { by: 'rank' },
          // No red-zone TD count in the box scores yet (cached before Round 04) → "—", never 0.
          build: (f) => {
            const z = redZoneTdPct(f);
            return z
              ? { label: `${f.opp} red-zone TD % allowed`, value: `${pct(z.rate)} · ${rankWords(z.rank, z.n, 'defense')}`, rank: { rank: z.rank, n: z.n } }
              : { label: `${f.opp} red-zone TD % allowed`, value: '—' };
          },
        },
        { key: 'implied', kind: 'claim', dir: { by: 'sign' }, build: (f) => impliedRow(f, false) },
      ],
    },
    {
      title: 'What changed',
      rows: [
        {
          key: 'rzCar',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const t = shareTrend(f, (g) => g.rzAtt ?? 0, (tw) => tw.rzAtt);
            return t && t.recent !== null ? { label: `Red-zone carry share, season → last ${RECENT}`, value: pctTrend(t.season, t.recent), from: t.season, to: t.recent } : null;
          },
        },
        {
          key: 'rzTgt',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const t = shareTrend(f, (g) => g.rzTgt ?? 0, (tw) => tw.rzTgt);
            return t && t.recent !== null ? { label: `Red-zone target share, season → last ${RECENT}`, value: pctTrend(t.season, t.recent), from: t.season, to: t.recent } : null;
          },
        },
      ],
    },
  ],
  more: [
    { key: 'touches', kind: 'fact', build: (f) => ({ label: 'Touches / game', value: avg1(sumOf(f.games, touchesOf) / f.games.length) }) },
    { key: 'trips', kind: 'fact', build: (f) => { const t = teamRedZoneTrips(f); return t === null ? null : { label: `${f.team} red-zone trips / game`, value: avg1(t) }; } },
    { key: 'ppg', kind: 'fact', build: (f) => { const p = teamPoints(f); return p === null ? null : { label: `${f.team} points / game`, value: avg1(p) }; } },
  ],
  charts: [
    {
      key: 'oppTd',
      build: (f) => {
        const s = defFact(f, tdsAllowed('RB'));
        const r = defFact(f, tdsAllowed('RB', DEF_WINDOW));
        const bars: ChartBar[] = [];
        if (s) bars.push({ label: 'Season', value: s.perGame, display: avg1(s.perGame), rank: rankWords(s.rank, s.n, 'defense', s.tied), rowKey: 'defTdS' });
        if (r) bars.push({ label: `Last ${r.games}`, value: r.perGame, display: avg1(r.perGame), rank: rankWords(r.rank, r.n, 'defense', r.tied), rowKey: 'defTdR' });
        const n = s?.n ?? r?.n ?? null;
        return {
          key: 'oppTd',
          title: `${f.opp} vs all RBs · TDs / game`,
          bars,
          tick: leagueAvg(f, tdsAllowed('RB')),
          note: `Rush + rec TDs by every back.${n === null ? '' : ` Ranks are out of ${n} defenses.`}`,
        };
      },
    },
  ],
  weeks: {
    his: [
      { label: 'Car', cell: ({ g }) => String(attOf(g)) },
      { label: 'RZ car', cell: ({ g }) => String(g.rzAtt ?? 0) },
      { label: 'RZ tgt', cell: ({ g }) => String(g.rzTgt ?? 0) },
      RESULT_COL,
    ],
    def: {
      allowedLabel: 'RB TDs',
      allowed: (c) => num(rbTds(c.rows.RB)),
      whoLabel: 'Who scored',
      who: (c) => {
        const tds = rbTds(c.rows.RB);
        if (tds <= 0) return null;
        const names = (['RB1', 'RB2'] as const)
          .flatMap((r) => c.f.tables.roleLog[c.f.opp]?.[r] ?? [])
          .filter((x) => x.week === c.week && (x.td ?? 0) > 0)
          .map((x) => c.f.tables.names?.[x.playerId])
          .filter((n): n is string => typeof n === 'string')
          .map(shortPlayerName);
        return { text: names.length > 0 ? names.join(', ') : 'another RB' };
      },
    },
  },
  info: (f) => ({
    tdLast: { title: `Games with a TD, last ${DEF_WINDOW}`, text: `Games he scored at least once (rushing or receiving). TDs repeat poorly week to week: usage near the end zone tells more. ${SCORING_RULE_TEXT}` },
    tdSeason: { title: 'Games with a TD, season', text: 'How often he scored at all this season.' },
    rzTouch: { title: 'Red-zone touches', text: `Carries + targets inside the 20 per game, season vs his last ${LAST}. Most TDs start there.` },
    defTdS: { title: 'RB TDs allowed, season', text: `Rushing + receiving TDs ${f.opp} gives up to all running backs per game, ranked against the other defenses.` },
    defTdR: { title: `RB TDs allowed, last ${DEF_WINDOW}`, text: `Same number, only ${f.opp}’s last ${DEF_WINDOW} games.` },
    rzPct: { title: 'Red-zone TD % allowed', text: `Of the trips opponents make inside ${f.opp}’s 20, the percent that end in a touchdown. “—” = not in the box scores yet.` },
    implied: { title: 'Implied points', text: `Points the pregame line expects ${f.team} to score, next to its average. More expected points = more TD chances for everyone. (Goal-line carries aren’t in Pare’s data.)` },
    rzCar: { title: 'Red-zone carry share', text: `Of ${f.team}’s carries inside the 20, the percent that are his, season vs his last ${RECENT}.` },
    rzTgt: { title: 'Red-zone target share', text: `Of ${f.team}’s targets inside the 20, the percent aimed at him, season vs his last ${RECENT}.` },
    touches: { title: 'Touches', text: 'Carries + catches per game this season.' },
    trips: { title: 'Red-zone trips', text: `Drives per game that reached the opponent’s 20 (from the box scores of the defenses ${f.team} faced).` },
    ppg: { title: 'Points per game', text: `${f.team}’s points per game this season.` },
  }),
};

/** Every RB market this group builds. */
export const RB_CONFIGS: readonly MarketConfig[] = [REC_RB, RUSH_RB, CARRIES_RB, RUSH_REC_RB, REC_YD_RB, TD_RB];
