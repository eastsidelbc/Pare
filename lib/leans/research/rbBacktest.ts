/**
 * RB prop signals — research round 02: tune / grade / compare (pure; the script
 * scripts/leans-rb-signals.ts does the I/O). Reuses the v2 feature rows (`buildFeatureRows`) and
 * the v1 / v2 grading primitives; adds the five all-RB signals (./rbSignals.ts) as row features.
 *
 *   Part A  every signal alone, per RB market × side: θ tuned on 2024 (best ROI, ≥ 75 bets), frozen,
 *           then graded per season vs "always this side" on the props where the signal has a value
 *   Part B  the fantasy tier head to head: v1 as-is / without the tier / tier swapped for oppAllow
 *           or C1 / v1 + oppAllow, all on the SAME props, with the v1 thresholds (nothing tuned)
 *   extras  Spearman ρ between the tier and the stat-specific ranks; the disagreement table
 */

import { breakevenProb } from '@/lib/formulas/odds';
import { mean, normCdf } from '@/lib/formulas/stats';
import { addResult, gradeOverUnder, hitPct, roi, type Tally, type TallyMap } from '../backtest';
import { GRIDS, MIN_TUNE_BETS, type FeatureRow, type MarketKey } from '../backtestV2';
import { LEAN_CONFIG } from '../config';
import { statValue } from '../propLean';
import { computeSignals, SIGNAL_IDS, type PropContext, type SignalId } from '../propSignals';
import type { PropSide } from '../types';
import { RB_CFG, RB_GRIDS, RB_SIGNAL_IDS, rbSignals, spearman, wilson, type RbSignalId } from './rbSignals';

export const RB_MARKETS: readonly MarketKey[] = ['rec:RB', 'rush_yd:RB', 'rec_yd:RB', 'rush_rec_yd:RB'];
export const SIDES: readonly PropSide[] = ['over', 'under'];

export type AnySignal = SignalId | RbSignalId;
export const ALL_SIGNALS: readonly AnySignal[] = [...SIGNAL_IDS, ...RB_SIGNAL_IDS];
export const gridOf = (id: AnySignal): readonly number[] => ((SIGNAL_IDS as readonly string[]).includes(id) ? GRIDS[id as SignalId] : RB_GRIDS[id as RbSignalId]);

/** Row features for round 02 (the `features` hook of buildFeatureRows). RB rows only. */
export function rbRowFeatures(ctx: PropContext): Record<string, number | null> {
  if (ctx.position !== 'RB') return {};
  const values = ctx.games.map((g) => statValue(g, ctx.stat));
  const last = values.slice(-LEAN_CONFIG.lastN);
  const tier = ctx.rating?.tier ?? null;
  const P = LEAN_CONFIG.prop;
  return {
    ...rbSignals(ctx),
    last4Overs: last.length >= LEAN_CONFIG.lastN ? last.filter((v) => v > ctx.line).length : null,
    seasonShare: values.length > 0 ? values.filter((v) => v > ctx.line).length / values.length : null,
    tierRank: ctx.rating?.rank ?? null,
    tierVote: tier === null ? null : P.overTiers.includes(tier) ? 1 : P.underTiers.includes(tier) ? -1 : 0,
  };
}

/** One signal's x on a row (v2 signals from `sigs`, round-02 signals from `f`). */
export function xOf(r: FeatureRow, id: AnySignal): number | null {
  if ((SIGNAL_IDS as readonly string[]).includes(id)) return r.sigs.find((s) => s.id === id)?.x ?? null;
  const v = r.f?.[id];
  return typeof v === 'number' ? v : null;
}

// ── bets ────────────────────────────────────────────────────────────────

const priceOf = (r: FeatureRow, side: PropSide) => (side === 'over' ? r.overPrice : r.underPrice);
/** Unpriced feed (2026) → bettable both ways at −110; a priced prop only on a side the book priced. */
export const bettable = (r: FeatureRow, side: PropSide) => (r.overPrice === null && r.underPrice === null) || priceOf(r, side) !== null;

export const fires = (x: number | null, theta: number, side: PropSide) => x !== null && (side === 'over' ? x >= theta : x <= -theta);

const EMPTY: Tally = { bets: 0, wins: 0, losses: 0, pushes: 0, units: 0 };

export interface Graded {
  tally: Tally;
  /** Average break-even of the bets made (book price; −110 when unpriced). */
  breakeven: number | null;
}

/** Bet `side` on every row `pick` keeps (and that the book let you bet). */
export function gradeRows(rows: readonly FeatureRow[], side: PropSide, pick: (r: FeatureRow) => boolean): Graded {
  const t: TallyMap = new Map();
  const be: number[] = [];
  for (const r of rows) {
    if (!pick(r) || !bettable(r, side)) continue;
    addResult(t, 'x', gradeOverUnder(side, r.line, r.actual), priceOf(r, side));
    if (r.actual !== r.line) {
      const p = breakevenProb(priceOf(r, side) ?? undefined);
      if (p !== null) be.push(p);
    }
  }
  return { tally: t.get('x') ?? { ...EMPTY }, breakeven: mean(be) };
}

/** One-sided P(≥ this many wins | true hit rate = break-even), normal approximation. */
export function pValue(t: Tally, p0: number | null): number | null {
  const n = t.wins + t.losses;
  if (n === 0 || p0 === null) return null;
  const c = normCdf((t.wins - n * p0) / Math.sqrt(n * p0 * (1 - p0)));
  return c === null ? null : 1 - c;
}

export interface Line {
  bets: number;
  wins: number;
  losses: number;
  pushes: number;
  hit: number | null;
  lo: number | null;
  hi: number | null;
  roi: number | null;
  breakeven: number | null;
  p: number | null;
}

export function lineOf(g: Graded): Line {
  const n = g.tally.wins + g.tally.losses;
  const w = wilson(g.tally.wins, n);
  return {
    bets: g.tally.bets,
    wins: g.tally.wins,
    losses: g.tally.losses,
    pushes: g.tally.pushes,
    hit: hitPct(g.tally),
    lo: w?.lo ?? null,
    hi: w?.hi ?? null,
    roi: roi(g.tally),
    breakeven: g.breakeven,
    p: pValue(g.tally, g.breakeven),
  };
}

// ── Part A: tune (2024) + grade ─────────────────────────────────────────

export type UnitId = `${MarketKey}:${PropSide}`;
/** Frozen θ per signal per unit (absent = no grid value reached ≥ 75 bets on 2024 → not graded). */
export type RbFrozen = Partial<Record<AnySignal, Partial<Record<UnitId, number>>>>;

export const unitOf = (market: MarketKey, side: PropSide): UnitId => `${market}:${side}`;

/** Best-ROI θ on the tune rows with ≥ minBets bets; null when none qualifies. */
export function tuneSignal(rows: readonly FeatureRow[], id: AnySignal, side: PropSide, minBets = MIN_TUNE_BETS): number | null {
  let best: { t: number; roi: number } | null = null;
  for (const t of gridOf(id)) {
    const g = gradeRows(rows, side, (r) => fires(xOf(r, id), t, side));
    const v = roi(g.tally);
    if (g.tally.bets >= minBets && v !== null && (!best || v > best.roi)) best = { t, roi: v };
  }
  return best?.t ?? null;
}

export function tuneAllSignals(train: readonly FeatureRow[]): RbFrozen {
  const out: RbFrozen = {};
  for (const id of ALL_SIGNALS) {
    for (const market of RB_MARKETS) {
      const rows = train.filter((r) => r.market === market);
      for (const side of SIDES) {
        const t = tuneSignal(rows, id, side);
        if (t !== null) (out[id] ??= {})[unitOf(market, side)] = t;
      }
    }
  }
  return out;
}

export interface SignalGrade {
  signal: AnySignal;
  unit: UnitId;
  theta: number;
  /** Share of the market's props where the signal has a value. */
  coverage: number;
  rule: Line;
  /** "Always this side" on the props where the signal has a value. */
  blanket: Line;
}

export function gradeSignals(frozen: RbFrozen, rows: readonly FeatureRow[]): SignalGrade[] {
  const out: SignalGrade[] = [];
  for (const id of ALL_SIGNALS) {
    for (const market of RB_MARKETS) {
      const mine = rows.filter((r) => r.market === market);
      const covered = mine.filter((r) => xOf(r, id) !== null);
      for (const side of SIDES) {
        const theta = frozen[id]?.[unitOf(market, side)];
        if (theta === undefined) continue;
        out.push({
          signal: id,
          unit: unitOf(market, side),
          theta,
          coverage: mine.length === 0 ? 0 : covered.length / mine.length,
          rule: lineOf(gradeRows(covered, side, (r) => fires(xOf(r, id), theta, side))),
          blanket: lineOf(gradeRows(covered, side, () => true)),
        });
      }
    }
  }
  return out;
}

// ── Part B: the fantasy tier head to head ───────────────────────────────

export const B_RULES = ['B1', 'B2', 'B3', 'B4', 'B5', 'always'] as const;
export type BRule = (typeof B_RULES)[number];

export const B_TEXT: Readonly<Record<BRule, string>> = {
  B1: 'v1 as-is: last-4 + season share + fpaTier, all agree',
  B2: 'v1 without fpaTier (last-4 + season share)',
  B3: 'v1 with fpaTier swapped for oppAllow',
  B4: 'v1 with fpaTier swapped for C1 defVsBackfield',
  B5: 'v1 plus oppAllow (4 checks, all agree)',
  always: '"always this side" on the same props',
};

type Vote = PropSide | null;

/** The v1 checks as votes (LEAN_CONFIG.prop thresholds) + oppAllow / C1 at the tier's rank cut. */
export function votes(r: FeatureRow): { l4: Vote; season: Vote; tier: Vote; oppAllow: Vote; c1: Vote } {
  const P = LEAN_CONFIG.prop;
  const l4 = r.f?.last4Overs;
  const sh = r.f?.seasonShare;
  const tv = r.f?.tierVote;
  const rankVote = (x: number | null): Vote => (x === null ? null : x >= RB_CFG.tierX ? 'over' : x <= -RB_CFG.tierX ? 'under' : null);
  return {
    l4: typeof l4 !== 'number' ? null : l4 >= P.lastOverMin ? 'over' : l4 <= P.lastOverMaxForUnder ? 'under' : null,
    season: typeof sh !== 'number' ? null : sh >= P.seasonOverMin ? 'over' : sh <= P.seasonOverMaxForUnder ? 'under' : null,
    tier: tv === 1 ? 'over' : tv === -1 ? 'under' : null,
    oppAllow: rankVote(xOf(r, 'oppAllow')),
    c1: rankVote(xOf(r, 'defVsBackfield')),
  };
}

/** Rows every Part B rule can read: last 4, season share, a tier rank, oppAllow and C1 all present. */
export const bEligible = (r: FeatureRow) =>
  typeof r.f?.last4Overs === 'number' && typeof r.f?.seasonShare === 'number' && typeof r.f?.tierRank === 'number' && xOf(r, 'oppAllow') !== null && xOf(r, 'defVsBackfield') !== null;

export function bFires(rule: BRule, r: FeatureRow, side: PropSide): boolean {
  if (rule === 'always') return true;
  const v = votes(r);
  const all = (...xs: Vote[]) => xs.every((x) => x === side);
  switch (rule) {
    case 'B1':
      return all(v.l4, v.season, v.tier);
    case 'B2':
      return all(v.l4, v.season);
    case 'B3':
      return all(v.l4, v.season, v.oppAllow);
    case 'B4':
      return all(v.l4, v.season, v.c1);
    case 'B5':
      return all(v.l4, v.season, v.tier, v.oppAllow);
  }
}

export function gradePartB(rows: readonly FeatureRow[]): Map<string, Line> {
  const out = new Map<string, Line>();
  for (const market of RB_MARKETS) {
    const mine = rows.filter((r) => r.market === market && bEligible(r));
    for (const side of SIDES) for (const rule of B_RULES) out.set(`${unitOf(market, side)}|${rule}`, lineOf(gradeRows(mine, side, (r) => bFires(rule, r, side))));
  }
  return out;
}

/** Rows where B1 (rebuilt from the parts) and the engine's own v1 verdict differ — must be 0. */
export function v1Mismatches(rows: readonly FeatureRow[]): number {
  return rows.filter((r) => {
    if (typeof r.f?.last4Overs !== 'number') return false;
    const mine: Vote = bFires('B1', r, 'over') ? 'over' : bFires('B1', r, 'under') ? 'under' : null;
    return mine !== r.v1;
  }).length;
}

// ── is the tier just repeating the stat-specific ranks? ─────────────────

export function rho(rows: readonly FeatureRow[], a: AnySignal, b: AnySignal): { rho: number | null; n: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const r of rows) {
    const x = xOf(r, a);
    const y = xOf(r, b);
    if (x === null || y === null) continue;
    xs.push(x);
    ys.push(y);
  }
  return { rho: spearman(xs, ys), n: xs.length };
}

export interface Disagreement {
  /** Props with both votes present. */
  both: number;
  /** …that point opposite ways. */
  opposite: number;
  /** On the opposite props: the tier's side (decided bets), and the other signal's side. */
  tierSide: Line;
  otherSide: Line;
}

/** Props where the fantasy tier and `other` (oppAllow or C1, same rank cut) point opposite ways. */
export function disagreement(rows: readonly FeatureRow[], other: 'oppAllow' | 'c1'): Disagreement {
  let both = 0;
  const opp: Array<{ r: FeatureRow; tier: PropSide }> = [];
  for (const r of rows) {
    const v = votes(r);
    const o = other === 'oppAllow' ? v.oppAllow : v.c1;
    if (!v.tier || !o) continue;
    both += 1;
    if (v.tier !== o) opp.push({ r, tier: v.tier });
  }
  const grade = (pickSide: (x: { tier: PropSide }) => PropSide) => {
    const t: TallyMap = new Map();
    const be: number[] = [];
    for (const x of opp) {
      const side = pickSide(x);
      if (!bettable(x.r, side)) continue;
      addResult(t, 'x', gradeOverUnder(side, x.r.line, x.r.actual), priceOf(x.r, side));
      if (x.r.actual !== x.r.line) {
        const p = breakevenProb(priceOf(x.r, side) ?? undefined);
        if (p !== null) be.push(p);
      }
    }
    return lineOf({ tally: t.get('x') ?? { ...EMPTY }, breakeven: mean(be) });
  };
  return {
    both,
    opposite: opp.length,
    tierSide: grade((x) => x.tier),
    otherSide: grade((x) => (x.tier === 'over' ? 'under' : 'over')),
  };
}

/** Every v2 + round-02 signal for one prop (Part D). */
export function allSignals(ctx: PropContext): Record<AnySignal, number | null> {
  const v2 = Object.fromEntries(computeSignals(ctx).map((s) => [s.id, s.x])) as Record<SignalId, number | null>;
  return { ...v2, ...rbSignals(ctx) };
}
