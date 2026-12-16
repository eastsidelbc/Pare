/** A jump target's `scroll-margin-top`: lands it 8px below the sticky header (`--header-h`, PageShell). */
export const BELOW_HEADER = 'calc(var(--header-h, 0px) + 8px)';

/**
 * Which jump section is "current" (JumpNav's you-are-here), as a pure rule:
 * the last section whose top has reached `band` px under the sticky header's bottom; at the very
 * bottom of the page the last section wins (a short last section can never reach the band).
 */
export function currentSection(
  sectionTops: readonly number[],
  headerBottom: number,
  band: number,
  atBottom: boolean,
): number {
  if (sectionTops.length === 0) return -1;
  if (atBottom) return sectionTops.length - 1;
  let current = 0;
  for (let i = 0; i < sectionTops.length; i++) {
    if (sectionTops[i] - headerBottom <= band) current = i;
    else break;
  }
  return current;
}
