import { APP_CONSTANTS } from '@/config/constants';

/**
 * Shown when a path that opens a comparison hits the Compare tab cap: My Team's Open in Compare,
 * Home's "Open full", and the Compare deep link (`/compare?away=&home=`). One source for all three.
 */
export const MAX_COMPARISONS_NOTICE = `Compare is full (${APP_CONSTANTS.MAX_COMPARISONS} tabs) — close one first`;
