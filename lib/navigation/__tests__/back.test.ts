/**
 * Pushed-screen Back (navigation contract rule 4): real Back when the screen you came from is in
 * this tab, else up to the tab's parent screen (like iOS: each tab has its own stack).
 */
import { describe, expect, it } from 'vitest';
import { backAction, createArrivals } from '../back';

describe('backAction', () => {
  it('came from a screen in the same tab → real Back (keeps its spot and filters)', () => {
    expect(backAction('/leans?view=props&side=under', '/leans/prop/p1')).toBe('back');
    expect(backAction('/leans/prop/p1', '/leans/player/9')).toBe('back');
    expect(backAction('/', '/standings')).toBe('back');
  });
  it('came from another tab (tab memory reopened this screen) → up inside this tab', () => {
    expect(backAction('/', '/leans/2026-w14-LAR-SF')).toBe('up');
    expect(backAction('/compare', '/standings')).toBe('up');
  });
  it('nothing behind it in Pare (opened from a link) → up, never out of the app', () => {
    expect(backAction(null, '/leans/prop/p1')).toBe('up');
  });
});

describe('arrivals', () => {
  it('records where each screen was pushed from; a Back / forward arrival keeps the old record', () => {
    const a = createArrivals();
    a.arrive('/leans'); // the visit opens here
    expect(a.cameFrom('/leans')).toBeNull();
    a.arrive('/leans/g1');
    a.arrive('/leans/prop/p1');
    expect(a.cameFrom('/leans/prop/p1')).toBe('/leans/g1');
    a.popped();
    a.arrive('/leans/g1'); // Back
    expect(a.cameFrom('/leans/g1')).toBe('/leans');
  });

  it('Home → tap Leans reopens a game → its Back goes up, also after a prop and Back', () => {
    const a = createArrivals();
    a.arrive('/leans');
    a.arrive('/leans/g1');
    a.arrive('/'); // tap Home
    a.arrive('/leans/g1'); // tap Leans: tab memory reopens the game
    expect(backAction(a.cameFrom('/leans/g1'), '/leans/g1')).toBe('up');
    a.arrive('/leans/prop/p1');
    expect(backAction(a.cameFrom('/leans/prop/p1'), '/leans/prop/p1')).toBe('back');
    a.popped();
    a.arrive('/leans/g1');
    expect(backAction(a.cameFrom('/leans/g1'), '/leans/g1')).toBe('up');
  });

  it('a link-opened screen reached again from inside the app gets a real Back', () => {
    const a = createArrivals();
    a.arrive('/standings'); // opened from a link
    expect(backAction(a.cameFrom('/standings'), '/standings')).toBe('up');
    a.arrive('/');
    a.arrive('/standings');
    expect(backAction(a.cameFrom('/standings'), '/standings')).toBe('back');
  });

  it('a query-only change is the same screen', () => {
    const a = createArrivals();
    a.arrive('/leans');
    a.arrive('/leans?view=props');
    expect(a.cameFrom('/leans?view=props')).toBeNull();
  });
});
