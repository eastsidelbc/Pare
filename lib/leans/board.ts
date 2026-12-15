/**
 * Props board (pure) — the Leans list's ranked view (plan docs/plans/2026-11-24-leans-reorg.md,
 * Task 3). Takes every evaluated prop of the week and returns:
 *
 *   strongest   leaning props that hit in every one of the last N games ("4 of last 4")
 *   solid       leaning props that hit in fewer (a lean needs ≥ 3 of 4, so 3 of 4)
 *   carousel    the strongest ones by kickoff (Games view, top)
 *   counts      for the filter buttons and the dev log
 *
 * Players tagged Out / IR are dropped (a lean for someone who won't play is noise); Questionable /
 * Doubtful stay and show their tag. The tag is TODAY's, so on a graded past week a player who played
 * that week stays (he went on IR later); one with no game that week and Out today is still dropped.
 * Sort inside the board: hit fraction → hits → kickoff → name → stat. Results (`statWeeks`, the
 * bundle's completedWeeks, + its `live` week) are added to each row; they never change the order.
 */

import type { EvaluatedProp } from './evaluate';
import { isLean } from './autoProps';
import { LEAN_CONFIG } from './config';
import { gradeProp, type PropResult } from './grade';
import type { LiveWeek, PropSide, SavedProp } from './types';

export type BoardTier = 'strongest' | 'solid';
export type BoardFilter = 'all' | 'over' | 'under';

export interface BoardProp {
  e: EvaluatedProp;
  /** The lean's side (what the row shows). */
  side: PropSide;
  /** Games on the lean's side within the last N. */
  hits: number;
  /** Games in the last-N window. */
  games: number;
  tier: BoardTier;
  /** Kickoff, ms since epoch; +Infinity when the game isn't in this week's list. */
  kickoff: number;
  /** Hit / miss / push / DNP on the lean side; null = not graded yet. */
  result: PropResult | null;
}

export interface BoardCounts {
  carousel: number;
  strongest: number;
  solid: number;
  over: number;
  under: number;
  excludedOut: number;
}

export interface LeansBoard {
  carousel: BoardProp[];
  strongest: BoardProp[];
  solid: BoardProp[];
  counts: BoardCounts;
}

/** Out or on IR → no lean shown. */
export function isOut(e: EvaluatedProp): boolean {
  const tag = e.player?.injury;
  return tag === 'O' || tag === 'IR';
}

const byName = (a: BoardProp, b: BoardProp) => a.e.prop.playerName.localeCompare(b.e.prop.playerName) || a.e.prop.stat.localeCompare(b.e.prop.stat);

/** Earlier kickoff first; an unknown game (Infinity) last. Two unknowns tie (Infinity − Infinity = NaN → 0). */
const kickoffDiff = (a: BoardProp, b: BoardProp) => a.kickoff - b.kickoff || 0;

function strongestFirst(a: BoardProp, b: BoardProp): number {
  const fa = a.games ? a.hits / a.games : 0;
  const fb = b.games ? b.hits / b.games : 0;
  return fb - fa || b.hits - a.hits || kickoffDiff(a, b) || byName(a, b);
}

const byKickoff = (a: BoardProp, b: BoardProp) => kickoffDiff(a, b) || byName(a, b);

const sideOf = (e: EvaluatedProp): PropSide => (e.lean?.verdict === 'under' ? 'under' : 'over');

/**
 * `statWeeks` = weeks whose player stats are in (the bundle's `completedWeeks`); empty = grade nothing.
 * `live` = the week being played, settled games only (the bundle's `live`).
 */
export function buildBoard(props: readonly EvaluatedProp[], kickoffs: ReadonlyMap<string, number>, statWeeks: readonly number[] = [], live?: LiveWeek): LeansBoard {
  const leaning = props.filter(isLean).map((e) => ({ e, result: gradeProp(e, sideOf(e), statWeeks, live) }));
  // Out today only drops a row he didn't play (or that isn't graded yet) — history stays whole.
  const kept = leaning.filter(({ e, result }) => !isOut(e) || (result !== null && result.kind !== 'dnp'));
  const rows: BoardProp[] = kept.map(({ e, result }) => {
    const side = sideOf(e);
    const last = e.lean?.last ?? { over: 0, games: 0 };
    const hits = side === 'over' ? last.over : last.games - last.over;
    return { e, side, hits, games: last.games, tier: hits === last.games && last.games > 0 ? 'strongest' : 'solid', kickoff: kickoffs.get(e.prop.gameId) ?? Number.POSITIVE_INFINITY, result };
  });
  const sorted = rows.sort(strongestFirst);
  const strongest = sorted.filter((r) => r.tier === 'strongest');
  const solid = sorted.filter((r) => r.tier === 'solid');
  const carousel = strongest.filter((r) => r.games === LEAN_CONFIG.lastN).sort(byKickoff);
  const over = sorted.filter((r) => r.side === 'over').length;
  return {
    carousel,
    strongest,
    solid,
    counts: { carousel: carousel.length, strongest: strongest.length, solid: solid.length, over, under: sorted.length - over, excludedOut: leaning.length - kept.length },
  };
}

/** The tiers for one Over / Under filter (order kept). */
export function filterBoard(b: LeansBoard, f: BoardFilter): Pick<LeansBoard, 'strongest' | 'solid'> {
  if (f === 'all') return { strongest: b.strongest, solid: b.solid };
  return { strongest: b.strongest.filter((r) => r.side === f), solid: b.solid.filter((r) => r.side === f) };
}

/** Over / under share of the board for the split bar (0 / 0 when empty). */
export function splitShare(c: BoardCounts): { over: number; under: number } {
  const n = c.over + c.under;
  return n === 0 ? { over: 0, under: 0 } : { over: c.over / n, under: c.under / n };
}

/** "NYJ @ LAC" — away @ home, from either player's side. */
export function gameLabel(p: Pick<SavedProp, 'team' | 'opp' | 'home'>): string {
  return p.home ? `${p.opp} @ ${p.team}` : `${p.team} @ ${p.opp}`;
}

/** gameId → the board's leaning rows for that game, in board order (Strongest first, then Solid). */
export function propsByGame(b: LeansBoard): ReadonlyMap<string, readonly BoardProp[]> {
  const m = new Map<string, BoardProp[]>();
  for (const r of [...b.strongest, ...b.solid]) {
    const rows = m.get(r.e.prop.gameId);
    if (rows) rows.push(r);
    else m.set(r.e.prop.gameId, [r]);
  }
  return m;
}

/** gameId → how many leaning props the board holds for that game. */
export function propsPerGame(b: LeansBoard): ReadonlyMap<string, number> {
  return new Map([...propsByGame(b)].map(([id, rows]) => [id, rows.length]));
}

/**
 * Tier heading, from the lean settings: Strongest = hit in every one of the last N; Solid = the
 * lean's minimum (today 4 of last 4 / 3 of last 4).
 */
export function tierLabel(tier: BoardTier): string {
  const n = LEAN_CONFIG.lastN;
  return tier === 'strongest' ? `Strongest · ${n} of last ${n}` : `Solid · ${LEAN_CONFIG.prop.lastOverMin} of last ${n}`;
}
