/**
 * Props graded game by game (plan docs/plans/2026-12-15-props-grade-on-final.md): settle window,
 * no-lines guard, played lines only, per-request cut.
 */
import { describe, expect, it } from 'vitest';
import type { PlayerGameLine } from '@/lib/myteam/types';
import { LEAN_CONFIG } from '../config';
import { buildLiveWeek, pickLive, settledGames, settledKey, settledTeams } from '../liveWeek';

const AFTER = LEAN_CONFIG.data.liveGradeAfterKickoffMs;
const MIN = 60_000;
const KO = Date.UTC(2026, 11, 13, 18, 0);

type M = Parameters<typeof settledGames>[0][number];
const game = (id: string, away: string, home: string, state: M['state'], kickoff = KO): M =>
  ({ id, state, kickoff: new Date(kickoff), away: { abbr: away }, home: { abbr: home } }) as M;

const line = (playerId: string, team: string, stats: Record<string, number>, week = 14): PlayerGameLine => ({
  playerId, position: 'WR', team, opponent: 'X', week, stats,
});

describe('settledTeams (final AND 3h30 past kickoff — no memory, same for every visit)', () => {
  it('pre / in → none, however late', () => {
    expect(settledTeams([game('a', 'PIT', 'JAX', 'pre'), game('b', 'BUF', 'MIA', 'in')], KO + 10 * AFTER, AFTER).size).toBe(0);
  });
  it('final but < 3h30 after kickoff → none; ≥ 3h30 → both teams', () => {
    const games = [game('a', 'PIT', 'JAX', 'post')];
    expect(settledTeams(games, KO + AFTER - MIN, AFTER).size).toBe(0);
    expect([...settledTeams(games, KO + AFTER, AFTER)].sort()).toEqual(['JAX', 'PIT']);
  });
  it('a past final (e.g. right after a deploy) counts at once', () => {
    expect(settledTeams([game('a', 'PIT', 'JAX', 'post', KO - 2 * 24 * 60 * MIN)], KO, AFTER).size).toBe(2);
  });
  it('3h30 sits ~25 min after a normal (~3h05) game', () => {
    expect(AFTER).toBe(210 * MIN);
  });
  it('settledKey: sorted ids, "" for none', () => {
    expect(settledKey([{ id: 'z' }, { id: 'a' }])).toBe('a,z');
    expect(settledKey([])).toBe('');
  });
});

describe('buildLiveWeek', () => {
  const settled = new Set(['PIT', 'JAX', 'BUF', 'MIA']);
  const lines = [
    line('1', 'PIT', { gp: 1, rec: 6, rec_yd: 81 }),
    line('2', 'PIT', {}), // inactive: no gp, no stats
    line('3', 'JAX', { gp: 1, rush_yd: 40 }),
    line('4', 'DAL', { gp: 1, rec: 3 }), // not settled
    line('5', 'BUF', {}), // settled, but Sleeper has no played line yet
    line('6', 'PIT', { gp: 1, rec: 1 }, 13), // another week
  ];
  const live = buildLiveWeek(14, lines, settled);
  it('settled teams with played lines only (no-lines guard)', () => {
    expect(live.teams).toEqual(['JAX', 'PIT']);
  });
  it('played lines only, as prop games', () => {
    expect(Object.keys(live.games).sort()).toEqual(['1', '3']);
    expect(live.games['1']).toMatchObject({ week: 14, rec: 6, rec_yd: 81, team: 'PIT' });
  });
  it('pickLive keeps only the asked players', () => {
    expect(Object.keys(pickLive(live, new Set(['3'])).games)).toEqual(['3']);
    expect(pickLive(live, new Set(['3'])).teams).toEqual(['JAX', 'PIT']);
  });
});
