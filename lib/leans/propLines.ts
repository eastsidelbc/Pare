/**
 * Prop lines from ESPN's Core `propBets` feed (Wave B2) — pure + client-safe.
 * Replaces typed prop lines: every prop-eligible player's line now comes from the
 * book feed (Kobe, 2026-10-23: auto-fill only). Traps (docs/data-catalog.md):
 *
 * - One main line is split into an OVER item and an UNDER item on the same target;
 *   unpriced items around it can be an alternate-line LADDER (2025 feed). Some feeds
 *   (2026) post exactly one unpriced line per player — that IS the main line.
 * - `current` keeps moving after kickoff (in-game) — once a game starts, read `open`.
 * - TD-scorer markets can come back empty; Anytime TD is judged on a fixed 0.5.
 * - One-way "yes" markets (31 anytime TD, 32 "2+ TDs", 33 "3+ TDs"): the 2026 feed posts them with
 *   an EMPTY body (no target, no price — every item, W1–W14), so the market being listed is the
 *   only fact. Read as a fixed target (0.5 / 1.5 / 2.5), unpriced (Round 04 A1).
 */

import { impliedProb } from '@/lib/formulas/odds';
import { parseAmericanOdds } from '@/lib/espnScoreboard';
import type { PropStat } from './types';

/** One book offer (main line or an alternate). Prices are American odds. */
export interface PropOffer {
  target: number;
  over: number | null;
  under: number | null;
}

/**
 * ESPN prop market type id → the Leans stat it settles. Round 04 (2026-12-13, seen in the feed
 * PIT @ JAX W14): 8 pass yds · 9 completions · 10 pass TDs · 11 carries · 15 INTs · 16 pass
 * attempts · 32 "2+ TDs" · 33 "3+ TDs". Not read: 17 / 19 / 21 (longest plays), 29 (first TD),
 * quarter / half markets, kicking, tackles, milestones (194–207).
 */
export const PROP_TYPES: Readonly<Record<string, PropStat>> = {
  '8': 'pass_yd',
  '9': 'pass_cmp',
  '10': 'pass_td',
  '11': 'rush_att',
  '12': 'rush_yd',
  '13': 'rec_yd',
  '14': 'rec',
  '15': 'pass_int',
  '16': 'pass_att',
  '20': 'rush_rec_yd',
  '31': 'anytime_td',
  '32': 'td_2plus',
  '33': 'td_3plus',
};

/**
 * The five types the backtests + the Tuesday leans lab were built on (scripts/leansBacktestData.ts).
 * Kept apart so Round 04's new types never change a measured record or a frozen rule.
 */
export const BACKTEST_PROP_TYPES: Readonly<Record<string, PropStat>> = { '12': 'rush_yd', '13': 'rec_yd', '14': 'rec', '20': 'rush_rec_yd', '31': 'anytime_td' };

/** One-way "yes" markets and the fixed target each settles on (more TDs than this = yes). */
export const ONE_WAY_TARGET: Readonly<Partial<Record<PropStat, number>>> = { anytime_td: 0.5, td_2plus: 1.5, td_3plus: 2.5 };

/**
 * Stats read only for another prop's Market card (the anytime-TD page shows "2+ TDs: Book X%"):
 * never a prop card / page of their own.
 */
export const MARKET_ONLY_STATS: ReadonlySet<PropStat> = new Set<PropStat>(['td_2plus', 'td_3plus']);

/** Which positions a stat's props are kept for (the feed also posts carries for QBs — type 11 is RBs only). */
export function statFitsPosition(stat: PropStat, position: string): boolean {
  if (stat === 'rush_att') return position === 'RB';
  if (stat === 'pass_yd' || stat === 'pass_cmp' || stat === 'pass_td' || stat === 'pass_int' || stat === 'pass_att') return position === 'QB';
  return true;
}

/** Merge offers that share a target, so each carries both prices when the book has them. */
export function mergeOffers(offers: readonly PropOffer[]): PropOffer[] {
  const byTarget = new Map<number, PropOffer>();
  for (const o of offers) {
    const prev = byTarget.get(o.target);
    byTarget.set(o.target, { target: o.target, over: prev?.over ?? o.over, under: prev?.under ?? o.under });
  }
  return [...byTarget.values()];
}

/**
 * The main line. Two-way priced: closest to even. One-way priced (anytime TD): the first.
 * Nothing priced: null — unless `unpriced` allows it (a feed without prices): a single
 * offer is the line; several → the median target.
 */
export function pickMainLine(offers: readonly PropOffer[], { unpriced = false }: { unpriced?: boolean } = {}): PropOffer | null {
  const merged = mergeOffers(offers);
  const twoWay = merged.filter((o) => o.over !== null && o.under !== null);
  if (twoWay.length > 0) {
    const gap = (o: PropOffer) => Math.abs((impliedProb(o.over ?? 0) ?? 0) - (impliedProb(o.under ?? 0) ?? 0));
    return [...twoWay].sort((a, b) => gap(a) - gap(b) || a.target - b.target)[0];
  }
  const oneWay = merged.find((o) => o.over !== null || o.under !== null);
  if (oneWay) return oneWay;
  if (!unpriced || merged.length === 0) return null;
  const sorted = [...merged].sort((a, b) => a.target - b.target);
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

// ── ESPN shapes (only what we read) ──
interface EspnPrice {
  american?: string;
}
interface EspnPropSide {
  target?: { value?: number };
  over?: EspnPrice;
  under?: EspnPrice;
}
export interface EspnPropBet {
  athlete?: { $ref?: string };
  type?: { id?: string };
  lastUpdated?: string;
  open?: EspnPropSide;
  current?: EspnPropSide;
}

/** One player's line for one stat in one game, as the book posted it. */
export interface BookLine {
  /** ESPN athlete id (the server maps it to a Sleeper id). */
  espnId: string;
  stat: PropStat;
  /** The opening line — the only one to trust once the game has started. */
  open: PropOffer | null;
  /** The latest pregame line. */
  current: PropOffer | null;
  updatedAt: string | null;
}

/** `fixed` = a one-way market's target, used when the item has none (the 2026 empty-body items). */
function offerOf(side: EspnPropSide | undefined, fixed?: number): PropOffer | null {
  const raw = side?.target?.value;
  const target = typeof raw === 'number' && Number.isFinite(raw) ? raw : fixed;
  if (target === undefined) return null;
  return { target, over: parseAmericanOdds(side?.over?.american), under: parseAmericanOdds(side?.under?.american) };
}

/** All pages' items → one main line per player per Leans stat. */
export function parseBookLines(items: readonly EspnPropBet[]): BookLine[] {
  const groups = new Map<string, { open: PropOffer[]; current: PropOffer[]; updatedAt: string | null }>();
  for (const it of items) {
    const stat = PROP_TYPES[it.type?.id ?? ''];
    const espnId = /athletes\/(\d+)/.exec(it.athlete?.$ref ?? '')?.[1];
    if (!stat || !espnId) continue;
    const key = `${espnId}|${stat}`;
    const g = groups.get(key) ?? { open: [], current: [], updatedAt: null };
    const fixed = ONE_WAY_TARGET[stat];
    const o = offerOf(it.open, fixed);
    const c = offerOf(it.current, fixed);
    if (o) g.open.push(o);
    if (c) g.current.push(c);
    if (it.lastUpdated && (!g.updatedAt || it.lastUpdated > g.updatedAt)) g.updatedAt = it.lastUpdated;
    groups.set(key, g);
  }
  const out: BookLine[] = [];
  for (const [key, g] of groups) {
    const [espnId, stat] = key.split('|') as [string, PropStat];
    const open = pickMainLine(g.open, { unpriced: true });
    const current = pickMainLine(g.current, { unpriced: true });
    if (open || current) out.push({ espnId, stat, open, current, updatedAt: g.updatedAt });
  }
  return out;
}

/** A book line the client can use: the player's Sleeper id instead of ESPN's. */
export interface GamePropLine extends Omit<BookLine, 'espnId'> {
  playerId: string;
}

/** Before kickoff the current line; once the game started, the opener (current moves in-game). */
export function lineFor(l: Pick<GamePropLine, 'open' | 'current'>, started: boolean): PropOffer | null {
  return started ? l.open ?? null : l.current ?? l.open ?? null;
}

/** Stable id for a prop on the prop screen route: game · player · stat. */
export function propIdOf(gameId: string, playerId: string, stat: PropStat): string {
  return `${gameId}~${playerId}~${stat}`;
}

export function parsePropId(id: string): { gameId: string; playerId: string; stat: PropStat } | null {
  const [gameId, playerId, stat] = id.split('~');
  const stats = Object.values(PROP_TYPES);
  return gameId && playerId && stats.includes(stat as PropStat) ? { gameId, playerId, stat: stat as PropStat } : null;
}
