/**
 * Prop checks core (Round 04, docs/plans/leans/prompts/04-all-positions.md A6 + A7) — the shared
 * types + helpers every market config (rb.ts / wr.ts / te.ts / qb.ts) builds on. Pure. DISPLAY
 * ONLY: the lean is still v1 (3 checks, all agree) and nothing here feeds it; the tally is a
 * count of the rows below, never a lean.
 *
 * A config declares, per prop: the 4 preview lines, the checks (HIM / MATCHUP / WHAT CHANGED),
 * charts, week-by-week columns (his + the defense's), More stats, info texts and its lean mode.
 * Each row is a CLAIM (it points a way) or a FACT (never a side). A claim's way comes from its
 * direction rule, read on the numbers its `build` returns:
 *
 *   signal  an existing v2 / Round 02 signal x (RB receptions, unchanged from Round 03)
 *   line    `at` vs the prop line (above = up)
 *   trend   `to` vs `from` (season → recent: up = up)
 *   rank    `rank` of `n`, #1 = allows the LEAST: the "most" half = up
 *   sign    `x` itself (+ = up)
 *   invert  flips any of them (e.g. more 0-TD games = down)
 *
 * Up / down → the badge: with a lean, agrees ✓ / watch ⚠; with no lean or "Data only", ▲ / ▼
 * (TD: toward scoring / against; INT: toward an INT / against). Facts: no badge.
 *
 * No look-ahead: every number comes from games before the prop's week — the player's
 * (`gamesBefore`), the tables' weekly rows (`tablesBefore`; the defense helpers here read only
 * `allowWeeks`, never the uncut season `allow`), the box-score log (`defenseLog`, cut by week)
 * and the PREGAME line (`pregameOdds`: today's pregame line, never live; Round 07 A1).
 */

import { impliedProb } from '@/lib/formulas/odds';
import type { DefenseGame } from '@/lib/myteam/defenseProfile';
import { mean, percentile, shrink } from '@/lib/formulas/stats';
import { rankAll } from '@/lib/ranking';
import type { MatchupOdds } from '@/lib/schedule';
import { ordinalSuffix } from '@/utils/ordinal';
import { LEAN_CONFIG } from '../config';
import { gamesBefore, type EvaluatedProp } from '../evaluate';
import { num, pct } from '../format';
import { lineFor } from '../gameLean';
import type { GameMarket } from '../market';
import { tablesBefore } from '../matchupData';
import { effectiveLine, propHits, statValue, type PropHit } from '../propLean';
import type { PropOffer } from '../propLines';
import { cellValue, computeSignals, isLineStat, matchupFacts, type LineStat, type MatchupFacts, type PropContext, type SignalId } from '../propSignals';
import { defVsBackfield } from '../research/rbSignals';
import type { AllowWeek, PropTables, RoleCell, TeamWeekVolume } from '../tables';
import type { LeansBundle, PlayerGame, PropPosition, PropSide, PropStat, Role, SavedProp, TeamGame } from '../types';
import type { LeanMode } from './mode';
import { tdScoringWay, twoWindowWay, typicalGameWay, type Way } from './rules';

export { leanModeOf, type LeanMode } from './mode';

const CFG = LEAN_CONFIG.propV2;
const HALF = CFG.half;
/** "last 4" (his recent form), "last 3" (role trends), "last 6" (a defense lately). */
export const LAST = LEAN_CONFIG.lastN;
export const RECENT = CFG.recentGames;
export const DEF_WINDOW = 6;
/** Game-log bars on the card + page: his last 6 games. */
export const BARS_SHOWN = LEAN_CONFIG.prop.dotsShown;

// ── number words ────────────────────────────────────────────────────────

/** 2 → "2", 2.25 → "2.3" (one decimal unless whole). */
export const one = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
/** Always one decimal: 1.8, 2.0. */
export const avg1 = (n: number) => n.toFixed(1);
/** Whole number: 68.4 → "68". */
export const whole = (n: number) => String(Math.round(n));
/** "6% → 13%". */
export const pctTrend = (a: number, b: number) => `${pct(a)} → ${pct(b)}`;
/** "2.2 → 2.8". */
export const numTrend = (a: number, b: number, f: (n: number) => string = avg1) => `${f(a)} → ${f(b)}`;
export { num, pct };

/**
 * Negative numbers read with a real minus (−0.3, −3%), like `num`; a rounded "-0.0" / "-0%" reads
 * 0 (B-wr, promoted in Part C). Only air yards go negative today (throws behind the line).
 */
export const minus = (text: string) => (/[1-9]/.test(text) ? text.replace(/^-/, '−') : text.replace(/^-/, ''));
/** One decimal with a real minus: −0.3. */
export const signed1 = (n: number) => minus(avg1(n));
/** Percent with a real minus: −3%. */
export const signedPct = (n: number) => minus(pct(n));

// ── rank words ──────────────────────────────────────────────────────────

/**
 * Which way #1 points. `defense`: #1 = allows the LEAST (rating.ts / oppAllow convention).
 * `passRate`: #1 = the most pass-heavy offense. `most`: #1 = the most of anything (a team stat).
 */
export type RankConvention = 'defense' | 'passRate' | 'most';

const RANK_WORDS: Readonly<Record<RankConvention, { first: string; last: string }>> = {
  defense: { first: 'fewest', last: 'most' },
  passRate: { first: 'most', last: 'least' },
  most: { first: 'most', last: 'fewest' },
};

/**
 * A rank in words, counted from the nearer end (Kobe 2026-12-13: "2nd-most", not "#31").
 * Defense: #11 of 32 → "11th-fewest", #31 → "2nd-most", #32 → "most". Pass rate: #1 → "most",
 * #30 of 32 → "3rd-least". Top half (rank ≤ n / 2) counts from #1, the rest from #n. Tied ranks
 * read "tied …". Out of range → "—".
 */
export function rankWords(rank: number, n: number, convention: RankConvention = 'defense', tied = false): string {
  if (!Number.isInteger(rank) || !Number.isInteger(n) || n < 1 || rank < 1 || rank > n) return '—';
  const words = RANK_WORDS[convention];
  const top = rank <= n * HALF;
  const k = top ? rank : n + 1 - rank;
  const word = top ? words.first : words.last;
  const text = k === 1 ? word : `${k}${ordinalSuffix(k)}-${word}`;
  return tied ? `tied ${text}` : text;
}

/** Rank → −1 … +1: −1 = #1, +1 = #n (the far end). */
export function rankScale(rank: number, n: number): number | null {
  const range = (n - 1) * HALF;
  return range > 0 ? (rank - (n + 1) * HALF) / range : null;
}

// ── pregame line ────────────────────────────────────────────────────────

/** The scoreboard's odds shape from a home spread + total. */
function oddsFrom(spread: number, total: number, away: string, home: string): MatchupOdds {
  const spreadLine = spread === 0 ? null : spread < 0 ? { team: home, line: spread } : { team: away, line: -spread };
  return { spread: spreadLine ? `${spreadLine.team} ${spreadLine.line}` : 'EVEN', overUnder: total, spreadLine, moneyline: null };
}

/**
 * The line every SHOWN number reads (game-script rows, implied points, the "What changed" / "Game"
 * rows, row arrows, the full-page tally; Round 07 A1): today's PREGAME line. The game market comes
 * from ESPN's pregame book (in-game "Live" books are skipped, `pregameBook`), so its `current` is
 * the line now before kickoff and the last pregame line (the close) after it — never a live line.
 * Per number: `current`, else the opener; without a market line → the scoreboard's (always pregame:
 * ESPN drops odds once a game is live). Display only: no lean reads odds (`evaluateAutoProp`).
 */
export function pregameOdds(market: GameMarket | null | undefined, odds: MatchupOdds | null, away: string, home: string): MatchupOdds | null {
  const spread = market?.homeSpread.current ?? market?.homeSpread.open ?? null;
  const total = market?.total.current ?? market?.total.open ?? null;
  if (spread === null || total === null) return odds;
  return oddsFrom(spread, total, away, home);
}

/**
 * The book's OPENING spread + total — the line the Round 02 / v2 research measured `impliedTotal`
 * on (`scripts/leansBacktestData.ts` `openHomeLine` / `openTotal`). For research / backtest callers
 * and fixtures captured against the opener; the screens read `pregameOdds`.
 */
export function openingOdds(market: GameMarket | null | undefined, odds: MatchupOdds | null, away: string, home: string): MatchupOdds | null {
  const spread = market?.homeSpread.open ?? null;
  const total = market?.total.open ?? null;
  if (spread === null || total === null) return odds;
  return oddsFrom(spread, total, away, home);
}

// ── config types ────────────────────────────────────────────────────────

/** The signals a `signal` rule can read: v2's + Round 02's C1. */
export type CheckSignal = SignalId | 'defVsBackfield';

export type RowKind = 'claim' | 'fact';

/**
 * Round 07 rules (`./rules.ts`, one pure function each): `typical` = his typical game (season median)
 * vs the line, last-4 avg across it → mixed (A2) · `scoring` = TD season scoring rate vs 50%, last 6
 * across it → mixed (A4) · `windows` = a defense row's season + last-6 ranks (`RowOut.windows`):
 * agree → that way, disagree → mixed (A5).
 */
export type DirRule = (
  | { by: 'signal'; signal: CheckSignal }
  | { by: 'line' }
  | { by: 'trend' }
  | { by: 'rank' }
  | { by: 'sign' }
  | { by: 'typical' }
  | { by: 'scoring' }
  | { by: 'windows' }
) & {
  /** Flip the reading (more of it points down / against). */
  invert?: boolean;
};

/** What a row's `build` returns: the text + the inputs its direction rule reads. */
export interface RowOut {
  /** `**bold**` marks the numbers. */
  label: string;
  /** Check rows: the right-hand value. Preview lines leave it out. */
  value?: string;
  /** `line` rule: his number vs the prop line. */
  at?: number | null;
  /** `trend` rule: season → recent. */
  from?: number | null;
  to?: number | null;
  /** `rank` rule (#1 = allows the least). */
  rank?: { rank: number; n: number } | null;
  /** `sign` rule. */
  x?: number | null;
  /** `windows` rule: the same defense number's season + last-6 ranks (#1 = allows the least). */
  windows?: { season: { rank: number; n: number } | null; recent: { rank: number; n: number } | null } | null;
}

export interface RowSpec {
  /** Unique within the config (info sheet, chart links, watch text). */
  key: string;
  kind: RowKind;
  /** Claims only. */
  dir?: DirRule;
  /** Tally: rows sharing an idea vote once (first row with a direction wins). Default = `key`. */
  idea?: string;
  build: (f: PropFacts) => RowOut | null;
}

export type GroupTitle = 'Him' | 'Matchup' | 'What changed';

export interface GroupSpec {
  title: GroupTitle;
  rows: readonly RowSpec[];
}

export interface ChartBar {
  label: string;
  value: number;
  /** Right-hand text; default = the value, one decimal. */
  display?: string;
  /** Rank words after the value ("2nd-most"). */
  rank?: string;
  /** His group / role: gold. */
  mine?: boolean;
  /** The check row this bar shows (green when that row agrees with a lean). */
  rowKey?: string;
}

export interface Chart {
  key: string;
  title: string;
  bars: ChartBar[];
  /** League average (a white tick on the track); null = none. */
  tick?: number | null;
  /** One small line under the bars. */
  note?: string;
}

export interface ChartSpec {
  key: string;
  build: (f: PropFacts) => Chart | null;
}

/** One of his games, as the week-by-week builder sees it. */
export interface HisWeekCtx {
  g: PlayerGame;
  /** His team's volume that week (null = not in the tables). */
  tw: TeamWeekVolume | null;
  /** The prop stat that game. */
  value: number;
  f: PropFacts;
}

export interface WeekCol<C> {
  label: string;
  cell: (c: C) => string;
}

/** One week of tonight's defense, newest first. */
export interface DefWeekCtx {
  week: number;
  /** The offense it faced. */
  faced: string;
  /** Its allowance rows that week, by position (absent = no row). */
  rows: Partial<Record<PropPosition, AllowWeek>>;
  f: PropFacts;
}

/** The "who that game" cell: a number + dot vs tonight's line (+ short name), or plain text. */
export type WhoCell = { value: number; over: boolean; name: string | null } | { text: string } | null;

export interface WeeksSpec {
  /** His view: W · Opp · <stat> (dot) are fixed; these columns follow. */
  his: readonly WeekCol<HisWeekCtx>[];
  /**
   * The defense's view: W · Faced are fixed, then `allowed`, then any `extra` allowed columns
   * (e.g. "RB car" + "RB rush yds"), then `who`. Newest 6 games. `whoLabel` may read the facts
   * ("WR2 that game").
   */
  def: {
    allowedLabel: string;
    allowed: (c: DefWeekCtx) => string;
    extra?: readonly WeekCol<DefWeekCtx>[];
    whoLabel: string | ((f: PropFacts) => string);
    who: (c: DefWeekCtx) => WhoCell;
  } | null;
}

export interface InfoText {
  title: string;
  text: string;
}

export interface MarketConfig {
  stat: PropStat;
  position: PropPosition;
  /** "RB receptions checks". */
  title: string;
  leanMode: LeanMode;
  /** Yes / no props (anytime TD, INTs): line 0.5, count bars, "Book % · Scored %" on top. */
  yes?: { word: 'td' | 'int' };
  /** Card: 4 lines (him · matchup · what changed · key). */
  preview: readonly RowSpec[];
  groups: readonly GroupSpec[];
  more: readonly RowSpec[];
  charts: readonly ChartSpec[];
  weeks: WeeksSpec;
  info: (f: PropFacts) => Record<string, InfoText>;
  /** The split callout's sentence for a watch row (lean props). */
  watchText?: Partial<Record<string, (f: PropFacts) => string | null>>;
  /** "Data only" note on the page ("Not tested yet: sandbox test planned"). */
  dataNote?: string;
  /** Extra sentence in "How Pare makes a lean" (e.g. "no slot / outside or coverage data"). */
  howNote?: string;
  /** Alt-line ladder step (default: `LADDER_STEP` for the stat). */
  ladderStep?: number;
  /** Which watch row the split callout explains (highest wins; default: the first). */
  watchStrength?: WatchStrength;
  /** One line on top of the card / page (e.g. QB anytime TD: "Rushing TDs only …"). */
  note?: string;
}

// ── facts every builder reads ───────────────────────────────────────────

export interface PropFacts {
  e: EvaluatedProp;
  prop: SavedProp;
  first: string;
  team: string;
  opp: string;
  stat: PropStat;
  position: PropPosition;
  week: number;
  /** The prop line (anytime TD: 0.5). */
  line: number;
  /** His games before the week, ascending. */
  games: readonly PlayerGame[];
  /** As of the week (weekly rows cut; see the header). */
  tables: PropTables;
  bundle: LeansBundle;
  /** Pregame line (the opener when the market loaded). */
  odds: MatchupOdds | null;
  /** The lean's side, null = no lean (none / not enough / "Data only"). */
  lean: PropSide | null;
  /** v2 context + facts for a v2 stat (memoized). Default stat = the prop's (v2 stats only). */
  v2: (stat?: LineStat) => { ctx: PropContext; mf: MatchupFacts } | null;
  /** v2 + Round 02 signal values for the prop's own stat (empty for non-v2 stats). */
  signals: Partial<Record<CheckSignal, number | null>>;
}

export function factsFor(e: EvaluatedProp, bundle: LeansBundle, odds: MatchupOdds | null, leanMode: LeanMode): PropFacts | null {
  const { prop, player } = e;
  if (!player || !bundle.tables) return null;
  const tables = tablesBefore(bundle.tables, prop.week);
  const games = gamesBefore(player, prop.week);
  if (games.length === 0) return null;
  const [away, home] = prop.home ? [prop.opp, prop.team] : [prop.team, prop.opp];
  const memo = new Map<LineStat, { ctx: PropContext; mf: MatchupFacts }>();
  const v2 = (s?: LineStat) => {
    const stat = s ?? (isLineStat(prop.stat) ? prop.stat : null);
    if (!stat) return null;
    let hit = memo.get(stat);
    if (!hit) {
      const ctx: PropContext = {
        playerId: prop.playerId,
        position: prop.position,
        team: prop.team,
        opp: prop.opp,
        stat,
        line: prop.line,
        games,
        tables,
        teamLog: bundle.teamLog,
        teamLine: odds ? lineFor(prop.home ? 'home' : 'away', away, home, odds.spreadLine ?? null) : null,
        total: odds?.overUnder ?? null,
        rating: e.rating,
      };
      hit = { ctx, mf: matchupFacts(ctx) };
      memo.set(stat, hit);
    }
    return hit;
  };
  const own = v2();
  const signals: Partial<Record<CheckSignal, number | null>> = own ? Object.fromEntries(computeSignals(own.ctx).map((s) => [s.id, s.x])) : {};
  if (own) signals.defVsBackfield = defVsBackfield(own.ctx);
  const verdict = e.lean?.verdict;
  return {
    e,
    prop,
    first: prop.playerName.split(/\s+/)[0] ?? prop.playerName,
    team: prop.team,
    opp: prop.opp,
    stat: prop.stat,
    position: prop.position,
    week: prop.week,
    line: effectiveLine(prop.stat, prop.line),
    games,
    tables,
    bundle,
    odds,
    lean: leanMode === 'lean' && (verdict === 'over' || verdict === 'under') ? verdict : null,
    v2,
    signals,
  };
}

// ── direction, row states, tally ────────────────────────────────────────

export type Dir = 'up' | 'down';
export type { Way };

const dirOf = (x: number | null | undefined): Dir | null => (x === null || x === undefined || !Number.isFinite(x) || x === 0 ? null : x > 0 ? 'up' : 'down');
const flip = (w: Way | null, invert: boolean | undefined): Way | null => (!invert || w === null || w === 'mixed' ? w : w === 'up' ? 'down' : 'up');

/** Season median + last-4 average of the prop stat (the "typical game" row, A2). */
export function typicalOf(f: Pick<PropFacts, 'games' | 'stat'>, value: (g: PlayerGame) => number = (g) => statValue(g, f.stat)): { median: number | null; recent: number | null } {
  const vals = f.games.map(value);
  const last = vals.slice(-LAST);
  return { median: medianOf(vals), recent: last.length >= LAST ? (mean(last) ?? null) : null };
}

/** Season scoring rate + last-6 rate (games with a TD; A4). */
export function scoringOf(f: Pick<PropFacts, 'games' | 'stat' | 'line'>, n: number = DEF_WINDOW): { season: number | null; recent: number | null } {
  const vals = f.games.map((g) => statValue(g, f.stat));
  const rate = (vs: number[]) => (vs.length > 0 ? vs.filter((v) => v > f.line).length / vs.length : null);
  return { season: rate(vals), recent: rate(vals.slice(-n)) };
}

/** A claim's way from its rule + the numbers `build` returned; null = no way (0 / missing). Round 07 rules read `f`. */
export function directionOf(rule: DirRule | undefined, out: RowOut, line: number, signals: PropFacts['signals'], f?: Pick<PropFacts, 'games' | 'stat' | 'line'>): Way | null {
  if (!rule) return null;
  let x: number | null | undefined;
  switch (rule.by) {
    case 'signal':
      x = signals[rule.signal];
      break;
    case 'line':
      x = typeof out.at === 'number' ? out.at - line : null;
      break;
    case 'trend':
      x = typeof out.from === 'number' && typeof out.to === 'number' ? out.to - out.from : null;
      break;
    case 'rank':
      x = out.rank ? rankScale(out.rank.rank, out.rank.n) : null;
      break;
    case 'sign':
      x = out.x;
      break;
    case 'typical': {
      if (!f) return null;
      const t = typicalOf(f);
      return flip(typicalGameWay(t.median, t.recent, line), rule.invert);
    }
    case 'scoring': {
      if (!f) return null;
      const r = scoringOf(f);
      return flip(tdScoringWay(r.season, r.recent), rule.invert);
    }
    case 'windows': {
      const w = out.windows;
      if (!w) return null;
      const one = (r: { rank: number; n: number } | null) => (r ? dirOf(rankScale(r.rank, r.n)) : null);
      return flip(twoWindowWay(one(w.season), one(w.recent)), rule.invert);
    }
  }
  return flip(dirOf(x), rule.invert);
}

/**
 * agrees / watch = a claim vs a lean (✓ / ⚠) · up / down = a claim with no lean (▲ / ▼) ·
 * mixed = its two numbers disagree (grey ⚠, any prop; never counted; Round 07 A6) ·
 * fact = no badge (facts, claims with no way, or the lean not loaded yet).
 */
export type RowState = 'agrees' | 'watch' | 'up' | 'down' | 'mixed' | 'fact';

export function stateOf(kind: RowKind, dir: Way | null, lean: PropSide | null, leanLoaded = true): RowState {
  if (kind === 'fact' || dir === null || !leanLoaded) return 'fact';
  if (dir === 'mixed') return 'mixed';
  if (lean === null) return dir;
  return (dir === 'up') === (lean === 'over') ? 'agrees' : 'watch';
}

/** Round 03's claim state from a raw signal (kept: RB receptions tests + the split). */
export function rowState(x: number | null | undefined, lean: PropSide | null, isClaim = true): RowState {
  if (!isClaim || lean === null || x === null || x === undefined || x === 0 || !Number.isFinite(x)) return 'fact';
  const dir: PropSide = x > 0 ? 'over' : 'under';
  return dir === lean ? 'agrees' : 'watch';
}

export function splitCounts(rows: readonly { state: RowState }[]): { agree: number; watch: number; fact: number } {
  return {
    agree: rows.filter((r) => r.state === 'agrees').length,
    watch: rows.filter((r) => r.state === 'watch').length,
    fact: rows.filter((r) => r.state === 'fact').length,
  };
}

/** The words a ▲ / ▼ stands for. */
export interface DirWords {
  up: string;
  down: string;
}
export const DIR_WORDS: Readonly<Record<'line' | 'td' | 'int', DirWords>> = {
  line: { up: 'over', down: 'under' },
  td: { up: 'toward scoring', down: 'against' },
  int: { up: 'toward an INT', down: 'against' },
};

export interface Tally {
  up: number;
  down: number;
  /** up + down (facts + mixed rows never count). */
  total: number;
  /** Share of votes pointing ▲, 0–100 rounded (0 when total = 0) — the bar's width only, never shown as a %. */
  upPct: number;
  /** ▲ side in counts (A7): "▲ 5 point over". */
  upText: string;
  /** ▼ side in counts: "1 point under ▼". */
  downText: string;
  /** Caption: "6 checks · not tested". */
  text: string;
}

/**
 * The tally in counts, not % (Round 07 A7: "5 of 6 / 83%" reads like a win chance; counts don't).
 * "not tested" always — never a lean.
 */
export function tallyWords(up: number, down: number, words: DirWords = DIR_WORDS.line): Pick<Tally, 'upText' | 'downText' | 'text'> {
  const total = up + down;
  return {
    upText: `▲ ${up} point ${words.up}`,
    downText: `${down} point ${words.down} ▼`,
    text: total === 0 ? 'No checks point either way · not tested' : `${total} ${total === 1 ? 'check' : 'checks'} · not tested`,
  };
}

/**
 * The data-points tally (data-only + no-lean props): ONE vote per idea (the first row of an idea
 * with a way), facts never count, a mixed row takes its idea's turn but casts no vote. Neutral;
 * "not tested" until a test passes. Never a lean.
 */
export function tallyOf(rows: ReadonlyArray<{ kind: RowKind; idea: string; dir: Way | null }>, words: DirWords = DIR_WORDS.line): Tally {
  const seen = new Map<string, Way>();
  for (const r of rows) {
    if (r.kind !== 'claim' || r.dir === null || seen.has(r.idea)) continue;
    seen.set(r.idea, r.dir);
  }
  const dirs = [...seen.values()];
  const up = dirs.filter((d) => d === 'up').length;
  const down = dirs.filter((d) => d === 'down').length;
  const total = up + down;
  return { up, down, total, upPct: total === 0 ? 0 : Math.round((up / total) * 100), ...tallyWords(up, down, words) };
}

// ── line text, top row, game-log bars ───────────────────────────────────

/** Line text: a lean → arrow + line (as today); no lean / "Data only" → "O/U X"; yes / no props → "O/U 0.5". */
export function lineText(side: PropSide | null, stat: PropStat, line: number): { arrow: PropSide | null; text: string } {
  const l = effectiveLine(stat, line);
  if (side) return { arrow: side, text: String(l) };
  return { arrow: null, text: `O/U ${l}` };
}

export interface LogBar {
  week: number;
  value: number;
  /** Green: on the lean's side; with no lean, went over. */
  hit: boolean;
}

export interface LogBars {
  bars: LogBar[];
  /** The dashed line (TD / INT: 0.5). */
  line: number;
  /** Scale top: max(values, line × 1.6, 1). */
  max: number;
}

/** His last 6 games vs the line: one bar per game. */
export function gameLogBars(hits: readonly PropHit[], line: number, lean: PropSide | null, n: number = BARS_SHOWN): LogBars {
  const shown = hits.slice(-n);
  const bars = shown.map((h) => ({ week: h.week, value: h.value, hit: lean === 'under' ? !h.over && h.value < line : h.over }));
  return { bars, line, max: Math.max(1, line * 1.6, ...shown.map((h) => h.value)) };
}

// ── player helpers ──────────────────────────────────────────────────────

const sumOf = <T>(xs: readonly T[], f: (x: T) => number) => xs.reduce((s, x) => s + f(x), 0);
export const per = (a: number, b: number): number | null => (b > 0 ? a / b : null);

/** The prop stat for each game. */
export const valuesOf = (f: PropFacts, games: readonly PlayerGame[] = f.games, stat: PropStat = f.stat) => games.map((g) => statValue(g, stat));

/** Average of `value` over his last N games (null with fewer than N) and over the season. */
export function avgWindow(f: PropFacts, value: (g: PlayerGame) => number = (g) => statValue(g, f.stat), n: number = LAST): { recent: number | null; season: number } {
  const last = f.games.slice(-n);
  return { recent: last.length >= n ? (mean(last.map(value)) ?? null) : null, season: mean(f.games.map(value)) ?? 0 };
}

export function medianOf(values: readonly number[]): number | null {
  return percentile(values, 100 * HALF);
}

/** Games over `line` (strictly) and games, over `games`. */
export function hitCount(f: PropFacts, line: number = f.line, games: readonly PlayerGame[] = f.games): { over: number; games: number } {
  const vals = valuesOf(f, games);
  return { over: vals.filter((v) => v > line).length, games: vals.length };
}

/** Season ratio (Σ num ÷ Σ den over his games) → last N. */
export function rateTrend(f: PropFacts, num: (g: PlayerGame) => number, den: (g: PlayerGame) => number, n: number = RECENT): { season: number; recent: number | null } | null {
  const season = per(sumOf(f.games, num), sumOf(f.games, den));
  if (season === null) return null;
  const last = f.games.slice(-n);
  return { season, recent: last.length >= n ? per(sumOf(last, num), sumOf(last, den)) : null };
}

/** His team's volume in each of his games (his team that week). */
export const teamWeekOf = (f: PropFacts, g: PlayerGame): TeamWeekVolume | null => f.tables.teamWeek[g.team ?? f.team]?.[g.week] ?? null;

/** His share of his team's volume: Σ own ÷ Σ team over his games (season) → last N. */
export function shareTrend(f: PropFacts, own: (g: PlayerGame) => number, team: (t: TeamWeekVolume) => number, n: number = RECENT): { season: number; recent: number | null } | null {
  const calc = (games: readonly PlayerGame[]) => {
    let o = 0;
    let t = 0;
    for (const g of games) {
      const tw = teamWeekOf(f, g);
      if (!tw) continue;
      o += own(g);
      t += team(tw);
    }
    return per(o, t);
  };
  const season = calc(f.games);
  if (season === null) return null;
  const last = f.games.slice(-n);
  return { season, recent: last.length >= n ? calc(last) : null };
}

/**
 * His share of his team's volume at ONE position (Round 02 C2, generalized): the team's position
 * volume for a week = `allowWeeks[his opponent][position]` that week (every player of that position
 * his team played, combined). e.g. share of LAR RB carries, of LAR TE targets.
 */
export function positionShareTrend(
  f: PropFacts,
  position: PropPosition,
  own: (g: PlayerGame) => number,
  team: (w: AllowWeek) => number,
  n: number = RECENT,
): { season: number; recent: number | null } | null {
  const calc = (games: readonly PlayerGame[]) => {
    let o = 0;
    let t = 0;
    for (const g of games) {
      const w = (f.tables.allowWeeks[g.opp]?.[position] ?? []).find((x) => x.week === g.week && x.team === (g.team ?? f.team));
      if (!w) continue;
      o += own(g);
      t += team(w);
    }
    return per(o, t);
  };
  const season = calc(f.games);
  if (season === null) return null;
  const last = f.games.slice(-n);
  return { season, recent: last.length >= n ? calc(last) : null };
}

/** His snap share: season → last N (null = Sleeper sent no snaps). */
export function snapTrend(f: PropFacts, n: number = RECENT): { season: number; recent: number | null } | null {
  const withSnaps = (gs: readonly PlayerGame[]) => gs.filter((g) => typeof g.snp === 'number' && typeof g.tmSnp === 'number' && g.tmSnp > 0);
  const calc = (gs: readonly PlayerGame[]) => {
    const s = withSnaps(gs);
    return per(sumOf(s, (g) => g.snp ?? 0), sumOf(s, (g) => g.tmSnp ?? 0));
  };
  const season = calc(f.games);
  if (season === null) return null;
  const last = f.games.slice(-n);
  return { season, recent: last.length >= n ? calc(last) : null };
}

// ── his team ────────────────────────────────────────────────────────────

/** His team's weeks before the prop's week, ascending (includes games he missed). */
export function teamWeeks(f: PropFacts, team: string = f.team): Array<{ week: number; v: TeamWeekVolume }> {
  return Object.entries(f.tables.teamWeek[team] ?? {})
    .map(([w, v]) => ({ week: Number(w), v }))
    .filter((x) => x.week < f.week)
    .sort((a, b) => a.week - b.week);
}

/** A team number per game: season → last N (e.g. pass attempts 31 → 38). Ratio when `den` is given. */
export function teamTrend(f: PropFacts, num: (v: TeamWeekVolume) => number, den?: (v: TeamWeekVolume) => number, n: number = RECENT, team: string = f.team): { season: number; recent: number | null } | null {
  const ws = teamWeeks(f, team);
  if (ws.length === 0) return null;
  const calc = (xs: typeof ws) => (den ? per(sumOf(xs, (x) => num(x.v)), sumOf(xs, (x) => den(x.v))) : per(sumOf(xs, (x) => num(x.v)), xs.length));
  const season = calc(ws);
  if (season === null) return null;
  const last = ws.slice(-n);
  return { season, recent: last.length >= n ? calc(last) : null };
}

/** Team pass rate = pass attempts ÷ (pass attempts + carries); sacks aren't in either. */
export const passRateOf = (v: TeamWeekVolume) => ({ num: v.passAtt, den: v.passAtt + v.rushAtt });

/** His team's final score that week from the box-score log: "W 27–20" / "L 17–24" / "T 20–20"; null = not found. */
export function resultText(teamLog: readonly TeamGame[], team: string, week: number): string | null {
  const g = teamLog.find((t) => t.team === team && t.week === week);
  if (!g) return null;
  const w = g.points > g.pointsAllowed ? 'W' : g.points < g.pointsAllowed ? 'L' : 'T';
  return `${w} ${g.points}–${g.pointsAllowed}`;
}

/** Points per game before `week`, shrunk to the league (the v2 implied-points baseline). */
function teamPpg(teamLog: readonly TeamGame[], team: string, week: number): number | null {
  const before = teamLog.filter((g) => g.week < week);
  const own = before.filter((g) => g.team === team);
  const league = mean(before.map((g) => g.points));
  const m = mean(own.map((g) => g.points));
  if (league === null || m === null) return null;
  return shrink(own.length, m, league);
}

export interface GameScript {
  /** His team's spread (−6.5 = favored by 6.5). */
  teamLine: number;
  total: number;
  /** Points the pregame line implies for his team (total ÷ 2 − spread ÷ 2). */
  implied: number;
  /** His team's points / game before the week (shrunk), null = none. */
  ppg: number | null;
  /** "LAR −6.5" / "LAR +6.5" / "LAR pick’em". */
  spreadText: string;
}

/** The pregame game script (opener when loaded); null without a line. */
export function gameScript(f: PropFacts): GameScript | null {
  const o = f.odds;
  if (!o || o.overUnder === null || o.overUnder === undefined) return null;
  const [away, home] = f.prop.home ? [f.opp, f.team] : [f.team, f.opp];
  const teamLine = lineFor(f.prop.home ? 'home' : 'away', away, home, o.spreadLine ?? null);
  const total = o.overUnder;
  const spreadText = teamLine === 0 ? `${f.team} pick’em` : `${f.team} ${teamLine < 0 ? '−' : '+'}${Math.abs(teamLine)}`;
  return { teamLine, total, implied: total * HALF - teamLine * HALF, ppg: teamPpg(f.bundle.teamLog, f.team, f.week), spreadText };
}

/** What the spread suggests for his team, per prop: `fav` when it gives points, `dog` when it gets them. */
export interface ScriptWords {
  fav: string;
  dog: string;
}

/** The game-script check row (B-qb, promoted in Part C): "Game script: BUF −1.5" · "leads → runs late". Getting points (+) = up. */
export function scriptRow(words: ScriptWords): RowSpec {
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

/** The card's game-script line (B-qb, promoted in Part C): "BUF +6.5, expected **20.5** pts → likely throwing late". */
export function scriptLine(words: ScriptWords): RowSpec {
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

// ── tonight's defense (all from weekly rows: no look-ahead) ─────────────

export interface DefFact {
  /** Per game over the window. */
  perGame: number;
  rank: number;
  n: number;
  /** Games it is built on. */
  games: number;
  /** Shares its value with another defense (rank words read "tied …"). */
  tied: boolean;
}

/** A DefFact's rank in words: "5th-fewest", "tied fewest". */
export const defRank = (d: DefFact, convention: RankConvention = 'defense') => rankWords(d.rank, d.n, convention, d.tied);

type Positions = PropPosition | readonly PropPosition[];
const asList = (p: Positions): readonly PropPosition[] => (typeof p === 'string' ? [p] : p);

/** One defense's weeks before the prop's week (all `positions` merged per week), ascending. */
export function defenseWeeksOf(f: PropFacts, def: string, positions: Positions): Array<{ week: number; team: string; rows: Partial<Record<PropPosition, AllowWeek>> }> {
  const byWeek = new Map<number, { week: number; team: string; rows: Partial<Record<PropPosition, AllowWeek>> }>();
  for (const pos of asList(positions)) {
    for (const w of f.tables.allowWeeks[def]?.[pos] ?? []) {
      if (w.week >= f.week) continue;
      const cur = byWeek.get(w.week) ?? { week: w.week, team: w.team, rows: {} };
      cur.rows[pos] = w;
      byWeek.set(w.week, cur);
    }
  }
  return [...byWeek.values()].sort((a, b) => a.week - b.week);
}

/** Counter of an allowance row (absent = 0). */
export type AllowKey = Exclude<keyof AllowWeek, 'week' | 'team'>;
export const allowed = (w: AllowWeek | undefined, k: AllowKey): number => (w ? (w[k] ?? 0) : 0);
/** Sum of a counter over positions in one merged week. */
export const allowedSum = (rows: Partial<Record<PropPosition, AllowWeek>>, k: AllowKey, positions: Positions): number =>
  asList(positions).reduce((s, p) => s + allowed(rows[p], k), 0);

/** A defense window: every defense's value over its last `n` weeks (or all, `n` = null), ranked. */
function rankDefenses(f: PropFacts, positions: Positions, value: (rows: Partial<Record<PropPosition, AllowWeek>>[]) => number | null, n: number | null, minGames: number): Map<string, DefFact> {
  const vals: Array<readonly [string, number]> = [];
  const games = new Map<string, number>();
  for (const def of Object.keys(f.tables.allowWeeks)) {
    const weeks = defenseWeeksOf(f, def, positions);
    const win = n === null ? weeks : weeks.slice(-n);
    if (win.length < minGames) continue;
    const v = value(win.map((w) => w.rows));
    if (v === null || !Number.isFinite(v)) continue;
    vals.push([def, v]);
    games.set(def, win.length);
  }
  return rankedFacts(vals, games);
}

/** Ranks per-game values (#1 = the least) into DefFacts. */
function rankedFacts(vals: Array<readonly [string, number]>, games: ReadonlyMap<string, number>): Map<string, DefFact> {
  const ranked = rankAll(vals, false);
  return new Map(
    vals.map(([def, v]) => {
      const r = ranked.get(def);
      return [def, { perGame: v, rank: r?.rank ?? 0, n: vals.length, games: games.get(def) ?? 0, tied: r?.isTied ?? false }] as const;
    }),
  );
}

export interface DefQuery {
  positions: Positions;
  /** Per game: Σ over the window ÷ games. Rate: give `den` (Σ num ÷ Σ den). */
  num: (rows: Partial<Record<PropPosition, AllowWeek>>) => number;
  den?: (rows: Partial<Record<PropPosition, AllowWeek>>) => number;
  /** Last N games (default season = every week before the prop). */
  last?: number;
}

function valueFn(q: DefQuery) {
  return (rows: Partial<Record<PropPosition, AllowWeek>>[]) =>
    q.den ? per(sumOf(rows, q.num), sumOf(rows, q.den)) : per(sumOf(rows, q.num), rows.length);
}

/**
 * Tonight's defense on one number (season or last N), ranked among every defense with enough
 * games: #1 = allows the LEAST. Season needs `minTeamGames`, last N needs half the window.
 */
export function defFact(f: PropFacts, q: DefQuery, def: string = f.opp): DefFact | null {
  const n = q.last ?? null;
  const min = n === null ? CFG.minTeamGames : Math.max(CFG.minTeamGames, Math.ceil(n * HALF));
  return rankDefenses(f, q.positions, valueFn(q), n, min).get(def) ?? null;
}

/** The league average of the same number (the chart tick): mean over every ranked defense. */
export function leagueAvg(f: PropFacts, q: DefQuery): number | null {
  const n = q.last ?? null;
  const min = n === null ? CFG.minTeamGames : Math.max(CFG.minTeamGames, Math.ceil(n * HALF));
  return mean([...rankDefenses(f, q.positions, valueFn(q), n, min).values()].map((d) => d.perGame)) ?? null;
}

/** "5.5 · 2nd-most" ("0.0 · tied fewest" when several defenses share the value). */
export const defText = (d: DefFact, f: (n: number) => string = avg1) => `${f(d.perGame)} · ${defRank(d)}`;

// ── team-level box scores (defenseLog; B-qb, promoted in Part C) ─────────

/** A per-game box-score number a defense allowed (or made: `int`). */
export type LogKey = 'pass_yds' | 'pass_td' | 'int';

/** One defense's box-score games before the prop's week, ascending. */
export function logGames(f: Pick<PropFacts, 'bundle' | 'week'>, def: string): DefenseGame[] {
  return f.bundle.defenseLog.filter((g) => g.team === def && g.week < f.week).sort((a, b) => a.week - b.week);
}

/** Every defense's per-game `key` over its season (or last `last` games), ranked (#1 = the least). Same min-games rule as `defFact`. */
function logRanks(f: Pick<PropFacts, 'bundle' | 'week'>, key: LogKey, last?: number): Map<string, DefFact> {
  const min = last === undefined ? CFG.minTeamGames : Math.max(CFG.minTeamGames, Math.ceil(last * HALF));
  const vals: Array<readonly [string, number]> = [];
  const games = new Map<string, number>();
  for (const t of new Set(f.bundle.defenseLog.map((g) => g.team))) {
    const all = logGames(f, t);
    const win = last === undefined ? all : all.slice(-last);
    if (win.length < min) continue;
    vals.push([t, sumOf(win, (g) => g[key]) / win.length]);
    games.set(t, win.length);
  }
  return rankedFacts(vals, games);
}

/** Tonight's defense on a box-score number (season or last N), ranked among every defense. */
export const logFact = (f: Pick<PropFacts, 'bundle' | 'week' | 'opp'>, key: LogKey, last?: number): DefFact | null => logRanks(f, key, last).get(f.opp) ?? null;
/** League average of a box-score number (the chart tick). */
export const logLeague = (f: Pick<PropFacts, 'bundle' | 'week'>, key: LogKey): number | null => mean([...logRanks(f, key).values()].map((d) => d.perGame)) ?? null;
/** A defense's box-score row for one week (null = none). */
export const logWeek = (f: Pick<PropFacts, 'bundle'>, def: string, week: number): DefenseGame | null =>
  f.bundle.defenseLog.find((g) => g.team === def && g.week === week) ?? null;

/** A team's red-zone trips in one game = the trips the defense it faced allowed that week (null = unknown). */
export function tripsOf(f: Pick<PropFacts, 'bundle' | 'team'>, week: number, team: string = f.team): number | null {
  const opp = f.bundle.teamLog.find((t) => t.team === team && t.week === week)?.opp;
  return opp ? (logWeek(f, opp, week)?.red_zone_att ?? null) : null;
}

/**
 * "vs passers", DERIVED (Round 04 A3): what a defense allowed to every receiving position
 * combined (WR + TE + RB) ≈ what it allowed to the QBs throwing at it. Receptions ≈ completions,
 * rec yds ≈ gross pass yds, targets ≈ attempts (minus throwaways / spikes), red-zone targets ≈
 * red-zone throws. Label it "derived" in the UI.
 */
export const RECEIVERS: readonly PropPosition[] = ['WR', 'TE', 'RB'];
export const DERIVED = {
  completions: { positions: RECEIVERS, num: (r: Partial<Record<PropPosition, AllowWeek>>) => allowedSum(r, 'rec', RECEIVERS) },
  passYds: { positions: RECEIVERS, num: (r: Partial<Record<PropPosition, AllowWeek>>) => allowedSum(r, 'recYd', RECEIVERS) },
  attempts: { positions: RECEIVERS, num: (r: Partial<Record<PropPosition, AllowWeek>>) => allowedSum(r, 'tgt', RECEIVERS) },
  rzThrows: { positions: RECEIVERS, num: (r: Partial<Record<PropPosition, AllowWeek>>) => allowedSum(r, 'rzTgt', RECEIVERS) },
  /** Catch rate allowed (receptions ÷ targets, every receiver). */
  catchRate: {
    positions: RECEIVERS,
    num: (r: Partial<Record<PropPosition, AllowWeek>>) => allowedSum(r, 'rec', RECEIVERS),
    den: (r: Partial<Record<PropPosition, AllowWeek>>) => allowedSum(r, 'tgt', RECEIVERS),
  },
} as const satisfies Record<string, DefQuery>;

/**
 * Passing allowed to QBs, REAL (Sleeper QB lines summed by the defense they faced; A2 + A3):
 * yards (gross: before sack yards), attempts, completions, TDs, INTs (= picks the defense made).
 * The QB prop pages read these for pass yds / attempts / completions allowed, season AND last 6
 * (Kobe 2026-12-14: real over derived, one source so a trend is never net-vs-gross).
 */
export const QB_ALLOWED = {
  passYds: { positions: 'QB', num: (r: Partial<Record<PropPosition, AllowWeek>>) => allowed(r.QB, 'passYd') },
  attempts: { positions: 'QB', num: (r: Partial<Record<PropPosition, AllowWeek>>) => allowed(r.QB, 'passAtt') },
  completions: { positions: 'QB', num: (r: Partial<Record<PropPosition, AllowWeek>>) => allowed(r.QB, 'passCmp') },
  passTds: { positions: 'QB', num: (r: Partial<Record<PropPosition, AllowWeek>>) => allowed(r.QB, 'passTd') },
  ints: { positions: 'QB', num: (r: Partial<Record<PropPosition, AllowWeek>>) => allowed(r.QB, 'passInt') },
  ydsPerAtt: { positions: 'QB', num: (r: Partial<Record<PropPosition, AllowWeek>>) => allowed(r.QB, 'passYd'), den: (r: Partial<Record<PropPosition, AllowWeek>>) => allowed(r.QB, 'passAtt') },
  /** Completion % allowed (completions ÷ attempts). */
  cmpPct: { positions: 'QB', num: (r: Partial<Record<PropPosition, AllowWeek>>) => allowed(r.QB, 'passCmp'), den: (r: Partial<Record<PropPosition, AllowWeek>>) => allowed(r.QB, 'passAtt') },
} as const satisfies Record<string, DefQuery>;

/** TDs allowed to a position per game (rush + rec; A3). */
export const tdsAllowed = (position: PropPosition, last?: number): DefQuery => ({
  positions: position,
  num: (r) => allowed(r[position], 'rushTd') + allowed(r[position], 'recTd'),
  last,
});

/**
 * Red-zone TD % allowed (team; A3): the box-score log's red-zone TDs ÷ trips for tonight's
 * defense, games before the week only, ranked (#1 = the LOWEST %). Box scores cached before
 * Round 04 lack the TD count until their daily refresh — those games are left out.
 */
export function redZoneTdPct(f: PropFacts, def: string = f.opp): { rate: number; rank: number; n: number; trips: number } | null {
  const by = new Map<string, { td: number; trips: number }>();
  for (const g of f.bundle.defenseLog) {
    if (g.week >= f.week || typeof g.red_zone_td !== 'number') continue;
    const cur = by.get(g.team) ?? { td: 0, trips: 0 };
    cur.td += g.red_zone_td;
    cur.trips += g.red_zone_att;
    by.set(g.team, cur);
  }
  const vals = [...by].flatMap(([team, v]) => (v.trips > 0 ? [[team, v.td / v.trips] as const] : []));
  const r = rankAll(vals, false).get(def);
  const mine = by.get(def);
  const rate = vals.find(([t]) => t === def)?.[1];
  return r && mine && rate !== undefined ? { rate, rank: r.rank, n: vals.length, trips: mine.trips } : null;
}

// ── roles (WR1 / WR2 / WR3 / TE1 / RB1 / RB2) ───────────────────────────

/** Role-cell number by key (absent = 0). */
export type CellKey = 'rec' | 'recYd' | 'rushYd' | 'att' | 'tgt' | 'td';
export const cellOf = (c: RoleCell, k: CellKey): number => c[k] ?? 0;

export interface RoleFact {
  role: Role;
  /** Tonight's defense vs the role, newest last (≤ roleLastN games before the week). */
  cells: RoleCell[];
  avg: number;
  /** Cells over tonight's line. */
  overs: number;
  /** Among defenses with ≥ roleMinCells cells (#1 = allows the least); null when unranked. */
  rank: { rank: number; n: number } | null;
}

/** Tonight's defense vs a role (e.g. his WR1 role): average, overs vs the line, and its rank among all defenses. */
export function roleFact(f: PropFacts, role: Role, value: (c: RoleCell) => number, line: number = f.line): RoleFact | null {
  const cellsOf = (def: string) => (f.tables.roleLog[def]?.[role] ?? []).filter((c) => c.week < f.week);
  const cells = cellsOf(f.opp);
  if (cells.length < CFG.roleMinCells) return null;
  const vals: Array<readonly [string, number]> = [];
  for (const def of Object.keys(f.tables.roleLog)) {
    const cs = cellsOf(def);
    if (cs.length >= CFG.roleMinCells) vals.push([def, sumOf(cs, value) / cs.length]);
  }
  const r = rankAll(vals, false).get(f.opp);
  return {
    role,
    cells,
    avg: sumOf(cells, value) / cells.length,
    overs: cells.filter((c) => value(c) > line).length,
    rank: r ? { rank: r.rank, n: vals.length } : null,
  };
}

/** His role going into the week (WR1, TE1, RB1 …), null = none. */
export const roleOf = (f: PropFacts): Role | null => f.tables.roles[f.prop.playerId] ?? null;

/**
 * "SF vs each receiver" bars: tonight's defense's last ≤ 6 games per role (WR1s / WR2s / WR3s /
 * TE1s) + one all-position bar (`group`, e.g. RBs (all) for an RB). `mine` = his role / group.
 */
export function receiverBars(f: PropFacts, value: (c: RoleCell) => number, opts: { mine?: Role | null; group?: { label: string; value: number } | null } = {}): ChartBar[] {
  const roles: readonly Role[] = ['WR1', 'WR2', 'WR3', 'TE1'];
  const bars: ChartBar[] = roles.flatMap((role) => {
    const cells = (f.tables.roleLog[f.opp]?.[role] ?? []).filter((c) => c.week < f.week);
    if (cells.length < CFG.roleMinCells) return [];
    return [{ label: `${role}s`, value: sumOf(cells, value) / cells.length, mine: opts.mine === role }];
  });
  if (opts.group) bars.push({ label: opts.group.label, value: opts.group.value, mine: true });
  return bars.sort((a, b) => b.value - a.value);
}

/**
 * The defense's last N games with the top player of some roles each game (the role log names only
 * each game's RB1 / RB2 / TE1 / WR1–3). `sure` = no other player of the position could have had
 * more (position total − the named ones ≤ the pick). Newest first.
 */
export interface TopWeek {
  week: number;
  faced: string;
  /** The position's total allowed that game. */
  allowed: number;
  top: { playerId: string; name: string | null; value: number; over: boolean; sure: boolean } | null;
}

export function topOfRoles(
  f: Pick<PropFacts, 'tables' | 'opp' | 'week'> & { line: number },
  roles: readonly Role[],
  position: PropPosition,
  pick: (c: RoleCell) => number,
  shown: (c: RoleCell) => number,
  total: (w: AllowWeek) => number,
  n: number = DEF_WINDOW,
): TopWeek[] {
  const weeks = (f.tables.allowWeeks[f.opp]?.[position] ?? []).filter((w) => w.week < f.week).slice(-n);
  const cells = roles.flatMap((r) => f.tables.roleLog[f.opp]?.[r] ?? []);
  return [...weeks]
    .sort((a, b) => b.week - a.week)
    .map((w) => {
      const those = cells.filter((c) => c.week === w.week);
      const all = total(w);
      if (those.length === 0) return { week: w.week, faced: w.team, allowed: all, top: null };
      const best = those.reduce((b, c) => (pick(c) > pick(b) ? c : b));
      const rest = all - sumOf(those, pick);
      const value = shown(best);
      return {
        week: w.week,
        faced: w.team,
        allowed: all,
        top: { playerId: best.playerId, name: f.tables.names?.[best.playerId] ?? null, value, over: value > f.line, sure: rest <= pick(best) },
      };
    });
}

/** Round 03's top-RB view (RB receptions): the back with the most of the stat, RB1 / RB2. */
export function topRbWeeks(tables: PropTables | null | undefined, def: string, stat: LineStat, line: number): TopWeek[] {
  if (!tables) return [];
  const v = (c: RoleCell) => cellValue(c, stat);
  const total = (w: AllowWeek) => (stat === 'rec' ? w.rec : stat === 'rec_yd' ? w.recYd : stat === 'rush_yd' ? w.rushYd : w.rushYd + w.recYd);
  return topOfRoles({ tables, opp: def, week: Number.POSITIVE_INFINITY, line }, ['RB1', 'RB2'], 'RB', v, v, total, 6);
}

/** Which named roles scored that week vs tonight's defense ("RB1", "WR2, WR1"), "—" when none, "other" when the TDs aren't theirs. */
export function whoScored(f: PropFacts, week: number, roles: readonly Role[], tds: number): string {
  if (tds <= 0) return '—';
  const scorers = roles.filter((r) => (f.tables.roleLog[f.opp]?.[r] ?? []).some((c) => c.week === week && (c.td ?? 0) > 0));
  return scorers.length > 0 ? scorers.join(', ') : 'other';
}

// ── market card (book % · his rate · line move · alt-line ladder) ───────

/** Alt-line ladder step per stat (half-point lines, his hit rate ± one step). */
export const LADDER_STEP: Readonly<Record<PropStat, number>> = {
  rec: 1,
  rec_yd: 5,
  rush_yd: 5,
  rush_rec_yd: 5,
  rush_att: 2,
  pass_yd: 10,
  pass_cmp: 2,
  pass_att: 2,
  pass_td: 1,
  pass_int: 1,
  anytime_td: 1,
  td_2plus: 1,
  td_3plus: 1,
};

export interface MarketInput {
  stat: PropStat;
  /** The main line's offers (open + current, from the book feed). */
  open: PropOffer | null;
  current: PropOffer | null;
  /** Kickoff passed: `current` moves in-game, so it is never read. */
  started: boolean;
  /** The side shown: the lean's, else over (yes). */
  side: PropSide;
  /** His games before the week vs the line. */
  hits: readonly PropHit[];
  /** The line on the page. */
  line: number;
  ladderStep?: number;
  /** Anytime TD only: the "2+ TDs" market's offers, when posted. */
  twoPlus?: { open: PropOffer | null; current: PropOffer | null } | null;
}

export interface MarketCardData {
  /** Implied chance of the shown side's price (0–1); null = unpriced → hide. */
  book: number | null;
  /** His hit rate on the shown side this season. */
  rate: { hits: number; games: number; share: number } | null;
  /** "2.5 → 3.5" (one-way: prices "+160 → +150"); null = nothing to show. */
  move: string | null;
  /** His hit rate at the line ± one step (line props only). */
  ladder: Array<{ line: number; hits: number; games: number; on: boolean }> | null;
  /** Anytime TD: "2+ TDs" book chance, when type 32 is posted and priced. */
  twoPlus: number | null;
}

const priceOf = (o: PropOffer | null | undefined, side: PropSide) => (o ? (side === 'over' ? o.over : o.under) : null);
const americanText = (a: number) => (a > 0 ? `+${a}` : `−${Math.abs(a)}`);

/** Market card numbers (pure). Book % reads the pregame price (current before kickoff, the opener after). */
export function marketCard(m: MarketInput): MarketCardData {
  const pregame = m.started ? m.open : (m.current ?? m.open);
  const price = priceOf(pregame, m.side);
  const book = price === null ? null : impliedProb(price);
  const l = effectiveLine(m.stat, m.line);
  const hitOn = (h: PropHit, line: number) => (m.side === 'over' ? h.value > line : h.value < line);
  const rate = m.hits.length > 0 ? { hits: m.hits.filter((h) => hitOn(h, l)).length, games: m.hits.length, share: 0 } : null;
  if (rate) rate.share = rate.hits / rate.games;

  const oneWay = m.stat === 'anytime_td' || m.stat === 'td_2plus' || m.stat === 'td_3plus';
  let move: string | null = null;
  if (oneWay) {
    const a = priceOf(m.open, 'over');
    const b = m.started ? null : priceOf(m.current, 'over');
    if (a !== null && b !== null) move = `${americanText(a)} → ${americanText(b)}`;
    else if (a !== null) move = `opened ${americanText(a)}`;
  } else if (m.open) {
    const now = m.started ? null : (m.current?.target ?? null);
    move = now === null ? `opened ${num(m.open.target)}` : `${num(m.open.target)} → ${num(now)}`;
  }

  const step = m.ladderStep ?? LADDER_STEP[m.stat];
  const yesNo = oneWay || m.stat === 'pass_int';
  const ladder =
    yesNo || m.hits.length === 0
      ? null
      : [l - step, l, l + step]
          .filter((x) => x > 0)
          .map((x) => ({ line: x, hits: m.hits.filter((h) => hitOn(h, x)).length, games: m.hits.length, on: x === l }));

  const two = m.twoPlus ? priceOf(m.started ? m.twoPlus.open : (m.twoPlus.current ?? m.twoPlus.open), 'over') : null;
  return { book, rate, move, ladder, twoPlus: two === null ? null : impliedProb(two) };
}

// ── the view model ──────────────────────────────────────────────────────

export interface CheckRow {
  key: string;
  label: string;
  value: string;
  state: RowState;
}

export interface CheckGroup {
  title: GroupTitle;
  rows: CheckRow[];
}

export interface PreviewLine {
  key: string;
  /** `**bold**` marks the numbers. */
  label: string;
  state: RowState;
}

export interface ChecksSplit {
  agree: number;
  watch: number;
  /** "Checks split: 3 agree, 5 to watch". */
  title: string;
  /** One plain sentence from the strongest watch row. */
  sentence: string;
}

export interface ChartView extends Chart {
  bars: Array<ChartBar & { state: RowState }>;
}

export interface HisWeekRow {
  week: number;
  opp: string;
  value: number;
  /** Green dot: on the lean's side (no lean: over). */
  hit: boolean;
  cells: string[];
}

export interface DefWeekRow {
  week: number;
  faced: string;
  allowed: string;
  /** The `extra` allowed columns' cells, in order (empty when the config has none). */
  extra: string[];
  who: WhoCell;
}

/** The top of the card / page: the lean pill, "No lean", or the "Data only" chip (+ its words). */
export type TopRow =
  | { kind: 'lean'; side: PropSide }
  | { kind: 'none' }
  /** "Data only" chip; yes / no props add "Scored in 50%" (the page adds "Book X%" from the Market data). */
  | { kind: 'data'; yes: { rate: string } | null };

export interface PropChecks {
  market: string;
  stat: PropStat;
  /** The line the bars + Market read (anytime TD: 0.5). */
  line: number;
  /** His games before the week vs the line, ascending (Market: his rate + ladder). */
  hits: PropHit[];
  ladderStep: number;
  /** "RB receptions checks". */
  title: string;
  mode: LeanMode;
  /** Yes / no prop (TD, INT). */
  yes: 'td' | 'int' | null;
  /** The lean's side, null = no lean (rows show ▲ / ▼). */
  leanSide: PropSide | null;
  top: TopRow;
  /** Data-points tally (no lean / "Data only"); null when a lean is shown and on anytime TD (A4). */
  tally: Tally | null;
  /** Anytime TD: his season scoring rate (0–1; shown in the tally's place and as the line). */
  scoring: number | null;
  /** One line on top of the card / page (QB anytime TD: rushing TDs only). */
  note: string | null;
  dirWords: DirWords;
  lineText: { arrow: PropSide | null; text: string };
  bars: LogBars;
  groups: CheckGroup[];
  preview: PreviewLine[];
  split: ChecksSplit | null;
  charts: ChartView[];
  his: { cols: string[]; rows: HisWeekRow[] };
  def: { cols: string[]; rows: DefWeekRow[] } | null;
  more: CheckRow[];
  info: Readonly<Record<string, InfoText>>;
  dataNote: string | null;
  howNote: string | null;
}

/** Strength of a watch row for the split sentence (higher = shown). Round 03 used |x| ÷ frozen θ. */
export type WatchStrength = (row: { key: string; signal: CheckSignal | null; x: number | null }) => number;

/** Builds one prop's checks from its config. Null without a player / tables / games before the week. */
export function buildChecks(cfg: MarketConfig, e: EvaluatedProp, bundle: LeansBundle | null, odds: MatchupOdds | null): PropChecks | null {
  const strength: WatchStrength = cfg.watchStrength ?? (() => 0);
  if (!bundle || e.prop.stat !== cfg.stat) return null;
  const f = factsFor(e, bundle, odds, cfg.leanMode);
  if (!f) return null;
  const leanLoaded = e.lean !== null;
  const words = cfg.yes ? DIR_WORDS[cfg.yes.word] : DIR_WORDS.line;

  const read = (spec: RowSpec) => {
    const out = spec.build(f);
    if (!out) return null;
    const dir = spec.kind === 'claim' ? directionOf(spec.dir, out, f.line, f.signals, f) : null;
    const signal = spec.dir?.by === 'signal' ? spec.dir.signal : null;
    return { spec, out, dir, state: stateOf(spec.kind, dir, f.lean, leanLoaded), signal, x: signal ? (f.signals[signal] ?? null) : null };
  };
  const groupsRead = cfg.groups.map((g) => ({ title: g.title, rows: g.rows.map(read).filter((r): r is NonNullable<typeof r> => r !== null) }));
  const all = groupsRead.flatMap((g) => g.rows);
  const toRow = (r: NonNullable<ReturnType<typeof read>>): CheckRow => ({ key: r.spec.key, label: r.out.label, value: r.out.value ?? '', state: r.state });
  const stateByKey = new Map(all.map((r) => [r.spec.key, r.state] as const));

  let split: ChecksSplit | null = null;
  const counts = splitCounts(all);
  if (f.lean && counts.watch > 0) {
    const watch = all.filter((r) => r.state === 'watch');
    const top = watch.reduce<(typeof watch)[number] | null>((best, r) => {
      const s = strength({ key: r.spec.key, signal: r.signal, x: r.x });
      return !best || s > strength({ key: best.spec.key, signal: best.signal, x: best.x }) ? r : best;
    }, null);
    const sentence = (top && cfg.watchText?.[top.spec.key]?.(f)) ?? 'Some checks point the other way.';
    split = { agree: counts.agree, watch: counts.watch, title: `Checks split: ${counts.agree} agree, ${counts.watch} to watch`, sentence };
  }

  const preview = cfg.preview
    .map(read)
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .map((r): PreviewLine => ({ key: r.spec.key, label: r.out.label, state: r.state }));

  // TD: no tally (its checks measure "better than his usual", not "will he score"; A4) — the season % stands in.
  const isTd = cfg.yes?.word === 'td';
  const tally = f.lean || !leanLoaded || isTd ? null : tallyOf(all.map((r) => ({ kind: r.spec.kind, idea: r.spec.idea ?? r.spec.key, dir: r.dir })), words);
  const scoring = isTd ? scoringOf(f).season : null;

  const hits = propHits(f.games, f.stat, f.prop.line);
  const barSide = f.lean;
  const bars = gameLogBars(hits, f.line, barSide);

  const charts: ChartView[] = cfg.charts
    .map((c) => c.build(f))
    .filter((c): c is Chart => c !== null && c.bars.length > 0)
    .map((c) => ({ ...c, bars: c.bars.map((b) => ({ ...b, state: b.rowKey ? (stateByKey.get(b.rowKey) ?? 'fact') : 'fact' })) }));

  const hisRows: HisWeekRow[] = [...f.games]
    .sort((a, b) => b.week - a.week)
    .map((g) => {
      const value = statValue(g, f.stat);
      const ctx: HisWeekCtx = { g, tw: teamWeekOf(f, g), value, f };
      return { week: g.week, opp: g.opp, value, hit: barSide === 'under' ? value < f.line : value > f.line, cells: cfg.weeks.his.map((c) => c.cell(ctx)) };
    });

  let def: PropChecks['def'] = null;
  if (cfg.weeks.def) {
    const d = cfg.weeks.def;
    const positions: readonly PropPosition[] = ['QB', 'RB', 'WR', 'TE'];
    const rows = defenseWeeksOf(f, f.opp, positions)
      .slice(-DEF_WINDOW)
      .reverse()
      .map((w): DefWeekRow => {
        const ctx: DefWeekCtx = { week: w.week, faced: w.team, rows: w.rows, f };
        return { week: w.week, faced: w.team, allowed: d.allowed(ctx), extra: (d.extra ?? []).map((c) => c.cell(ctx)), who: d.who(ctx) };
      });
    const whoLabel = typeof d.whoLabel === 'function' ? d.whoLabel(f) : d.whoLabel;
    def = { cols: ['W', 'Faced', d.allowedLabel, ...(d.extra ?? []).map((c) => c.label), whoLabel], rows };
  }

  let top: TopRow;
  if (cfg.leanMode === 'data') {
    const yes = cfg.yes ? { rate: yesRate(cfg.yes.word, hits, f.line) } : null;
    top = { kind: 'data', yes };
  } else top = f.lean ? { kind: 'lean', side: f.lean } : { kind: 'none' };

  return {
    market: `${cfg.stat}:${cfg.position}`,
    stat: f.stat,
    line: f.line,
    hits,
    ladderStep: cfg.ladderStep ?? LADDER_STEP[f.stat],
    title: cfg.title,
    mode: cfg.leanMode,
    yes: cfg.yes?.word ?? null,
    leanSide: f.lean,
    top,
    tally,
    dirWords: words,
    lineText: isTd ? { arrow: null, text: scoring === null ? '—' : pct(scoring) } : lineText(f.lean, f.stat, f.prop.line),
    scoring,
    note: cfg.note ?? null,
    bars,
    groups: groupsRead.map((g) => ({ title: g.title, rows: g.rows.map(toRow) })),
    preview,
    split,
    charts,
    his: { cols: ['W', 'Opp', STAT_COL[f.stat], ...cfg.weeks.his.map((c) => c.label)], rows: hisRows },
    def,
    more: cfg.more.map(read).filter((r): r is NonNullable<typeof r> => r !== null).map(toRow),
    info: cfg.info(f),
    dataNote: cfg.dataNote ?? null,
    howNote: cfg.howNote ?? null,
  };
}

/** The week table's stat column header. */
export const STAT_COL: Readonly<Record<PropStat, string>> = {
  rec: 'Rec',
  rec_yd: 'Yds',
  rush_yd: 'Yds',
  rush_rec_yd: 'Total',
  anytime_td: 'TD',
  rush_att: 'Car',
  pass_yd: 'Pass yds',
  pass_cmp: 'Cmp',
  pass_td: 'TD',
  pass_int: 'INT',
  pass_att: 'Att',
  td_2plus: 'TD',
  td_3plus: 'TD',
};

/**
 * The yes / no top line's rate: "Scored in 50%" / "Threw an INT in 33%" — his games with a TD
 * (INT) this season. The "Book X%" next to it comes from the Market data (`marketFor`).
 */
export function yesRate(word: 'td' | 'int', hits: readonly PropHit[], line: number): string {
  const yes = hits.filter((h) => h.value > line).length;
  const share = hits.length > 0 ? pct(yes / hits.length) : '—';
  return word === 'td' ? `Scored in ${share}` : `Threw an INT in ${share}`;
}

/** The book lines a Market card reads: the prop's own (open + current) + the 2+ TDs market. */
export interface MarketLine {
  playerId: string;
  stat: PropStat;
  open: PropOffer | null;
  current: PropOffer | null;
}

/**
 * Market card data for a built prop from the week's book lines (null = his line isn't in the
 * feed). The side shown = the lean's, else over / yes. `started` = kickoff passed.
 */
export function marketFor(c: PropChecks, playerId: string, lines: readonly MarketLine[] | null | undefined, started: boolean): MarketCardData | null {
  const own = lines?.find((l) => l.playerId === playerId && l.stat === c.stat);
  if (!own) return null;
  const two = c.stat === 'anytime_td' ? lines?.find((l) => l.playerId === playerId && l.stat === 'td_2plus') : undefined;
  return marketCard({
    stat: c.stat,
    open: own.open,
    current: own.current,
    started,
    side: c.leanSide ?? 'over',
    hits: c.hits,
    line: c.line,
    ladderStep: c.ladderStep,
    twoPlus: two ? { open: two.open, current: two.current } : null,
  });
}

// ── small builder helpers for configs ───────────────────────────────────

/**
 * Card line 1 (every line prop; Round 07 A2): "Ladd's typical game: **4** rec · **4.8** avg, last 4".
 * Typical game = his season median of the stat (`typicalOf`); its way = the `typical` rule (median
 * vs the line, last-4 avg across it → ⚠ mixed). Fewer than 4 games → the median alone. `fmt`
 * formats the average (yards: `whole`, which also rounds the median); counts show the median as is.
 */
export function avgLine(f: PropFacts, word: string, fmt: (n: number) => string = avg1, value?: (g: PlayerGame) => number): RowOut | null {
  const t = typicalOf(f, value);
  if (t.median === null) return null;
  const med = fmt === whole ? whole(t.median) : one(t.median);
  const recent = t.recent === null ? '' : ` · **${fmt(t.recent)}** avg, last ${LAST}`;
  return { label: `${f.first}’s typical game: **${med}** ${word}${recent}` };
}

/**
 * A count row for yes / no props: "Scored in **5 of last 6** · 11 of 13 this season" (no %: the
 * season % shows once, on the line; A10). Its `x` (last N rate − season rate) feeds the INT row's
 * `sign` rule; the TD "Scored in" row reads the `scoring` rule instead (A4).
 */
export function countLine(f: PropFacts, verb: string, n: number = DEF_WINDOW, line: number = f.line): RowOut | null {
  const vals = valuesOf(f);
  if (vals.length === 0) return null;
  const last = vals.slice(-n);
  const k = last.filter((v) => v > line).length;
  const s = vals.filter((v) => v > line).length;
  return { label: `${verb} **${k} of last ${last.length}** · ${s} of ${vals.length} this season`, x: k / last.length - s / vals.length };
}

/** The TD "Scored in" rule in words (info sheets; A4). */
export const SCORING_RULE_TEXT = `Arrow: ▲ when he scored in more than half his games this season, ▼ when fewer. ⚠ when his last ${DEF_WINDOW} sit on the other side of half (the two disagree).`;

/** The typical-game rule in words (info sheets; A2). */
export const TYPICAL_RULE_TEXT = `Typical game = his median game this season (half his games above, half below). Arrow: ▲ when it's over the line, ▼ when under. ⚠ when his last ${LAST} average sits on the other side of the line (the two disagree).`;

/** Rows that carry no number of their own read the prop line (`at`) or nothing. */
export const statOf = (stat: PropStat) => (g: PlayerGame) => statValue(g, stat);
