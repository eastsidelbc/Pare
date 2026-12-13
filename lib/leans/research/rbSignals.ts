/**
 * RB prop signals — research round 02 (prompt docs/plans/leans/prompts/02-rb-signals.md). Pure.
 *
 * Kobe 2026-12-13: backfields rotate, so RB1 / RB2 labels are unreliable — every new signal reads
 * ALL RBs combined. Each signal is one number `x` (+ = over, − = under, null = sits out), built
 * only from the `PropContext` the v2 signals use: the player's games before the week and
 * `tables` as of the week (lines of earlier weeks only), so the same no-look-ahead cut holds.
 *
 *   C1 defVsBackfield   opponent's last 6 games: this stat allowed to all RBs combined per game,
 *                       ranked among defenses (#1 = allows the least) → −1 … +1
 *   C2 backfieldShare   his share of his team's RB volume (carries / targets / touches), last 3 vs
 *                       season → (recent − season) ÷ season
 *   C1×C2 expectedPiece C1's per-game allowance × his blended backfield share, vs the line
 *   C3 rbTargetsAllowed opponent's RB targets allowed per game (season), ranked → −1 … +1
 *                       (receiving markets only; null for rush yds)
 *   C4 sinceRoleChange  his over-share vs the line using only games since his snap share last
 *                       moved a lot (3-game avg snap % vs the 3 games before, ≥ 15 pts)
 *
 * Plus the research plumbing: Wilson interval, Spearman ρ, and the RB role-churn evidence.
 */

import { mean } from '@/lib/formulas/stats';
import type { PlayerGameLine } from '@/lib/myteam/types';
import { rankAll } from '@/lib/ranking';
import { playedGame } from '../players';
import { statValue } from '../propLean';
import type { LineStat, PropContext } from '../propSignals';
import { buildRoleBook, playedCandidates, rolesAsOf } from '../roles';
import type { AllowWeek, VolumeTotals } from '../tables';
import type { PlayerGame } from '../types';

/** Pre-registered constants (frozen before any 2025 / 2026 result). */
export const RB_CFG = {
  /** C1: the opponent's last N games, and at least this many of them to rank. */
  backfieldWindow: 6,
  backfieldMinGames: 3,
  /** C3: a defense needs this many games (same as v2's minTeamGames). */
  minTeamGames: 2,
  /** C2: recent window (same as v2's recentGames) and the blend weight for C1×C2 (v2's seasonShareWeight). */
  recentGames: 3,
  seasonShareWeight: 0.5,
  /** C4: rolling window of games for the snap average, and the change that counts as a role change. */
  snapWindow: 3,
  snapJump: 0.15,
  /**
   * The v1 tier cut in rank-scale terms: Tough / Avoid = ranks 1–12, Good / Great = ranks 21–32
   * (rating.ts TIER_CUTOFFS) → |x| ≥ (21 − 16.5) / 15.5 on a 32-team scale. Used to swap fpaTier
   * for oppAllow / C1 in Part B with the SAME cut, nothing tuned.
   */
  tierX: 4.5 / 15.5,
  /** Wilson z (95%). */
  z: 1.96,
} as const;

export const RB_SIGNAL_IDS = ['defVsBackfield', 'backfieldShare', 'expectedPiece', 'rbTargetsAllowed', 'sinceRoleChange'] as const;
export type RbSignalId = (typeof RB_SIGNAL_IDS)[number];

/** θ grids, borrowed from the v2 signal each one resembles (GRIDS in backtestV2.ts). */
export const RB_GRIDS: Readonly<Record<RbSignalId, readonly number[]>> = {
  defVsBackfield: [0.35, 0.5, 0.65], // = oppAllow
  backfieldShare: [0.1, 0.2, 0.3], // = usageTrend
  expectedPiece: [0.05, 0.1, 0.15, 0.2], // = medianEdge
  rbTargetsAllowed: [0.35, 0.5, 0.65], // = oppAllow
  sinceRoleChange: [0.05, 0.1, 0.15, 0.2], // = seasonHit
};

// ── small helpers ───────────────────────────────────────────────────────

const HALF = 0.5;

/** Rank (1 = allows the least) → −1 … +1 among n. */
export function rankScale(rank: number, n: number): number | null {
  const range = (n - 1) * HALF;
  return range > 0 ? (rank - (n + 1) * HALF) / range : null;
}

/** The prop stat out of a totals row (all RBs combined). */
export function allowedOf(t: Omit<VolumeTotals, 'games'>, stat: LineStat): number {
  return stat === 'rec' ? t.rec : stat === 'rec_yd' ? t.recYd : stat === 'rush_yd' ? t.rushYd : t.rushYd + t.recYd;
}

/** The volume a stat is built on: carries (rush yds), targets (receiving), touches = carries + targets (rush + rec). */
export function volumeOf(stat: LineStat, v: { att: number; tgt: number }): number {
  return stat === 'rush_yd' ? v.att : stat === 'rush_rec_yd' ? v.att + v.tgt : v.tgt;
}

// ── C1 defVsBackfield ───────────────────────────────────────────────────

export interface RankFact {
  rank: number;
  n: number;
  perGame: number;
  /** Games the value is built on. */
  games: number;
}

/** Every defense's last-N per-game allowance to all RBs (memoized per tables object + stat). */
const c1Memo = new WeakMap<PropContext['tables'], Map<LineStat, Map<string, RankFact>>>();

export function defVsBackfieldFact(ctx: Pick<PropContext, 'tables' | 'stat' | 'opp'>): RankFact | null {
  let byStat = c1Memo.get(ctx.tables);
  if (!byStat) {
    byStat = new Map();
    c1Memo.set(ctx.tables, byStat);
  }
  let facts = byStat.get(ctx.stat);
  if (!facts) {
    const values: Array<readonly [string, number]> = [];
    const games = new Map<string, number>();
    for (const [def, byPos] of Object.entries(ctx.tables.allowWeeks)) {
      const weeks: readonly AllowWeek[] = (byPos.RB ?? []).slice(-RB_CFG.backfieldWindow);
      if (weeks.length < RB_CFG.backfieldMinGames) continue;
      values.push([def, weeks.reduce((s, w) => s + allowedOf(w, ctx.stat), 0) / weeks.length]);
      games.set(def, weeks.length);
    }
    const ranked = rankAll(values, false);
    facts = new Map(values.map(([def, v]) => [def, { rank: ranked.get(def)?.rank ?? 0, n: values.length, perGame: v, games: games.get(def) ?? 0 }]));
    byStat.set(ctx.stat, facts);
  }
  return facts.get(ctx.opp) ?? null;
}

export function defVsBackfield(ctx: Pick<PropContext, 'tables' | 'stat' | 'opp'>): number | null {
  const f = defVsBackfieldFact(ctx);
  return f ? rankScale(f.rank, f.n) : null;
}

// ── C2 backfieldShare ───────────────────────────────────────────────────

/**
 * His share of his team's RB volume over `games`. The team's RB volume for a week comes from
 * the defense side of the tables: `allowWeeks[his opponent].RB` for that week = every RB his
 * team played that week, combined (built from earlier weeks only).
 */
export function backfieldShareOf(ctx: Pick<PropContext, 'tables' | 'stat' | 'team'>, games: readonly PlayerGame[]): number | null {
  let own = 0;
  let team = 0;
  for (const g of games) {
    const w = (ctx.tables.allowWeeks[g.opp]?.RB ?? []).find((x) => x.week === g.week && x.team === (g.team ?? ctx.team));
    if (!w) continue;
    own += volumeOf(ctx.stat, { att: g.att ?? 0, tgt: g.tgt ?? 0 });
    team += volumeOf(ctx.stat, { att: w.rushAtt, tgt: w.tgt });
  }
  return team > 0 ? own / team : null;
}

export interface ShareFact {
  season: number;
  recent: number;
}

export function backfieldShareFact(ctx: Pick<PropContext, 'tables' | 'stat' | 'team' | 'games'>): ShareFact | null {
  if (ctx.games.length < RB_CFG.recentGames) return null;
  const season = backfieldShareOf(ctx, ctx.games);
  const recent = backfieldShareOf(ctx, ctx.games.slice(-RB_CFG.recentGames));
  return season === null || recent === null ? null : { season, recent };
}

export function backfieldShare(ctx: Pick<PropContext, 'tables' | 'stat' | 'team' | 'games'>): number | null {
  const f = backfieldShareFact(ctx);
  return f && f.season > 0 ? (f.recent - f.season) / f.season : null;
}

/** C1 × C2: what tonight's defense allows to a whole backfield × his blended share, vs the line. */
export function expectedPiece(ctx: Pick<PropContext, 'tables' | 'stat' | 'team' | 'games' | 'opp' | 'line'>): { piece: number; x: number } | null {
  const c1 = defVsBackfieldFact(ctx);
  const c2 = backfieldShareFact(ctx);
  if (!c1 || !c2 || ctx.line <= 0) return null;
  const share = RB_CFG.seasonShareWeight * c2.season + (1 - RB_CFG.seasonShareWeight) * c2.recent;
  const piece = c1.perGame * share;
  return { piece, x: (piece - ctx.line) / ctx.line };
}

// ── C3 rbTargetsAllowed ─────────────────────────────────────────────────

const c3Memo = new WeakMap<PropContext['tables'], Map<string, RankFact>>();

export function rbTargetsAllowedFact(ctx: Pick<PropContext, 'tables' | 'opp'>): RankFact | null {
  let facts = c3Memo.get(ctx.tables);
  if (!facts) {
    const values: Array<readonly [string, number]> = [];
    const games = new Map<string, number>();
    for (const [def, byPos] of Object.entries(ctx.tables.allow)) {
      const t = byPos.RB;
      if (!t || t.games < RB_CFG.minTeamGames) continue;
      values.push([def, t.tgt / t.games]);
      games.set(def, t.games);
    }
    const ranked = rankAll(values, false);
    facts = new Map(values.map(([def, v]) => [def, { rank: ranked.get(def)?.rank ?? 0, n: values.length, perGame: v, games: games.get(def) ?? 0 }]));
    c3Memo.set(ctx.tables, facts);
  }
  return facts.get(ctx.opp) ?? null;
}

/** Receiving markets only (rec, rec yds, rush + rec yds); rush yds → null. */
export function rbTargetsAllowed(ctx: Pick<PropContext, 'tables' | 'opp' | 'stat'>): number | null {
  if (ctx.stat === 'rush_yd') return null;
  const f = rbTargetsAllowedFact(ctx);
  return f ? rankScale(f.rank, f.n) : null;
}

// ── C4 sinceRoleChange ──────────────────────────────────────────────────

const snapPct = (g: PlayerGame) => (typeof g.snp === 'number' && typeof g.tmSnp === 'number' && g.tmSnp > 0 ? g.snp / g.tmSnp : null);

/**
 * The week his current role started. Among his games with snap data, game i "detects" a change
 * when the mean snap % of games i−2…i differs from the mean of games i−5…i−3 by ≥ `snapJump`.
 * One real step shows up as a run of neighbouring detections, so: take the LATEST run, pick the
 * game in it with the biggest difference (ties → the later game), and the role starts at its
 * i−2. No detection (or < 6 games with snaps) → null = no change seen.
 */
export function roleChangeWeek(games: readonly PlayerGame[]): number | null {
  const withSnaps = games.map((g) => ({ week: g.week, pct: snapPct(g) })).filter((g): g is { week: number; pct: number } => g.pct !== null);
  const w = RB_CFG.snapWindow;
  const diff = (i: number) => Math.abs((mean(withSnaps.slice(i - w + 1, i + 1).map((g) => g.pct)) ?? 0) - (mean(withSnaps.slice(i - 2 * w + 1, i - w + 1).map((g) => g.pct)) ?? 0));
  let best: { i: number; d: number } | null = null;
  for (let i = withSnaps.length - 1; i >= 2 * w - 1; i--) {
    const d = diff(i);
    if (d >= RB_CFG.snapJump) {
      if (!best || d > best.d) best = { i, d };
    } else if (best) break; // the latest run ended
  }
  return best ? withSnaps[best.i - w + 1].week : null;
}

export interface RoleChangeFact {
  /** First week of the current role; null = no change seen (whole season used). */
  since: number | null;
  games: number;
  overs: number;
}

export function sinceRoleChangeFact(ctx: Pick<PropContext, 'games' | 'stat' | 'line'>): RoleChangeFact | null {
  if (ctx.games.length === 0) return null;
  const since = roleChangeWeek(ctx.games);
  const window = since === null ? ctx.games : ctx.games.filter((g) => g.week >= since);
  return { since, games: window.length, overs: window.filter((g) => statValue(g, ctx.stat) > ctx.line).length };
}

export function sinceRoleChange(ctx: Pick<PropContext, 'games' | 'stat' | 'line'>): number | null {
  const f = sinceRoleChangeFact(ctx);
  return f && f.games > 0 ? f.overs / f.games - HALF : null;
}

// ── all of them for one prop ────────────────────────────────────────────

export type RbSignals = Record<RbSignalId, number | null>;

export function rbSignals(ctx: PropContext): RbSignals {
  return {
    defVsBackfield: defVsBackfield(ctx),
    backfieldShare: backfieldShare(ctx),
    expectedPiece: expectedPiece(ctx)?.x ?? null,
    rbTargetsAllowed: rbTargetsAllowed(ctx),
    sinceRoleChange: sinceRoleChange(ctx),
  };
}

/** The v1 lean's three checks, raw (so Part B can drop / swap one without float traps). */
export interface V1Parts {
  /** Overs in the last 4 (null = fewer than 4 games). */
  last4Overs: number | null;
  /** Season over-share. */
  seasonShare: number | null;
  /** The PPR tier's vote: Good / Great = over, Tough / Avoid = under, Avg / none = null. */
  tierVote: 'over' | 'under' | null;
}

// ── statistics ──────────────────────────────────────────────────────────

/** Wilson 95% interval for `wins` of `n`. */
export function wilson(wins: number, n: number, z: number = RB_CFG.z): { lo: number; hi: number } | null {
  if (n <= 0) return null;
  const p = wins / n;
  const z2 = z * z;
  const centre = p + z2 / (2 * n);
  const half = z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
  const den = 1 + z2 / n;
  return { lo: (centre - half) / den, hi: (centre + half) / den };
}

/** Average ranks (ties share the mean rank), 1-based. */
function ranks(xs: readonly number[]): number[] {
  const idx = xs.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x);
  const out = new Array<number>(xs.length);
  for (let a = 0; a < idx.length; ) {
    let b = a;
    while (b + 1 < idx.length && idx[b + 1].x === idx[a].x) b++;
    const r = (a + b) / 2 + 1;
    for (let k = a; k <= b; k++) out[idx[k].i] = r;
    a = b + 1;
  }
  return out;
}

/** Spearman rank correlation (Pearson on average ranks); null under 3 pairs or no spread. */
export function spearman(xs: readonly number[], ys: readonly number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return null;
  const rx = ranks(xs.slice(0, n));
  const ry = ranks(ys.slice(0, n));
  const mx = mean(rx) ?? 0;
  const my = mean(ry) ?? 0;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (rx[i] - mx) * (ry[i] - my);
    sxx += (rx[i] - mx) ** 2;
    syy += (ry[i] - my) ** 2;
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}

// ── evidence: how stable are RB1 / RB2 labels? ──────────────────────────

export interface RoleChurn {
  /** Consecutive played weeks (same team) with an RB1 / RB2 label in both … */
  pairs: number;
  /** …of which RB1 ↔ RB2 flipped. */
  changed: number;
  /** Consecutive played weeks with a label in exactly one of the two (gained / lost a label). */
  gainedLost: number;
  /** RB2 labels going into a week (with snap data), and how many played ≥ 50% of the snaps. */
  rb2: number;
  rb2Half: number;
  /** RB2 labels where the RB2 out-touched the RB1 that game (both played). */
  rb2Pairs: number;
  rb2OutTouched: number;
  /** RB1 labels (with snap data) that played < 50% of the snaps. */
  rb1: number;
  rb1UnderHalf: number;
}

const HALF_SNAPS = 0.5;

/**
 * Over a season's lines: the roles.ts label each RB carried into each week (candidates = who
 * played it, the backtest rule) vs what happened that week. Descriptive — reads each week's own
 * snaps to judge the label, never feeds a signal.
 */
export function roleChurn(lines: readonly PlayerGameLine[]): RoleChurn {
  const book = buildRoleBook(lines);
  const out: RoleChurn = { pairs: 0, changed: 0, gainedLost: 0, rb2: 0, rb2Half: 0, rb2Pairs: 0, rb2OutTouched: 0, rb1: 0, rb1UnderHalf: 0 };
  const lineOf = new Map(lines.filter(playedGame).map((l) => [`${l.playerId}|${l.week}`, l] as const));
  const labels = new Map<string, Map<number, string>>(); // player → week → label ('' = played, no label)
  for (const [team, teamLines] of book.byTeam) {
    const weeks = [...new Set(teamLines.map((l) => l.week))].sort((a, b) => a - b);
    for (const week of weeks) {
      const cands = playedCandidates(book, team, week).filter((c) => c.position === 'RB');
      if (cands.length === 0) continue;
      const roles = rolesAsOf(book, team, week, cands);
      // The team's first week has no earlier games → nobody can hold a label yet: skip it.
      if (!teamLines.some((l) => l.week < week)) continue;
      for (const c of cands) {
        const byWeek = labels.get(`${c.id}|${team}`) ?? new Map<number, string>();
        byWeek.set(week, roles.get(c.id) ?? '');
        labels.set(`${c.id}|${team}`, byWeek);
      }
      const rb1 = [...roles].find(([, r]) => r === 'RB1')?.[0];
      const rb2 = [...roles].find(([, r]) => r === 'RB2')?.[0];
      const snapOf = (id: string | undefined) => {
        const l = id ? lineOf.get(`${id}|${week}`) : undefined;
        const s = l?.stats.off_snp;
        const t = l?.stats.tm_off_snp;
        return typeof s === 'number' && typeof t === 'number' && t > 0 ? s / t : null;
      };
      const touches = (id: string) => {
        const l = lineOf.get(`${id}|${week}`);
        return (l?.stats.rush_att ?? 0) + (l?.stats.rec ?? 0);
      };
      const s1 = snapOf(rb1);
      const s2 = snapOf(rb2);
      if (rb1 && s1 !== null) {
        out.rb1 += 1;
        if (s1 < HALF_SNAPS) out.rb1UnderHalf += 1;
      }
      if (rb2 && s2 !== null) {
        out.rb2 += 1;
        if (s2 >= HALF_SNAPS) out.rb2Half += 1;
      }
      if (rb1 && rb2) {
        out.rb2Pairs += 1;
        if (touches(rb2) > touches(rb1)) out.rb2OutTouched += 1;
      }
    }
  }
  for (const byWeek of labels.values()) {
    const weeks = [...byWeek.keys()].sort((a, b) => a - b);
    for (let i = 1; i < weeks.length; i++) {
      const a = byWeek.get(weeks[i - 1]) ?? '';
      const b = byWeek.get(weeks[i]) ?? '';
      if (a === '' && b === '') continue;
      if (a === '' || b === '') {
        out.gainedLost += 1;
        continue;
      }
      out.pairs += 1;
      if (a !== b) out.changed += 1;
    }
  }
  return out;
}
