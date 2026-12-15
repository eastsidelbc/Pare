/**
 * getLeansBundle's early grading (plan docs/plans/2026-12-15-props-grade-on-final.md): `live` only
 * for games final AND ≥ 3h30 past kickoff (no memory: right after a restart too), cut to the asked teams' players, kept out of `players[].games`, and
 * Sleeper trouble on that step never fails the bundle. ESPN / Sleeper mocked; fresh module per test.
 */
// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayerGameLine } from '@/lib/myteam/types';
import { LEAN_CONFIG } from '../config';

vi.mock('server-only', () => ({}));

const up = vi.hoisted(() => ({
  state: 'post' as 'pre' | 'in' | 'post',
  kickoff: 0,
  liveDown: false,
  liveCalls: [] as string[],
}));

const line = (playerId: string, team: string, opponent: string, week: number, stats: Record<string, number>): PlayerGameLine => ({
  playerId, position: 'WR', team, opponent, week, stats,
});

vi.mock('@/lib/schedule', () => ({
  getCurrentWeekInfo: async () => ({ season: 2026, week: 2 }),
  getMatchupsForWeek: async () => [
    { id: '2026-w2-PIT-JAX', week: 2, state: up.state, kickoff: new Date(up.kickoff), away: { abbr: 'PIT' }, home: { abbr: 'JAX' } },
  ],
}));
vi.mock('@/lib/myteam/sleeper/statLines', () => ({
  getWeekLines: async (_s: number, w: number) => [
    line('p1', 'PIT', 'CLE', w, { gp: 1, rec: 4, rec_yd: 50, pts_ppr: 9 }),
    line('j1', 'JAX', 'MIA', w, { gp: 1, rec: 3, rec_yd: 30, pts_ppr: 6 }),
  ],
  getLeansFinalLines: async (_s: number, w: number, key: string) => {
    up.liveCalls.push(key);
    if (up.liveDown) throw new Error('sleeper down');
    return [line('p1', 'PIT', 'JAX', w, { gp: 1, rec: 7, rec_yd: 99 }), line('j1', 'JAX', 'PIT', w, { gp: 1, rec: 2, rec_yd: 12 })];
  },
}));
vi.mock('@/lib/fantasy', () => ({
  getPlayerMap: async () => ({
    p1: { name: 'Pat One', position: 'WR', team: 'PIT', injury: null },
    j1: { name: 'Jay One', position: 'WR', team: 'JAX', injury: null },
  }),
}));
vi.mock('@/lib/espnStats', () => ({ getTeamGameLog: async () => [] }));
vi.mock('@/lib/myteam/seasonSchedule', () => ({ getSeasonSchedule: async () => ({}) }));

const T0 = Date.UTC(2026, 11, 14, 4, 0);

async function load() {
  vi.resetModules();
  return import('../bundle');
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(T0);
  up.state = 'post';
  up.kickoff = T0 - 3 * 60 * 60 * 1000; // final, 3h after kickoff: not yet
  up.liveDown = false;
  up.liveCalls = [];
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('getLeansBundle — live week', () => {
  it('final but < 3h30 after kickoff → no live yet, no Sleeper fetch', async () => {
    const { getLeansBundle } = await load();
    const b = await getLeansBundle(['PIT']);
    expect(b.live).toBeUndefined();
    expect(up.liveCalls).toEqual([]);
  });

  it('final ≥ 3h30 after kickoff → live on the very first request (fresh server), asked team only, never in players[].games', async () => {
    up.kickoff = T0 - LEAN_CONFIG.data.liveGradeAfterKickoffMs;
    const { getLeansBundle } = await load();
    const b = await getLeansBundle(['PIT']);
    expect(b.live?.week).toBe(2);
    expect(b.live?.teams).toEqual(['JAX', 'PIT']);
    expect(Object.keys(b.live?.games ?? {})).toEqual(['p1']);
    expect(b.live?.games.p1).toMatchObject({ rec: 7, rec_yd: 99 });
    expect(b.players.find((p) => p.id === 'p1')?.games.map((g) => g.week)).toEqual([1]);
    expect(up.liveCalls).toEqual(['2026-w2-PIT-JAX']);
  });

  it('Sleeper error on the live step → bundle still built, live omitted', async () => {
    up.kickoff = T0 - LEAN_CONFIG.data.liveGradeAfterKickoffMs;
    up.liveDown = true;
    const { getLeansBundle } = await load();
    const b = await getLeansBundle(['PIT']);
    expect(up.liveCalls).toHaveLength(1);
    expect(b.live).toBeUndefined();
    expect(b.players.map((p) => p.id)).toEqual(['p1']);
  });

  it('game still live → no live', async () => {
    up.state = 'in';
    up.kickoff = T0 - 5 * 60 * 60 * 1000;
    const { getLeansBundle } = await load();
    expect((await getLeansBundle(['PIT'])).live).toBeUndefined();
  });
});
