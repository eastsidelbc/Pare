/**
 * Kept copies (lib/leans/client.ts): a loaded value is there to read synchronously, so a Leans hook's
 * first render on a tab return already has full data (nav-simplify phase K). Past the TTL the copy
 * stays (the hook shows it while the re-ask runs); a failed load never becomes a kept copy.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEAN_CONFIG } from '../config';
import { fetchGameMarket, fetchWeekPropLines, peekGameMarket, peekWeekPropLines } from '../client';

function respond(body: unknown, ok = true) {
  return vi.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => body }) as Response);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('leans client kept copies', () => {
  it('nothing is kept before a load', () => {
    expect(peekWeekPropLines(91)).toBeUndefined();
    expect(peekGameMarket('never-loaded')).toBeUndefined();
  });

  it('a loaded value is kept, with when it loaded', async () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const games = { 'g1': [] };
    vi.stubGlobal('fetch', respond({ games }));
    await fetchWeekPropLines(92);
    expect(peekWeekPropLines(92)).toEqual({ at: 1_000_000, value: games });
  });

  it('keeps a null market (a settled "no market"), distinct from never loaded', async () => {
    vi.stubGlobal('fetch', respond(null));
    await fetchGameMarket('ev-null');
    expect(peekGameMarket('ev-null')).toMatchObject({ value: null });
  });

  it('the copy outlives the TTL, and a re-ask replaces it', async () => {
    vi.useFakeTimers({ now: 2_000_000 });
    vi.stubGlobal('fetch', respond({ games: { a: [] } }));
    await fetchWeekPropLines(93);
    vi.setSystemTime(2_000_000 + LEAN_CONFIG.data.cacheTtlMs + 1);
    expect(peekWeekPropLines(93)?.value).toEqual({ a: [] });
    vi.stubGlobal('fetch', respond({ games: { b: [] } }));
    await fetchWeekPropLines(93);
    expect(peekWeekPropLines(93)).toEqual({ at: 2_000_000 + LEAN_CONFIG.data.cacheTtlMs + 1, value: { b: [] } });
  });

  it('a failed load is not kept', async () => {
    vi.stubGlobal('fetch', respond({}, false));
    await expect(fetchWeekPropLines(94)).rejects.toThrow('HTTP 500');
    expect(peekWeekPropLines(94)).toBeUndefined();
  });
});
