/** Leans "keep my place" + one-time hint storage (Round 03). */
import { describe, expect, it } from 'vitest';
import { HINT_KEY, MARKET_TIP_KEY, placeKey, readFlag, readPlace, savePlace, shouldRestore, writeFlag, type KeyValueStore } from '../placeMemory';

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

describe('place memory (Back keeps your place)', () => {
  it('one versioned key per list URL', () => {
    expect(placeKey('/leans?view=props&side=under')).toBe('pare:leans-place:v1:/leans?view=props&side=under');
    expect(placeKey('/leans')).not.toBe(placeKey('/leans?view=props'));
  });
  it('save → read round trip (scrollTop, carousel scrollLeft, Show all)', () => {
    const s = memory();
    savePlace(s, '/leans?view=props', { top: 840, left: 312 });
    expect(readPlace(s, '/leans?view=props')).toEqual({ top: 840, left: 312 });
    savePlace(s, '/leans/2026-w14-LAR-SF', { top: 1200, left: 0, showAll: true });
    expect(readPlace(s, '/leans/2026-w14-LAR-SF')).toEqual({ top: 1200, left: 0, showAll: true });
    expect(readPlace(s, '/leans')).toBeNull();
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
  it('restores only on Back to that same URL — a fresh visit or another URL never restores', () => {
    expect(shouldRestore('/leans?view=props', '/leans?view=props')).toBe(true);
    expect(shouldRestore(null, '/leans?view=props')).toBe(false); // bottom nav / link / refresh
    expect(shouldRestore('/', '/leans')).toBe(false); // popped somewhere else earlier
    expect(shouldRestore('/leans', '/leans?view=props')).toBe(false); // view switch
  });
  it('storage blocked or missing → no throw, nothing restored', () => {
    expect(() => savePlace(broken, '/leans', { top: 10, left: 0 })).not.toThrow();
    expect(readPlace(broken, '/leans')).toBeNull();
    expect(readPlace(null, '/leans')).toBeNull();
    expect(() => savePlace(null, '/leans', { top: 1, left: 1 })).not.toThrow();
  });
});

describe('one-time hint flag', () => {
  it('versioned key, set once dismissed', () => {
    const s = memory();
    expect(HINT_KEY).toBe('pare:leans-tap-hint:v1');
    expect(MARKET_TIP_KEY).toBe('pare:leans-market-tip:v1'); // Round 04: its own key, listed on /privacy
    expect(readFlag(s, HINT_KEY)).toBe(false);
    writeFlag(s, HINT_KEY);
    expect(readFlag(s, HINT_KEY)).toBe(true);
  });
  it('blocked storage → reads false, writes are swallowed', () => {
    expect(readFlag(broken, HINT_KEY)).toBe(false);
    expect(() => writeFlag(broken, HINT_KEY)).not.toThrow();
    expect(readFlag(null, HINT_KEY)).toBe(false);
  });
});
