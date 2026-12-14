/**
 * Prop checks registry (Round 04, docs/plans/leans/prompts/04-all-positions.md A6). One config per
 * market (stat × position), one file per group: `rb.ts` · `wr.ts` · `te.ts` · `qb.ts`. Shared
 * types + helpers live in `core.ts`. `@/lib/leans/propChecks` resolves to this file (the Round 03
 * single file is in `_to-delete/2026-12-13-propChecks-single-file/`).
 *
 * A market with no config keeps today's prop page (`hasChecks` false → `propChecks` null).
 */

import type { MatchupOdds } from '@/lib/schedule';
import type { EvaluatedProp } from '../evaluate';
import type { LeansBundle } from '../types';
import { buildChecks, type MarketConfig, type PropChecks } from './core';
import { QB_CONFIGS } from './qb';
import { RB_CONFIGS } from './rb';
import { TE_CONFIGS } from './te';
import { WR_CONFIGS } from './wr';

export * from './core';

/** Every config, by `stat:position`. A duplicate key is a bug (the registry test catches it). */
export const ALL_CONFIGS: readonly MarketConfig[] = [...RB_CONFIGS, ...WR_CONFIGS, ...TE_CONFIGS, ...QB_CONFIGS];
const MARKETS: ReadonlyMap<string, MarketConfig> = new Map(ALL_CONFIGS.map((c) => [`${c.stat}:${c.position}`, c]));

/** `rec:RB`. */
export function marketKey(e: Pick<EvaluatedProp, 'prop'>): string {
  return `${e.prop.stat}:${e.prop.position}`;
}

export function configFor(e: Pick<EvaluatedProp, 'prop'>): MarketConfig | null {
  return MARKETS.get(marketKey(e)) ?? null;
}

export function hasChecks(e: Pick<EvaluatedProp, 'prop'>): boolean {
  return MARKETS.has(marketKey(e));
}

/**
 * The checks view model for one prop, or null when its market has no config (today's layout),
 * the bundle has no v2 tables yet, or the player has no games before the week.
 */
export function propChecks(e: EvaluatedProp, bundle: LeansBundle | null, odds: MatchupOdds | null): PropChecks | null {
  const cfg = configFor(e);
  return cfg ? buildChecks(cfg, e, bundle, odds) : null;
}
