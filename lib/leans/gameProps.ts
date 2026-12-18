/**
 * Game screen props, grouped (Round 07 B1, docs/plans/leans/prompts/07-game-props-cleanup.md). Pure.
 * DISPLAY ONLY: reads the evaluated props + their checks; never changes a lean.
 *
 *   leans     Pare Leans — `isLean(e)` only (the tested rule)
 *   likely    Likely to score — anytime TD, season rate ≥ 60%, scored in ≥ 4 of last 6, ≥ 8 games.
 *             Not tested, never a lean.
 *   tabs      QB · RB · WR · TE · TD with counts. Position tabs = every non-TD prop that isn't a lean
 *             (away team, then home; players by season targets + carries; markets in a fixed order).
 *             TD = every anytime TD, highest season % first; long shots (0 TDs in last 6 and < 15%
 *             season) sit behind "Show N long shots".
 *
 * Out / IR players are dropped first (same rule as the list board).
 */

import { isLean } from './autoProps';
import { isOut } from './board';
import { LEAN_CONFIG } from './config';
import type { EvaluatedProp } from './evaluate';
import type { PropChecks } from './propChecks/core';
import type { PropHit } from './propLean';
import type { PropPosition, PropStat } from './types';

export type PropTab = PropPosition | 'TD';
export const PROP_TABS: readonly PropTab[] = ['QB', 'RB', 'WR', 'TE', 'TD'];

/** Likely to score: season rate, scored in N of the last 6, games played (Kobe 2026-12-17). */
export const LIKELY_TO_SCORE = { rate: 0.6, lastScored: 4, games: 8 } as const;
/** TD long shot: no TD in the last 6 and a season rate under 15%. */
export const LONG_SHOT = { rate: 0.15, lastScored: 0 } as const;

/** Markets inside a position tab, in this order (unknown markets go last). */
export const MARKET_ORDER: Readonly<Record<PropPosition, readonly PropStat[]>> = {
  QB: ['pass_yd', 'pass_td', 'pass_cmp', 'pass_att', 'pass_int', 'rush_yd'],
  RB: ['rush_yd', 'rush_att', 'rec', 'rec_yd', 'rush_rec_yd'],
  WR: ['rec', 'rec_yd', 'rush_rec_yd', 'rush_yd'],
  TE: ['rec', 'rec_yd'],
};

export interface GamePropItem {
  e: EvaluatedProp;
  checks?: Pick<PropChecks, 'hits' | 'scoring'> | null;
}

export interface TabGroup<T> {
  tab: PropTab;
  /** Every prop in the tab (long shots included). */
  count: number;
  items: T[];
  /** TD only: behind "Show N long shots". */
  longShots: T[];
}

export interface GamePropGroups<T> {
  leans: T[];
  likely: T[];
  /** Tabs with at least one prop, in `PROP_TABS` order. */
  tabs: TabGroup<T>[];
  /** The first tab with props (null = none). */
  defaultTab: PropTab | null;
}

const LAST = LEAN_CONFIG.prop.dotsShown;

function hitsOf(x: GamePropItem): readonly PropHit[] {
  return x.checks?.hits ?? x.e.lean?.hits ?? [];
}

/** Season scoring rate (0–1): the checks' own number, else his games vs 0.5. */
export function scoringRate(x: GamePropItem): number {
  if (x.checks?.scoring != null) return x.checks.scoring;
  const h = hitsOf(x);
  return h.length === 0 ? 0 : h.filter((g) => g.over).length / h.length;
}

/** Games with a TD in his last 6. */
export function scoredLast(x: GamePropItem): number {
  return hitsOf(x)
    .slice(-LAST)
    .filter((g) => g.over).length;
}

export function isLikelyToScore(x: GamePropItem): boolean {
  if (x.e.prop.stat !== 'anytime_td') return false;
  return hitsOf(x).length >= LIKELY_TO_SCORE.games && scoringRate(x) >= LIKELY_TO_SCORE.rate && scoredLast(x) >= LIKELY_TO_SCORE.lastScored;
}

export function isLongShot(x: GamePropItem): boolean {
  if (x.e.prop.stat !== 'anytime_td') return false;
  return scoredLast(x) <= LONG_SHOT.lastScored && scoringRate(x) < LONG_SHOT.rate;
}

/** Season targets + carries (+ pass attempts for QBs) before this week — the role order. */
export function usageOf(e: EvaluatedProp): number {
  const games = e.player?.games.filter((g) => g.week < e.prop.week) ?? [];
  return games.reduce((n, g) => n + (g.tgt ?? 0) + (g.att ?? 0) + (g.passAtt ?? 0), 0);
}

function marketRank(e: EvaluatedProp): number {
  const order = MARKET_ORDER[e.prop.position];
  const i = order.indexOf(e.prop.stat);
  return i < 0 ? order.length : i;
}

const byName = (a: EvaluatedProp, b: EvaluatedProp) => a.prop.playerName.localeCompare(b.prop.playerName) || a.prop.stat.localeCompare(b.prop.stat);

/** Away team first, players by usage (most first), then the fixed market order. */
function byRole(a: EvaluatedProp, b: EvaluatedProp): number {
  return (
    Number(a.prop.home) - Number(b.prop.home) ||
    usageOf(b) - usageOf(a) ||
    a.prop.playerName.localeCompare(b.prop.playerName) ||
    marketRank(a) - marketRank(b) ||
    a.prop.stat.localeCompare(b.prop.stat)
  );
}

/** Highest season scoring rate first. */
function byRate(a: GamePropItem, b: GamePropItem): number {
  return scoringRate(b) - scoringRate(a) || byName(a.e, b.e);
}

export function groupGameProps<T extends GamePropItem>(list: readonly T[]): GamePropGroups<T> {
  const playing = list.filter((x) => !isOut(x.e));
  const leans = playing.filter((x) => isLean(x.e)).sort((a, b) => byRole(a.e, b.e));
  const tds = playing.filter((x) => x.e.prop.stat === 'anytime_td').sort(byRate);
  const likely = tds.filter(isLikelyToScore);

  const tabs: TabGroup<T>[] = [];
  for (const tab of PROP_TABS) {
    if (tab === 'TD') {
      if (tds.length > 0)
        tabs.push({
          tab,
          count: tds.length,
          items: tds.filter((x) => !isLongShot(x)),
          longShots: tds.filter(isLongShot),
        });
      continue;
    }
    const items = playing.filter((x) => x.e.prop.position === tab && x.e.prop.stat !== 'anytime_td' && !isLean(x.e)).sort((a, b) => byRole(a.e, b.e));
    if (items.length > 0) tabs.push({ tab, count: items.length, items, longShots: [] });
  }
  return { leans, likely, tabs, defaultTab: tabs[0]?.tab ?? null };
}
