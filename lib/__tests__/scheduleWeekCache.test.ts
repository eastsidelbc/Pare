import { describe, it, expect, vi } from 'vitest';
import { createWeekCache } from '@/lib/scheduleWeekCache';

const flush = () => new Promise((r) => setTimeout(r, 0));

function setup(impl?: (w: number) => Promise<string[]>) {
  const fetchWeek = vi.fn(impl ?? ((w: number) => Promise.resolve([`g${w}`])));
  const cache = createWeekCache(fetchWeek, { min: 1, max: 18, now: () => 1000 });
  return { fetchWeek, cache };
}

describe('createWeekCache (Home neighbor weeks loaded ahead)', () => {
  it('prefetch loads a week once; take hands it over ready, with its fetch time, and drops it', async () => {
    const { fetchWeek, cache } = setup();
    cache.prefetch(5);
    cache.prefetch(5);
    expect(fetchWeek).toHaveBeenCalledTimes(1);
    expect(cache.take(5)).toBeNull(); // still in flight
    await flush();
    expect(cache.take(5)).toEqual({ matchups: ['g5'], at: 1000 });
    expect(cache.take(5)).toBeNull();
    expect(cache.held()).toEqual([]);
  });

  it('never fetches outside the season', () => {
    const { fetchWeek, cache } = setup();
    cache.prefetch(0);
    cache.prefetch(19);
    expect(fetchWeek).not.toHaveBeenCalled();
  });

  it('load reuses an in-flight prefetch (no second request)', async () => {
    const { fetchWeek, cache } = setup();
    cache.prefetch(7);
    await expect(cache.load(7)).resolves.toEqual({ matchups: ['g7'], at: 1000 });
    expect(fetchWeek).toHaveBeenCalledTimes(1);
    expect(cache.held()).toEqual([]);
  });

  it('load fetches when nothing was prefetched', async () => {
    const { fetchWeek, cache } = setup();
    await expect(cache.load(3)).resolves.toEqual({ matchups: ['g3'], at: 1000 });
    expect(fetchWeek).toHaveBeenCalledWith(3);
  });

  it('a failed or empty prefetch is dropped, so the next trigger tries again', async () => {
    let calls = 0;
    const { fetchWeek, cache } = setup(() => {
      calls++;
      return calls === 1 ? Promise.reject(new Error('503')) : calls === 2 ? Promise.resolve([]) : Promise.resolve(['ok']);
    });
    cache.prefetch(9);
    await flush();
    expect(cache.held()).toEqual([]);
    cache.prefetch(9);
    await flush();
    expect(cache.held()).toEqual([]);
    cache.prefetch(9);
    await flush();
    expect(cache.take(9)?.matchups).toEqual(['ok']);
    expect(fetchWeek).toHaveBeenCalledTimes(3);
  });

  it('load rejects on an empty week (the provider shows "No games this week")', async () => {
    const { cache } = setup(() => Promise.resolve([]));
    await expect(cache.load(4)).rejects.toThrow();
  });
});
