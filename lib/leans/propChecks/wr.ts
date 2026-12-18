/**
 * WR prop checks (Round 04 registry, group "wr"; Part B agent B-wr). Built from the DECIDED blocks in
 * docs/plans/leans/PROP_PROPOSALS.md (WR receptions · WR rec yds · WR anytime TD) + the gallery
 * round 2 look (mockups/2026-12-13-prop-gallery-all-positions.html), using only `./core` helpers.
 *
 * Calls made here (listed in the Round 04 report, B-wr):
 * - Role rows ("LAR vs WR2s", "His-role WR") are FACTS, never a ✓ / ⚠: Part A's label check found the
 *   game's "WR1" isn't its top WR target-getter ~34% of the time.
 * - Game script = ONE merged row (spread + implied points); its way = the v2 `spreadScript` signal
 *   (receiving: getting points → may chase → over).
 * - Rec yds card line 1 = "averages X, last 4 · Y season" (gallery round, the later section); the
 *   median moves to More stats next to the average (it also stays a HIM check, as DECIDED).
 * - Anytime TD: end-zone targets don't exist in Pare's data (A4) → line 4 = red-zone targets only.
 *   Scoring rows point by his season scoring rate vs 50% (core `rules.ts` `tdScoringWay`; Round 07 A4, Kobe 2026-12-17).
 *   Red-zone TD % allowed reads "—" until the box-score cache holds red-zone TDs (A4).
 */

import { mean } from '@/lib/formulas/stats';
import type { AllowWeek, RoleCell } from '../tables';
import type { PlayerGame, PropPosition, Role } from '../types';
import {
  allowed,
  avg1,
  avgLine,
  countLine,
  DEF_WINDOW,
  defFact,
  defText,
  gameScript,
  LAST,
  leagueAvg,
  num,
  one,
  pct,
  pctTrend,
  rankWords,
  RECENT,
  receiverBars,
  redZoneTdPct,
  resultText,
  roleFact,
  roleOf,
  signed1,
  signedPct,
  shareTrend,
  snapTrend,
  tdsAllowed,
  teamTrend,
  whole,
  whoScored,
  type ChartBar,
  type DefQuery,
  type DefWeekCtx,
  type InfoText,
  type MarketConfig,
  type PropFacts,
  type RowOut,
  type WhoCell,
  SCORING_RULE_TEXT,
  TYPICAL_RULE_TEXT,
} from './core';

// ── shared WR helpers ───────────────────────────────────────────────────

type Rows = Partial<Record<PropPosition, AllowWeek>>;

const WR_ROLES: readonly Role[] = ['WR1', 'WR2', 'WR3'];
const sumOf = (gs: readonly PlayerGame[], v: (g: PlayerGame) => number) => gs.reduce((s, g) => s + v(g), 0);
const ratio = (a: number, b: number): number | null => (b > 0 ? a / b : null);
const tgtOf = (g: PlayerGame) => g.tgt ?? 0;

const signedTrend = (a: number, b: number) => `${signedPct(a)} → ${signedPct(b)}`;

/** His WR role going into the week (WR1 / WR2 / WR3), null = none / not a WR role. */
const wrRole = (f: PropFacts): Role | null => {
  const r = roleOf(f);
  return r && WR_ROLES.includes(r) ? r : null;
};

/** Per-game average of `value`: season → last N (null with fewer than N games). */
function perGameTrend(f: PropFacts, value: (g: PlayerGame) => number, n: number): { season: number; recent: number | null } | null {
  const season = mean(f.games.map(value));
  if (season === null) return null;
  const last = f.games.slice(-n);
  return { season, recent: last.length >= n ? (mean(last.map(value)) ?? null) : null };
}

/** Targets / game over his last 4 (null with fewer than 4 games). */
const tgtLast4 = (f: PropFacts) => perGameTrend(f, tgtOf, LAST)?.recent ?? null;

/** What tonight's defense allowed to all WRs (per game; a rate with `den`). */
const wrQuery = (k: keyof Pick<AllowWeek, 'rec' | 'recYd' | 'tgt' | 'air' | 'yac'>, last?: number, den?: (r: Rows) => number): DefQuery => ({
  positions: 'WR',
  num: (r) => allowed(r.WR, k),
  ...(den ? { den } : {}),
  ...(last ? { last } : {}),
});

/** The merged game-script row (one per prop): spread + implied points; its way = v2 `spreadScript`. */
function scriptRow(f: PropFacts): RowOut | null {
  const s = gameScript(f);
  if (!s) return null;
  const read = s.teamLine > 0 ? 'may chase' : s.teamLine < 0 ? 'may run late' : 'even game';
  return { label: `Game script: ${s.spreadText} · **${avg1(s.implied)}** implied`, value: read };
}

const scriptInfo = (f: PropFacts): InfoText => ({
  title: 'Game script',
  text: `${f.team}’s pregame spread and the points it implies for ${f.team}. A team getting points may chase and throw more late; a favorite may run the clock out.`,
});

/** The defense table's role header: "WR2 that game" (B-wr request 2); "His-role WR" without a WR role. */
const roleLabel = (f: PropFacts): string => {
  const role = wrRole(f);
  return role ? `${role} that game` : 'His-role WR';
};

/** "His-role WR" cell in the defense's week table: the same-role WR it faced that week (dot vs tonight's line). */
const roleWho =
  (value: (c: RoleCell) => number) =>
  (c: DefWeekCtx): WhoCell => {
    const role = wrRole(c.f);
    if (!role) return null;
    const cell = (c.f.tables.roleLog[c.f.opp]?.[role] ?? []).find((x) => x.week === c.week);
    if (!cell) return null;
    const v = value(cell);
    return { value: v, over: v > c.f.line, name: c.f.tables.names?.[cell.playerId] ?? null };
  };

/** SF vs each receiver role (his role gold) + one "RBs (all)" bar (every back combined, last 6). */
function receiversChart(f: PropFacts, value: (c: RoleCell) => number, rb: (r: Rows) => number, word: string, fmt: (n: number) => string) {
  const bars: ChartBar[] = receiverBars(f, value, { mine: wrRole(f) }).map((b) => ({ ...b, display: fmt(b.value) }));
  const backs = defFact(f, { positions: 'RB', num: rb, last: DEF_WINDOW });
  if (backs) bars.push({ label: 'RBs (all)', value: backs.perGame, display: fmt(backs.perGame) });
  bars.sort((a, b) => b.value - a.value);
  const role = wrRole(f);
  return {
    key: 'receivers',
    title: `${f.opp} vs each receiver · ${word} / game, last ${DEF_WINDOW}`,
    bars,
    note: `WR / TE bars = one player in that role. RBs = all backs combined.${role ? ` Gold = ${f.first}’s role (${role}).` : ''}`,
  };
}

/** "LAR vs all WRs" season vs last 6 (+ league tick). Season bar = the season check row. */
function allWrChart(f: PropFacts, key: 'rec' | 'recYd', word: string, fmt: (n: number) => string, seasonRow: string) {
  const s = defFact(f, wrQuery(key));
  const r = defFact(f, wrQuery(key, DEF_WINDOW));
  const bars: ChartBar[] = [];
  if (s) bars.push({ label: 'Season', value: s.perGame, display: fmt(s.perGame), rank: rankWords(s.rank, s.n, 'defense', s.tied), rowKey: seasonRow });
  if (r) bars.push({ label: `Last ${r.games}`, value: r.perGame, display: fmt(r.perGame), rank: rankWords(r.rank, r.n, 'defense', r.tied) });
  return {
    key: 'oppWr',
    title: `${f.opp} vs all WRs · ${word} / game`,
    bars,
    tick: leagueAvg(f, wrQuery(key)),
    note: `Line is ${f.prop.line} for ${f.first} alone.${s ? ` Ranks are out of ${s.n} defenses.` : ''}`,
  };
}

/** His-week cells shared by the WR tables. */
const snapCell = (g: PlayerGame) => (typeof g.snp === 'number' && typeof g.tmSnp === 'number' && g.tmSnp > 0 ? pct(g.snp / g.tmSnp) : '—');
const adotCell = (g: PlayerGame) => (tgtOf(g) > 0 ? signed1((g.air ?? 0) / tgtOf(g)) : '—');

/** A fact row: his role vs tonight's defense, last ≤ 6, with the overs vs tonight's line. */
function roleCheck(f: PropFacts, value: (c: RoleCell) => number, fmt: (n: number) => string): RowOut | null {
  const role = wrRole(f);
  const r = role ? roleFact(f, role, value) : null;
  if (!role || !r) return null;
  return { label: `${f.opp} vs ${role}s, last ${r.cells.length}`, value: `${fmt(r.avg)} · over ${f.prop.line} in ${r.overs} of ${r.cells.length}` };
}

/** Card line 2: "LAR allows **3.2** rec / game to WR2s, last 6 · 9th-fewest" (no role → all WRs, season · last 6). */
function rolePreview(f: PropFacts, value: (c: RoleCell) => number, key: 'rec' | 'recYd', word: string, fmt: (n: number) => string): RowOut | null {
  const role = wrRole(f);
  const r = role ? roleFact(f, role, value) : null;
  if (role && r) {
    const rank = r.rank ? ` · ${rankWords(r.rank.rank, r.rank.n)}` : '';
    return { label: `${f.opp} allows **${fmt(r.avg)}** ${word} / game to ${role}s, last ${r.cells.length}${rank}` };
  }
  const s = defFact(f, wrQuery(key));
  if (!s) return null;
  const last = defFact(f, wrQuery(key, DEF_WINDOW));
  return {
    label: `${f.opp} allows **${fmt(s.perGame)}** WR ${word} / game, ${rankWords(s.rank, s.n, 'defense', s.tied)}${last ? ` · **${fmt(last.perGame)}** last ${last.games}` : ''}`,
    windows: { season: { rank: s.rank, n: s.n }, recent: last ? { rank: last.rank, n: last.n } : null },
  };
}

const HOW_REC =
  'Pare has no slot / outside, route or coverage data for receivers: snaps and targets stand in. Unders have done better on this prop in past checks (a hint, not proof).';

// ── WR receptions ───────────────────────────────────────────────────────

const recValue = (c: RoleCell) => c.rec;

export const REC_WR: MarketConfig = {
  stat: 'rec',
  position: 'WR',
  title: 'WR receptions checks',
  leanMode: 'lean',
  howNote: HOW_REC,
  preview: [
    { key: 'avg', kind: 'claim', idea: 'typical', dir: { by: 'typical' }, build: (f) => avgLine(f, 'rec') },
    { key: 'role', kind: 'fact', build: (f) => rolePreview(f, recValue, 'rec', 'rec', avg1) },
    {
      key: 'share',
      kind: 'claim',
      dir: { by: 'signal', signal: 'usageTrend' },
      build: (f) => {
        const s = f.v2()?.mf.share;
        return s && s.recent !== null ? { label: `Target share **${pctTrend(s.season, s.recent)}**, last ${RECENT}` } : null;
      },
    },
    {
      key: 'key',
      kind: 'fact',
      build: (f) => {
        const t = tgtLast4(f);
        const eff = f.v2()?.mf.eff;
        if (t === null) return null;
        return { label: `**${avg1(t)}** targets / game${eff ? ` · ${f.opp} lets **${pct(eff.rate)}** get caught` : ''}` };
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
            const a = f.games.slice(-LAST);
            return a.length < LAST ? null : { label: `Receptions, last ${LAST} avg`, value: avg1(sumOf(a, (g) => g.rec) / a.length) };
          },
        },
        {
          key: 'median',
          kind: 'claim',
          idea: 'typical', dir: { by: 'typical' },
          build: (f) => {
            const m = f.v2()?.mf.median ?? null;
            return m === null ? null : { label: 'Median this season', value: one(m) };
          },
        },
        {
          key: 'tgt',
          kind: 'fact',
          build: (f) => {
            const t = perGameTrend(f, tgtOf, LAST);
            return t && t.recent !== null ? { label: `Targets / game, season → last ${LAST}`, value: `${avg1(t.season)} → ${avg1(t.recent)}` } : null;
          },
        },
        {
          key: 'catch',
          kind: 'fact',
          build: (f) => {
            const r = ratio(sumOf(f.games, (g) => g.rec), sumOf(f.games, tgtOf));
            return r === null ? null : { label: 'His catch rate', value: pct(r) };
          },
        },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        { key: 'role', kind: 'fact', build: (f) => roleCheck(f, recValue, avg1) },
        {
          key: 'allowS',
          kind: 'claim',
          dir: { by: 'signal', signal: 'oppAllow' },
          build: (f) => {
            const a = f.v2()?.mf.allow;
            return a ? { label: `${f.opp} WR catches allowed, season`, value: `${avg1(a.perGame)} · ${rankWords(a.rank, a.n, 'defense')}` } : null;
          },
        },
        {
          key: 'catchA',
          kind: 'claim',
          dir: { by: 'signal', signal: 'oppEff' },
          build: (f) => {
            const e = f.v2()?.mf.eff;
            return e ? { label: `${f.opp} catch rate allowed to WRs`, value: `${pct(e.rate)} · ${rankWords(e.rank, e.n, 'defense')}` } : null;
          },
        },
        { key: 'script', kind: 'claim', dir: { by: 'signal', signal: 'spreadScript' }, build: scriptRow },
      ],
    },
    {
      title: 'What changed',
      rows: [
        {
          key: 'share',
          kind: 'claim',
          dir: { by: 'signal', signal: 'usageTrend' },
          build: (f) => {
            const s = f.v2()?.mf.share;
            return s && s.recent !== null ? { label: `Share of ${f.team} targets, season → last ${RECENT}`, value: pctTrend(s.season, s.recent) } : null;
          },
        },
        {
          key: 'snaps',
          kind: 'fact',
          build: (f) => {
            const s = snapTrend(f);
            return s && s.recent !== null ? { label: `Snap share, season → last ${RECENT}`, value: pctTrend(s.season, s.recent) } : null;
          },
        },
      ],
    },
  ],
  more: [
    { key: 'drops', kind: 'fact', build: (f) => ({ label: 'Drops, season', value: num(sumOf(f.games, (g) => g.drop ?? 0)) }) },
    {
      key: 'pass',
      kind: 'fact',
      build: (f) => {
        const p = f.v2()?.mf.passRate;
        return p ? { label: `${f.team} pass rate`, value: `${pct(p.rate)} · ${rankWords(p.rank, p.n, 'passRate')}` } : null;
      },
    },
    {
      key: 'teamTgt',
      kind: 'fact',
      build: (f) => {
        const t = teamTrend(f, (v) => v.tgt);
        return t && t.recent !== null ? { label: `${f.team} targets / game, season → last ${RECENT}`, value: `${avg1(t.season)} → ${avg1(t.recent)}` } : null;
      },
    },
    {
      key: 'rzTgt',
      kind: 'fact',
      build: (f) => {
        const t = perGameTrend(f, (g) => g.rzTgt ?? 0, RECENT);
        return t && t.recent !== null ? { label: `Red-zone targets / game, season → last ${RECENT}`, value: `${avg1(t.season)} → ${avg1(t.recent)}` } : null;
      },
    },
  ],
  charts: [
    { key: 'oppWr', build: (f) => allWrChart(f, 'rec', 'catches', avg1, 'allowS') },
    { key: 'receivers', build: (f) => receiversChart(f, recValue, (r) => allowed(r.RB, 'rec'), 'catches', avg1) },
  ],
  weeks: {
    his: [
      { label: 'Tgt', cell: ({ g }) => String(tgtOf(g)) },
      { label: 'Share', cell: ({ g, tw }) => (tw && tw.tgt > 0 ? pct(tgtOf(g) / tw.tgt) : '—') },
      { label: 'Snap', cell: ({ g }) => snapCell(g) },
      { label: 'aDOT', cell: ({ g }) => adotCell(g) },
    ],
    def: {
      allowedLabel: 'WR rec',
      allowed: (c) => num(allowed(c.rows.WR, 'rec')),
      whoLabel: roleLabel,
      who: roleWho(recValue),
    },
  },
  watchText: {
    avg: (f) => {
      const a = f.games.slice(-LAST);
      return a.length < LAST ? null : `${f.first} has averaged ${avg1(sumOf(a, (g) => g.rec) / a.length)} catches over his last ${LAST} games.`;
    },
    median: (f) => {
      const m = f.v2()?.mf.median ?? null;
      return m === null ? null : `His median this season is ${one(m)}, ${m > f.line ? 'above' : 'below'} the ${f.line} line.`;
    },
    allowS: (f) => {
      const a = f.v2()?.mf.allow;
      return a ? `${f.opp} allows the ${rankWords(a.rank, a.n, 'defense')} WR catches this season (${avg1(a.perGame)} a game).` : null;
    },
    catchA: (f) => {
      const e = f.v2()?.mf.eff;
      return e ? `WRs catch ${pct(e.rate)} of their targets against ${f.opp} (${rankWords(e.rank, e.n, 'defense')}).` : null;
    },
    script: (f) => {
      const s = gameScript(f);
      return s ? `${s.spreadText}: ${s.teamLine > 0 ? 'getting points, so they may throw more late' : 'favored, so they may run the clock late'}.` : null;
    },
    share: (f) => {
      const s = f.v2()?.mf.share;
      return s && s.recent !== null ? `His share of ${f.team} targets went from ${pct(s.season)} to ${pct(s.recent)} the last ${RECENT} games.` : null;
    },
  },
  info: (f) => {
    const role = wrRole(f) ?? 'WR';
    return {
      avg: { title: `Receptions, last ${LAST}`, text: `His average catches over his last ${LAST} games. The line is ${f.line}: the over needs ${Math.floor(f.line) + 1} or more, the under ${Math.ceil(f.line) - 1} or fewer. ${TYPICAL_RULE_TEXT}` },
      median: { title: 'Median', text: `The middle number of his games this season: half above, half below. One big game moves it less than an average. ${TYPICAL_RULE_TEXT}` },
      tgt: { title: 'Targets per game', text: 'Passes thrown his way each game. Catches come from targets.' },
      catch: { title: 'His catch rate', text: 'Percent of the passes thrown his way that he caught this season.' },
      role: {
        title: `${f.opp} vs ${role}s`,
        text: `What ${f.opp} gave the ${role} it faced in each of its recent games (each team’s ${role} by its own target ranking). Labels can be off: a team’s “WR1” isn’t that game’s top WR about a third of the time, so this row never counts as a check.`,
      },
      allowS: { title: 'WR catches allowed, season', text: `Catches ${f.opp} gives up to all wide receivers per game this season, ranked against the other defenses.` },
      catchA: { title: 'Catch rate allowed to WRs', text: `When a pass goes to a wide receiver against ${f.opp}, the percent that get caught.` },
      script: scriptInfo(f),
      share: { title: 'Share of team targets', text: `Of all passes ${f.team} throws, the percent aimed at him. Season vs his last ${RECENT} shows if his role is growing.` },
      snaps: { title: 'Snap share', text: `Percent of ${f.team} offensive plays he is on the field for. Pare has no route data, so snaps stand in.` },
      drops: { title: 'Drops', text: 'Catchable passes he dropped this season.' },
      pass: { title: 'Pass rate', text: `Percent of ${f.team} plays that are passes. More passes, more targets to go around.` },
      teamTgt: { title: 'Team targets per game', text: `Passes ${f.team} throws to anyone each game: the pie his share comes from.` },
      rzTgt: { title: 'Red-zone targets', text: 'Passes thrown his way inside the opponent’s 20-yard line, per game.' },
    };
  },
};

// ── WR rec yds ──────────────────────────────────────────────────────────

const ydValue = (c: RoleCell) => c.recYd;

export const REC_YD_WR: MarketConfig = {
  stat: 'rec_yd',
  position: 'WR',
  title: 'WR rec yds checks',
  leanMode: 'lean',
  howNote: HOW_REC.replace('this prop', 'WR rec yds'),
  preview: [
    { key: 'avg', kind: 'claim', idea: 'typical', dir: { by: 'typical' }, build: (f) => avgLine(f, 'yds', whole) },
    { key: 'role', kind: 'fact', build: (f) => rolePreview(f, ydValue, 'recYd', 'yds', whole) },
    {
      key: 'air',
      kind: 'claim',
      dir: { by: 'trend' },
      build: (f) => {
        const s = shareTrend(f, (g) => g.air ?? 0, (t) => t.air);
        if (!s || s.recent === null) return null;
        // A negative share (most of his targets behind the line) reads "—", no arrow (A10 jargon).
        if (s.season < 0 || s.recent < 0) return { label: `Share of ${f.team} air yards **—** (his targets are mostly behind the line)` };
        return { label: `Share of ${f.team} air yards **${signedTrend(s.season, s.recent)}**, last ${RECENT}`, from: s.season, to: s.recent };
      },
    },
    {
      key: 'key',
      kind: 'fact',
      build: (f) => {
        const t = tgtLast4(f);
        const eff = f.v2()?.mf.eff;
        if (t === null) return null;
        return { label: `**${avg1(t)}** targets / game${eff ? ` · ${f.opp} allows **${avg1(eff.rate)}** yds per target` : ''}` };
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
            const a = f.games.slice(-LAST);
            return a.length < LAST ? null : { label: `Rec yds, last ${LAST} avg`, value: whole(sumOf(a, (g) => g.rec_yd) / a.length) };
          },
        },
        {
          key: 'median',
          kind: 'claim',
          idea: 'typical', dir: { by: 'typical' },
          build: (f) => {
            const m = f.v2()?.mf.median ?? null;
            return m === null ? null : { label: 'Median this season', value: whole(m) };
          },
        },
        {
          key: 'adot',
          kind: 'fact',
          build: (f) => {
            const r = ratio(sumOf(f.games, (g) => g.air ?? 0), sumOf(f.games, tgtOf));
            return r === null ? null : { label: 'aDOT (avg depth of target)', value: signed1(r) };
          },
        },
        {
          key: 'yac',
          kind: 'fact',
          build: (f) => {
            const r = ratio(sumOf(f.games, (g) => g.yac ?? 0), sumOf(f.games, (g) => g.rec));
            return r === null ? null : { label: 'Yds after catch / catch', value: avg1(r) };
          },
        },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        { key: 'role', kind: 'fact', build: (f) => roleCheck(f, ydValue, whole) },
        {
          key: 'allowS',
          kind: 'claim',
          dir: { by: 'signal', signal: 'oppAllow' },
          build: (f) => {
            const a = f.v2()?.mf.allow;
            return a ? { label: `${f.opp} WR rec yds allowed, season`, value: `${whole(a.perGame)} · ${rankWords(a.rank, a.n, 'defense')}` } : null;
          },
        },
        {
          key: 'ypt',
          kind: 'claim',
          dir: { by: 'signal', signal: 'oppEff' },
          build: (f) => {
            const e = f.v2()?.mf.eff;
            return e ? { label: `${f.opp} yds per WR target`, value: `${avg1(e.rate)} · ${rankWords(e.rank, e.n, 'defense')}` } : null;
          },
        },
        { key: 'script', kind: 'claim', dir: { by: 'signal', signal: 'spreadScript' }, build: scriptRow },
      ],
    },
    {
      title: 'What changed',
      rows: [
        {
          key: 'share',
          kind: 'fact',
          build: (f) => {
            const s = f.v2()?.mf.share;
            return s && s.recent !== null ? { label: `Share of ${f.team} targets, season → last ${RECENT}`, value: pctTrend(s.season, s.recent) } : null;
          },
        },
        {
          key: 'air',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const s = shareTrend(f, (g) => g.air ?? 0, (t) => t.air);
            if (!s || s.recent === null) return null;
            // Negative = most of his targets behind the line: "—", no arrow (A10 jargon).
            if (s.season < 0 || s.recent < 0) return { label: `Share of ${f.team} air yards, season → last ${RECENT}`, value: '—' };
            return { label: `Share of ${f.team} air yards, season → last ${RECENT}`, value: signedTrend(s.season, s.recent), from: s.season, to: s.recent };
          },
        },
      ],
    },
  ],
  more: [
    {
      key: 'medAvg',
      kind: 'fact',
      build: (f) => {
        const m = f.v2()?.mf.median ?? null;
        const a = mean(f.games.map((g) => g.rec_yd));
        return m === null || a === null ? null : { label: 'Median · average this season', value: `${whole(m)} · ${whole(a)}` };
      },
    },
    {
      key: 'fdTgt',
      kind: 'fact',
      build: (f) => {
        const r = ratio(sumOf(f.games, (g) => g.recFd ?? 0), sumOf(f.games, tgtOf));
        return r === null ? null : { label: '1st downs / target', value: pct(r) };
      },
    },
    {
      key: 'catchR',
      kind: 'fact',
      build: (f) => {
        const r = ratio(sumOf(f.games, (g) => g.rec), sumOf(f.games, tgtOf));
        return r === null ? null : { label: 'Catch rate · drops', value: `${pct(r)} · ${sumOf(f.games, (g) => g.drop ?? 0)}` };
      },
    },
    {
      key: 'pass',
      kind: 'fact',
      build: (f) => {
        const p = f.v2()?.mf.passRate;
        return p ? { label: `${f.team} pass rate`, value: `${pct(p.rate)} · ${rankWords(p.rank, p.n, 'passRate')}` } : null;
      },
    },
    {
      key: 'snaps',
      kind: 'fact',
      build: (f) => {
        const s = snapTrend(f);
        return s && s.recent !== null ? { label: `Snap share, season → last ${RECENT}`, value: pctTrend(s.season, s.recent) } : null;
      },
    },
    {
      key: 'deep',
      kind: 'fact',
      build: (f) => {
        const d = defFact(f, wrQuery('air', undefined, (r) => allowed(r.WR, 'tgt')));
        return d ? { label: `${f.opp} air yds allowed / WR target`, value: defText(d) } : null;
      },
    },
    {
      key: 'yacA',
      kind: 'fact',
      build: (f) => {
        const d = defFact(f, wrQuery('yac', undefined, (r) => allowed(r.WR, 'rec')));
        return d ? { label: `${f.opp} YAC allowed / WR catch`, value: defText(d) } : null;
      },
    },
  ],
  charts: [
    { key: 'oppWr', build: (f) => allWrChart(f, 'recYd', 'rec yds', whole, 'allowS') },
    { key: 'receivers', build: (f) => receiversChart(f, ydValue, (r) => allowed(r.RB, 'recYd'), 'rec yds', whole) },
  ],
  weeks: {
    his: [
      { label: 'Tgt', cell: ({ g }) => String(tgtOf(g)) },
      { label: 'Rec', cell: ({ g }) => String(g.rec) },
      { label: 'Air', cell: ({ g }) => num(g.air ?? 0) },
      { label: 'aDOT', cell: ({ g }) => adotCell(g) },
      { label: 'YAC', cell: ({ g }) => num(g.yac ?? 0) },
    ],
    def: {
      allowedLabel: 'WR yds',
      allowed: (c) => num(allowed(c.rows.WR, 'recYd')),
      whoLabel: roleLabel,
      who: roleWho(ydValue),
    },
  },
  watchText: {
    avg: (f) => {
      const a = f.games.slice(-LAST);
      return a.length < LAST ? null : `${f.first} has averaged ${whole(sumOf(a, (g) => g.rec_yd) / a.length)} yds over his last ${LAST} games.`;
    },
    median: (f) => {
      const m = f.v2()?.mf.median ?? null;
      return m === null ? null : `His median this season is ${whole(m)} yds, ${m > f.line ? 'above' : 'below'} the ${f.line} line.`;
    },
    allowS: (f) => {
      const a = f.v2()?.mf.allow;
      return a ? `${f.opp} allows the ${rankWords(a.rank, a.n, 'defense')} WR rec yds this season (${whole(a.perGame)} a game).` : null;
    },
    ypt: (f) => {
      const e = f.v2()?.mf.eff;
      return e ? `WRs gain ${avg1(e.rate)} yds per target against ${f.opp} (${rankWords(e.rank, e.n, 'defense')}).` : null;
    },
    script: (f) => {
      const s = gameScript(f);
      return s ? `${s.spreadText}: ${s.teamLine > 0 ? 'getting points, so they may throw more late' : 'favored, so they may run the clock late'}.` : null;
    },
    air: (f) => {
      const s = shareTrend(f, (g) => g.air ?? 0, (t) => t.air);
      return s && s.recent !== null ? `His share of ${f.team} air yards went from ${signedPct(s.season)} to ${signedPct(s.recent)} the last ${RECENT} games.` : null;
    },
  },
  info: (f) => {
    const role = wrRole(f) ?? 'WR';
    return {
      avg: { title: `Rec yds, last ${LAST}`, text: `His average receiving yards over his last ${LAST} games, vs the ${f.line} line. ${TYPICAL_RULE_TEXT}` },
      median: { title: 'Median', text: `The middle number of his games this season: half above, half below. Yards are lumpy, so one long catch moves the median less than the average. ${TYPICAL_RULE_TEXT}` },
      adot: { title: 'aDOT', text: 'Average depth of target: how far past the line of scrimmage his targets travel. Deeper = bigger swings, game to game.' },
      yac: { title: 'Yards after catch', text: 'Yards he gains after the catch, per catch.' },
      role: {
        title: `${f.opp} vs ${role}s`,
        text: `Yards ${f.opp} gave the ${role} it faced in each of its recent games (each team’s ${role} by its own target ranking). Labels can be off: a team’s “WR1” isn’t that game’s top WR about a third of the time, so this row never counts as a check.`,
      },
      allowS: { title: 'WR rec yds allowed, season', text: `Receiving yards ${f.opp} gives up to all wide receivers per game this season, ranked against the other defenses.` },
      ypt: { title: 'Yds per WR target', text: `Yards a pass to a wide receiver gains against ${f.opp}, per target.` },
      script: scriptInfo(f),
      share: { title: 'Share of team targets', text: `Of all passes ${f.team} throws, the percent aimed at him.` },
      air: { title: 'Share of team air yards', text: `Of all the yards ${f.team}’s passes travel in the air, the percent on throws to him: his slice of the downfield work. “—” when most of his targets are caught behind the line (a negative share means nothing useful).` },
      medAvg: { title: 'Median vs average', text: 'When the average is well above the median, a few big games are doing the lifting.' },
      fdTgt: { title: '1st downs per target', text: 'Percent of his targets that went for a first down.' },
      catchR: { title: 'Catch rate · drops', text: 'Percent of his targets he caught, and catchable balls he dropped.' },
      pass: { title: 'Pass rate', text: `Percent of ${f.team} plays that are passes.` },
      snaps: { title: 'Snap share', text: `Percent of ${f.team} offensive plays he is on the field for. Pare has no route data, so snaps stand in.` },
      deep: { title: 'Air yds allowed per WR target', text: `How far downfield passes to WRs travel against ${f.opp}. High = it gives up deep shots.` },
      yacA: { title: 'YAC allowed per WR catch', text: `Yards WRs add after the catch against ${f.opp}. High = it misses tackles or plays soft.` },
    };
  },
};

// ── WR anytime TD (Data only) ───────────────────────────────────────────

/** Games with a TD ÷ games over his last N (season with `n` null). */
function scoreRate(f: PropFacts, n: number | null): { k: number; games: number; rate: number } | null {
  const gs = n === null ? f.games : f.games.slice(-n);
  if (gs.length === 0) return null;
  const k = gs.filter((g) => g.rush_td + g.rec_td > 0).length;
  return { k, games: gs.length, rate: k / gs.length };
}

const rzShare = (f: PropFacts) => shareTrend(f, (g) => g.rzTgt ?? 0, (t) => t.rzTgt);

export const TD_WR: MarketConfig = {
  stat: 'anytime_td',
  position: 'WR',
  title: 'WR anytime TD checks',
  leanMode: 'data',
  yes: { word: 'td' },
  dataNote: 'One-way price: no over / under to grade. Sandbox test planned.',
  howNote: 'Pare has red-zone targets (inside the 20), not end-zone targets.',
  preview: [
    // TD "Scored in" row: season scoring rate vs 50% (Kobe 2026-12-17, replaces 2026-12-14 "last 6 vs season"; core rules.ts).
    { key: 'scoredL6', kind: 'claim', dir: { by: 'scoring' }, build: (f) => countLine(f, 'Scored in') },
    {
      key: 'defTdS',
      kind: 'claim',
      dir: { by: 'windows' },
      build: (f) => {
        const s = defFact(f, tdsAllowed('WR'));
        if (!s) return null;
        const r = defFact(f, tdsAllowed('WR', DEF_WINDOW));
        return {
          label: `${f.opp} allows **${avg1(s.perGame)}** WR TDs / game, ${rankWords(s.rank, s.n, 'defense', s.tied)}${r ? ` · **${avg1(r.perGame)}** last ${r.games}` : ''}`,
          windows: { season: { rank: s.rank, n: s.n }, recent: r ? { rank: r.rank, n: r.n } : null },
        };
      },
    },
    {
      key: 'rzShare',
      kind: 'claim',
      dir: { by: 'trend' },
      build: (f) => {
        const s = rzShare(f);
        return s && s.recent !== null ? { label: `Red-zone target share **${pctTrend(s.season, s.recent)}**, last ${RECENT}`, from: s.season, to: s.recent } : null;
      },
    },
    {
      key: 'rzTgt',
      kind: 'claim',
      dir: { by: 'trend' },
      build: (f) => {
        const t = perGameTrend(f, (g) => g.rzTgt ?? 0, LAST);
        return t && t.recent !== null ? { label: `**${avg1(t.recent)}** red-zone targets / game, last ${LAST} · **${avg1(t.season)}** season`, from: t.season, to: t.recent } : null;
      },
    },
  ],
  groups: [
    {
      title: 'Him',
      rows: [
        {
          key: 'scoredL6',
          kind: 'claim',
          idea: 'scoring',
          dir: { by: 'scoring' },
          build: (f) => {
            // Same rule as the card's "Scored in" row (season rate vs 50%, last 6 across it → mixed; rules.ts).
            const r = scoreRate(f, DEF_WINDOW);
            const s = scoreRate(f, null);
            return r && s ? { label: `Games with a TD, last ${r.games}`, value: `${r.k} of ${r.games}`, x: r.rate - s.rate } : null;
          },
        },
        {
          key: 'scoredS',
          kind: 'fact',
          build: (f) => {
            const s = scoreRate(f, null);
            return s ? { label: 'Season TD rate', value: `${s.k} of ${s.games} (${pct(s.rate)})` } : null;
          },
        },
        {
          key: 'rzTgt',
          kind: 'claim',
          dir: { by: 'trend' },
          build: (f) => {
            const t = perGameTrend(f, (g) => g.rzTgt ?? 0, LAST);
            return t && t.recent !== null ? { label: `Red-zone targets / game, season → last ${LAST}`, value: `${avg1(t.season)} → ${avg1(t.recent)}`, from: t.season, to: t.recent } : null;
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
            const s = defFact(f, tdsAllowed('WR'));
            return s ? { label: `${f.opp} WR TDs allowed, season`, value: defText(s), rank: s } : null;
          },
        },
        {
          key: 'defTdR',
          kind: 'claim',
          idea: 'defTd',
          dir: { by: 'rank' },
          build: (f) => {
            const r = defFact(f, tdsAllowed('WR', DEF_WINDOW));
            return r ? { label: `${f.opp} WR TDs allowed, last ${r.games}`, value: defText(r), rank: r } : null;
          },
        },
        {
          key: 'rzPct',
          kind: 'claim',
          dir: { by: 'rank' },
          build: (f) => {
            const r = redZoneTdPct(f);
            // No red-zone TD counts in the box-score cache yet (A4) → "—", no way.
            return { label: `${f.opp} red-zone TD % allowed`, value: r ? `${pct(r.rate)} · ${rankWords(r.rank, r.n, 'defense')}` : '—', rank: r };
          },
        },
        {
          key: 'implied',
          kind: 'fact',
          build: (f) => {
            const s = gameScript(f);
            return s ? { label: `${f.team} implied points${s.ppg === null ? '' : ` (avg ${avg1(s.ppg)})`}`, value: avg1(s.implied) } : null;
          },
        },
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
            const s = rzShare(f);
            return s && s.recent !== null ? { label: `Red-zone target share, season → last ${RECENT}`, value: pctTrend(s.season, s.recent), from: s.season, to: s.recent } : null;
          },
        },
        {
          key: 'tgtShare',
          kind: 'fact',
          build: (f) => {
            const s = shareTrend(f, tgtOf, (t) => t.tgt);
            return s && s.recent !== null ? { label: `Share of ${f.team} targets, season → last ${RECENT}`, value: pctTrend(s.season, s.recent) } : null;
          },
        },
      ],
    },
  ],
  more: [
    {
      key: 'tds',
      kind: 'fact',
      build: (f) => ({ label: 'His TDs this season: rec · rush', value: `${sumOf(f.games, (g) => g.rec_td)} · ${sumOf(f.games, (g) => g.rush_td)}` }),
    },
    {
      key: 'teamRz',
      kind: 'fact',
      build: (f) => {
        const t = teamTrend(f, (v) => v.rzTgt);
        return t && t.recent !== null ? { label: `${f.team} red-zone targets / game, season → last ${RECENT}`, value: `${avg1(t.season)} → ${avg1(t.recent)}` } : null;
      },
    },
    {
      key: 'ppg',
      kind: 'fact',
      build: (f) => {
        const pts = f.bundle.teamLog.filter((g) => g.team === f.team && g.week < f.week).map((g) => g.points);
        const m = mean(pts);
        return m === null ? null : { label: `${f.team} points / game`, value: avg1(m) };
      },
    },
  ],
  charts: [
    {
      key: 'oppTd',
      build: (f) => {
        const s = defFact(f, tdsAllowed('WR'));
        const r = defFact(f, tdsAllowed('WR', DEF_WINDOW));
        const bars: ChartBar[] = [];
        if (s) bars.push({ label: 'Season', value: s.perGame, display: avg1(s.perGame), rank: rankWords(s.rank, s.n, 'defense', s.tied), rowKey: 'defTdS' });
        if (r) bars.push({ label: `Last ${r.games}`, value: r.perGame, display: avg1(r.perGame), rank: rankWords(r.rank, r.n, 'defense', r.tied), rowKey: 'defTdR' });
        return {
          key: 'oppTd',
          title: `${f.opp} vs all WRs · TDs / game`,
          bars,
          tick: leagueAvg(f, tdsAllowed('WR')),
          note: `Rush + receiving TDs by every WR ${f.opp} faced.${s ? ` Ranks are out of ${s.n} defenses.` : ''}`,
        };
      },
    },
  ],
  weeks: {
    his: [
      { label: 'Tgt', cell: ({ g }) => String(tgtOf(g)) },
      { label: 'RZ tgt', cell: ({ g }) => String(g.rzTgt ?? 0) },
      { label: 'Result', cell: ({ g, f }) => resultText(f.bundle.teamLog, g.team ?? f.team, g.week) ?? '—' },
    ],
    def: {
      allowedLabel: 'WR TDs',
      allowed: (c) => num(allowed(c.rows.WR, 'recTd') + allowed(c.rows.WR, 'rushTd')),
      whoLabel: 'Who scored',
      who: (c) => ({ text: whoScored(c.f, c.week, WR_ROLES, allowed(c.rows.WR, 'recTd') + allowed(c.rows.WR, 'rushTd')) }),
    },
  },
  info: (f) => ({
    scoredL6: { title: 'Games with a TD', text: `How many of his last ${DEF_WINDOW} games he scored in (rush or catch), next to his season rate. TDs repeat poorly week to week, so volume near the end zone matters more. ${SCORING_RULE_TEXT}` },
    scoredS: { title: 'Season TD rate', text: 'Games he scored in this season: the baseline his last 6 is read against.' },
    rzTgt: { title: 'Red-zone targets', text: 'Passes thrown his way inside the opponent’s 20, per game. Most receiving TDs start there. Pare has no end-zone target data.' },
    defTdS: { title: 'WR TDs allowed, season', text: `TDs ${f.opp} gives up to all wide receivers per game this season, ranked against the other defenses.` },
    defTdR: { title: `WR TDs allowed, last ${DEF_WINDOW}`, text: `Same number, only ${f.opp}’s last ${DEF_WINDOW} games.` },
    rzPct: { title: 'Red-zone TD % allowed', text: `When an offense gets inside ${f.opp}’s 20, how often it scores a TD. Shows “—” until Pare has the red-zone TD counts for ${f.opp}’s games.` },
    implied: { title: 'Implied points', text: `Points the pregame line expects ${f.team} to score (from the spread and total), next to what ${f.team} averages. More points, more TD chances.` },
    rzShare: { title: 'Red-zone target share', text: `Of ${f.team}’s passes inside the 20, the percent thrown to him. Season vs his last ${RECENT}.` },
    tgtShare: { title: 'Share of team targets', text: `Of all passes ${f.team} throws, the percent aimed at him.` },
    tds: { title: 'His TDs', text: 'Receiving and rushing TDs this season. Anytime TD counts both.' },
    teamRz: { title: 'Team red-zone targets', text: `Passes ${f.team} throws inside the 20 each game, to anyone.` },
    ppg: { title: 'Points per game', text: `${f.team}’s points per game this season.` },
  }),
};

/** Every WR market this group builds. */
export const WR_CONFIGS: readonly MarketConfig[] = [REC_WR, REC_YD_WR, TD_WR];
