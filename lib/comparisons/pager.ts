/**
 * Pure paging math for Compare's SwipePager (components/compare/SwipePager.tsx) and the iPad 2×2
 * (components/compare/CompareQuadrants.tsx). Compare-audit phase 1
 * (docs/plans/2026-12-17-compare-audit.md, O1 + O2).
 */

/** Comparisons per iPad page (2×2). */
export const QUAD_PAGE = 4;

/** A flick this fast (px/s) commits a swipe whatever its length. */
const FLICK = 500;

/** The page a drag ends on: one step at most, never past the ends. */
export function swipeTarget({
  index,
  count,
  offsetX,
  velocityX,
  threshold,
}: {
  index: number;
  count: number;
  offsetX: number;
  velocityX: number;
  threshold: number;
}): number {
  if (offsetX < -threshold || velocityX < -FLICK) return Math.min(index + 1, count - 1);
  if (offsetX > threshold || velocityX > FLICK) return Math.max(index - 1, 0);
  return index;
}

/** The iPad page that holds comparison `index`. */
export function pageOf(index: number): number {
  return Math.floor(Math.max(0, index) / QUAD_PAGE);
}

/** iPad pages: the comparisons plus one "+" slot when there's room to add. */
export function pageCountFor(comparisons: number, canAdd: boolean): number {
  return Math.max(1, Math.ceil((comparisons + (canAdd ? 1 : 0)) / QUAD_PAGE));
}

/** Index of the first comparison on iPad page `page`, or null (the add-only page). */
export function firstOnPage(page: number, comparisons: number): number | null {
  const i = page * QUAD_PAGE;
  return i < comparisons ? i : null;
}
