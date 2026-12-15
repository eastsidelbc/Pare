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
