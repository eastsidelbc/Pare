/**
 * Pushed-screen Back (navigation contract rule 4, docs/design-system.md §10).
 *
 * `entry` = the first URL this visit opened on (recorded once per page load by
 * `recordEntryUrl`, called from the root layout's BottomNav). Still on it → the user came
 * straight from a link (no Pare page behind them) → go to the tab's first screen instead of
 * leaving the app. Anywhere past it → a real Back (keeps the previous screen's spot and
 * filters). `history.length` can't tell these apart: a link opened in a fresh tab already has
 * history.
 */

export type BackAction = 'back' | 'push';

export function backAction(entry: string | null, here: string): BackAction {
  return entry != null && entry !== here ? 'back' : 'push';
}

let entryUrl: string | null = null;

export const currentUrl = (): string => window.location.pathname + window.location.search;

/** Records the URL this page load opened on. Idempotent: only the first call counts. */
export function recordEntryUrl(): void {
  entryUrl ??= currentUrl();
}

export function getEntryUrl(): string | null {
  return entryUrl;
}
