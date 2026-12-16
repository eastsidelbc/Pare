/** Route → tab map, tab memory and tab-tap rules (navigation contract rules 2–3). */
import { describe, expect, it } from 'vitest';
import { createTabMemory, isTabRoot, tabForPath, tabRootFor, tabTapAction } from '../tabs';

describe('route → tab map', () => {
  it('every route belongs to one tab; pushed screens light their tab', () => {
    expect(tabForPath('/')).toBe('home');
    for (const p of ['/standings', '/teams', '/about', '/privacy', '/debug/viewport', '/nope']) expect(tabForPath(p)).toBe('home');
    expect(tabForPath('/compare')).toBe('compare');
    for (const p of ['/leans', '/leans/2026-w14-LAR-SF', '/leans/prop/p1', '/leans/player/9']) expect(tabForPath(p)).toBe('leans');
    expect(tabForPath('/leaderboards')).toBe('leaders');
    expect(tabForPath('/myteam')).toBe('fantasy');
  });
  it('a prefix alone is not a match', () => {
    expect(tabForPath('/leansx')).toBe('home');
    expect(tabForPath('/comparex')).toBe('home');
  });
  it('first screens', () => {
    expect(tabRootFor('/standings')).toBe('/');
    expect(tabRootFor('/leans/prop/p1')).toBe('/leans');
    expect(isTabRoot('/')).toBe(true);
    expect(isTabRoot('/leans')).toBe(true);
    expect(isTabRoot('/standings')).toBe(false);
    expect(isTabRoot('/leans/prop/p1')).toBe(false);
  });
});

describe('tab tap', () => {
  it('another tab → switch (its last screen)', () => {
    expect(tabTapAction('leans', '/')).toBe('switch');
    expect(tabTapAction('home', '/leans/prop/p1')).toBe('switch');
  });
  it('the tab you are on, on a pushed screen → its first screen', () => {
    expect(tabTapAction('home', '/standings')).toBe('root');
    expect(tabTapAction('leans', '/leans/2026-w14-LAR-SF')).toBe('root');
  });
  it('the tab you are on, on its first screen → scroll to top', () => {
    expect(tabTapAction('home', '/')).toBe('top');
    expect(tabTapAction('leaders', '/leaderboards')).toBe('top');
    expect(tabTapAction('fantasy', '/myteam')).toBe('top');
    expect(tabTapAction('fantasy', '/leaderboards')).toBe('switch');
  });
});

describe('tab memory', () => {
  it('remembers the last screen per tab (query kept); unknown → the first screen', () => {
    const m = createTabMemory();
    expect(m.target('leans')).toBe('/leans');
    m.remember('/leans?view=props');
    m.remember('/leans/prop/p1');
    m.remember('/standings');
    expect(m.target('leans')).toBe('/leans/prop/p1');
    expect(m.target('home')).toBe('/standings');
    expect(m.target('leaders')).toBe('/leaderboards');
    m.remember('/leans?view=props&side=over');
    expect(m.target('leans')).toBe('/leans?view=props&side=over');
  });

  it('Compare: a consumed deep link leaves plain /compare as the tab’s last screen (phase 7)', () => {
    const m = createTabMemory();
    m.remember('/compare?away=BUF&home=BAL');
    expect(m.target('compare')).toBe('/compare?away=BUF&home=BAL');
    // CompareWorkspace opens the matchup, replaces the URL and remembers the plain screen.
    m.remember('/compare');
    expect(m.target('compare')).toBe('/compare');
  });

  it('the first screen keeps its own last view, for a tap on the tab from its pushed screen (review Strong 3)', () => {
    const m = createTabMemory();
    expect(m.root('leans')).toBe('/leans');
    m.remember('/leans?view=props');
    m.remember('/leans/prop/p1');
    // Leans Props → a prop → tap Leans: back to Props, not Games.
    expect(m.root('leans')).toBe('/leans?view=props');
    m.remember('/leans');
    expect(m.root('leans')).toBe('/leans');
    expect(m.root('home')).toBe('/');
  });
});
