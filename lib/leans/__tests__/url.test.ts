/**
 * The Leans list URL: which view and which Over / Under filter. Kept in the URL so Back from a
 * prop (or a refresh, or a shared link) lands where the user was — review follow-up 2026-11-24.
 */
import { describe, expect, it } from 'vitest';
import { leansHref, leansQuery, titleBarBack } from '../url';

describe('titleBarBack', () => {
  it('opened straight from a link (we are on the page the visit started on) → go to the list', () => {
    expect(titleBarBack('/leans/prop/p1', '/leans/prop/p1')).toBe('push');
    expect(titleBarBack(null, '/leans/prop/p1')).toBe('push');
  });
  it('reached from inside the app → real Back (keeps the list’s scroll and filter)', () => {
    expect(titleBarBack('/leans?view=props&side=under', '/leans/prop/p1')).toBe('back');
    expect(titleBarBack('/leans/prop/p1', '/leans/player/9')).toBe('back');
  });
});

const q = (s: string) => leansQuery(new URLSearchParams(s));

describe('leansHref', () => {
  it('games is the bare list; props adds view; a filter adds side (props only)', () => {
    expect(leansHref('games')).toBe('/leans');
    expect(leansHref('props')).toBe('/leans?view=props');
    expect(leansHref('props', 'all')).toBe('/leans?view=props');
    expect(leansHref('props', 'under')).toBe('/leans?view=props&side=under');
    expect(leansHref('games', 'over')).toBe('/leans');
  });
});

describe('leansQuery', () => {
  it('reads view + side; anything unknown falls back to Games / All', () => {
    expect(q('')).toEqual({ view: 'games', side: 'all' });
    expect(q('view=props')).toEqual({ view: 'props', side: 'all' });
    expect(q('view=props&side=under')).toEqual({ view: 'props', side: 'under' });
    expect(q('view=props&side=sideways')).toEqual({ view: 'props', side: 'all' });
    expect(q('view=nope&side=over')).toEqual({ view: 'games', side: 'all' });
  });
  it('round-trips', () => {
    for (const [view, side] of [['games', 'all'], ['props', 'all'], ['props', 'over'], ['props', 'under']] as const) {
      expect(q(leansHref(view, side).split('?')[1] ?? '')).toEqual({ view, side });
    }
  });
});
