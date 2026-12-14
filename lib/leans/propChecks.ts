/**
 * Prop checks — the per-market view model for the redesigned prop page + prop preview card
 * (Round 03, docs/plans/leans/prompts/03-rb-rec-prop-page.md; spec
 * docs/plans/leans/mockups/2026-12-13-rb-rec-r4-SPEC.html). Pure. DISPLAY ONLY: the lean is still
 * v1 (3 checks, all agree) and nothing here feeds it.
 *
 * One config per market (stat × position). Only `rec:RB` has one today; `marketConfig` returns
 * null for every other market, which keeps today's layout. Each row is either a CLAIM (it reads
 * one existing signal `x` from propSignals / Round 02's C1) or a FACT (no side, ever):
 *
 *   claim, same sign as the lean      → 'agrees'
 *   claim, opposite sign              → 'watch'
 *   claim with x 0 / null, any fact   → 'fact'
 *   no lean (none / not enough / yet) → every row 'fact' (nothing to agree with)
 *
 * Every number comes from games before the prop's week (`gamesBefore`, `tablesBefore`) and the
 * PREGAME line (`pregameOdds`), the same no-look-ahead cut the signals use.
 */

import { mean } from '@/lib/formulas/stats';
import type { MatchupOdds } from '@/lib/schedule';
import { ordinalSuffix } from '@/utils/ordinal';
import { LEAN_CONFIG } from './config';
import { gamesBefore, type EvaluatedProp } from './evaluate';
import { pct } from './format';
import { lineFor } from './gameLean';
import type { GameMarket } from './market';
import { tablesBefore } from './matchupData';
import { statValue } from './propLean';
import { cellValue, computeSignals, matchupFacts, type LineStat, type MatchupFacts, type PropContext, type SignalId } from './propSignals';
import { RB_FROZEN } from './research/rbFrozen';
import { backfieldShareFact, defVsBackfield, defVsBackfieldFact, RB_CFG, type RankFact, type ShareFact } from './research/rbSignals';
import type { PropTables } from './tables';
import type { LeansBundle, PlayerGame, PropSide, Role } from './types';

const CFG = LEAN_CONFIG.propV2;
const HALF = CFG.half;

// ── rank words ──────────────────────────────────────────────────────────

/**
 * Which way #1 points. `defense`: #1 = allows the LEAST (rating.ts / oppAllow convention).
 * `passRate`: #1 = the most pass-heavy offense.
 */
export type RankConvention = 'defense' | 'passRate';

const RANK_WORDS: Readonly<Record<RankConvention, { first: string; last: string }>> = {
  defense: { first: 'fewest', last: 'most' },
  passRate: { first: 'most', last: 'least' },
};

/**
 * A rank in words, counted from the nearer end (Kobe 2026-12-13: "2nd-most", not "#31").
 * Defense: #11 of 32 → "11th-fewest", #31 → "2nd-most", #32 → "most". Pass rate: #1 → "most",
 * #30 of 32 → "3rd-least". Top half (rank ≤ n / 2) counts from #1, the rest from #n. Tied ranks
 * read "tied …". Out of range → "—".
 */
export function rankWords(rank: number, n: number, convention: RankConvention, tied = false): string {
  if (!Number.isInteger(rank) || !Number.isInteger(n) || n < 1 || rank < 1 || rank > n) return '—';
  const words = RANK_WORDS[convention];
  const top = rank <= n * HALF;
  const k = top ? rank : n + 1 - rank;
  const word = top ? words.first : words.last;
  const text = k === 1 ? word : `${k}${ordinalSuffix(k)}-${word}`;
  return tied ? `tied ${text}` : text;
}

// ── pregame line ────────────────────────────────────────────────────────

/**
 * The line the prop page reads (implied points): the book's OPENING spread + total when the
 * market feed has both — the line the Round 02 / v2 research measured `impliedTotal` on
 * (`scripts/leansBacktestData.ts` `openHomeLine` / `openTotal`). Otherwise the scoreboard's line,
 * which is always pregame (ESPN drops odds once a game is live; the live poll never erases a line):
 * it can move from the opener until kickoff. Returned in the scoreboard's shape so every
 * odds-derived number on the prop page reads the same object.
 */
export function pregameOdds(market: GameMarket | null | undefined, odds: MatchupOdds | null, away: string, home: string): MatchupOdds | null {
  const spread = market?.homeSpread.open ?? null;
  const total = market?.total.open ?? null;
  if (spread === null || total === null) return odds;
  const spreadLine = spread === 0 ? null : spread < 0 ? { team: home, line: spread } : { team: away, line: -spread };
  return { spread: spreadLine ? `${spreadLine.team} ${spreadLine.line}` : 'EVEN', overUnder: total, spreadLine, moneyline: null };
}

// ── view model ──────────────────────────────────────────────────────────

export type RowState = 'agrees' | 'watch' | 'fact';
export type RowKey = 'avg' | 'median' | 'tgt' | 'allowS' | 'allowR' | 'catchA' | 'implied' | 'share' | 'snaps' | 'back' | 'pass' | 'catchR';
/** The signals a row can read: v2's + Round 02's C1. */
export type CheckSignal = SignalId | 'defVsBackfield';

export interface CheckRow {
  key: RowKey;
  label: string;
  value: string;
  state: RowState;
}

export interface CheckGroup {
  title: string;
  rows: CheckRow[];
}

export interface PreviewLine {
  key: RowKey;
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

export interface OppBar {
  label: string;
  /** Per game. */
  value: number;
  /** "2nd-most". */
  rank: string;
  /** Defenses ranked. */
  n: number;
  state: RowState;
}

export interface ReceiverBar {
  label: string;
  value: number;
  /** His group (all RBs for an RB). */
  mine: boolean;
}

export interface TopRbWeek {
  week: number;
  /** The offense the defense faced. */
  faced: string;
  /** Stat allowed to all RBs that game. */
  allowed: number;
  /** The back with the most of the stat that game (from the RB1 / RB2 role log). */
  top: { playerId: string; name: string | null; value: number; over: boolean; sure: boolean } | null;
}

export interface InfoText {
  title: string;
  text: string;
}

export interface PropChecks {
  market: string;
  /** "RB receptions checks". */
  title: string;
  groups: CheckGroup[];
  preview: PreviewLine[];
  split: ChecksSplit | null;
  /** "{OPP} vs all RBs": season + last N. */
  oppBars: OppBar[];
  oppBarsTitle: string;
  /** "{OPP} vs each receiver": one bar per role, RBs = all backs combined. */
  receivers: ReceiverBar[];
  receiversTitle: string;
  /** Week by week, the defense's view: top RB each game (newest first). */
  topRb: TopRbWeek[];
  more: CheckRow[];
  info: Readonly<Record<RowKey, InfoText>>;
  /** The lean's side, null = no lean (every row is a fact). */
  leanSide: PropSide | null;
}

// ── facts every row builder reads ───────────────────────────────────────

interface Facts {
  first: string;
  team: string;
  opp: string;
  line: number;
  games: readonly PlayerGame[];
  mf: MatchupFacts;
  last4: number | null;
  tgt: { season: number; recent: number } | null;
  c1: RankFact | null;
  c2: ShareFact | null;
  catchRate: { rate: number; drops: number } | null;
  tables: PropTables;
  role: Role | null;
}

interface RowSpec {
  key: RowKey;
  /** null = a fact row (never gets a side). */
  signal: CheckSignal | null;
  build: (f: Facts) => { label: string; value: string } | null;
}

interface PreviewSpec {
  key: RowKey;
  /** null = always a fact (e.g. the matchup line mixes season + last 6). */
  signal: CheckSignal | null;
  build: (f: Facts) => string | null;
}

interface MarketConfig {
  stat: LineStat;
  title: string;
  groups: ReadonlyArray<{ title: string; rows: readonly RowSpec[] }>;
  preview: readonly PreviewSpec[];
  more: readonly RowSpec[];
  /** The sentence for a watch row (split callout). */
  watchText: Partial<Record<RowKey, (f: Facts) => string | null>>;
  info: (f: Facts) => Record<RowKey, InfoText>;
}

const one = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const avg1 = (n: number) => n.toFixed(1);
const RECENT = CFG.recentGames;
const LAST = LEAN_CONFIG.lastN;
const trend = (a: number, b: number) => `${pct(a)} → ${pct(b)}`;

const REC_RB: MarketConfig = {
  stat: 'rec',
  title: 'RB receptions checks',
  groups: [
    {
      title: 'Him',
      rows: [
        { key: 'avg', signal: 'l4Hits', build: (f) => (f.last4 === null ? null : { label: `Receptions, last ${LAST} avg`, value: avg1(f.last4) }) },
        { key: 'median', signal: 'medianEdge', build: (f) => (f.mf.median === null ? null : { label: 'Median this season', value: one(f.mf.median) }) },
        { key: 'tgt', signal: null, build: (f) => (f.tgt ? { label: `Targets / game, season → last ${LAST}`, value: `${avg1(f.tgt.season)} → ${avg1(f.tgt.recent)}` } : null) },
      ],
    },
    {
      title: 'Matchup',
      rows: [
        {
          key: 'allowS',
          signal: 'oppAllow',
          build: (f) => (f.mf.allow ? { label: `${f.opp} RB catches allowed, season`, value: `${avg1(f.mf.allow.perGame)} · ${rankWords(f.mf.allow.rank, f.mf.allow.n, 'defense')}` } : null),
        },
        {
          key: 'allowR',
          signal: 'defVsBackfield',
          build: (f) => (f.c1 ? { label: `${f.opp} RB catches allowed, last ${f.c1.games}`, value: `${avg1(f.c1.perGame)} · ${rankWords(f.c1.rank, f.c1.n, 'defense')}` } : null),
        },
        {
          key: 'catchA',
          signal: 'oppEff',
          build: (f) => (f.mf.eff ? { label: `${f.opp} catch rate allowed to RBs`, value: `${pct(f.mf.eff.rate)} · ${rankWords(f.mf.eff.rank, f.mf.eff.n, 'defense')}` } : null),
        },
        {
          key: 'implied',
          signal: 'impliedTotal',
          build: (f) =>
            f.mf.implied
              ? { label: `${f.team} implied points${f.mf.implied.ppg === null ? '' : ` (avg ${avg1(f.mf.implied.ppg)})`}`, value: avg1(f.mf.implied.points) }
              : null,
        },
      ],
    },
    {
      title: 'What changed',
      rows: [
        {
          key: 'share',
          signal: 'usageTrend',
          build: (f) => (f.mf.share && f.mf.share.recent !== null ? { label: `Share of ${f.team} targets, season → last ${RECENT}`, value: trend(f.mf.share.season, f.mf.share.recent) } : null),
        },
        {
          key: 'snaps',
          signal: 'snapTrend',
          build: (f) => (f.mf.snaps && f.mf.snaps.recent !== null ? { label: `Snaps, season → last ${RECENT}`, value: trend(f.mf.snaps.season, f.mf.snaps.recent) } : null),
        },
        { key: 'back', signal: null, build: (f) => (f.c2 ? { label: `Share of ${f.team} RB targets, season → last ${RECENT}`, value: trend(f.c2.season, f.c2.recent) } : null) },
      ],
    },
  ],
  preview: [
    { key: 'avg', signal: 'l4Hits', build: (f) => (f.last4 === null ? null : `${f.first} averages **${avg1(f.last4)}** rec, last ${LAST}`) },
    {
      key: 'allowS',
      signal: null,
      build: (f) => {
        if (!f.mf.allow) return null;
        const recent = f.c1 ? ` · **${avg1(f.c1.perGame)}** last ${f.c1.games}` : '';
        return `${f.opp} allows **${avg1(f.mf.allow.perGame)}** RB rec / game, ${rankWords(f.mf.allow.rank, f.mf.allow.n, 'defense')}${recent}`;
      },
    },
    {
      key: 'snaps',
      signal: 'snapTrend',
      build: (f) => (f.mf.snaps && f.mf.snaps.recent !== null ? `Snaps **${trend(f.mf.snaps.season, f.mf.snaps.recent)}**, last ${RECENT}` : null),
    },
  ],
  more: [
    { key: 'pass', signal: null, build: (f) => (f.mf.passRate ? { label: `${f.team} pass rate`, value: `${pct(f.mf.passRate.rate)} · ${rankWords(f.mf.passRate.rank, f.mf.passRate.n, 'passRate')}` } : null) },
    { key: 'catchR', signal: null, build: (f) => (f.catchRate ? { label: 'Catch rate · drops', value: `${pct(f.catchRate.rate)} · ${f.catchRate.drops}` } : null) },
  ],
  watchText: {
    avg: (f) => (f.last4 === null ? null : `${f.first} has averaged ${avg1(f.last4)} catches over his last ${LAST} games.`),
    median: (f) => (f.mf.median === null ? null : `His median this season is ${one(f.mf.median)}, ${f.mf.median > f.line ? 'above' : 'below'} the ${f.line} line.`),
    allowS: (f) => (f.mf.allow ? `${f.opp} allows the ${rankWords(f.mf.allow.rank, f.mf.allow.n, 'defense')} RB catches this season (${avg1(f.mf.allow.perGame)} a game).` : null),
    allowR: (f) => (f.c1 ? `Over its last ${f.c1.games} games, ${f.opp} allows ${avg1(f.c1.perGame)} RB catches a game (${rankWords(f.c1.rank, f.c1.n, 'defense')}).` : null),
    catchA: (f) => (f.mf.eff ? `RBs catch ${pct(f.mf.eff.rate)} of their targets against ${f.opp} (${rankWords(f.mf.eff.rank, f.mf.eff.n, 'defense')}).` : null),
    implied: (f) =>
      f.mf.implied && f.mf.implied.ppg !== null
        ? `${f.team} is expected to score ${avg1(f.mf.implied.points)}, ${f.mf.implied.points > f.mf.implied.ppg ? 'above' : 'below'} its ${avg1(f.mf.implied.ppg)} average.`
        : null,
    share: (f) => (f.mf.share && f.mf.share.recent !== null ? `His share of ${f.team} targets went from ${pct(f.mf.share.season)} to ${pct(f.mf.share.recent)} the last ${RECENT} games.` : null),
    snaps: (f) => (f.mf.snaps && f.mf.snaps.recent !== null ? `His snaps went from ${pct(f.mf.snaps.season)} to ${pct(f.mf.snaps.recent)} the last ${RECENT} games.` : null),
  },
  info: (f) => {
    const overNeeds = Math.floor(f.line) + 1;
    const underNeeds = Math.ceil(f.line) - 1;
    const window = f.c1?.games ?? RB_CFG.backfieldWindow;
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

const MARKETS: Readonly<Record<string, MarketConfig>> = { 'rec:RB': REC_RB };

/** `rec:RB` → its config; every other market → null (= today's layout). */
export function marketKey(e: Pick<EvaluatedProp, 'prop'>): string {
  return `${e.prop.stat}:${e.prop.position}`;
}
export function hasChecks(e: Pick<EvaluatedProp, 'prop'>): boolean {
  return marketKey(e) in MARKETS;
}

// ── row states ──────────────────────────────────────────────────────────

/** The lean's side, or null when there is no lean (none / not enough / not loaded). */
export function leanSideOf(e: Pick<EvaluatedProp, 'lean'>): PropSide | null {
  const v = e.lean?.verdict;
  return v === 'over' || v === 'under' ? v : null;
}

/** A claim row's state: sign of its signal vs the lean. Facts, x 0 / null and no lean → 'fact'. */
export function rowState(x: number | null | undefined, lean: PropSide | null, isClaim = true): RowState {
  if (!isClaim || lean === null || x === null || x === undefined || x === 0 || !Number.isFinite(x)) return 'fact';
  const dir: PropSide = x > 0 ? 'over' : 'under';
  return dir === lean ? 'agrees' : 'watch';
}

/** "Checks split: 3 agree, 5 to watch" — shown only with a lean and ≥ 1 watch row. */
export function splitCounts(rows: readonly Pick<CheckRow, 'state'>[]): { agree: number; watch: number; fact: number } {
  return {
    agree: rows.filter((r) => r.state === 'agrees').length,
    watch: rows.filter((r) => r.state === 'watch').length,
    fact: rows.filter((r) => r.state === 'fact').length,
  };
}

// ── week by week, the defense's view ────────────────────────────────────

/**
 * The defense's last N games (N = C1's window) vs all RBs, newest first, with the top back each
 * game. The role log names only each game's RB1 and RB2, so the top back = the higher of those
 * two; `sure` = no other back could have had more (all-RB total − RB1 − RB2 ≤ the pick).
 */
export function topRbWeeks(tables: PropTables | null | undefined, def: string, stat: LineStat, line: number): TopRbWeek[] {
  if (!tables) return [];
  const weeks = (tables.allowWeeks[def]?.RB ?? []).slice(-RB_CFG.backfieldWindow);
  const cells = [...(tables.roleLog[def]?.RB1 ?? []), ...(tables.roleLog[def]?.RB2 ?? [])];
  const allowedOf = (w: (typeof weeks)[number]) => (stat === 'rec' ? w.rec : stat === 'rec_yd' ? w.recYd : stat === 'rush_yd' ? w.rushYd : w.rushYd + w.recYd);
  return [...weeks]
    .sort((a, b) => b.week - a.week)
    .map((w) => {
      const those = cells.filter((c) => c.week === w.week);
      const allowed = allowedOf(w);
      if (those.length === 0) return { week: w.week, faced: w.team, allowed, top: null };
      const pick = those.reduce((best, c) => (cellValue(c, stat) > cellValue(best, stat) ? c : best));
      const value = cellValue(pick, stat);
      const rest = allowed - those.reduce((s, c) => s + cellValue(c, stat), 0);
      return {
        week: w.week,
        faced: w.team,
        allowed,
        top: { playerId: pick.playerId, name: tables.names?.[pick.playerId] ?? null, value, over: value > line, sure: rest <= value },
      };
    });
}

// ── the build ───────────────────────────────────────────────────────────

const RECEIVER_ROLES: readonly Role[] = ['WR1', 'WR2', 'WR3', 'TE1'];

function factsFor(e: EvaluatedProp, bundle: LeansBundle, odds: MatchupOdds | null, stat: LineStat): { ctx: PropContext; f: Facts } | null {
  const { prop, player } = e;
  if (!player || !bundle.tables) return null;
  const tables = tablesBefore(bundle.tables, prop.week);
  const games = gamesBefore(player, prop.week);
  if (games.length === 0) return null;
  const [away, home] = prop.home ? [prop.opp, prop.team] : [prop.team, prop.opp];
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
  const last = games.slice(-LAST);
  const tgtOf = (gs: readonly PlayerGame[]) => mean(gs.map((g) => g.tgt ?? 0));
  const tgtSeason = tgtOf(games);
  const tgtRecent = tgtOf(last);
  const tgtSum = games.reduce((s, g) => s + (g.tgt ?? 0), 0);
  const recSum = games.reduce((s, g) => s + g.rec, 0);
  return {
    ctx,
    f: {
      first: prop.playerName.split(/\s+/)[0] ?? prop.playerName,
      team: prop.team,
      opp: prop.opp,
      line: prop.line,
      games,
      mf: matchupFacts(ctx),
      last4: last.length >= LAST ? (mean(last.map((g) => statValue(g, stat))) ?? null) : null,
      tgt: tgtSeason !== null && tgtRecent !== null ? { season: tgtSeason, recent: tgtRecent } : null,
      c1: defVsBackfieldFact(ctx),
      c2: backfieldShareFact(ctx),
      catchRate: tgtSum > 0 ? { rate: recSum / tgtSum, drops: games.reduce((s, g) => s + (g.drop ?? 0), 0) } : null,
      tables,
      role: tables.roles[prop.playerId] ?? null,
    },
  };
}

/** Strength of a watch row = |x| ÷ its frozen Round 02 θ for that side (0 when no θ). */
function strength(signal: CheckSignal, x: number, market: string): number {
  const side: PropSide = x > 0 ? 'over' : 'under';
  const bySide: Partial<Record<string, number>> | undefined = RB_FROZEN[signal];
  const theta = bySide?.[`${market}:${side}`];
  return typeof theta === 'number' && theta > 0 ? Math.abs(x) / theta : 0;
}

/**
 * The checks view model for one prop, or null when its market has no config (today's layout),
 * the bundle has no v2 tables yet, or the player has no games before the week.
 */
export function propChecks(e: EvaluatedProp, bundle: LeansBundle | null, odds: MatchupOdds | null): PropChecks | null {
  const market = marketKey(e);
  const cfg = MARKETS[market];
  if (!cfg || !bundle || e.prop.stat !== cfg.stat) return null;
  const built = factsFor(e, bundle, odds, cfg.stat);
  if (!built) return null;
  const { ctx, f } = built;
  const x: Partial<Record<CheckSignal, number | null>> = Object.fromEntries(computeSignals(ctx).map((s) => [s.id, s.x]));
  x.defVsBackfield = defVsBackfield(ctx);
  const lean = leanSideOf(e);

  const rowOf = (spec: RowSpec): (CheckRow & { x: number | null; signal: CheckSignal | null }) | null => {
    const r = spec.build(f);
    if (!r) return null;
    const sx = spec.signal ? (x[spec.signal] ?? null) : null;
    return { key: spec.key, ...r, state: rowState(sx, lean, spec.signal !== null), x: sx, signal: spec.signal };
  };
  const strip = ({ key, label, value, state }: CheckRow): CheckRow => ({ key, label, value, state });

  const groupsFull = cfg.groups.map((g) => ({ title: g.title, rows: g.rows.map(rowOf).filter((r): r is NonNullable<typeof r> => r !== null) }));
  const allRows = groupsFull.flatMap((g) => g.rows);
  const counts = splitCounts(allRows);

  let split: ChecksSplit | null = null;
  if (lean && counts.watch > 0) {
    const watch = allRows.filter((r) => r.state === 'watch' && r.signal && r.x !== null);
    const top = watch.reduce<(typeof watch)[number] | null>((best, r) => {
      const s = strength(r.signal as CheckSignal, r.x as number, market);
      return !best || s > strength(best.signal as CheckSignal, best.x as number, market) ? r : best;
    }, null);
    const sentence = (top && cfg.watchText[top.key]?.(f)) ?? 'Some checks point the other way.';
    split = { agree: counts.agree, watch: counts.watch, title: `Checks split: ${counts.agree} agree, ${counts.watch} to watch`, sentence };
  }

  const preview = cfg.preview
    .map((p): PreviewLine | null => {
      const label = p.build(f);
      if (label === null) return null;
      return { key: p.key, label, state: rowState(p.signal ? (x[p.signal] ?? null) : null, lean, p.signal !== null) };
    })
    .filter((p): p is PreviewLine => p !== null);

  const stateOf = (key: RowKey) => allRows.find((r) => r.key === key)?.state ?? 'fact';
  const oppBars: OppBar[] = [];
  if (f.mf.allow) oppBars.push({ label: 'Season', value: f.mf.allow.perGame, rank: rankWords(f.mf.allow.rank, f.mf.allow.n, 'defense'), n: f.mf.allow.n, state: stateOf('allowS') });
  if (f.c1) oppBars.push({ label: `Last ${f.c1.games}`, value: f.c1.perGame, rank: rankWords(f.c1.rank, f.c1.n, 'defense'), n: f.c1.n, state: stateOf('allowR') });

  const receivers: ReceiverBar[] = RECEIVER_ROLES.flatMap((role) => {
    const cells = f.tables.roleLog[f.opp]?.[role] ?? [];
    if (cells.length < CFG.roleMinCells) return [];
    return [{ label: `${role}s`, value: cells.reduce((s, c) => s + cellValue(c, cfg.stat), 0) / cells.length, mine: false }];
  });
  if (f.c1) receivers.push({ label: 'RBs (all)', value: f.c1.perGame, mine: true });
  receivers.sort((a, b) => b.value - a.value);

  return {
    market,
    title: cfg.title,
    groups: groupsFull.map((g) => ({ title: g.title, rows: g.rows.map(strip) })),
    preview,
    split,
    oppBars,
    oppBarsTitle: `${f.opp} vs all RBs · catches / game`,
    receivers,
    receiversTitle: `${f.opp} vs each receiver · catches / game, last ${RB_CFG.backfieldWindow}`,
    topRb: topRbWeeks(f.tables, f.opp, cfg.stat, f.line),
    more: cfg.more.map(rowOf).filter((r): r is NonNullable<typeof r> => r !== null).map(strip),
    info: cfg.info(f),
    leanSide: lean,
  };
}
