/**
 * The Leans list URL (pure): `?view=props` for the Props board, `&side=over|under` for its
 * filter. Kept in the URL so Back from a prop, a refresh or a shared link lands where the user
 * was. Unknown values fall back to Games / All.
 */

import type { BoardFilter } from './board';

export type LeansView = 'games' | 'props';

export function leansHref(view: LeansView, side: BoardFilter = 'all'): string {
  if (view === 'games') return '/leans';
  return side === 'all' ? '/leans?view=props' : `/leans?view=props&side=${side}`;
}

export function leansQuery(params: Pick<URLSearchParams, 'get'>): { view: LeansView; side: BoardFilter } {
  const view: LeansView = params.get('view') === 'props' ? 'props' : 'games';
  const s = params.get('side');
  const side: BoardFilter = view === 'props' && (s === 'over' || s === 'under') ? s : 'all';
  return { view, side };
}

/**
 * Pushed-screen Back: `entry` = the first Leans URL this visit opened on. Still on it → the user
 * came straight from a link (no Pare page behind them) → go to the list instead of leaving the
 * app. Anywhere past it → a real Back (keeps the list's scroll and filter). `history.length`
 * can't tell these apart: a link opened in a fresh tab already has history.
 */
export function titleBarBack(entry: string | null, here: string): 'back' | 'push' {
  return entry != null && entry !== here ? 'back' : 'push';
}
