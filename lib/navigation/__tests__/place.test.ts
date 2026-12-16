/**
 * Scroll spot per screen URL (navigation contract rule 5): kept in memory per URL; restored only on
 * a return to that exact URL. A bottom-nav tap / Back's up is a 'tab' return (the whole spot, before
 * paint); Back / forward is a 'history' return (the browser restores the window).
 */
import { describe, expect, it } from 'vitest';
import { consumeReturn, markReturn, places } from '../place';

describe('spot memory', () => {
  it('one entry per URL, query included (Leans Games and Props keep separate spots)', () => {
    places.set('/leans', { top: 900, left: 168, panes: {} });
    places.set('/leans?view=props&side=under', { top: 240, left: 0, panes: {} });
    expect(places.get('/leans')).toEqual({ top: 900, left: 168, panes: {} });
    expect(places.get('/leans?view=props&side=under')?.top).toBe(240);
    expect(places.get('/leans?view=props')).toBeUndefined(); // another filter = another screen URL
  });
});

describe('restore only on a return', () => {
  it('a bottom-nav return is read once by the screen that mounts', () => {
    markReturn('/standings');
    expect(consumeReturn('/standings')).toBe('tab');
    expect(consumeReturn('/standings')).toBeNull(); // cleared: the next visit is fresh
    markReturn('/leaderboards');
    expect(consumeReturn('/standings')).toBeNull(); // another screen mounted → stale mark dropped
    expect(consumeReturn('/leaderboards')).toBeNull();
  });
  it('a view switch is not the same URL', () => {
    markReturn('/leans');
    expect(consumeReturn('/leans?view=props')).toBeNull();
  });
});
