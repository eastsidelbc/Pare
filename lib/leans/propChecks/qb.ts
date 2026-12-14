/**
 * QB prop checks (Round 04 registry, group "qb"; Part B agent B-qb). Built from the DECIDED blocks
 * in docs/plans/leans/PROP_PROPOSALS.md ("## QB") + the gallery round 2
 * (mockups/2026-12-13-prop-gallery-all-positions.html), using `./core` helpers only.
 *
 *   rush_yd   lean mode (the v1 lean runs) — QB rush yds allowed, carries, game script (kneel-downs)
 *   pass_yd · pass_att · pass_cmp · pass_td   "Data only" (▲ / ▼ + the tally, never a lean)
 *   pass_int  "Data only", yes / no style (TD-like top: "Book X% · Threw an INT in Y%"), never a lean
 *   anytime_td  "Data only", yes / no (mostly rushing TDs: a QB's pass TDs don't count for him)
 *
 * Sources, all from games before the prop's week (no look-ahead):
 *   - his games (Sleeper lines → `PlayerGame`, QB passing since Round 04 A2)
 *   - "vs passers" numbers DERIVED from what a defense allowed to every receiver (`DERIVED.*`,
 *     labeled "derived" in the UI, as DECIDED). Real QB-allowed numbers (`QB_ALLOWED.*`) exist too:
 *     they only fill the "QB that game" week column (the QBs a defense faced, combined; no name).
 *   - team-level box scores (`bundle.defenseLog`): pass yds (net of sacks), pass TDs, INTs made,
 *     red-zone trips — ranked here with a small local helper (`logFact`).
 *
 * Every rank reads from the defense's side: #1 = allows the least (fewest).
 */

import type { DefenseGame } from '@/lib/myteam/defenseProfile';
import { mean } from '@/lib/formulas/stats';
import { rankAll } from '@/lib/ranking';
import { LEAN_CONFIG } from '../config';
import type { AllowWeek, TeamWeekVolume } from '../tables';
import type { PlayerGame, PropPosition } from '../types';
import {
  allowed,
  allowedSum,
  avg1,
  avgLine,
  avgWindow,
  countLine,
  DEF_WINDOW,
  defFact,
  DERIVED,
  defText,
  gameScript,
  LAST,
  leagueAvg,
  medianOf,
  numTrend,
  passRateOf,
  pct,
  pctTrend,
  per,
  rankScale,
  rankWords,
  RECEIVERS,
  RECENT,
  rateTrend,
  receiverBars,
  resultText,
  snapTrend,
  teamTrend,
  teamWeeks,
  tdsAllowed,
  valuesOf,
  whole,
  type ChartBar,
  type DefFact,
  type DefQuery,
  type DefWeekCtx,
  type HisWeekCtx,
  type InfoText,
  type MarketConfig,
  type PropFacts,
  type RowSpec,
  type WeekCol,
  type WhoCell,
} from './core';

const CFG = LEAN_CONFIG.propV2;
const HALF = CFG.half;
/** A QB line this low (rush yds) swings on one scramble or a few kneel-downs. */
const LOW_RUSH_LINE = 10;

type Rows = Partial<Record<PropPosition, AllowWeek>>;
const sum = <T>(xs: readonly T[], f: (x: T) => number) => xs.reduce((s, x) => s + f(x), 0);

// ── team-level box scores (defenseLog): per game, ranked ─────────────────

type LogKey = 'pass_yds' | 'pass_td' | 'int';

/** One defense's box-score games before the prop's week, ascending. */
function logGames(f: PropFacts, def: string): DefenseGame[] {
  return f.bundle.defenseLog.filter((g) => g.team === def && g.week < f.week).sort((a, b) => a.week - b.week);
}

/** Every defense's per-game `key` over its season (or last `last` games), ranked (#1 = the least). */
function logRanks(f: PropFacts, key: LogKey, last?: number): Map<string, DefFact> {
  const min = last === undefined ? CFG.minTeamGames : Math.max(CFG.minTeamGames, Math.ceil(last * HALF));
  const teams = [...new Set(f.bundle.defenseLog.map((g) => g.team))];
  const vals: Array<readonly [string, number]> = [];
  const games = new Map<string, number>();
  for (const t of teams) {
    const all = logGames(f, t);
    const win = last === undefined ? all : all.slice(-last);
    if (win.length < min) continue;
    vals.push([t, sum(win, (g) => g[key]) / win.length]);
    games.set(t, win.length);
  }
  const ranked = rankAll(vals, false);
  return new Map(vals.map(([t, v]) => [t, { perGame: v, rank: ranked.get(t)?.rank ?? 0, n: vals.length, games: games.get(t) ?? 0 }]));
}

const logFact = (f: PropFacts, key: LogKey, last?: number): DefFact | null => logRanks(f, key, last).get(f.opp) ?? null;
const logLeague = (f: PropFacts, key: LogKey): number | null => mean([...logRanks(f, key).values()].map((d) => d.perGame)) ?? null;
/** The defense's box-score row for one week (null = none). */
const logWeek = (f: PropFacts, def: string, week: number): DefenseGame | null => f.bundle.defenseLog.find((g) => g.team === def && g.week === week) ?? null;

/** His team's red-zone trips in one game = the trips the defense it faced allowed that week. */
function tripsOf(f: PropFacts, week: number, team: string = f.team): number | null {
  const opp = f.bundle.teamLog.find((t) => t.team === team && t.week === week)?.opp;
  return opp ? (logWeek(f, opp, week)?.red_zone_att ?? null) : null;
}

/** Team red-zone trips / game: season → last 3 (his team's weeks before the prop's week). */
function tripsTrend(f: PropFacts): { season: number; recent: number | null } | null {
  const xs = teamWeeks(f).flatMap((w) => {
    const t = tripsOf(f, w.week);
    return t === null ? [] : [t];
  });
  if (xs.length === 0) return null;
  const last = xs.slice(-RECENT);
  return { season: sum(xs, (x) => x) / xs.length, recent: last.length >= RECENT ? sum(last, (x) => x) / last.length : null };
}

// ── small builders ───────────────────────────────────────────────────────

/** Rank inputs for a claim (#1 = allows the least → ▼). */
const rankOf = (d: DefFact) => ({ rank: d.rank, n: d.n });
/** A season + last-6 pair points one way only when both halves agree; else no way (a fact). */
function pairRank(a: DefFact, b: DefFact | null): { rank: number; n: number } | null {
  if (!b) return rankOf(a);
  const sa = rankScale(a.rank, a.n);
  const sb = rankScale(b.rank, b.n);
  return sa !== null && sb !== null && sa !== 0 && sb !== 0 && sa > 0 === sb > 0 ? rankOf(a) : null;
}

/** "**1** of 4": games over the line in his last `n` (null with fewer) and this season. */
function overs(f: PropFacts, n: number = LAST): { k: number; n: number; s: number; games: number } | null {
  const vals = valuesOf(f);
  const last = vals.slice(-n);
  if (last.length < n) return null;
  return { k: last.filter((v) => v > f.line).length, n: last.length, s: vals.filter((v) => v > f.line).length, games: vals.length };
}

/** "Snap share, last 3": a fact (QBs play ~every snap; a drop = a game he left). */
function snapRow(label: string): RowSpec {
  return {
    key: 'snaps',
    kind: 'fact',
    build: (f) => {
      const s = snapTrend(f);
      return s && s.recent !== null ? { label, value: pct(s.recent) } : null;
    },
  };
}

const lastAvg: (word: string, fmt: (n: number) => string, key?: string) => RowSpec = (word, fmt, key = 'avg') => ({
  key,
  kind: 'claim',
  idea: 'his',
  dir: { by: 'line' },
  build: (f) => {
    const a = avgWindow(f);
    return a.recent === null ? null : { label: `${word}, last ${LAST} avg`, value: fmt(a.recent), at: a.recent };
  },
});

const median: (fmt: (n: number) => string) => RowSpec = (fmt) => ({
  key: 'median',
  kind: 'claim',
  idea: 'his',
  dir: { by: 'line' },
  build: (f) => {
    const m = medianOf(valuesOf(f));
    return m === null ? null : { label: 'Median this season', value: fmt(m), at: m };
  },
});

/** Team volume trend (season → last 3), a claim (more = up). */
function teamRow(key: string, label: (f: PropFacts) => string, num: (v: TeamWeekVolume) => number, den?: (v: TeamWeekVolume) => number, idea?: string): RowSpec {
  return {
    key,
    kind: 'claim',
    idea,
    dir: { by: 'trend' },
    build: (f) => {
      const t = teamTrend(f, num, den);
      if (!t || t.recent === null) return null;
      return { label: label(f), value: den ? pctTrend(t.season, t.recent) : numTrend(t.season, t.recent), from: t.season, to: t.recent };
    },
  };
}

const passAttTrend = (key = 'teamAtt') => teamRow(key, () => `Team pass attempts, season → last ${RECENT}`, (v) => v.passAtt, undefined, 'volume');
const passRateTrend = (key = 'rate', idea?: string) =>
  teamRow(key, () => `Team pass rate, season → last ${RECENT}`, (v) => passRateOf(v).num, (v) => passRateOf(v).den, idea);

/** The game-script check row: "Game script: BUF −1.5" · "leads → runs late". Getting points (+) = up. */
function scriptRow(words: { fav: string; dog: string }): RowSpec {
  return {
    key: 'script',
    kind: 'claim',
    idea: 'script',
    dir: { by: 'sign' },
    build: (f) => {
      const s = gameScript(f);
      if (!s) return null;
      return { label: `Game script: ${s.spreadText}`, value: s.teamLine > 0 ? words.dog : s.teamLine < 0 ? words.fav : 'even game', x: s.teamLine };
    },
  };
}

/** The card's game-script line: "BUF +6.5, expected **20.5** pts → likely throwing late". */
function scriptLine(words: { fav: string; dog: string }): RowSpec {
  return {
    key: 'script',
    kind: 'claim',
    dir: { by: 'sign' },
    build: (f) => {
      const s = gameScript(f);
      if (!s) return null;
      const tail = s.teamLine > 0 ? ` → ${words.dog}` : s.teamLine < 0 ? ` → ${words.fav}` : '';
      return { label: `${s.spreadText}, expected **${avg1(s.implied)}** pts${tail}`, x: s.teamLine };
    },
  };
}

/** "BUF implied points vs avg": 25.5 vs 24.1 (more than usual = up). */
const impliedRow: RowSpec = {
  key: 'implied',
  kind: 'claim',
  dir: { by: 'sign' },
  build: (f) => {
    const s = gameScript(f);
    if (!s) return null;
    return s.ppg === null
      ? { label: `${f.team} implied points`, value: avg1(s.implied) }
      : { label: `${f.team} implied points vs avg`, value: `${avg1(s.implied)} vs ${avg1(s.ppg)}`, x: s.implied - s.ppg };
  },
};

/** Defense season vs last 6 on one number: a check row each (same idea). */
function defPair(key: string, q: DefQuery, label: (f: PropFacts, last: number | null) => string, fmt: (n: number) => string = avg1): [RowSpec, RowSpec] {
  return [
    {
      key: `${key}S`,
      kind: 'claim',
      idea: key,
      dir: { by: 'rank' },
      build: (f) => {
        const d = defFact(f, { ...q, last: undefined });
        return d ? { label: label(f, null), value: defText(d, fmt), rank: rankOf(d) } : null;
      },
    },
    {
      key: `${key}R`,
      kind: 'claim',
      idea: key,
      dir: { by: 'rank' },
      build: (f) => {
        const d = defFact(f, { ...q, last: DEF_WINDOW });
        return d ? { label: label(f, d.games), value: defText(d, fmt), rank: rankOf(d) } : null;
      },
    },
  ];
}

/** Card line 2: "GB allows **X** <what> / game, 5th-most · **Y** last 6". */
function defPreview(key: string, q: DefQuery, what: string, fmt: (n: number) => string = avg1, tag = ''): RowSpec {
  return {
    key,
    kind: 'claim',
    dir: { by: 'rank' },
    build: (f) => {
      const s = defFact(f, { ...q, last: undefined });
      if (!s) return null;
      const r = defFact(f, { ...q, last: DEF_WINDOW });
      const recent = r ? ` · **${fmt(r.perGame)}** last ${r.games}` : '';
      return { label: `${f.opp} allows **${fmt(s.perGame)}** ${what} / game, ${rankWords(s.rank, s.n, 'defense')}${recent}${tag}`, rank: pairRank(s, r) };
    },
  };
}

/** A season vs last-6 chart for one defense number (bars link to the check rows). */
function defChart(key: string, title: (f: PropFacts) => string, q: DefQuery, rows: readonly [string, string?], fmt: (n: number) => string = avg1, note?: (f: PropFacts) => string) {
  return {
    key,
    build: (f: PropFacts) => {
      const bars: ChartBar[] = [];
      const s = defFact(f, { ...q, last: undefined });
      const r = defFact(f, { ...q, last: DEF_WINDOW });
      if (s) bars.push({ label: 'Season', value: s.perGame, display: fmt(s.perGame), rank: rankWords(s.rank, s.n, 'defense'), rowKey: rows[0] });
      if (r) bars.push({ label: `Last ${r.games}`, value: r.perGame, display: fmt(r.perGame), rank: rankWords(r.rank, r.n, 'defense'), rowKey: rows[1] });
      return { key, title: title(f), bars, tick: leagueAvg(f, { ...q, last: undefined }), note: note?.(f) ?? `Ranks are out of ${s?.n ?? r?.n ?? 32} defenses.` };
    },
  };
}

/** "QB that game": the QBs this defense faced that week, combined (no name), vs tonight's line. */
const qbThatGame =
  (value: (w: AllowWeek) => number) =>
  (c: DefWeekCtx): WhoCell => {
    const w = c.rows.QB;
    if (!w) return null;
    const v = value(w);
    return { value: v, over: v > c.f.line, name: null };
  };

const attCol: WeekCol<HisWeekCtx> = { label: 'Att', cell: ({ g }) => String(g.passAtt ?? 0) };

const SNAP_INFO: InfoText = { title: 'Snap share', text: 'Percent of his team’s offensive plays he was on the field for, last 3 games. Under 100% usually means he left a game early.' };
const SCRIPT_INFO = (f: PropFacts): InfoText => ({
  title: 'Game script',
  text: `The pregame spread for ${f.team}. Teams that trail tend to throw more late; teams that lead tend to run the clock out.`,
});
const DERIVED_NOTE = 'Derived: added up from what it allowed to every receiver (WR + TE + RB), so it leaves out throwaways, spikes and sacks.';

// ── QB rush yds (lean mode; build first) ─────────────────────────────────

const qbRushQ: DefQuery = { positions: 'QB', num: (r: Rows) => allowed(r.QB, 'rushYd') };
const qbCarQ: DefQuery = { positions: 'QB', num: (r: Rows) => allowed(r.QB, 'rushAtt') };
const [rushS, rushR] = defPair('allow', qbRushQ, (f, n) => (n === null ? `${f.opp} QB rush yds allowed, season` : `${f.opp} QB rush yds allowed, last ${n}`));
const attOf = (g: PlayerGame) => g.att ?? 0;
const rzOf = (g: PlayerGame) => g.rzAtt ?? 0;

export const RUSH_YD_QB: MarketConfig = {
  stat: 'rush_yd',
  position: 'QB',
  title: 'QB rush yds checks',
  leanMode: 'lean',
  preview: [
    { key: 'avg', kind: 'claim', dir: { by: 'line' }, build: (f) => avgLine(f, 'rush yds') },
    defPreview('allowS', qbRushQ, 'QB rush yds'),
    {
      key: 'carT',
      kind: 'claim',
      dir: { by: 'trend' },
      build: (f) => {
        const a = avgWindow(f, attOf, RECENT);
        return a.recent === null ? null : { label: `His carries **${numTrend(a.season, a.recent)}** / game, last ${RECENT}`, from: a.season, to: a.recent };
      },
    },
    {
      key: 'perCar',
      kind: 'fact',
      build: (f) => {
        const ypc = defFact(f, { positions: 'QB', num: (r) => allowed(r.QB, 'rushYd'), den: (r) => allowed(r.QB, 'rushAtt') });
        const car = defFact(f, qbCarQ);
        return ypc && car ? { label: `${f.opp} allows **${avg1(ypc.perGame)}** yds per QB carry · **${avg1(car.perGame)}** QB carries / game` } : null;
      },
    },
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        lastAvg('Rush yds', avg1),
        median(avg1),
        { key: 'car', kind: 'fact', build: (f) => ({ label: 'Carries / game, season', value: avg1(avgWindow(f, attOf).season) }) },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        rushS,
        rushR,
        {
          key: 'carA',
          kind: 'fact',
          build: (f) => {
            const d = defFact(f, qbCarQ);
            return d ? { label: `${f.opp} QB carries allowed / game`, value: defText(d) } : null;
          },
        },
        scriptRow({ fav: 'leads → kneels late', dog: 'trails → no kneel-downs' }),
      ],
    },
    {
      title: 'What changed',
      rows: [
        {
          key: 'carT',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const a = avgWindow(f, attOf, RECENT);
            return a.recent === null ? null : { label: `His carries, season → last ${RECENT}`, value: numTrend(a.season, a.recent), from: a.season, to: a.recent };
          },
        },
        {
          key: 'rz',
          kind: 'fact',
          build: (f) => {
            const a = avgWindow(f, rzOf, RECENT);
            return a.recent === null ? null : { label: `Red-zone carries / game, season → last ${RECENT}`, value: numTrend(a.season, a.recent) };
          },
        },
        snapRow(`Snap share, last ${RECENT}`),
      ],
    },
  ],
  more: [
    {
      key: 'low',
      kind: 'fact',
      build: (f) => (f.line < LOW_RUSH_LINE ? { label: 'Low line, noisy', value: `${f.line} yds: one scramble or a few kneel-downs swing it` } : null),
    },
    { key: 'yac', kind: 'fact', build: (f) => ({ label: 'Yds after contact / game', value: avg1(avgWindow(f, (g) => g.rushYac ?? 0).season) }) },
    { key: 'btkl', kind: 'fact', build: (f) => ({ label: 'Broken tackles, season', value: String(sum(f.games, (g) => g.btkl ?? 0)) }) },
    { key: 'fd', kind: 'fact', build: (f) => ({ label: 'Rushing 1st downs / game', value: avg1(avgWindow(f, (g) => g.rushFd ?? 0).season) }) },
  ],
  charts: [
    defChart('oppQb', (f) => `${f.opp} vs QBs · rush yds / game`, qbRushQ, ['allowS', 'allowR'], avg1, (f) => `Line is ${f.prop.line} for ${f.first}. QB rows = every QB ${f.opp} faced, combined.`),
    {
      key: 'qbVsRb',
      build: (f) => {
        const qb = defFact(f, qbRushQ);
        const rb = defFact(f, { positions: 'RB', num: (r) => allowed(r.RB, 'rushYd') });
        const bars: ChartBar[] = [];
        if (qb) bars.push({ label: 'QBs', value: qb.perGame, display: avg1(qb.perGame), rank: rankWords(qb.rank, qb.n, 'defense'), mine: true });
        if (rb) bars.push({ label: 'RBs', value: rb.perGame, display: avg1(rb.perGame), rank: rankWords(rb.rank, rb.n, 'defense') });
        return { key: 'qbVsRb', title: `${f.opp} rush yds allowed · QBs vs RBs`, bars, note: 'Per game this season. Shows whether QB runs are where it leaks.' };
      },
    },
  ],
  weeks: {
    his: [
      { label: 'Car', cell: ({ g }) => String(attOf(g)) },
      { label: 'RZ car', cell: ({ g }) => String(rzOf(g)) },
    ],
    def: {
      allowedLabel: 'QB car',
      allowed: (c) => (c.rows.QB ? String(allowed(c.rows.QB, 'rushAtt')) : '—'),
      whoLabel: 'QB that game',
      who: qbThatGame((w) => allowed(w, 'rushYd')),
    },
  },
  watchText: {
    avg: (f) => {
      const a = avgWindow(f);
      return a.recent === null ? null : `${f.first} has averaged ${avg1(a.recent)} rush yds over his last ${LAST} games.`;
    },
    median: (f) => {
      const m = medianOf(valuesOf(f));
      return m === null ? null : `His median this season is ${avg1(m)}, ${m > f.line ? 'above' : 'below'} the ${f.line} line.`;
    },
    allowS: (f) => {
      const d = defFact(f, qbRushQ);
      return d ? `${f.opp} allows the ${rankWords(d.rank, d.n, 'defense')} QB rush yds this season (${avg1(d.perGame)} a game).` : null;
    },
    allowR: (f) => {
      const d = defFact(f, { ...qbRushQ, last: DEF_WINDOW });
      return d ? `Over its last ${d.games} games, ${f.opp} allows ${avg1(d.perGame)} QB rush yds a game (${rankWords(d.rank, d.n, 'defense')}).` : null;
    },
    script: (f) => {
      const s = gameScript(f);
      if (!s || s.teamLine === 0) return null;
      return s.teamLine < 0 ? `If ${f.team} leads late, kneel-downs cost him yards.` : `${f.team} is getting points: no kneel-downs if it trails.`;
    },
    carT: (f) => {
      const a = avgWindow(f, attOf, RECENT);
      return a.recent === null ? null : `His carries went from ${avg1(a.season)} to ${avg1(a.recent)} a game the last ${RECENT} games.`;
    },
  },
  info: (f) => ({
    avg: { title: `Rush yds, last ${LAST}`, text: `His average rushing yards over his last ${LAST} games, vs the ${f.line} line.` },
    median: { title: 'Median', text: 'The middle number of his games this season: half above, half below. One long scramble or a few kneel-downs move it less than an average.' },
    car: { title: 'Carries per game', text: 'Designed runs and scrambles together (Pare can’t split them).' },
    allowS: { title: 'QB rush yds allowed, season', text: `Rushing yards ${f.opp} gives up to quarterbacks per game this season, ranked against the other defenses.` },
    allowR: { title: `QB rush yds allowed, last ${DEF_WINDOW}`, text: `Same number, only ${f.opp}’s last ${DEF_WINDOW} games. Higher than the season means QBs have run on ${f.opp} more lately.` },
    carA: { title: 'QB carries allowed', text: `How often quarterbacks take off against ${f.opp}, per game.` },
    script: SCRIPT_INFO(f),
    carT: { title: 'Carries trend', text: `His carries per game this season vs his last ${RECENT} games. A jump can mean more designed runs.` },
    rz: { title: 'Red-zone carries', text: 'His runs inside the opponent’s 20 (sneaks and goal-line runs) per game.' },
    snaps: SNAP_INFO,
    low: { title: 'Low line', text: 'A line this small moves on one scramble, and kneel-downs count as negative yards.' },
    yac: { title: 'Yds after contact', text: 'Rushing yards he gains after the first hit, per game.' },
    btkl: { title: 'Broken tackles', text: 'Missed tackles he forced this season.' },
    fd: { title: 'Rushing 1st downs', text: 'Runs that moved the chains, per game.' },
  }),
};

// ── QB pass yds (data) ───────────────────────────────────────────────────

const passYdS: RowSpec = {
  key: 'allowS',
  kind: 'claim',
  idea: 'allow',
  dir: { by: 'rank' },
  build: (f) => {
    const d = logFact(f, 'pass_yds');
    return d ? { label: `${f.opp} pass yds allowed, season`, value: defText(d, whole), rank: rankOf(d) } : null;
  },
};
const passYdR: RowSpec = {
  key: 'allowR',
  kind: 'claim',
  idea: 'allow',
  dir: { by: 'rank' },
  build: (f) => {
    const d = defFact(f, { ...DERIVED.passYds, last: DEF_WINDOW });
    return d ? { label: `${f.opp} pass yds allowed, last ${d.games} (derived)`, value: defText(d, whole), rank: rankOf(d) } : null;
  },
};
const ypaAllowedQ: DefQuery = { positions: RECEIVERS, num: (r) => allowedSum(r, 'recYd', RECEIVERS), den: (r) => allowedSum(r, 'tgt', RECEIVERS) };
const PASS_SCRIPT = { fav: 'leads → runs late', dog: 'trails → throws late' };

export const PASS_YD_QB: MarketConfig = {
  stat: 'pass_yd',
  position: 'QB',
  title: 'QB pass yds checks',
  leanMode: 'data',
  preview: [
    { key: 'avg', kind: 'claim', dir: { by: 'line' }, build: (f) => avgLine(f, 'pass yds', whole) },
    {
      key: 'allowS',
      kind: 'claim',
      dir: { by: 'rank' },
      build: (f) => {
        const s = logFact(f, 'pass_yds');
        if (!s) return null;
        const r = defFact(f, { ...DERIVED.passYds, last: DEF_WINDOW });
        const recent = r ? ` · **${whole(r.perGame)}** last ${r.games} (derived)` : '';
        return { label: `${f.opp} allows **${whole(s.perGame)}** pass yds / game, ${rankWords(s.rank, s.n, 'defense')}${recent}`, rank: pairRank(s, r) };
      },
    },
    {
      key: 'teamAtt',
      kind: 'claim',
      dir: { by: 'trend' },
      build: (f) => {
        const t = teamTrend(f, (v) => v.passAtt);
        return t && t.recent !== null ? { label: `${f.team} pass attempts **${numTrend(t.season, t.recent)}** / game, last ${RECENT}`, from: t.season, to: t.recent } : null;
      },
    },
    scriptLine({ fav: 'may run more late', dog: 'likely throwing late' }),
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        lastAvg('Pass yds', whole),
        median(whole),
        {
          key: 'ypa',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const t = rateTrend(f, (g) => g.passYd ?? 0, (g) => g.passAtt ?? 0, LAST);
            return t && t.recent !== null ? { label: `Yds / attempt, season → last ${LAST}`, value: numTrend(t.season, t.recent), from: t.season, to: t.recent } : null;
          },
        },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        passYdS,
        passYdR,
        {
          key: 'ypaA',
          kind: 'claim',
          dir: { by: 'rank' },
          build: (f) => {
            const d = defFact(f, ypaAllowedQ);
            return d ? { label: `${f.opp} yds / attempt allowed (derived)`, value: defText(d), rank: rankOf(d) } : null;
          },
        },
        scriptRow(PASS_SCRIPT),
      ],
    },
    {
      title: 'What changed',
      rows: [passAttTrend(), passRateTrend('rate', 'volume'), snapRow(`His snap share, last ${RECENT}`)],
    },
  ],
  more: [
    {
      key: 'passRate',
      kind: 'fact',
      build: (f) => {
        const t = teamTrend(f, (v) => passRateOf(v).num, (v) => passRateOf(v).den);
        return t ? { label: `${f.team} pass rate, season`, value: pct(t.season) } : null;
      },
    },
    {
      key: 'catchA',
      kind: 'fact',
      build: (f) => {
        const d = defFact(f, DERIVED.catchRate);
        return d ? { label: `${f.opp} catch rate allowed (derived)`, value: `${pct(d.perGame)} · ${rankWords(d.rank, d.n, 'defense')}` } : null;
      },
    },
  ],
  charts: [
    {
      key: 'oppPass',
      build: (f) => {
        const s = logFact(f, 'pass_yds');
        const r = defFact(f, { ...DERIVED.passYds, last: DEF_WINDOW });
        const bars: ChartBar[] = [];
        if (s) bars.push({ label: 'Season', value: s.perGame, display: whole(s.perGame), rank: rankWords(s.rank, s.n, 'defense'), rowKey: 'allowS' });
        if (r) bars.push({ label: `Last ${r.games} (derived)`, value: r.perGame, display: whole(r.perGame), rank: rankWords(r.rank, r.n, 'defense'), rowKey: 'allowR' });
        return {
          key: 'oppPass',
          title: `${f.opp} pass yds allowed / game`,
          bars,
          tick: logLeague(f, 'pass_yds'),
          note: 'Season = box scores (net of sacks). Last 6 = receiving yds allowed (derived, before sacks).',
        };
      },
    },
    {
      key: 'receivers',
      build: (f) => {
        const rb = defFact(f, { positions: 'RB', num: (r) => allowed(r.RB, 'recYd'), last: DEF_WINDOW });
        const bars = receiverBars(f, (c) => c.recYd);
        if (rb) bars.push({ label: 'RBs (all)', value: rb.perGame });
        bars.sort((a, b) => b.value - a.value);
        return { key: 'receivers', title: `${f.opp} vs each receiver · rec yds / game, last ${DEF_WINDOW} (where the yards go)`, bars: bars.map((b) => ({ ...b, display: whole(b.value) })), note: 'WR / TE bars = one player in that role. RBs = all backs combined.' };
      },
    },
  ],
  weeks: {
    his: [attCol, { label: 'Cmp', cell: ({ g }) => String(g.passCmp ?? 0) }, { label: 'Y/A', cell: ({ g }) => (g.passAtt ? avg1((g.passYd ?? 0) / g.passAtt) : '—') }],
    def: {
      allowedLabel: 'Pass yds',
      allowed: (c) => {
        const g = logWeek(c.f, c.f.opp, c.week);
        return g ? String(g.pass_yds) : '—';
      },
      whoLabel: 'QB that game',
      who: qbThatGame((w) => allowed(w, 'passYd')),
    },
  },
  dataNote: 'Not tested yet: sandbox test planned.',
  howNote: 'No pressure or weather data in these checks.',
  info: (f) => ({
    avg: { title: `Pass yds, last ${LAST}`, text: `His average passing yards over his last ${LAST} games, vs the ${f.line} line.` },
    median: { title: 'Median', text: 'The middle number of his games this season: half above, half below. One huge game moves it less than an average.' },
    ypa: { title: 'Yds per attempt', text: `Passing yards per throw, this season vs his last ${LAST} games. How far each throw goes on average.` },
    allowS: { title: 'Pass yds allowed, season', text: `Passing yards ${f.opp} gives up per game this season (box scores, after sack yards), ranked against the other defenses.` },
    allowR: { title: `Pass yds allowed, last ${DEF_WINDOW}`, text: `Receiving yards ${f.opp} allowed per game over its last ${DEF_WINDOW} games. ${DERIVED_NOTE}` },
    ypaA: { title: 'Yds per attempt allowed', text: `Receiving yards per target against ${f.opp} this season. ${DERIVED_NOTE}` },
    script: SCRIPT_INFO(f),
    teamAtt: { title: 'Team pass attempts', text: `${f.team}’s passes per game this season vs the last ${RECENT}. More throws, more chances for yards.` },
    rate: { title: 'Team pass rate', text: `Percent of ${f.team} plays that are passes (sacks left out), this season vs the last ${RECENT}.` },
    snaps: SNAP_INFO,
    passRate: { title: 'Pass rate', text: `Percent of ${f.team} plays that are passes this season.` },
    catchA: { title: 'Catch rate allowed', text: `Percent of targets against ${f.opp} that get caught. ${DERIVED_NOTE}` },
  }),
};

// ── QB pass attempts (data) ──────────────────────────────────────────────

const [attS, attR] = defPair('allow', DERIVED.attempts, (f, n) => (n === null ? `${f.opp} pass attempts faced, season (derived)` : `${f.opp} pass attempts faced, last ${n} (derived)`));
const playsOf = (v: TeamWeekVolume) => v.passAtt + v.rushAtt + (v.sacks ?? 0);

export const PASS_ATT_QB: MarketConfig = {
  stat: 'pass_att',
  position: 'QB',
  title: 'QB pass attempts checks',
  leanMode: 'data',
  preview: [
    { key: 'avg', kind: 'claim', dir: { by: 'line' }, build: (f) => avgLine(f, 'attempts') },
    {
      key: 'allowS',
      kind: 'claim',
      dir: { by: 'rank' },
      build: (f) => {
        const s = defFact(f, DERIVED.attempts);
        if (!s) return null;
        const r = defFact(f, { ...DERIVED.attempts, last: DEF_WINDOW });
        const recent = r ? ` · **${avg1(r.perGame)}** last ${r.games}` : '';
        return { label: `${f.opp} faces **${avg1(s.perGame)}** pass attempts / game, ${rankWords(s.rank, s.n, 'defense')}${recent} (derived)`, rank: pairRank(s, r) };
      },
    },
    {
      key: 'rate',
      kind: 'claim',
      dir: { by: 'trend' },
      build: (f) => {
        const t = teamTrend(f, (v) => passRateOf(v).num, (v) => passRateOf(v).den);
        return t && t.recent !== null ? { label: `${f.team} pass rate **${pctTrend(t.season, t.recent)}**, last ${RECENT}`, from: t.season, to: t.recent } : null;
      },
    },
    scriptLine({ fav: 'may run the clock late', dog: 'throwing to catch up' }),
  ],
  groups: [
    { title: 'Him', rows: [lastAvg('Attempts', avg1), median(avg1)] },
    { title: 'Matchup', rows: [attS, attR, scriptRow(PASS_SCRIPT)] },
    {
      title: 'What changed',
      rows: [passRateTrend(), teamRow('plays', () => `Team plays / game, season → last ${RECENT}`, playsOf), snapRow(`His snap share, last ${RECENT}`)],
    },
  ],
  more: [
    {
      key: 'carries',
      kind: 'fact',
      build: (f) => {
        const t = teamTrend(f, (v) => v.rushAtt);
        return t ? { label: `${f.team} carries / game`, value: avg1(t.season) } : null;
      },
    },
  ],
  charts: [defChart('oppAtt', (f) => `${f.opp} pass attempts faced / game (derived)`, DERIVED.attempts, ['allowS', 'allowR'], avg1, () => 'Derived: targets to every receiver (no throwaways, spikes or sacks).')],
  weeks: {
    his: [
      { label: 'Pass %', cell: ({ tw }) => (tw && tw.passAtt + tw.rushAtt > 0 ? pct(tw.passAtt / (tw.passAtt + tw.rushAtt)) : '—') },
      { label: 'Result', cell: ({ g, f }) => resultText(f.bundle.teamLog, g.team ?? f.team, g.week) ?? '—' },
    ],
    def: {
      allowedLabel: 'Att faced',
      allowed: (c) => String(allowedSum(c.rows, 'tgt', RECEIVERS)),
      whoLabel: 'QB that game',
      who: qbThatGame((w) => allowed(w, 'passAtt')),
    },
  },
  dataNote: 'Not tested yet: sandbox test planned.',
  info: (f) => ({
    avg: { title: `Attempts, last ${LAST}`, text: `His average pass attempts over his last ${LAST} games, vs the ${f.line} line.` },
    median: { title: 'Median', text: 'The middle number of his games this season: half above, half below.' },
    allowS: { title: 'Attempts faced, season', text: `Passes thrown against ${f.opp} per game this season, ranked. ${DERIVED_NOTE}` },
    allowR: { title: `Attempts faced, last ${DEF_WINDOW}`, text: `Same number, only ${f.opp}’s last ${DEF_WINDOW} games. ${DERIVED_NOTE}` },
    script: SCRIPT_INFO(f),
    rate: { title: 'Team pass rate', text: `Percent of ${f.team} plays that are passes (sacks left out), this season vs the last ${RECENT}.` },
    plays: { title: 'Team plays per game', text: `${f.team}’s passes + runs + sacks per game, this season vs the last ${RECENT}. A faster offense runs more plays.` },
    snaps: SNAP_INFO,
    carries: { title: 'Team carries', text: `${f.team}’s runs per game: the other side of the pass rate.` },
  }),
};

// ── QB completions (data) ────────────────────────────────────────────────

const [cmpS, cmpR] = defPair('allow', DERIVED.completions, (f, n) => (n === null ? `${f.opp} completions allowed, season (derived)` : `${f.opp} completions allowed, last ${n} (derived)`));

/** His team's RB + TE targets ÷ all receiver targets (season → last 3), from every defense's weekly rows. */
function shortShare(f: PropFacts): { season: number; recent: number | null } | null {
  const byWeek = new Map<number, { short: number; all: number }>();
  for (const def of Object.keys(f.tables.allowWeeks)) {
    for (const pos of RECEIVERS) {
      for (const w of f.tables.allowWeeks[def]?.[pos] ?? []) {
        if (w.team !== f.team || w.week >= f.week) continue;
        const cur = byWeek.get(w.week) ?? { short: 0, all: 0 };
        cur.all += w.tgt;
        if (pos !== 'WR') cur.short += w.tgt;
        byWeek.set(w.week, cur);
      }
    }
  }
  const weeks = [...byWeek.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  const season = per(sum(weeks, (w) => w.short), sum(weeks, (w) => w.all));
  if (season === null) return null;
  const last = weeks.slice(-RECENT);
  return { season, recent: last.length >= RECENT ? per(sum(last, (w) => w.short), sum(last, (w) => w.all)) : null };
}

export const PASS_CMP_QB: MarketConfig = {
  stat: 'pass_cmp',
  position: 'QB',
  title: 'QB completions checks',
  leanMode: 'data',
  preview: [
    { key: 'avg', kind: 'claim', dir: { by: 'line' }, build: (f) => avgLine(f, 'completions') },
    defPreview('allowS', DERIVED.completions, 'completions', avg1, ' (derived)'),
    {
      key: 'teamAtt',
      kind: 'claim',
      dir: { by: 'trend' },
      build: (f) => {
        const t = teamTrend(f, (v) => v.passAtt);
        return t && t.recent !== null ? { label: `${f.team} pass attempts **${numTrend(t.season, t.recent)}** / game, last ${RECENT}`, from: t.season, to: t.recent } : null;
      },
    },
    {
      key: 'key',
      kind: 'fact',
      build: (f) => {
        const mine = rateTrend(f, (g) => g.passCmp ?? 0, (g) => g.passAtt ?? 0);
        const d = defFact(f, DERIVED.catchRate);
        return mine && d ? { label: `His completion % **${pct(mine.season)}** · ${f.opp} lets **${pct(d.perGame)}** get caught` } : null;
      },
    },
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        lastAvg('Completions', avg1),
        median(avg1),
        {
          key: 'cmpPct',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const t = rateTrend(f, (g) => g.passCmp ?? 0, (g) => g.passAtt ?? 0, LAST);
            return t && t.recent !== null ? { label: `Completion %, season → last ${LAST}`, value: pctTrend(t.season, t.recent), from: t.season, to: t.recent } : null;
          },
        },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        cmpS,
        cmpR,
        {
          key: 'catchA',
          kind: 'claim',
          dir: { by: 'rank' },
          build: (f) => {
            const d = defFact(f, DERIVED.catchRate);
            return d ? { label: `${f.opp} catch rate allowed (derived)`, value: `${pct(d.perGame)} · ${rankWords(d.rank, d.n, 'defense')}`, rank: rankOf(d) } : null;
          },
        },
        scriptRow({ fav: 'leads → runs late', dog: 'trails → short throws' }),
      ],
    },
    {
      title: 'What changed',
      rows: [
        passAttTrend(),
        {
          key: 'short',
          kind: 'fact',
          build: (f) => {
            const s = shortShare(f);
            return s && s.recent !== null ? { label: `Short-area target share (RB + TE), season → last ${RECENT}`, value: pctTrend(s.season, s.recent) } : null;
          },
        },
        snapRow(`His snap share, last ${RECENT}`),
      ],
    },
  ],
  more: [
    {
      key: 'passRate',
      kind: 'fact',
      build: (f) => {
        const t = teamTrend(f, (v) => passRateOf(v).num, (v) => passRateOf(v).den);
        return t ? { label: `${f.team} pass rate, season`, value: pct(t.season) } : null;
      },
    },
    // aDOT left out: Sleeper `rec_air_yd` reads like air yards on CATCHES (BUF ≈ 4 a target), so
    // team air ÷ targets isn't a depth of target. Part C request in the report.
  ],
  charts: [
    defChart('oppCmp', (f) => `${f.opp} completions allowed / game (derived)`, DERIVED.completions, ['allowS', 'allowR'], avg1, () => 'Derived: catches by every receiver.'),
    {
      key: 'receivers',
      build: (f) => {
        const rb = defFact(f, { positions: 'RB', num: (r) => allowed(r.RB, 'rec'), last: DEF_WINDOW });
        const bars = receiverBars(f, (c) => c.rec);
        if (rb) bars.push({ label: 'RBs (all)', value: rb.perGame });
        bars.sort((a, b) => b.value - a.value);
        return { key: 'receivers', title: `${f.opp} vs each receiver · catches / game, last ${DEF_WINDOW}`, bars, note: 'WR / TE bars = one player in that role. RBs = all backs combined.' };
      },
    },
  ],
  weeks: {
    his: [attCol, { label: 'Cmp %', cell: ({ g }) => (g.passAtt ? pct((g.passCmp ?? 0) / g.passAtt) : '—') }],
    def: {
      allowedLabel: 'Cmp allowed',
      allowed: (c) => String(allowedSum(c.rows, 'rec', RECEIVERS)),
      whoLabel: 'QB that game',
      who: qbThatGame((w) => allowed(w, 'passCmp')),
    },
  },
  dataNote: 'Not tested yet: sandbox test planned.',
  info: (f) => ({
    avg: { title: `Completions, last ${LAST}`, text: `His average completions over his last ${LAST} games, vs the ${f.line} line.` },
    median: { title: 'Median', text: 'The middle number of his games this season: half above, half below.' },
    cmpPct: { title: 'Completion %', text: `Percent of his throws that are caught, this season vs his last ${LAST} games.` },
    allowS: { title: 'Completions allowed, season', text: `Catches ${f.opp} gives up per game this season, ranked. ${DERIVED_NOTE}` },
    allowR: { title: `Completions allowed, last ${DEF_WINDOW}`, text: `Same number, only ${f.opp}’s last ${DEF_WINDOW} games. ${DERIVED_NOTE}` },
    catchA: { title: 'Catch rate allowed', text: `Percent of targets against ${f.opp} that get caught. ${DERIVED_NOTE}` },
    script: SCRIPT_INFO(f),
    teamAtt: { title: 'Team pass attempts', text: `${f.team}’s passes per game this season vs the last ${RECENT}. More throws, more chances to complete.` },
    short: { title: 'Short-area targets', text: `Share of ${f.team}’s targets that go to running backs and tight ends, who catch more of theirs.` },
    snaps: SNAP_INFO,
    passRate: { title: 'Pass rate', text: `Percent of ${f.team} plays that are passes this season.` },
  }),
};

// ── QB pass TDs (data; counts, not averages) ─────────────────────────────

/** "2+" for a 1.5 line. */
const need = (f: PropFacts) => Math.floor(f.line) + 1;
const shareX = (k: number, n: number) => (n > 0 ? k / n - HALF : null);
/** Team red-zone passes ÷ (passes + carries) inside the 20. */
const rzPassShare = (f: PropFacts) => teamTrend(f, (v) => v.rzPass ?? 0, (v) => (v.rzPass ?? 0) + v.rzAtt);

export const PASS_TD_QB: MarketConfig = {
  stat: 'pass_td',
  position: 'QB',
  title: 'QB pass TDs checks',
  leanMode: 'data',
  preview: [
    {
      key: 'multi',
      kind: 'claim',
      dir: { by: 'sign' },
      build: (f) => {
        const o = overs(f);
        return o ? { label: `Threw **${need(f)}+ TDs in ${o.k} of last ${o.n}** · ${o.s} of ${o.games} this season`, x: shareX(o.k, o.n) } : null;
      },
    },
    {
      key: 'tdA',
      kind: 'claim',
      dir: { by: 'rank' },
      build: (f) => {
        const s = logFact(f, 'pass_td');
        if (!s) return null;
        const r = logFact(f, 'pass_td', DEF_WINDOW);
        const recent = r ? ` · **${avg1(r.perGame)}** last ${r.games}` : '';
        return { label: `${f.opp} allows **${avg1(s.perGame)}** pass TDs / game, ${rankWords(s.rank, s.n, 'defense')}${recent}`, rank: pairRank(s, r) };
      },
    },
    {
      key: 'rzShare',
      kind: 'claim',
      dir: { by: 'trend' },
      build: (f) => {
        const t = rzPassShare(f);
        return t && t.recent !== null ? { label: `${f.team} red-zone pass share **${pctTrend(t.season, t.recent)}**, last ${RECENT}`, from: t.season, to: t.recent } : null;
      },
    },
    {
      key: 'implied',
      kind: 'claim',
      dir: { by: 'sign' },
      build: (f) => {
        const s = gameScript(f);
        if (!s) return null;
        return s.ppg === null ? { label: `${f.team} implied **${avg1(s.implied)}** pts` } : { label: `${f.team} implied **${avg1(s.implied)}** pts (avg ${avg1(s.ppg)})`, x: s.implied - s.ppg };
      },
    },
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        {
          key: 'multi4',
          kind: 'claim',
          idea: 'his',
          dir: { by: 'sign' },
          build: (f) => {
            const o = overs(f);
            return o ? { label: `${need(f)}+ TD games, last ${o.n}`, value: `${o.k} of ${o.n}`, x: shareX(o.k, o.n) } : null;
          },
        },
        {
          key: 'multiS',
          kind: 'claim',
          idea: 'his',
          dir: { by: 'sign' },
          build: (f) => {
            const vals = valuesOf(f);
            const k = vals.filter((v) => v > f.line).length;
            return { label: `${need(f)}+ TD games, season`, value: `${k} of ${vals.length}`, x: shareX(k, vals.length) };
          },
        },
        {
          key: 'zero',
          kind: 'fact',
          build: (f) => {
            const vals = valuesOf(f);
            return { label: '0-TD games, season', value: `${vals.filter((v) => v === 0).length} of ${vals.length}` };
          },
        },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        {
          key: 'tdA',
          kind: 'claim',
          dir: { by: 'rank' },
          build: (f) => {
            const d = logFact(f, 'pass_td');
            return d ? { label: `${f.opp} pass TDs allowed / game`, value: defText(d), rank: rankOf(d) } : null;
          },
        },
        {
          key: 'rzA',
          kind: 'claim',
          dir: { by: 'rank' },
          build: (f) => {
            const d = defFact(f, DERIVED.rzThrows);
            return d ? { label: `${f.opp} red-zone targets allowed / game (derived)`, value: defText(d), rank: rankOf(d) } : null;
          },
        },
        impliedRow,
      ],
    },
    {
      title: 'What changed',
      rows: [
        {
          key: 'rzShare',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const t = rzPassShare(f);
            return t && t.recent !== null ? { label: `Team red-zone pass share, season → last ${RECENT}`, value: pctTrend(t.season, t.recent), from: t.season, to: t.recent } : null;
          },
        },
        {
          key: 'trips',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const t = tripsTrend(f);
            return t && t.recent !== null ? { label: `Team red-zone trips / game, season → last ${RECENT}`, value: numTrend(t.season, t.recent), from: t.season, to: t.recent } : null;
          },
        },
        snapRow(`His snap share, last ${RECENT}`),
      ],
    },
  ],
  more: [
    { key: 'rushTd', kind: 'fact', build: (f) => ({ label: 'His rush TDs, season (context)', value: String(sum(f.games, (g) => g.rush_td)) }) },
    {
      key: 'ppg',
      kind: 'fact',
      build: (f) => {
        const pts = f.bundle.teamLog.filter((t) => t.team === f.team && t.week < f.week).map((t) => t.points);
        const m = mean(pts);
        return m === null || m === undefined ? null : { label: `${f.team} points / game`, value: avg1(m) };
      },
    },
  ],
  charts: [
    {
      key: 'oppTd',
      build: (f) => {
        const s = logFact(f, 'pass_td');
        const r = logFact(f, 'pass_td', DEF_WINDOW);
        const bars: ChartBar[] = [];
        if (s) bars.push({ label: 'Season', value: s.perGame, display: avg1(s.perGame), rank: rankWords(s.rank, s.n, 'defense'), rowKey: 'tdA' });
        if (r) bars.push({ label: `Last ${r.games}`, value: r.perGame, display: avg1(r.perGame), rank: rankWords(r.rank, r.n, 'defense') });
        return { key: 'oppTd', title: `${f.opp} pass TDs allowed / game`, bars, tick: logLeague(f, 'pass_td'), note: `Box scores. Ranks are out of ${s?.n ?? 32} defenses.` };
      },
    },
  ],
  weeks: {
    his: [attCol, { label: 'RZ trips', cell: ({ g, f }) => String(tripsOf(f, g.week, g.team ?? f.team) ?? '—') }],
    def: {
      allowedLabel: 'Pass TD',
      allowed: (c) => {
        const g = logWeek(c.f, c.f.opp, c.week);
        return g ? String(g.pass_td) : '—';
      },
      whoLabel: 'QB that game',
      who: qbThatGame((w) => allowed(w, 'passTd')),
    },
  },
  dataNote: 'Not tested yet: sandbox test planned.',
  info: (f) => ({
    multi4: { title: `${need(f)}+ TD games, last ${LAST}`, text: `Games he threw ${need(f)} or more TDs (over the ${f.line} line) in his last ${LAST}. A count, not an average: 1, 1, 1, 3 averages 1.5 but cleared once.` },
    multiS: { title: `${need(f)}+ TD games, season`, text: `Same count over the whole season.` },
    zero: { title: '0-TD games', text: 'Games he threw no TD at all this season.' },
    tdA: { title: 'Pass TDs allowed', text: `Passing TDs ${f.opp} gives up per game this season (box scores), ranked against the other defenses.` },
    rzA: { title: 'Red-zone targets allowed', text: `Throws aimed at receivers inside the 20 against ${f.opp}, per game. ${DERIVED_NOTE}` },
    implied: { title: 'Implied points', text: `Points the pregame line expects ${f.team} to score, next to its average. More points expected, more TD chances.` },
    rzShare: { title: 'Red-zone pass share', text: `Of ${f.team}’s plays inside the 20, the percent that are passes (season vs the last ${RECENT}).` },
    trips: { title: 'Red-zone trips', text: `Drives ${f.team} reached the opponent’s 20, per game (from the defenses’ box scores).` },
    snaps: SNAP_INFO,
    rushTd: { title: 'Rush TDs', text: 'His own rushing TDs: they don’t count for this prop.' },
    ppg: { title: 'Points per game', text: `${f.team}’s points per game this season.` },
  }),
};

// ── QB interceptions (data, yes / no style; never a lean) ────────────────

export const PASS_INT_QB: MarketConfig = {
  stat: 'pass_int',
  position: 'QB',
  title: 'QB interceptions checks',
  leanMode: 'data',
  yes: { word: 'int' },
  preview: [
    { key: 'int4', kind: 'claim', dir: { by: 'sign' }, build: (f) => countLine(f, 'Threw an INT in', LAST) },
    {
      key: 'made',
      kind: 'claim',
      dir: { by: 'rank' },
      build: (f) => {
        const d = logFact(f, 'int');
        return d ? { label: `${f.opp} makes **${avg1(d.perGame)}** INTs / game, ${rankWords(d.rank, d.n, 'defense')}`, rank: rankOf(d) } : null;
      },
    },
    {
      key: 'teamAtt',
      kind: 'claim',
      dir: { by: 'trend' },
      build: (f) => {
        const t = teamTrend(f, (v) => v.passAtt);
        return t && t.recent !== null ? { label: `${f.team} pass attempts **${numTrend(t.season, t.recent)}** / game, last ${RECENT}`, from: t.season, to: t.recent } : null;
      },
    },
    scriptLine({ fav: 'fewer catch-up throws', dog: 'may force throws late' }),
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        {
          key: 'int4',
          kind: 'claim',
          idea: 'his',
          dir: { by: 'sign' },
          build: (f) => {
            const vals = valuesOf(f);
            const last = vals.slice(-LAST);
            if (last.length < LAST) return null;
            const k = last.filter((v) => v > f.line).length;
            const s = vals.filter((v) => v > f.line).length;
            return { label: `Games with an INT, last ${LAST}`, value: `${k} of ${LAST}`, x: k / LAST - s / vals.length };
          },
        },
        {
          key: 'intS',
          kind: 'fact',
          build: (f) => {
            const vals = valuesOf(f);
            return { label: 'Games with an INT, season', value: `${vals.filter((v) => v > f.line).length} of ${vals.length}` };
          },
        },
        {
          key: 'per100',
          kind: 'fact',
          build: (f) => {
            const r = per(sum(f.games, (g) => g.passInt ?? 0), sum(f.games, (g) => g.passAtt ?? 0));
            return r === null ? null : { label: 'INTs per 100 attempts, season', value: avg1(r * 100) };
          },
        },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        {
          key: 'made',
          kind: 'claim',
          dir: { by: 'rank' },
          build: (f) => {
            const d = logFact(f, 'int');
            return d ? { label: `${f.opp} INTs made / game`, value: defText(d), rank: rankOf(d) } : null;
          },
        },
        scriptRow({ fav: 'leads → fewer risky throws', dog: 'trails → riskier throws' }),
      ],
    },
    { title: 'What changed', rows: [passAttTrend()] },
  ],
  more: [{ key: 'fum', kind: 'fact', build: (f) => ({ label: 'Fumbles lost, season', value: String(sum(f.games, (g) => g.fumLost ?? 0)) }) }],
  charts: [
    {
      key: 'oppInt',
      build: (f) => {
        const s = logFact(f, 'int');
        const r = logFact(f, 'int', DEF_WINDOW);
        const bars: ChartBar[] = [];
        if (s) bars.push({ label: 'Season', value: s.perGame, display: avg1(s.perGame), rank: rankWords(s.rank, s.n, 'defense'), rowKey: 'made' });
        if (r) bars.push({ label: `Last ${r.games}`, value: r.perGame, display: avg1(r.perGame), rank: rankWords(r.rank, r.n, 'defense') });
        return { key: 'oppInt', title: `${f.opp} INTs made / game`, bars, tick: logLeague(f, 'int'), note: `Box scores. Ranks are out of ${s?.n ?? 32} defenses (most = picks off the most).` };
      },
    },
  ],
  weeks: {
    his: [attCol],
    def: {
      allowedLabel: 'INTs made',
      allowed: (c) => {
        const g = logWeek(c.f, c.f.opp, c.week);
        return g ? String(g.int) : '—';
      },
      whoLabel: 'QB that game',
      who: qbThatGame((w) => allowed(w, 'passInt')),
    },
  },
  dataNote: 'No lean ever: the price is the signal.',
  info: (f) => ({
    int4: { title: `Games with an INT, last ${LAST}`, text: `Games he threw at least one interception in his last ${LAST}, next to his season rate. INTs are noisy: past INTs explain little of the next game.` },
    intS: { title: 'Games with an INT, season', text: 'Games he threw at least one interception this season.' },
    per100: { title: 'INTs per 100 attempts', text: 'His interception rate this season.' },
    made: { title: 'INTs made', text: `Interceptions ${f.opp}’s defense makes per game this season (box scores), ranked. Most = picks off the most.` },
    script: SCRIPT_INFO(f),
    teamAtt: { title: 'Team pass attempts', text: `${f.team}’s passes per game this season vs the last ${RECENT}. More throws, more chances for an INT.` },
    fum: { title: 'Fumbles lost', text: 'His lost fumbles this season (another turnover, not part of this prop).' },
  }),
};

// ── QB anytime TD (data, yes / no; mostly rushing TDs) ───────────────────

const qbRzQ: DefQuery = { positions: 'QB', num: (r: Rows) => allowed(r.QB, 'rzAtt') };
/** His share of his team's red-zone carries, last 3. */
function rzCarryShare(f: PropFacts): { avg: number; share: number | null } | null {
  const a = avgWindow(f, rzOf, RECENT);
  if (a.recent === null) return null;
  const last = f.games.slice(-RECENT);
  let team = 0;
  for (const g of last) team += f.tables.teamWeek[g.team ?? f.team]?.[g.week]?.rzAtt ?? 0;
  return { avg: a.recent, share: per(sum(last, rzOf), team) };
}

export const ANYTIME_TD_QB: MarketConfig = {
  stat: 'anytime_td',
  position: 'QB',
  title: 'QB anytime TD checks',
  leanMode: 'data',
  yes: { word: 'td' },
  preview: [
    { key: 'scored', kind: 'claim', dir: { by: 'sign' }, build: (f) => countLine(f, 'Scored in') },
    {
      key: 'rzA',
      kind: 'claim',
      dir: { by: 'rank' },
      build: (f) => {
        const d = defFact(f, qbRzQ);
        return d ? { label: `${f.opp} allows **${avg1(d.perGame)}** red-zone QB carries / game, ${rankWords(d.rank, d.n, 'defense')}`, rank: rankOf(d) } : null;
      },
    },
    {
      key: 'rzT',
      kind: 'claim',
      dir: { by: 'trend' },
      build: (f) => {
        const a = avgWindow(f, rzOf, RECENT);
        return a.recent === null ? null : { label: `Red-zone carries **${numTrend(a.season, a.recent)}** / game, last ${RECENT}`, from: a.season, to: a.recent };
      },
    },
    {
      key: 'key',
      kind: 'fact',
      build: (f) => {
        const s = rzCarryShare(f);
        if (!s) return null;
        const share = s.share === null ? '' : ` · **${pct(s.share)}** of ${f.team}’s`;
        return { label: `**${avg1(s.avg)}** red-zone carries / game${share}, last ${RECENT}` };
      },
    },
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        {
          key: 'scored',
          kind: 'claim',
          idea: 'scored',
          dir: { by: 'sign' },
          build: (f) => {
            const vals = valuesOf(f);
            const last = vals.slice(-DEF_WINDOW);
            const k = last.filter((v) => v > f.line).length;
            const s = vals.filter((v) => v > f.line).length;
            return { label: `Games with a TD, season · last ${last.length}`, value: `${s} of ${vals.length} · ${k} of ${last.length}`, x: k / last.length - s / vals.length };
          },
        },
        { key: 'rzc', kind: 'fact', build: (f) => ({ label: 'Red-zone carries / game, season', value: avg1(avgWindow(f, rzOf).season) }) },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        {
          key: 'rzA',
          kind: 'claim',
          dir: { by: 'rank' },
          build: (f) => {
            const d = defFact(f, qbRzQ);
            return d ? { label: `${f.opp} red-zone QB carries allowed / game`, value: defText(d), rank: rankOf(d) } : null;
          },
        },
        {
          key: 'tdA',
          kind: 'claim',
          dir: { by: 'rank' },
          build: (f) => {
            const d = defFact(f, tdsAllowed('QB'));
            return d ? { label: `${f.opp} QB rush TDs allowed / game`, value: defText(d), rank: rankOf(d) } : null;
          },
        },
        impliedRow,
      ],
    },
    {
      title: 'What changed',
      rows: [
        {
          key: 'rzT',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const a = avgWindow(f, rzOf, RECENT);
            return a.recent === null ? null : { label: `Red-zone carries, season → last ${RECENT}`, value: numTrend(a.season, a.recent), from: a.season, to: a.recent };
          },
        },
        {
          key: 'rzRun',
          kind: 'fact',
          build: (f) => {
            const t = teamTrend(f, (v) => v.rzAtt, (v) => v.rzAtt + (v.rzPass ?? 0));
            return t && t.recent !== null ? { label: `Team red-zone carry share, last ${RECENT}`, value: pct(t.recent) } : null;
          },
        },
      ],
    },
  ],
  more: [
    {
      key: 'teamRushTd',
      kind: 'fact',
      build: (f) => {
        const t = teamTrend(f, (v) => v.rushTd ?? 0);
        return t ? { label: `${f.team} rush TDs / game`, value: avg1(t.season) } : null;
      },
    },
  ],
  charts: [defChart('oppRz', (f) => `${f.opp} vs QBs · red-zone carries / game`, qbRzQ, ['rzA'], avg1, (f) => `QB rows = every QB ${f.opp} faced, combined.`)],
  weeks: {
    his: [
      { label: 'Car', cell: ({ g }) => String(attOf(g)) },
      { label: 'RZ car', cell: ({ g }) => String(rzOf(g)) },
    ],
    def: {
      allowedLabel: 'QB RZ car',
      allowed: (c) => (c.rows.QB ? String(allowed(c.rows.QB, 'rzAtt')) : '—'),
      whoLabel: 'QB TD',
      who: qbThatGame((w) => allowed(w, 'rushTd') + allowed(w, 'recTd')),
    },
  },
  dataNote: 'One-way price: no over / under.',
  howNote: 'For a QB this is almost always a rushing TD: his passing TDs don’t count for him.',
  info: (f) => ({
    scored: { title: 'Games with a TD', text: `Games he scored a rushing or receiving TD himself, this season and his last ${DEF_WINDOW}.` },
    rzc: { title: 'Red-zone carries', text: 'His runs inside the opponent’s 20 (sneaks, goal-line runs) per game this season.' },
    rzA: { title: 'Red-zone QB carries allowed', text: `How often quarterbacks run inside the 20 against ${f.opp}, per game, ranked.` },
    tdA: { title: 'QB rush TDs allowed', text: `TDs quarterbacks score themselves against ${f.opp}, per game, ranked.` },
    implied: { title: 'Implied points', text: `Points the pregame line expects ${f.team} to score, next to its average. More points expected, more TD chances.` },
    rzT: { title: 'Red-zone carries trend', text: `His red-zone carries per game this season vs his last ${RECENT} games.` },
    rzRun: { title: 'Team red-zone carry share', text: `Of ${f.team}’s plays inside the 20 over the last ${RECENT} games, the percent that are runs.` },
    teamRushTd: { title: 'Team rush TDs', text: `${f.team}’s rushing TDs per game this season.` },
  }),
};

/** Every QB market this group builds (QB build order: rush yds → pass yds → attempts + completions → pass TDs → INTs + anytime TD). */
export const QB_CONFIGS: readonly MarketConfig[] = [RUSH_YD_QB, PASS_YD_QB, PASS_ATT_QB, PASS_CMP_QB, PASS_TD_QB, PASS_INT_QB, ANYTIME_TD_QB];
