/**
 * Row direction rules (Round 07, docs/plans/leans/prompts/07-game-props-cleanup.md A2 / A4 / A5).
 * Pure + import-free on purpose: each rule lives in ONE function here, so a Round 06 research
 * result is a one-place swap. DISPLAY ONLY — nothing here feeds the v1 lean.
 *
 *   typicalGameWay  "his typical game" (season median) vs the line; last-4 avg on the other side → mixed
 *   tdScoringWay    anytime TD: season scoring rate vs 50%; last-6 rate on the other side → mixed
 *   twoWindowWay    a defense row with season + last 6: both agree → that way; disagree → mixed
 *
 * `mixed` (grey ⚠) never counts in a tally.
 */

export type Way = 'up' | 'down' | 'mixed';

/** −1 / 0 / +1: which side of `mid` x sits on (null / NaN = 0). */
function sideOf(x: number | null | undefined, mid: number): -1 | 0 | 1 {
  if (x === null || x === undefined || !Number.isFinite(x) || x === mid) return 0;
  return x > mid ? 1 : -1;
}

/**
 * The shared shape: `main` decides the way (vs `mid`); `check` sitting on the OTHER side of `mid`
 * makes it mixed. `main` on `mid` (or missing) → no way. `check` missing or on `mid` → `main`'s way.
 */
export function pairWay(main: number | null | undefined, check: number | null | undefined, mid: number): Way | null {
  const a = sideOf(main, mid);
  if (a === 0) return null;
  const b = sideOf(check, mid);
  if (b !== 0 && b !== a) return 'mixed';
  return a > 0 ? 'up' : 'down';
}

/** Typical game (A2): season median > line ▲, < line ▼, equal → none; last-4 avg across the line → mixed. */
export function typicalGameWay(median: number | null | undefined, last4Avg: number | null | undefined, line: number): Way | null {
  return pairWay(median, last4Avg, line);
}

/** The 50% bar of the TD "Scored in" row (A4). */
export const TD_SCORING_MID = 0.5;

/** TD "Scored in" (A4): season scoring rate > 50% ▲, < 50% ▼; last-6 rate on the other side of 50% → mixed. */
export function tdScoringWay(seasonRate: number | null | undefined, last6Rate: number | null | undefined): Way | null {
  return pairWay(seasonRate, last6Rate, TD_SCORING_MID);
}

/** Two windows of one defense number (A5): both point the same way → it; they disagree → mixed; one alone → it. */
export function twoWindowWay(season: 'up' | 'down' | null, recent: 'up' | 'down' | null): Way | null {
  if (season && recent) return season === recent ? season : 'mixed';
  return season ?? recent;
}
