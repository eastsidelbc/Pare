import { describe, it, expect } from 'vitest';
import { gameElapsedSeconds, mergeRefreshedWeek } from '@/lib/scheduleRefresh';
import type { Matchup } from '@/lib/schedule';

const team = (abbr: string) =>
  ({ abbr, name: abbr, location: abbr, nickname: abbr, espnId: 1, conference: 'AFC', division: 'East' }) as Matchup['away'];

const game = (over: Partial<Matchup> = {}): Matchup => ({
  id: '2026-w7-NE-CHI',
  week: 7,
  away: team('NE'),
  home: team('CHI'),
  kickoff: new Date(Date.UTC(2026, 9, 23, 0, 15)),
  state: 'pre',
  completed: false,
  statusDetail: '10/22 - 8:15 PM EDT',
  awayScore: null,
  homeScore: null,
  winner: null,
  odds: null,
  awayRecord: '2-2',
  homeRecord: '3-1',
  network: 'Prime',
  espnEventId: '401873010',
  ...over,
});

const LINE = { spread: 'CHI -3.5', overUnder: 44.5 };

describe('mergeRefreshedWeek', () => {
  it('fills in a line ESPN posted after the week was loaded', () => {
    const merged = mergeRefreshedWeek([game()], [game({ odds: LINE })]);
    expect(merged?.[0].odds).toEqual(LINE);
  });

  it('returns null when nothing changed (no re-render)', () => {
    expect(mergeRefreshedWeek([game({ odds: LINE })], [game({ odds: LINE })])).toBeNull();
  });

  it('keeps unchanged games as the same object', () => {
    const a = game();
    const b = game({ id: '2026-w7-BUF-MIA' });
    const merged = mergeRefreshedWeek([a, b], [game(), game({ id: '2026-w7-BUF-MIA', odds: LINE })]);
    expect(merged?.[0]).toBe(a);
    expect(merged?.[1]).not.toBe(b);
  });

  it('never erases a known line', () => {
    const merged = mergeRefreshedWeek(
      [game({ odds: LINE })],
      [game({ odds: null, awayRecord: '3-2' })],
    );
    expect(merged?.[0].odds).toEqual(LINE);
    expect(merged?.[0].awayRecord).toBe('3-2');
  });

  it('never steps a game backwards behind the live poll', () => {
    const live = game({ state: 'in', awayScore: 7, homeScore: 3, statusDetail: 'Q2 4:10' });
    const merged = mergeRefreshedWeek([live], [game({ state: 'pre', odds: LINE })]);
    expect(merged?.[0].state).toBe('in');
    expect(merged?.[0].awayScore).toBe(7);
    expect(merged?.[0].odds).toEqual(LINE); // only the missing line is filled
  });

  it('leaves an in-progress game to the live poll', () => {
    const live = game({ state: 'in', awayScore: 14, statusDetail: 'Q3 2:00' });
    expect(mergeRefreshedWeek([live], [game({ state: 'in', awayScore: 7 })])).toBeNull();
  });

  it('moves a game forward (pre → post) when the fresh copy is ahead', () => {
    const merged = mergeRefreshedWeek(
      [game({ odds: LINE })],
      [game({ state: 'post', completed: true, awayScore: 20, homeScore: 17, winner: 'away' })],
    );
    expect(merged?.[0].state).toBe('post');
    expect(merged?.[0].odds).toEqual(LINE);
  });

  it('treats an empty fresh list as a failed fetch', () => {
    expect(mergeRefreshedWeek([game()], [])).toBeNull();
  });

  it('fills a week that was empty', () => {
    expect(mergeRefreshedWeek([], [game()])).toHaveLength(1);
  });
});

// ── trustLivePoll (2026-11-26 live audit, Phase 2): in-progress games when the poll is down ──
describe('mergeRefreshedWeek — in/in honors trustLivePoll', () => {
  const live = (statusDetail: string, awayScore: number, homeScore: number) =>
    game({ state: 'in', statusDetail, awayScore, homeScore });

  it('poll healthy (default + explicit): keeps the on-screen in-progress game', () => {
    const old = live('8:00 - 2nd', 7, 3);
    expect(mergeRefreshedWeek([old], [live('2:00 - 3rd', 14, 10)])).toBeNull();
    expect(mergeRefreshedWeek([old], [live('2:00 - 3rd', 14, 10)], { trustLivePoll: true })).toBeNull();
  });

  it('poll down: takes a fresh copy that is further along', () => {
    const merged = mergeRefreshedWeek([live('8:00 - 2nd', 7, 3)], [live('2:00 - 3rd', 14, 10)], { trustLivePoll: false });
    expect(merged?.[0]).toMatchObject({ statusDetail: '2:00 - 3rd', awayScore: 14, homeScore: 10 });
  });

  it('poll down: never steps back — older clock or lower score keeps the screen', () => {
    const old = live('2:00 - 3rd', 14, 10);
    expect(mergeRefreshedWeek([old], [live('8:00 - 2nd', 14, 10)], { trustLivePoll: false })).toBeNull();
    expect(mergeRefreshedWeek([old], [live('1:00 - 3rd', 7, 10)], { trustLivePoll: false })).toBeNull();
  });

  it('poll down: unknown clock text ("Halftime" vs a period end) falls back to the score', () => {
    const merged = mergeRefreshedWeek([live('Halftime', 10, 10)], [live('Delayed', 13, 10)], { trustLivePoll: false });
    expect(merged?.[0].awayScore).toBe(13);
  });

  it('poll down: a newer down & distance alone is a change', () => {
    const old = game({ state: 'in', statusDetail: '5:00 - 4th', awayScore: 3, homeScore: 0, situation: { down: '1st & 10 at NE 25', spot: null, possession: 'away', redZone: false } });
    const fresh = { ...old, situation: { down: '2nd & 6 at NE 29', spot: null, possession: 'away' as const, redZone: false } };
    expect(mergeRefreshedWeek([old], [fresh], { trustLivePoll: false })?.[0].situation?.down).toBe('2nd & 6 at NE 29');
  });

  it('pre → post still flows either way (state moves forward)', () => {
    const final = game({ state: 'post', completed: true, statusDetail: 'Final', awayScore: 20, homeScore: 17, winner: 'away' });
    expect(mergeRefreshedWeek([live('2:00 - 4th', 17, 17)], [final])?.[0].state).toBe('post');
  });
});

describe('gameElapsedSeconds', () => {
  it.each([
    ['15:00 - 1st', 0],
    ['8:50 - 1st', 370],
    ['8:00 - 2nd', 1320],
    ['End of 1st', 900],
    ['Halftime', 1800],
    ['2:00 - 4th', 3480],
    ['End of 4th', 3600],
    ['12:34 - OT', 3746],
  ])('%s → %d', (detail, s) => expect(gameElapsedSeconds(detail)).toBe(s));

  it.each(['Final', 'Final/OT', 'Delayed', '', '11/29 - 1:00 PM EST'])('%s → null', (d) => expect(gameElapsedSeconds(d)).toBeNull());
});
