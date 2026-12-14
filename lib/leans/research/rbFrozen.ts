/**
 * Round 02 (RB prop signals) — FROZEN θ per signal per RB market × side. Written by
 * `scripts/leans-rb-signals.ts --tune` from 2024 ONLY and committed BEFORE any 2025 / 2026
 * result is computed (`--grade` refuses on an uncommitted copy). Never hand-edited.
 * Definitions: docs/plans/leans/reports/02-rb-signals.md "Frozen before grading".
 */
import type { RbFrozen } from './rbBacktest';

// <rb-frozen>
export const RB_FROZEN: RbFrozen = {
  "l4Hits": {
    "rec:RB:over": 1,
    "rec:RB:under": 1,
    "rush_yd:RB:over": 1,
    "rush_yd:RB:under": 1,
    "rec_yd:RB:over": 1,
    "rush_rec_yd:RB:over": 1,
    "rush_rec_yd:RB:under": 1
  },
  "seasonHit": {
    "rec:RB:over": 0.15,
    "rec:RB:under": 0.2,
    "rush_yd:RB:over": 0.1,
    "rush_yd:RB:under": 0.15,
    "rec_yd:RB:over": 0.1,
    "rec_yd:RB:under": 0.05,
    "rush_rec_yd:RB:over": 0.1,
    "rush_rec_yd:RB:under": 0.1
  },
  "medianEdge": {
    "rec:RB:over": 0.15,
    "rec:RB:under": 0.05,
    "rush_yd:RB:over": 0.2,
    "rush_yd:RB:under": 0.15,
    "rec_yd:RB:over": 0.05,
    "rec_yd:RB:under": 0.15,
    "rush_rec_yd:RB:over": 0.1,
    "rush_rec_yd:RB:under": 0.05
  },
  "projEdge": {
    "rec:RB:over": 0.08,
    "rec:RB:under": 0.15,
    "rush_yd:RB:over": 0.05,
    "rush_yd:RB:under": 0.1,
    "rec_yd:RB:over": 0.08,
    "rush_rec_yd:RB:over": 0.05,
    "rush_rec_yd:RB:under": 0.1
  },
  "usageTrend": {
    "rec:RB:over": 0.1,
    "rec:RB:under": 0.1,
    "rush_yd:RB:over": 0.1,
    "rush_yd:RB:under": 0.1,
    "rec_yd:RB:over": 0.1,
    "rec_yd:RB:under": 0.1,
    "rush_rec_yd:RB:over": 0.1,
    "rush_rec_yd:RB:under": 0.2
  },
  "snapTrend": {
    "rec:RB:over": 0.05,
    "rec:RB:under": 0.05,
    "rush_yd:RB:over": 0.05,
    "rush_yd:RB:under": 0.05,
    "rush_rec_yd:RB:over": 0.05,
    "rush_rec_yd:RB:under": 0.05
  },
  "impliedTotal": {
    "rec:RB:over": 1.5,
    "rec:RB:under": 1.5,
    "rush_yd:RB:over": 1.5,
    "rush_yd:RB:under": 1.5,
    "rec_yd:RB:over": 1.5,
    "rush_rec_yd:RB:over": 1.5,
    "rush_rec_yd:RB:under": 3
  },
  "oppAllow": {
    "rec:RB:over": 0.65,
    "rec:RB:under": 0.65,
    "rush_yd:RB:over": 0.5,
    "rush_yd:RB:under": 0.65,
    "rec_yd:RB:over": 0.35,
    "rec_yd:RB:under": 0.35,
    "rush_rec_yd:RB:over": 0.35,
    "rush_rec_yd:RB:under": 0.65
  },
  "oppEff": {
    "rec:RB:over": 0.5,
    "rec:RB:under": 0.35,
    "rush_yd:RB:over": 0.65,
    "rush_yd:RB:under": 0.5,
    "rec_yd:RB:over": 0.35,
    "rec_yd:RB:under": 0.35,
    "rush_rec_yd:RB:over": 0.35,
    "rush_rec_yd:RB:under": 0.65
  },
  "defVsRole": {
    "rec:RB:under": 0.17,
    "rush_yd:RB:under": 0.17,
    "rec_yd:RB:under": 0.17,
    "rush_rec_yd:RB:under": 0.33
  },
  "similarDef": {
    "rec:RB:under": 0.17
  },
  "passRate": {
    "rec:RB:over": 0.65,
    "rec:RB:under": 0.5,
    "rush_yd:RB:over": 0.65,
    "rush_yd:RB:under": 0.65,
    "rush_rec_yd:RB:over": 0.5,
    "rush_rec_yd:RB:under": 0.5
  },
  "spreadScript": {
    "rec:RB:over": 3,
    "rec:RB:under": 3,
    "rush_yd:RB:over": 3,
    "rush_yd:RB:under": 6,
    "rec_yd:RB:over": 3,
    "rec_yd:RB:under": 3,
    "rush_rec_yd:RB:over": 3,
    "rush_rec_yd:RB:under": 6
  },
  "fpaTier": {
    "rec:RB:over": 0.35,
    "rec:RB:under": 0.35,
    "rush_yd:RB:over": 0.65,
    "rush_yd:RB:under": 0.35,
    "rec_yd:RB:over": 0.35,
    "rec_yd:RB:under": 0.35,
    "rush_rec_yd:RB:over": 0.35,
    "rush_rec_yd:RB:under": 0.65
  },
  "defVsBackfield": {
    "rec:RB:over": 0.5,
    "rec:RB:under": 0.35,
    "rush_yd:RB:over": 0.5,
    "rush_yd:RB:under": 0.5,
    "rec_yd:RB:over": 0.35,
    "rec_yd:RB:under": 0.35,
    "rush_rec_yd:RB:over": 0.65,
    "rush_rec_yd:RB:under": 0.65
  },
  "backfieldShare": {
    "rec:RB:over": 0.2,
    "rec:RB:under": 0.1,
    "rush_yd:RB:over": 0.1,
    "rush_yd:RB:under": 0.1,
    "rush_rec_yd:RB:over": 0.2,
    "rush_rec_yd:RB:under": 0.1
  },
  "expectedPiece": {
    "rec:RB:over": 0.1,
    "rec:RB:under": 0.15,
    "rush_yd:RB:over": 0.05,
    "rush_yd:RB:under": 0.2,
    "rec_yd:RB:over": 0.2,
    "rec_yd:RB:under": 0.2,
    "rush_rec_yd:RB:over": 0.2,
    "rush_rec_yd:RB:under": 0.1
  },
  "rbTargetsAllowed": {
    "rec:RB:over": 0.5,
    "rec:RB:under": 0.65,
    "rec_yd:RB:over": 0.35,
    "rec_yd:RB:under": 0.35,
    "rush_rec_yd:RB:over": 0.65,
    "rush_rec_yd:RB:under": 0.5
  },
  "sinceRoleChange": {
    "rec:RB:over": 0.05,
    "rec:RB:under": 0.2,
    "rush_yd:RB:over": 0.1,
    "rush_yd:RB:under": 0.2,
    "rec_yd:RB:over": 0.1,
    "rec_yd:RB:under": 0.05,
    "rush_rec_yd:RB:over": 0.1,
    "rush_rec_yd:RB:under": 0.2
  }
};
// </rb-frozen>
