/**
 * Scroll spot per screen URL (navigation contract rule 5): saved per URL, restored only on a
 * return to that exact URL (Back / swipe / a bottom-nav tap back to the tab's last screen).
 */
import { describe, expect, it } from 'vitest';
import { consumeReturn, markReturn, placeKey, readPlace, savePlace, shouldRestore, type KeyValueStore } from '../place';

function memory(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}
const broken: KeyValueStore = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
  removeItem: () => {},
};

describe('place storage', () => {
  it('one versioned key per URL, query included', () => {
    expect(placeKey('/leans?view=props&side=under')).toBe('pare:place:v1:/leans?view=props&side=under');
    expect(placeKey('/leans')).not.toBe(placeKey('/leans?view=props'));
  });
  it('save → read round trip (scroll spot, carousel scrollLeft, Show all)', () => {
    const s = memory();
    savePlace(s, '/standings', { top: 840, left: 0 });
    expect(readPlace(s, '/standings')).toEqual({ top: 840, left: 0 });
    savePlace(s, '/leans/2026-w14-LAR-SF', { top: 1200, left: 312, showAll: true });
    expect(readPlace(s, '/leans/2026-w14-LAR-SF')).toEqual({ top: 1200, left: 312, showAll: true });
    expect(readPlace(s, '/about')).toBeNull();
  });
  it('Compare: each pane’s spot rides along by pane key; junk pane values are dropped', () => {
    const s = memory();
    savePlace(s, '/compare', { top: 0, left: 0, panes: { 'cmp-1': 420, 'page-0': 0, bad: Number.NaN } });
    expect(readPlace(s, '/compare')).toEqual({ top: 0, left: 0, panes: { 'cmp-1': 420 } });
    s.setItem(placeKey('/compare'), JSON.stringify({ top: 0, left: 0, panes: { a: 'x', b: 12, c: -4 } }));
    expect(readPlace(s, '/compare')).toEqual({ top: 0, left: 0, panes: { b: 12 } });
  });
  it('Leans Games and Props keep separate spots (one entry per view URL, phase 5)', () => {
    const s = memory();
    savePlace(s, '/leans', { top: 900, left: 168 });
    savePlace(s, '/leans?view=props&side=under', { top: 240, left: 0 });
    expect(readPlace(s, '/leans')).toEqual({ top: 900, left: 168 });
    expect(readPlace(s, '/leans?view=props&side=under')).toEqual({ top: 240, left: 0 });
    expect(readPlace(s, '/leans?view=props')).toBeNull(); // another filter = another screen URL
  });
  it('junk in storage / bad numbers → safe values', () => {
    const s = memory();
    s.setItem(placeKey('/a'), '{not json');
    expect(readPlace(s, '/a')).toBeNull();
    s.setItem(placeKey('/b'), JSON.stringify({ top: 'x', left: -5 }));
    expect(readPlace(s, '/b')).toEqual({ top: 0, left: 0 });
    savePlace(s, '/c', { top: Number.NaN, left: Infinity });
    expect(readPlace(s, '/c')).toEqual({ top: 0, left: 0 });
  });
  it('storage blocked or missing → no throw, nothing restored', () => {
    expect(() => savePlace(broken, '/standings', { top: 10, left: 0 })).not.toThrow();
    expect(readPlace(broken, '/standings')).toBeNull();
    expect(readPlace(null, '/standings')).toBeNull();
    expect(() => savePlace(null, '/standings', { top: 1, left: 1 })).not.toThrow();
  });
});

describe('restore only on a return', () => {
  it('same URL restores; a fresh visit, another URL or a view switch never does', () => {
    expect(shouldRestore('/leans?view=props', '/leans?view=props')).toBe(true);
    expect(shouldRestore(null, '/standings')).toBe(false); // a link / refresh
    expect(shouldRestore('/', '/standings')).toBe(false); // returned somewhere else earlier
    expect(shouldRestore('/leans', '/leans?view=props')).toBe(false); // view switch
  });
  it('a bottom-nav return is read once by the screen that mounts', () => {
    markReturn('/standings');
    expect(consumeReturn('/standings')).toBe(true);
    expect(consumeReturn('/standings')).toBe(false); // cleared: the next visit is fresh
    markReturn('/leaderboards');
    expect(consumeReturn('/standings')).toBe(false); // another screen mounted → stale mark dropped
    expect(consumeReturn('/leaderboards')).toBe(false);
  });
});
