/**
 * lib/liveHealth.ts + the poll-down fallback path (2026-11-26 live audit, Phase 2):
 * the health counter, the 60s fallback timer, and a fixture replay where the 5s poll is
 * dead and the week refresh alone must carry a live game to its final.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LIVE_FALLBACK_REFRESH_MS,
  LIVE_HEALTHY,
  LIVE_UNHEALTHY_AFTER,
  recordLivePoll,
  startLiveFallback,
  wentDown,
  type LiveHealth,
} from '@/lib/liveHealth';
import { LIVE_POLL_MS } from '@/lib/liveWindow';
import { mergeRefreshedWeek } from '@/lib/scheduleRefresh';
import type { Matchup } from '@/lib/schedule';

const run = (outcomes: boolean[], start: LiveHealth = LIVE_HEALTHY) => outcomes.reduce(recordLivePoll, start);

describe('recordLivePoll', () => {
  it('stays healthy below the threshold, goes down exactly at it', () => {
    expect(LIVE_UNHEALTHY_AFTER).toBe(3);
    expect(run([false, false]).healthy).toBe(true);
    expect(run([false, false, false])).toEqual({ failures: 3, healthy: false });
    expect(run([false, false, false, false, false]).healthy).toBe(false);
  });

  it('one success resets the count and recovers', () => {
    expect(run([false, false, true, false, false]).healthy).toBe(true);
    expect(run([false, false, false, true])).toBe(LIVE_HEALTHY);
  });

  it('success on a healthy state returns the same object (no re-render)', () => {
    expect(recordLivePoll(LIVE_HEALTHY, true)).toBe(LIVE_HEALTHY);
  });

  it('wentDown fires once per outage (the console.warn), not on every failed poll', () => {
    let h = LIVE_HEALTHY;
    const flips: number[] = [];
    [false, false, false, false, false, true, false, false, false].forEach((ok, i) => {
      const next = recordLivePoll(h, ok);
      if (wentDown(h, next)) flips.push(i);
      h = next;
    });
    expect(flips).toEqual([2, 8]);
  });

  it('down within ~15s of the first failure at the 5s poll', () => {
    expect(LIVE_UNHEALTHY_AFTER * LIVE_POLL_MS).toBeLessThanOrEqual(15_000);
  });
});

describe('startLiveFallback', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('refreshes now, then every 60s, until stopped', () => {
    const refresh = vi.fn();
    const stop = startLiveFallback(refresh);
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(LIVE_FALLBACK_REFRESH_MS - 1);
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(2 * LIVE_FALLBACK_REFRESH_MS);
    expect(refresh).toHaveBeenCalledTimes(4);
    stop();
    vi.advanceTimersByTime(10 * LIVE_FALLBACK_REFRESH_MS);
    expect(refresh).toHaveBeenCalledTimes(4);
  });

  it('skips ticks while hidden', () => {
    const refresh = vi.fn();
    let hidden = true;
    const stop = startLiveFallback(refresh, { hidden: () => hidden });
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(LIVE_FALLBACK_REFRESH_MS);
    expect(refresh).not.toHaveBeenCalled();
    hidden = false;
    vi.advanceTimersByTime(LIVE_FALLBACK_REFRESH_MS);
    expect(refresh).toHaveBeenCalledTimes(1);
    stop();
  });
});

// ── fixture replay: CHI @ DET, Thanksgiving 2026, with the live poll dead ──────────────
const team = (abbr: string) =>
  ({ abbr, name: abbr, location: abbr, nickname: abbr, espnId: 1, conference: 'NFC', division: 'North' }) as Matchup['away'];
const chiDet = (over: Partial<Matchup>): Matchup => ({
  id: '2026-w12-CHI-DET',
  week: 12,
  away: team('CHI'),
  home: team('DET'),
  kickoff: new Date('2026-11-26T18:00:00Z'),
  state: 'in',
  completed: false,
  statusDetail: '2:00 - 4th',
  awayScore: 33,
  homeScore: 35,
  winner: null,
  odds: null,
  awayRecord: '7-4',
  homeRecord: '8-3',
  network: 'FOX',
  espnEventId: '401873081',
  situation: null,
  ...over,
});

describe('replay: poll down → the week refresh carries the game', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** Screen state + a fake /api/schedule that serves `served()` (what the server has now). */
  function setup(served: () => Matchup) {
    let screen: Matchup[] = [chiDet({})];
    let health = LIVE_HEALTHY;
    let stop: (() => void) | null = null;
    const refresh = () => {
      const merged = mergeRefreshedWeek(screen, [served()], { trustLivePoll: health.healthy });
      if (merged) screen = merged;
    };
    /** One failed 5s poll; starts the fallback when health flips (what ScheduleProvider does). */
    const failPoll = () => {
      const next = recordLivePoll(health, false);
      const down = wentDown(health, next);
      health = next;
      if (down) stop = startLiveFallback(refresh);
    };
    return { failPoll, refresh, card: () => screen[0], stop: () => stop?.() };
  }

  it('the final reaches the card within one 60s refresh after the poll goes down', () => {
    let server = chiDet({});
    const s = setup(() => server);
    for (let i = 0; i < LIVE_UNHEALTHY_AFTER; i++) {
      vi.advanceTimersByTime(LIVE_POLL_MS);
      s.failPoll();
    }
    expect(s.card().statusDetail).toBe('2:00 - 4th');
    server = chiDet({ state: 'post', completed: true, statusDetail: 'Final', awayScore: 39, winner: 'away' });
    vi.advanceTimersByTime(LIVE_FALLBACK_REFRESH_MS);
    expect(s.card()).toMatchObject({ state: 'post', statusDetail: 'Final', awayScore: 39, homeScore: 35 });
    s.stop();
  });

  it('a live score/clock moves while the poll is down (before, it stayed frozen until final)', () => {
    let server = chiDet({});
    const s = setup(() => server);
    for (let i = 0; i < LIVE_UNHEALTHY_AFTER; i++) s.failPoll();
    server = chiDet({ statusDetail: '0:41 - 4th', awayScore: 33, homeScore: 35, situation: { down: '3rd & 4 at CHI 46', spot: null, possession: 'away', redZone: false } });
    vi.advanceTimersByTime(LIVE_FALLBACK_REFRESH_MS);
    expect(s.card().statusDetail).toBe('0:41 - 4th');
    expect(s.card().situation?.down).toBe('3rd & 4 at CHI 46');
    s.stop();
  });

  it('healthy poll: the same refresh leaves an in-progress game alone (the poll is fresher)', () => {
    const s = setup(() => chiDet({ statusDetail: '0:41 - 4th' }));
    s.refresh();
    expect(s.card().statusDetail).toBe('2:00 - 4th');
  });
});
