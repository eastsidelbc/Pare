/** Leans one-time tip flags (Round 03 / 04). The scroll spot moved to lib/navigation/__tests__/place.test.ts. */
import { describe, expect, it } from 'vitest';
import { HINT_KEY, MARKET_TIP_KEY, readFlag, writeFlag } from '../placeMemory';
import type { KeyValueStore } from '@/lib/navigation/place';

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
