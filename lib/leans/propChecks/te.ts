/**
 * TE prop checks (Round 04 registry, group "te", Part B agent B-te). Built from the DECIDED blocks in
 * docs/plans/leans/PROP_PROPOSALS.md (TE receptions · TE rec yds · TE anytime TD) and the gallery
 * round 2 (`mockups/2026-12-13-prop-gallery-all-positions.html`), with `./core` helpers only.
 *
 * TE = the RB rule: matchup rows read ALL TEs combined (every TE the defense faced), his part shows
 * as a share, plus one "vs TE1" row (the role log has TE1 only). Target share leads the usage rows,
 * not snaps: TEs block on many snaps, so snap share sits in More stats labeled "includes blocking".
 * Routes run aren't in Pare's data; targets per snap is the labeled stand-in.
 *
 * Defense numbers come from the weekly rows (`defFact` / `roleFact` / `topOfRoles`: games before the
 * week, no look-ahead), the game script from the pregame opener (`gameScript`).
 */

import type { PlayerGame, PropPosition } from '../types';
import type { AllowWeek } from '../tables';
import {
  allowed,
  avg1,
  avgLine,
  avgWindow,
  countLine,
  DEF_WINDOW,
  defFact,
  gameScript,
  LAST,
  leagueAvg,
  medianOf,
  num,
  numTrend,
  one,
  pct,
  pctTrend,
  per,
  positionShareTrend,
  rankScale,
  rankWords,
  RECENT,
  receiverBars,
  resultText,
  roleFact,
  roleOf,
  shareTrend,
  snapTrend,
  teamTrend,
  tdsAllowed,
  topOfRoles,
  valuesOf,
  whole,
  whoScored,
  type ChartBar,
  type ChartSpec,
  type DefFact,
  type DefQuery,
  type HisWeekCtx,
  type InfoText,
  type MarketConfig,
  type PropFacts,
  type RowOut,
  type RowSpec,
  type TopWeek,
  type WeekCol,
} from './core';

// ── shared TE helpers ───────────────────────────────────────────────────

type Rows = Partial<Record<PropPosition, AllowWeek>>;
type AllowKey = 'rec' | 'tgt' | 'recYd' | 'yac' | 'rzTgt';

/** All TEs combined, per game (season, or the last `last` games). */
const teQ = (k: AllowKey, last?: number): DefQuery => ({ positions: 'TE', num: (r: Rows) => allowed(r.TE, k), last });
/** All TEs combined, a rate (Σ a ÷ Σ b). */
const teRate = (a: AllowKey, b: AllowKey): DefQuery => ({ positions: 'TE', num: (r: Rows) => allowed(r.TE, a), den: (r: Rows) => allowed(r.TE, b) });

/** Season + last 6 of one TE number for tonight's defense (memoized per prop). */
interface SeasonRecent {
  season: DefFact | null;
  recent: DefFact | null;
}
const srMemo = new WeakMap<PropFacts, Map<string, SeasonRecent>>();
function seasonRecent(f: PropFacts, key: string, q: (last?: number) => DefQuery): SeasonRecent {
  let m = srMemo.get(f);
  if (!m) {
    m = new Map();
    srMemo.set(f, m);
  }
  let hit = m.get(key);
  if (!hit) {
    hit = { season: defFact(f, q()), recent: defFact(f, q(DEF_WINDOW)) };
    m.set(key, hit);
  }
  return hit;
}
const recSR = (f: PropFacts) => seasonRecent(f, 'rec', (l) => teQ('rec', l));
const ydsSR = (f: PropFacts) => seasonRecent(f, 'recYd', (l) => teQ('recYd', l));
const tdSR = (f: PropFacts) => seasonRecent(f, 'td', (l) => tdsAllowed('TE', l));
const rzSR = (f: PropFacts) => seasonRecent(f, 'rzTgt', (l) => teQ('rzTgt', l));

const rankOf = (d: DefFact | null) => (d ? { rank: d.rank, n: d.n } : null);
const rankText = (d: DefFact) => rankWords(d.rank, d.n, 'defense', d.tied);

/**
 * A season + last-6 matchup line points a way only when BOTH windows sit in the same half of the
 * league (PROP_PROPOSALS TE receptions draft: "agrees only when season + last 6 point the same
 * way"); otherwise it's mixed → no badge.
 */
function bothAgree(sr: SeasonRecent): number | null {
  if (!sr.season || !sr.recent) return null;
  const a = rankScale(sr.season.rank, sr.season.n);
  const b = rankScale(sr.recent.rank, sr.recent.n);
  if (a === null || b === null || a === 0 || b === 0 || a > 0 !== b > 0) return null;
  return a;
}

/** "SF allows **5.4** TE rec / game, 7th-most · **5.9** last 6". */
function matchupLine(f: PropFacts, sr: SeasonRecent, words: string, fmt: (n: number) => string): RowOut | null {
  if (!sr.season) return null;
  const recent = sr.recent ? ` · **${fmt(sr.recent.perGame)}** last ${sr.recent.games}` : '';
  return { label: `${f.opp} allows **${fmt(sr.season.perGame)}** ${words} / game, ${rankText(sr.season)}${recent}`, x: bothAgree(sr) };
}

const tgtOf = (g: PlayerGame) => g.tgt ?? 0;
const hasSnaps = (g: PlayerGame) => typeof g.snp === 'number' && g.snp > 0 && typeof g.tmSnp === 'number' && g.tmSnp > 0;
const snapCell = (g: PlayerGame) => (hasSnaps(g) ? pct((g.snp ?? 0) / (g.tmSnp ?? 1)) : '—');
const adotCell = (g: PlayerGame) => (tgtOf(g) > 0 ? avg1((g.air ?? 0) / tgtOf(g)) : '—');
const two = (n: number) => n.toFixed(2);

/** Targets per snap ("rough stand-in for routes"): Σ targets ÷ Σ snaps over games with snaps, season → last 3. */
function perSnapTrend(f: PropFacts): { season: number; recent: number | null } | null {
  const withSnaps = f.games.filter(hasSnaps);
  const calc = (gs: readonly PlayerGame[]) => per(gs.reduce((s, g) => s + tgtOf(g), 0), gs.reduce((s, g) => s + (g.snp ?? 0), 0));
  const season = calc(withSnaps);
  if (season === null) return null;
  const last = f.games.slice(-RECENT);
  return { season, recent: last.length >= RECENT && last.every(hasSnaps) ? calc(last) : null };
}

/** Season → last N when the recent window exists, else the season alone. */
const trendText = (t: { season: number; recent: number | null }, fmt: (a: number, b: number) => string, single: (a: number) => string) =>
  t.recent === null ? single(t.season) : fmt(t.season, t.recent);

/** His last-4 average of a stat (the "lean check 1" row's value). */
function lastAvg(f: PropFacts, value: (g: PlayerGame) => number): number | null {
  const last = f.games.slice(-LAST);
  return last.length < LAST ? null : last.reduce((s, g) => s + value(g), 0) / last.length;
}

/**
 * The other TE on his team (most targets per game among the bundle's TEs; the role log names TE1
 * only, so "TE2" = the busiest other TE). Null when the bundle has no other TE with a game.
 */
function otherTe(f: PropFacts): { name: string; label: string; tgt: { season: number; recent: number | null } } | null {
  const before = (g: PlayerGame) => g.week < f.week && (g.team ?? f.team) === f.team;
  const others = f.bundle.players
    .filter((p) => p.position === 'TE' && p.id !== f.prop.playerId && p.team === f.team)
    .map((p) => {
      const gs = (p.games ?? []).filter(before).sort((a, b) => a.week - b.week);
      const tg = gs.map(tgtOf);
      const last = tg.slice(-RECENT);
      return { p, games: gs.length, season: tg.length > 0 ? tg.reduce((s, x) => s + x, 0) / tg.length : 0, recent: last.length >= RECENT ? last.reduce((s, x) => s + x, 0) / last.length : null };
    })
    .filter((x) => x.games > 0)
    .sort((a, b) => b.season - a.season);
  const top = others[0];
  if (!top) return null;
  const mine = roleOf(f);
  const label = f.tables.roles[top.p.id] === 'TE1' ? 'TE1' : mine === 'TE1' ? 'TE2' : 'Other TE';
  return { name: top.p.name, label, tgt: { season: top.season, recent: top.recent } };
}

/** The defense's top TE each game (most catches), newest first, memoized per prop. */
const topMemo = new WeakMap<PropFacts, TopWeek[]>();
function topTe(f: PropFacts, shown: 'rec' | 'recYd'): TopWeek[] {
  let hit = topMemo.get(f);
  if (!hit) {
    hit = topOfRoles(f, ['TE1'], 'TE', (c) => c.rec, (c) => (shown === 'rec' ? c.rec : c.recYd), (w) => w.rec);
    topMemo.set(f, hit);
  }
  return hit;
}

// ── rows shared by the TE line props ────────────────────────────────────

/** "Receptions, last 4 avg" / "Rec yds, last 4 avg": lean check 1 (hits in his last 4). */
const avgRow = (label: string, value: (g: PlayerGame) => number, fmt: (n: number) => string): RowSpec => ({
  key: 'avg',
  kind: 'claim',
  dir: { by: 'signal', signal: 'l4Hits' },
  build: (f) => {
    const a = lastAvg(f, value);
    return a === null ? null : { label: `${label}, last ${LAST} avg`, value: fmt(a) };
  },
});

const medianRow: RowSpec = {
  key: 'median',
  kind: 'claim',
  dir: { by: 'signal', signal: 'medianEdge' },
  build: (f) => {
    const m = medianOf(valuesOf(f));
    return m === null ? null : { label: 'Median this season', value: one(m) };
  },
};

/** Target share of his team, season → last 3 (the TE usage headline; not snaps). */
const shareRow: RowSpec = {
  key: 'share',
  kind: 'claim',
  dir: { by: 'trend' },
  build: (f) => {
    const s = shareTrend(f, tgtOf, (t) => t.tgt);
    return s && s.recent !== null ? { label: `Share of ${f.team} targets, season → last ${RECENT}`, value: pctTrend(s.season, s.recent), from: s.season, to: s.recent } : null;
  },
};

const sharePreview: RowSpec = {
  key: 'share',
  kind: 'claim',
  dir: { by: 'trend' },
  build: (f) => {
    const s = shareTrend(f, tgtOf, (t) => t.tgt);
    return s && s.recent !== null ? { label: `Target share **${pctTrend(s.season, s.recent)}**, last ${RECENT}`, from: s.season, to: s.recent } : null;
  },
};

/** Snap share in More stats, labeled "includes blocking". */
const snapsMore: RowSpec = {
  key: 'snaps',
  kind: 'fact',
  build: (f) => {
    const s = snapTrend(f);
    return s ? { label: `Snap share (includes blocking), season → last ${RECENT}`, value: trendText(s, pctTrend, pct) } : null;
  },
};

/** Game script (pregame opener): spread + total → implied points vs his team's average. */
const scriptMore: RowSpec = {
  key: 'script',
  kind: 'fact',
  build: (f) => {
    const s = gameScript(f);
    if (!s) return null;
    return { label: `Game script: ${s.spreadText}, total ${one(s.total)}`, value: `implied ${avg1(s.implied)}${s.ppg === null ? '' : ` (avg ${avg1(s.ppg)})`}` };
  },
};

const sharedInfo = (f: PropFacts): Record<string, InfoText> => ({
  median: { title: 'Median', text: 'The middle number of his games this season: half above, half below. One big game moves it less than an average.' },
  share: { title: 'Share of team targets', text: `Of all passes ${f.team} throws, the percent aimed at him. Season vs his last ${RECENT} shows if his role is growing. For a TE this beats snaps: many of his snaps are blocking.` },
  snaps: { title: 'Snap share (includes blocking)', text: `Percent of ${f.team} offensive plays he is on the field for. TEs block on many of those snaps, so this overstates how often he runs a route.` },
  script: {
    title: 'Game script',
    text: `${f.team}’s pregame spread and total (the opening line), and the points that implies for ${f.team} next to what it averages. More points expected usually means more plays.`,
  },
  te1: { title: 'Vs TE1s', text: `What the main TE of each team ${f.opp} faced did, game by game. The TE1 label is a season-to-date target ranking, so that game’s TE1 is sometimes not the busiest TE.` },
});

// ── TE receptions ───────────────────────────────────────────────────────

const recChartTick = (f: PropFacts) => leagueAvg(f, teQ('rec'));

export const REC_TE: MarketConfig = {
  stat: 'rec',
  position: 'TE',
  title: 'TE receptions checks',
  leanMode: 'lean',
  howNote:
    'Routes run aren’t in Pare’s data: targets per snap is a rough stand-in, and snaps include blocking. Unders have done better on TE receptions in past checks (a hint, not proof).',
  preview: [
    { key: 'avg', kind: 'claim', dir: { by: 'signal', signal: 'l4Hits' }, build: (f) => avgLine(f, 'rec') },
    { key: 'allowS', kind: 'claim', dir: { by: 'sign' }, build: (f) => matchupLine(f, recSR(f), 'TE rec', avg1) },
    sharePreview,
    {
      key: 'teShare',
      kind: 'fact',
      build: (f) => {
        const s = positionShareTrend(f, 'TE', tgtOf, (w) => w.tgt);
        const t = avgWindow(f, tgtOf, RECENT).recent;
        if (!s || s.recent === null || t === null) return null;
        return { label: `**${pct(s.recent)}** of ${f.team} TE targets · **${avg1(t)}** targets / game, last ${RECENT}` };
      },
    },
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        avgRow('Receptions', (g) => g.rec, avg1),
        medianRow,
        {
          key: 'tgt',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const a = avgWindow(f, tgtOf);
            return a.recent === null ? null : { label: `Targets / game, season → last ${LAST}`, value: numTrend(a.season, a.recent), from: a.season, to: a.recent };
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
          dir: { by: 'rank' },
          build: (f) => {
            const d = recSR(f).season;
            return d ? { label: `${f.opp} TE catches allowed, season`, value: `${avg1(d.perGame)} · ${rankText(d)}`, rank: rankOf(d) } : null;
          },
        },
        {
          key: 'allowR',
          kind: 'claim',
          dir: { by: 'rank' },
          build: (f) => {
            const d = recSR(f).recent;
            return d ? { label: `${f.opp} TE catches allowed, last ${d.games}`, value: `${avg1(d.perGame)} · ${rankText(d)}`, rank: rankOf(d) } : null;
          },
        },
        {
          key: 'te1',
          // A fact until tested: the TE1 label is a season-to-date ranking (A4: wrong 16–20% of games).
          kind: 'fact',
          build: (f) => {
            const r = roleFact(f, 'TE1', (c) => c.rec);
            if (!r) return null;
            const n = r.cells.length;
            return { label: `${f.opp} vs TE1s, last ${n}`, value: `${avg1(r.avg)} · over ${f.line} in ${r.overs} of ${n}` };
          },
        },
        {
          key: 'catchA',
          kind: 'claim',
          dir: { by: 'rank' },
          build: (f) => {
            const d = defFact(f, teRate('rec', 'tgt'));
            return d ? { label: `${f.opp} catch rate allowed to TEs`, value: `${pct(d.perGame)} · ${rankText(d)}`, rank: rankOf(d) } : null;
          },
        },
      ],
    },
    {
      title: 'What changed',
      rows: [
        shareRow,
        {
          key: 'perSnap',
          kind: 'fact',
          build: (f) => {
            const t = perSnapTrend(f);
            return t ? { label: `Targets per snap (rough stand-in for routes), season → last ${RECENT}`, value: trendText(t, (a, b) => numTrend(a, b, two), two) } : null;
          },
        },
        {
          key: 'teShare',
          kind: 'fact',
          build: (f) => {
            const s = positionShareTrend(f, 'TE', tgtOf, (w) => w.tgt);
            return s ? { label: `Share of ${f.team} TE targets, season → last ${RECENT}`, value: trendText(s, pctTrend, pct) } : null;
          },
        },
      ],
    },
  ],
  more: [
    {
      key: 'pass',
      kind: 'fact',
      build: (f) => {
        const p = f.v2()?.mf.passRate;
        return p ? { label: `${f.team} pass rate`, value: `${pct(p.rate)} · ${rankWords(p.rank, p.n, 'passRate')}` } : null;
      },
    },
    {
      key: 'catchR',
      kind: 'fact',
      build: (f) => {
        const t = f.games.reduce((s, g) => s + tgtOf(g), 0);
        if (t === 0) return null;
        const rec = f.games.reduce((s, g) => s + g.rec, 0);
        return { label: 'Catch rate · drops', value: `${pct(rec / t)} · ${f.games.reduce((s, g) => s + (g.drop ?? 0), 0)}` };
      },
    },
    snapsMore,
    scriptMore,
    {
      key: 'te2',
      kind: 'fact',
      build: (f) => {
        const o = otherTe(f);
        return o ? { label: `${o.label}: ${o.name}, targets / game`, value: trendText(o.tgt, (a, b) => numTrend(a, b), avg1) } : null;
      },
    },
  ],
  charts: [
    {
      key: 'oppTe',
      build: (f) => {
        const sr = recSR(f);
        const bars: ChartBar[] = [];
        if (sr.season) bars.push({ label: 'Season', value: sr.season.perGame, display: avg1(sr.season.perGame), rank: rankText(sr.season), rowKey: 'allowS' });
        if (sr.recent) bars.push({ label: `Last ${sr.recent.games}`, value: sr.recent.perGame, display: avg1(sr.recent.perGame), rank: rankText(sr.recent), rowKey: 'allowR' });
        const n = sr.season?.n ?? sr.recent?.n ?? null;
        return {
          key: 'oppTe',
          title: `${f.opp} vs all TEs · catches / game`,
          bars,
          tick: recChartTick(f),
          note: `Line is ${f.prop.line} for ${f.first} alone.${n === null ? '' : ` Ranks are out of ${n} defenses.`}`,
        };
      },
    },
    receiversChart('rec', 'catches', avg1),
  ],
  weeks: {
    his: [
      { label: 'Tgt', cell: ({ g }) => String(tgtOf(g)) },
      { label: 'Share', cell: ({ g, tw }) => (tw && tw.tgt > 0 ? pct(tgtOf(g) / tw.tgt) : '—') },
      { label: 'Snap', cell: ({ g }) => snapCell(g) },
      { label: 'Tgt / snap', cell: ({ g }) => (hasSnaps(g) ? two(tgtOf(g) / (g.snp ?? 1)) : '—') },
      { label: 'aDOT', cell: ({ g }) => adotCell(g) },
    ],
    def: {
      allowedLabel: 'TE rec',
      allowed: (c) => num(allowed(c.rows.TE, 'rec')),
      whoLabel: 'Top TE that game',
      who: (c) => {
        const t = topTe(c.f, 'rec').find((w) => w.week === c.week)?.top;
        return t ? { value: t.value, over: t.over, name: t.sure ? t.name : null } : null;
      },
    },
  },
  watchText: {
    avg: (f) => {
      const a = lastAvg(f, (g) => g.rec);
      return a === null ? null : `${f.first} has averaged ${avg1(a)} catches over his last ${LAST} games.`;
    },
    median: (f) => {
      const m = medianOf(valuesOf(f));
      return m === null ? null : `His median this season is ${one(m)}, ${m > f.line ? 'above' : 'below'} the ${f.line} line.`;
    },
    tgt: (f) => {
      const a = avgWindow(f, tgtOf);
      return a.recent === null ? null : `His targets went from ${avg1(a.season)} to ${avg1(a.recent)} a game over his last ${LAST}.`;
    },
    allowS: (f) => {
      const d = recSR(f).season;
      return d ? `${f.opp} allows the ${rankText(d)} TE catches this season (${avg1(d.perGame)} a game).` : null;
    },
    allowR: (f) => {
      const d = recSR(f).recent;
      return d ? `Over its last ${d.games} games, ${f.opp} allows ${avg1(d.perGame)} TE catches a game (${rankText(d)}).` : null;
    },
    catchA: (f) => {
      const d = defFact(f, teRate('rec', 'tgt'));
      return d ? `TEs catch ${pct(d.perGame)} of their targets against ${f.opp} (${rankText(d)}).` : null;
    },
    share: (f) => {
      const s = shareTrend(f, tgtOf, (t) => t.tgt);
      return s && s.recent !== null ? `His share of ${f.team} targets went from ${pct(s.season)} to ${pct(s.recent)} the last ${RECENT} games.` : null;
    },
  },
  info: (f) => {
    const overNeeds = Math.floor(f.line) + 1;
    const underNeeds = Math.ceil(f.line) - 1;
    return {
      ...sharedInfo(f),
      avg: { title: `Receptions, last ${LAST}`, text: `His average catches over his last ${LAST} games. The line is ${f.line}: the over needs ${overNeeds} or more, the under ${underNeeds} or fewer.` },
      tgt: { title: 'Targets per game', text: `Passes thrown his way each game, season vs his last ${LAST}. Receptions come from targets.` },
      allowS: { title: 'TE catches allowed, season', text: `Catches ${f.opp} gives up to all tight ends combined per game this season, ranked against the other defenses.` },
      allowR: {
        title: `TE catches allowed, last ${DEF_WINDOW}`,
        text: `Same number, only ${f.opp}’s last ${DEF_WINDOW} games. Lower than the season means ${f.opp} has gotten tougher on TEs lately; higher means easier.`,
      },
      catchA: { title: 'Catch rate allowed to TEs', text: `When a pass goes to a tight end against ${f.opp}, the percent that get caught.` },
      perSnap: {
        title: 'Targets per snap',
        text: 'Targets divided by his offensive snaps: a rough stand-in for routes (Pare has no route data). Snaps include blocking, so it reads low for blocking TEs.',
      },
      teShare: { title: 'Share of team TE targets', text: `Of the passes ${f.team} throws to tight ends, the percent that go to him: shows if another TE is eating into his work.` },
      pass: { title: 'Pass rate', text: `Percent of ${f.team} plays that are passes.` },
      catchR: { title: 'Catch rate · drops', text: 'Percent of his targets he catches, and catchable balls he dropped.' },
      te2: { title: 'The other TE', text: `${f.team}’s next-busiest tight end by targets per game (season → last ${RECENT}). A rising number can cut into his targets.` },
    };
  },
};

// ── TE rec yds ──────────────────────────────────────────────────────────

/** "SF vs each receiver · <word> / game, last 6": WR1–3 + TE1 (gold: TE1) + all RBs. */
function receiversChart(k: 'rec' | 'recYd', word: string, fmt: (n: number) => string): ChartSpec {
  return {
    key: 'receivers',
    build: (f) => {
      const bars = receiverBars(f, (c) => (k === 'rec' ? c.rec : c.recYd), { mine: 'TE1' }).map((b): ChartBar => ({
        ...b,
        display: fmt(b.value),
        ...(b.label === 'TE1s' && k === 'rec' ? { rowKey: 'te1' } : {}),
      }));
      const rb = defFact(f, { positions: 'RB', num: (r: Rows) => allowed(r.RB, k), last: DEF_WINDOW });
      if (rb) bars.push({ label: 'RBs (all)', value: rb.perGame, display: fmt(rb.perGame) });
      bars.sort((a, b) => b.value - a.value);
      return {
        key: 'receivers',
        title: `${f.opp} vs each receiver · ${word} / game, last ${DEF_WINDOW}`,
        bars,
        note: 'WR / TE bars = one player in that role (TE1s = each team’s main TE). RBs = all backs combined.',
      };
    },
  };
}

const yptQ = teRate('recYd', 'tgt');

export const REC_YD_TE: MarketConfig = {
  stat: 'rec_yd',
  position: 'TE',
  title: 'TE rec yds checks',
  leanMode: 'lean',
  howNote: 'Routes run, alignment and coverage aren’t in Pare’s data, and his snaps include blocking.',
  preview: [
    { key: 'avg', kind: 'claim', dir: { by: 'signal', signal: 'l4Hits' }, build: (f) => avgLine(f, 'yds', whole) },
    { key: 'allowS', kind: 'claim', dir: { by: 'sign' }, build: (f) => matchupLine(f, ydsSR(f), 'TE yds', whole) },
    sharePreview,
    {
      key: 'ypt',
      kind: 'fact',
      build: (f) => {
        const t = avgWindow(f, tgtOf).recent;
        const d = defFact(f, yptQ);
        if (t === null || !d) return null;
        return { label: `**${avg1(t)}** targets / game, last ${LAST} · ${f.opp} allows **${avg1(d.perGame)}** yds per TE target` };
      },
    },
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        avgRow('Rec yds', (g) => g.rec_yd, whole),
        medianRow,
        {
          key: 'ypt',
          kind: 'fact',
          build: (f) => {
            const s = per(
              f.games.reduce((a, g) => a + g.rec_yd, 0),
              f.games.reduce((a, g) => a + tgtOf(g), 0),
            );
            if (s === null) return null;
            const last = f.games.slice(-LAST);
            const r = last.length >= LAST ? per(last.reduce((a, g) => a + g.rec_yd, 0), last.reduce((a, g) => a + tgtOf(g), 0)) : null;
            return { label: `Yds per target, season → last ${LAST}`, value: r === null ? avg1(s) : numTrend(s, r) };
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
          dir: { by: 'rank' },
          build: (f) => {
            const d = ydsSR(f).season;
            return d ? { label: `${f.opp} TE yds allowed, season`, value: `${whole(d.perGame)} · ${rankText(d)}`, rank: rankOf(d) } : null;
          },
        },
        {
          key: 'allowR',
          kind: 'claim',
          dir: { by: 'rank' },
          build: (f) => {
            const d = ydsSR(f).recent;
            return d ? { label: `${f.opp} TE yds allowed, last ${d.games}`, value: `${whole(d.perGame)} · ${rankText(d)}`, rank: rankOf(d) } : null;
          },
        },
        {
          key: 'yptA',
          kind: 'claim',
          dir: { by: 'rank' },
          build: (f) => {
            const d = defFact(f, yptQ);
            return d ? { label: `${f.opp} yds per target allowed to TEs`, value: `${avg1(d.perGame)} · ${rankText(d)}`, rank: rankOf(d) } : null;
          },
        },
        {
          key: 'yacA',
          kind: 'fact',
          build: (f) => {
            const d = defFact(f, teRate('yac', 'rec'));
            return d ? { label: `${f.opp} YAC allowed to TEs / catch`, value: `${avg1(d.perGame)} · ${rankText(d)}` } : null;
          },
        },
      ],
    },
    {
      title: 'What changed',
      rows: [
        shareRow,
        {
          key: 'adot',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const s = per(
              f.games.reduce((a, g) => a + (g.air ?? 0), 0),
              f.games.reduce((a, g) => a + tgtOf(g), 0),
            );
            const last = f.games.slice(-RECENT);
            const r = last.length >= RECENT ? per(last.reduce((a, g) => a + (g.air ?? 0), 0), last.reduce((a, g) => a + tgtOf(g), 0)) : null;
            return s === null || r === null ? null : { label: `aDOT, season → last ${RECENT}`, value: numTrend(s, r), from: s, to: r };
          },
        },
        {
          key: 'airShare',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const s = shareTrend(f, (g) => g.air ?? 0, (t) => t.air);
            return s && s.recent !== null ? { label: `Share of ${f.team} air yards, season → last ${RECENT}`, value: pctTrend(s.season, s.recent), from: s.season, to: s.recent } : null;
          },
        },
      ],
    },
  ],
  more: [
    snapsMore,
    scriptMore,
    {
      key: 'fd',
      kind: 'fact',
      build: (f) => {
        const a = avgWindow(f, (g) => g.recFd ?? 0);
        return f.games.length === 0 ? null : { label: `Receiving 1st downs / game, season${a.recent === null ? '' : ` → last ${LAST}`}`, value: a.recent === null ? avg1(a.season) : numTrend(a.season, a.recent) };
      },
    },
    {
      key: 'catchR',
      kind: 'fact',
      build: (f) => {
        const t = f.games.reduce((s, g) => s + tgtOf(g), 0);
        return t === 0 ? null : { label: 'Catch rate', value: pct(f.games.reduce((s, g) => s + g.rec, 0) / t) };
      },
    },
  ],
  charts: [
    {
      key: 'oppTe',
      build: (f) => {
        const sr = ydsSR(f);
        const bars: ChartBar[] = [];
        if (sr.season) bars.push({ label: 'Season', value: sr.season.perGame, display: whole(sr.season.perGame), rank: rankText(sr.season), rowKey: 'allowS' });
        if (sr.recent) bars.push({ label: `Last ${sr.recent.games}`, value: sr.recent.perGame, display: whole(sr.recent.perGame), rank: rankText(sr.recent), rowKey: 'allowR' });
        const n = sr.season?.n ?? sr.recent?.n ?? null;
        return {
          key: 'oppTe',
          title: `${f.opp} vs all TEs · rec yds / game`,
          bars,
          tick: leagueAvg(f, teQ('recYd')),
          note: `Line is ${f.prop.line} for ${f.first} alone.${n === null ? '' : ` Ranks are out of ${n} defenses.`}`,
        };
      },
    },
    receiversChart('recYd', 'rec yds', whole),
  ],
  weeks: {
    his: [
      { label: 'Rec', cell: ({ g }) => String(g.rec) },
      { label: 'Tgt', cell: ({ g }) => String(tgtOf(g)) },
      { label: 'aDOT', cell: ({ g }) => adotCell(g) },
      { label: 'YAC', cell: ({ g }) => String(g.yac ?? 0) },
      { label: 'Snap', cell: ({ g }) => snapCell(g) },
    ],
    def: {
      allowedLabel: 'TE yds',
      allowed: (c) => num(allowed(c.rows.TE, 'recYd')),
      extra: [{ label: 'TE YAC', cell: (c) => num(allowed(c.rows.TE, 'yac')) }],
      whoLabel: 'Top TE that game',
      who: (c) => {
        const t = topTe(c.f, 'recYd').find((w) => w.week === c.week)?.top;
        return t ? { value: t.value, over: t.over, name: t.sure ? t.name : null } : null;
      },
    },
  },
  watchText: {
    avg: (f) => {
      const a = lastAvg(f, (g) => g.rec_yd);
      return a === null ? null : `${f.first} has averaged ${whole(a)} yards over his last ${LAST} games.`;
    },
    median: (f) => {
      const m = medianOf(valuesOf(f));
      return m === null ? null : `His median this season is ${one(m)} yards, ${m > f.line ? 'above' : 'below'} the ${f.line} line.`;
    },
    allowS: (f) => {
      const d = ydsSR(f).season;
      return d ? `${f.opp} allows the ${rankText(d)} TE yards this season (${whole(d.perGame)} a game).` : null;
    },
    allowR: (f) => {
      const d = ydsSR(f).recent;
      return d ? `Over its last ${d.games} games, ${f.opp} allows ${whole(d.perGame)} TE yards a game (${rankText(d)}).` : null;
    },
    yptA: (f) => {
      const d = defFact(f, yptQ);
      return d ? `TE targets go for ${avg1(d.perGame)} yards each against ${f.opp} (${rankText(d)}).` : null;
    },
    share: (f) => {
      const s = shareTrend(f, tgtOf, (t) => t.tgt);
      return s && s.recent !== null ? `His share of ${f.team} targets went from ${pct(s.season)} to ${pct(s.recent)} the last ${RECENT} games.` : null;
    },
    adot: () => 'His targets are traveling a different distance downfield lately (aDOT).',
    airShare: (f) => {
      const s = shareTrend(f, (g) => g.air ?? 0, (t) => t.air);
      return s && s.recent !== null ? `His share of ${f.team} air yards went from ${pct(s.season)} to ${pct(s.recent)} the last ${RECENT} games.` : null;
    },
  },
  info: (f) => ({
    ...sharedInfo(f),
    avg: { title: `Rec yds, last ${LAST}`, text: `His average receiving yards over his last ${LAST} games, next to the ${f.line} line.` },
    ypt: { title: 'Yards per target', text: `His receiving yards divided by the passes thrown his way: what each look is worth. Season vs his last ${LAST}.` },
    allowS: { title: 'TE yds allowed, season', text: `Receiving yards ${f.opp} gives up to all tight ends combined per game this season, ranked against the other defenses.` },
    allowR: { title: `TE yds allowed, last ${DEF_WINDOW}`, text: `Same number, only ${f.opp}’s last ${DEF_WINDOW} games.` },
    yptA: { title: 'Yards per target allowed to TEs', text: `How far a pass to a tight end goes against ${f.opp}, on average (catches and misses).` },
    yacA: { title: 'YAC allowed to TEs', text: `Yards tight ends gain after the catch against ${f.opp}, per catch: how well it tackles TEs.` },
    adot: { title: 'aDOT', text: `Average depth of target: how far downfield his targets travel. Season vs his last ${RECENT}. Deeper targets mean bigger swings.` },
    airShare: { title: 'Share of team air yards', text: `Of all the yards ${f.team}’s passes travel in the air, the percent thrown to him: his slice of the downfield work.` },
    fd: { title: 'Receiving 1st downs', text: 'Catches that moved the chains, per game.' },
    catchR: { title: 'Catch rate', text: 'Percent of his targets he catches.' },
  }),
};

// ── TE anytime TD ───────────────────────────────────────────────────────

const rzOf = (g: PlayerGame) => g.rzTgt ?? 0;
const scored = (g: PlayerGame) => g.rush_td + g.rec_td > 0;

/** His TD games (season + last 6); x = last-6 rate − season rate (toward scoring = up). */
function tdRate(f: PropFacts): { k: number; n: number; s: number; all: number; x: number } | null {
  if (f.games.length === 0) return null;
  const last = f.games.slice(-DEF_WINDOW);
  const k = last.filter(scored).length;
  const s = f.games.filter(scored).length;
  return { k, n: last.length, s, all: f.games.length, x: k / last.length - s / f.games.length };
}

/** His team's points / game before the week (plain average from the box-score log). */
function teamPpg(f: PropFacts): number | null {
  const gs = f.bundle.teamLog.filter((g) => g.team === f.team && g.week < f.week);
  return gs.length === 0 ? null : gs.reduce((s, g) => s + g.points, 0) / gs.length;
}

const tdWeeks: readonly WeekCol<HisWeekCtx>[] = [
  { label: 'RZ tgt', cell: ({ g }) => String(rzOf(g)) },
  { label: 'Tgt', cell: ({ g }) => String(tgtOf(g)) },
  { label: 'Result', cell: ({ g, f }) => resultText(f.bundle.teamLog, g.team ?? f.team, g.week) ?? '—' },
];

export const TD_TE: MarketConfig = {
  stat: 'anytime_td',
  position: 'TE',
  title: 'TE anytime TD checks',
  leanMode: 'data',
  yes: { word: 'td' },
  dataNote: 'One-way price: no over / under.',
  howNote: 'Goal-line (inside the 10) looks and end-zone targets aren’t in Pare’s data: red-zone targets (inside the 20) stand in.',
  preview: [
    { key: 'rate', kind: 'claim', dir: { by: 'sign' }, build: (f) => countLine(f, 'Scored in') },
    { key: 'tdA', kind: 'claim', dir: { by: 'sign' }, build: (f) => matchupLine(f, tdSR(f), 'TE TDs', avg1) },
    {
      key: 'rzShareT',
      kind: 'claim',
      dir: { by: 'trend' },
      build: (f) => {
        const s = shareTrend(f, rzOf, (t) => t.rzTgt);
        return s && s.recent !== null ? { label: `Red-zone target share **${pctTrend(s.season, s.recent)}**, last ${RECENT}`, from: s.season, to: s.recent } : null;
      },
    },
    {
      key: 'teRz',
      kind: 'fact',
      build: (f) => {
        const s = positionShareTrend(f, 'TE', rzOf, (w) => w.rzTgt);
        const a = avgWindow(f, rzOf).season;
        return s ? { label: `**${avg1(a)}** red-zone targets / game · **${pct(s.season)}** of ${f.team} TE red-zone targets` } : null;
      },
    },
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        {
          key: 'rate',
          kind: 'claim',
          idea: 'scoring',
          dir: { by: 'sign' },
          build: (f) => {
            const t = tdRate(f);
            return t ? { label: `TD rate, season · last ${t.n}`, value: `${t.s} of ${t.all} · ${t.k} of ${t.n}`, x: t.x } : null;
          },
        },
        {
          key: 'rzPg',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const a = avgWindow(f, rzOf);
            return a.recent === null ? null : { label: `Red-zone targets / game, season → last ${LAST}`, value: numTrend(a.season, a.recent), from: a.season, to: a.recent };
          },
        },
        {
          key: 'rzShare',
          kind: 'fact',
          idea: 'rzShare',
          build: (f) => {
            const s = shareTrend(f, rzOf, (t) => t.rzTgt);
            return s ? { label: `Share of ${f.team} red-zone targets, season`, value: pct(s.season) } : null;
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
            const d = tdSR(f).season;
            return d ? { label: `${f.opp} TE TDs allowed / game, season`, value: `${avg1(d.perGame)} · ${rankText(d)}`, rank: rankOf(d) } : null;
          },
        },
        {
          key: 'rzA',
          kind: 'claim',
          dir: { by: 'sign' },
          build: (f) => {
            const sr = rzSR(f);
            if (!sr.season) return null;
            return {
              label: `${f.opp} TE red-zone targets allowed, season · last ${sr.recent?.games ?? DEF_WINDOW}`,
              value: sr.recent ? `${avg1(sr.season.perGame)} · ${avg1(sr.recent.perGame)}` : avg1(sr.season.perGame),
              x: bothAgree(sr),
            };
          },
        },
        {
          key: 'implied',
          kind: 'claim',
          dir: { by: 'sign' },
          build: (f) => {
            const s = gameScript(f);
            if (!s) return null;
            return { label: `${f.team} implied points${s.ppg === null ? '' : ` (avg ${avg1(s.ppg)})`}`, value: avg1(s.implied), x: s.ppg === null ? null : s.implied - s.ppg };
          },
        },
      ],
    },
    {
      title: 'What changed',
      rows: [
        {
          key: 'rzShareT',
          kind: 'claim',
          idea: 'rzShare',
          dir: { by: 'trend' },
          build: (f) => {
            const s = shareTrend(f, rzOf, (t) => t.rzTgt);
            return s && s.recent !== null ? { label: `Red-zone target share, season → last ${RECENT}`, value: pctTrend(s.season, s.recent), from: s.season, to: s.recent } : null;
          },
        },
        {
          key: 'teRz',
          kind: 'fact',
          build: (f) => {
            const s = positionShareTrend(f, 'TE', rzOf, (w) => w.rzTgt);
            return s ? { label: `Share of ${f.team} TE red-zone targets, season → last ${RECENT}`, value: trendText(s, pctTrend, pct) } : null;
          },
        },
      ],
    },
  ],
  more: [
    {
      key: 'teamRz',
      kind: 'fact',
      build: (f) => {
        const t = teamTrend(f, (v) => v.rzTgt + v.rzAtt);
        return t ? { label: `${f.team} red-zone looks / game (targets + carries), season → last ${RECENT}`, value: trendText(t, (a, b) => numTrend(a, b), avg1) } : null;
      },
    },
    {
      key: 'ppg',
      kind: 'fact',
      build: (f) => {
        const p = teamPpg(f);
        return p === null ? null : { label: `${f.team} points / game`, value: avg1(p) };
      },
    },
  ],
  charts: [
    {
      key: 'oppTeTd',
      build: (f) => {
        const sr = tdSR(f);
        const bars: ChartBar[] = [];
        if (sr.season) bars.push({ label: 'Season', value: sr.season.perGame, display: avg1(sr.season.perGame), rank: rankText(sr.season), rowKey: 'tdA' });
        if (sr.recent) bars.push({ label: `Last ${sr.recent.games}`, value: sr.recent.perGame, display: avg1(sr.recent.perGame), rank: rankText(sr.recent) });
        const n = sr.season?.n ?? sr.recent?.n ?? null;
        return {
          key: 'oppTeTd',
          title: `${f.opp} vs all TEs · TDs / game`,
          bars,
          tick: leagueAvg(f, tdsAllowed('TE')),
          note: `Rushing + receiving TDs by every TE ${f.opp} faced.${n === null ? '' : ` Ranks are out of ${n} defenses.`}`,
        };
      },
    },
  ],
  weeks: {
    his: tdWeeks,
    def: {
      allowedLabel: 'TE TDs',
      allowed: (c) => num(allowed(c.rows.TE, 'rushTd') + allowed(c.rows.TE, 'recTd')),
      whoLabel: 'Who scored',
      who: (c) => ({ text: whoScored(c.f, c.week, ['TE1'], allowed(c.rows.TE, 'rushTd') + allowed(c.rows.TE, 'recTd')) }),
    },
  },
  info: (f) => {
    const rz = rzSR(f);
    const rankLine = (d: DefFact | null, what: string) => (d ? `${what}: ${avg1(d.perGame)} a game (${rankText(d)}).` : '');
    return {
      rate: { title: 'TD rate', text: 'Games he scored a touchdown (rushing or receiving), this season and his last 6. TDs are rare, so small samples swing a lot.' },
      rzPg: { title: 'Red-zone targets', text: `Passes thrown his way inside the opponent’s 20, per game: where most TDs come from. Season vs his last ${LAST}.` },
      rzShare: { title: 'Share of team red-zone targets', text: `Of ${f.team}’s red-zone throws this season, the percent aimed at him.` },
      tdA: { title: 'TE TDs allowed', text: `Touchdowns ${f.opp} gives up to all tight ends combined per game this season, ranked against the other defenses.` },
      rzA: {
        title: 'TE red-zone targets allowed',
        text: `How often tight ends get looks inside the 20 against ${f.opp}. ${rankLine(rz.season, 'Season')} ${rankLine(rz.recent, `Last ${DEF_WINDOW}`)} It points one way only when both rank on the same side of the league.`.trim(),
      },
      implied: { title: 'Implied points', text: `Points the pregame line expects ${f.team} to score (from the spread and total), next to what ${f.team} averages. More points, more red-zone trips.` },
      rzShareT: { title: 'Red-zone target share trend', text: `His share of ${f.team}’s red-zone throws, season vs his last ${RECENT}: is he becoming (or losing) the red-zone option?` },
      teRz: { title: 'Share of team TE red-zone targets', text: `Of ${f.team}’s red-zone throws to tight ends, the percent that go to him: shows if another TE takes the goal-line looks.` },
      teamRz: { title: 'Team red-zone looks', text: `${f.team}’s red-zone targets + carries per game: a stand-in for red-zone trips (Pare has no offense trip count).` },
      ppg: {
        title: 'Points per game',
        text: `${f.team}’s plain average points this season. The implied-points row compares to this average pulled a little toward the league’s, so one blowout doesn’t skew it.`,
      },
    };
  },
};

/** Every TE market this group builds. */
export const TE_CONFIGS: readonly MarketConfig[] = [REC_TE, REC_YD_TE, TD_TE];
