/**
 * Lean mode per market (Round 04, PROP_PROPOSALS.md DECIDED blocks) — tiny + import-free on
 * purpose, so `autoProps` can read it without pulling in the checks configs.
 *
 *   lean  the v1 lean runs (3 checks, all agree) — receptions, rec yds, rush yds (RB + QB), rush + rec
 *   data  "Data only": the numbers + which way each points, never a lean — every anytime / 2+ / 3+ TD,
 *         RB rush attempts, every QB passing prop (INTs: never, ever)
 *
 * The configs in this folder declare the same mode (`leanMode`); a test keeps them in step.
 */

import type { PropPosition, PropStat } from '../types';

export type LeanMode = 'lean' | 'data';

const DATA_STATS: ReadonlySet<PropStat> = new Set<PropStat>(['anytime_td', 'td_2plus', 'td_3plus', 'rush_att', 'pass_yd', 'pass_cmp', 'pass_td', 'pass_int', 'pass_att']);

export function leanModeOf(stat: PropStat, position: PropPosition): LeanMode {
  void position; // every decided market's mode depends on the stat alone today
  return DATA_STATS.has(stat) ? 'data' : 'lean';
}
