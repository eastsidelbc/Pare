/**
 * Props board model (lib/leans/board.ts, plan docs/plans/2026-11-24-leans-reorg.md Task 3):
 * OUT / IR players excluded, strongest (4 of 4) and solid (3 of 4) tiers, strongest-first sort,
 * counts that always add up.
 */
import { describe, expect, it } from 'vitest';
import { buildBoard, filterBoard, gameLabel, isOut, propsByGame, propsPerGame, splitShare, tierLabel } from '../board';
import { LEAN_CONFIG } from '../config';
import type { EvaluatedProp } from '../evaluate';
import type { InjuryTag } from '@/lib/myteam/types';
import { weekRecord } from '../grade';
import type { LiveWeek, PlayerGame, PropSide, PropStat } from '../types';

interface Spec {
  id: string;
  name?: string;
  game?: string;
  side?: PropSide;
  /** Games on the lean side within the last 4. */
  hits?: number;
  games?: number;
  injury?: InjuryTag | null;
  stat?: PropStat;
  verdict?: 'over' | 'under' | 'none' | 'not-enough';
  /** The player's logged games (results: week 11 = the prop's week). */
  played?: PlayerGame[];
  line?: number;
}

/** A synthetic evaluated prop: only the fields the board reads are meaningful. */
function ep(s: Spec): EvaluatedProp {
  const side = s.side ?? 'over';
  const games = s.games ?? 4;
  const hits = s.hits ?? 4;
  const verdict = s.verdict ?? side;
  const name = s.name ?? `Player ${s.id}`;
  return {
    prop: {
      id: s.id, gameId: s.game ?? 'g1', week: 11, playerId: `pl-${name}`, playerName: name, position: 'WR', team: 'NYJ', opp: 'LAC', home: false,
      stat: s.stat ?? 'rec', side, line: s.line ?? 2.5, createdAt: '',
    },
    player: { id: `pl-${name}`, name, position: 'WR', team: 'NYJ', injury: s.injury ?? null, games: s.played ?? [] },
    rating: null,
    ratingOf: 0,
    lean: {
      verdict, signals: [], okCount: 3, summary: '', short: '', hits: [],
      last: { over: side === 'over' ? hits : games - hits, games },
      season: { over: 0, games: 0 },
    },
  };
}

const KO = new Map([
  ['early', Date.parse('2026-11-22T18:00:00Z')],
  ['late', Date.parse('2026-11-22T21:25:00Z')],
  ['g1', Date.parse('2026-11-22T18:00:00Z')],
]);

describe('board', () => {
  it('board: OUT and IR props are excluded from carousel, tiers and counts', () => {
    const b = buildBoard(
      [ep({ id: 'a', name: 'Out Guy', injury: 'O' }), ep({ id: 'b', name: 'Out Guy', injury: 'O', stat: 'rec_yd' }), ep({ id: 'c', name: 'IR Guy', injury: 'IR' }), ep({ id: 'd', name: 'Q Guy', injury: 'Q' })],
      KO,
    );
    expect(b.counts.excludedOut).toBe(3);
    const ids = [...b.carousel, ...b.strongest, ...b.solid].map((p) => p.e.prop.id);
    expect(ids).not.toContain('a');
    expect(ids).not.toContain('b');
    expect(ids).not.toContain('c');
    expect(b.strongest.map((p) => p.e.prop.id)).toEqual(['d']);
    expect(isOut(ep({ id: 'x', injury: 'D' }))).toBe(false);
  });

  it('board: only leaning props make the board', () => {
    const b = buildBoard([ep({ id: 'n', verdict: 'none' }), ep({ id: 'ne', verdict: 'not-enough' }), ep({ id: 'y' })], KO);
    expect([...b.strongest, ...b.solid].map((p) => p.e.prop.id)).toEqual(['y']);
  });

  it('board: perfect first, then by kickoff', () => {
    const b = buildBoard([ep({ id: 'late4', game: 'late' }), ep({ id: 'early3', game: 'early', hits: 3 }), ep({ id: 'early4', game: 'early' })], KO);
    expect(b.strongest.map((p) => p.e.prop.id)).toEqual(['early4', 'late4']);
    expect(b.solid.map((p) => p.e.prop.id)).toEqual(['early3']);
    expect(b.strongest[0]).toMatchObject({ tier: 'strongest', hits: 4, games: 4, side: 'over' });
    expect(b.solid[0]).toMatchObject({ tier: 'solid', hits: 3, games: 4 });
  });

  it('board: an UNDER lean counts its unders as hits', () => {
    const b = buildBoard([ep({ id: 'u', side: 'under', hits: 4 })], KO);
    expect(b.strongest[0]).toMatchObject({ side: 'under', hits: 4, tier: 'strongest' });
  });

  it('board: ties by kickoff then name; unknown kickoff sorts last', () => {
    const b = buildBoard([ep({ id: 'z', name: 'Zed', game: 'nowhere' }), ep({ id: 'b', name: 'Bo', game: 'early' }), ep({ id: 'a', name: 'Al', game: 'early' })], KO);
    expect(b.strongest.map((p) => p.e.prop.id)).toEqual(['a', 'b', 'z']);
    expect(b.strongest[2].kickoff).toBe(Number.POSITIVE_INFINITY);
  });

  it('board: carousel = the 4-of-4 props by kickoff, then name', () => {
    const b = buildBoard([ep({ id: 'late', name: 'Al', game: 'late' }), ep({ id: 'e2', name: 'Bo', game: 'early' }), ep({ id: 'e1', name: 'Al', game: 'early' }), ep({ id: 's', hits: 3 })], KO);
    expect(b.carousel.map((p) => p.e.prop.id)).toEqual(['e1', 'e2', 'late']);
  });

  it('board: counts invariant', () => {
    const list = [
      ep({ id: '1' }), ep({ id: '2', side: 'under' }), ep({ id: '3', hits: 3 }), ep({ id: '4', side: 'under', hits: 3 }),
      ep({ id: '5', injury: 'O' }), ep({ id: '6', verdict: 'none' }),
    ];
    const { counts } = buildBoard(list, KO);
    expect(counts).toEqual({ carousel: 2, strongest: 2, solid: 2, over: 2, under: 2, excludedOut: 1 });
    expect(counts.strongest + counts.solid).toBe(counts.over + counts.under);
    expect(counts.carousel).toBe(counts.strongest);
  });

  it('board: filter over/under keeps tiers; splitShare 0/0 on empty', () => {
    const b = buildBoard([ep({ id: 'o4' }), ep({ id: 'o3', hits: 3 }), ep({ id: 'u4', side: 'under' })], KO);
    const over = filterBoard(b, 'over');
    expect(over.strongest.map((p) => p.e.prop.id)).toEqual(['o4']);
    expect(over.solid.map((p) => p.e.prop.id)).toEqual(['o3']);
    expect(filterBoard(b, 'under').strongest.map((p) => p.e.prop.id)).toEqual(['u4']);
    expect(filterBoard(b, 'under').solid).toEqual([]);
    expect(filterBoard(b, 'all').strongest).toHaveLength(2);
    expect(splitShare(b.counts)).toEqual({ over: 2 / 3, under: 1 / 3 });
    expect(splitShare(buildBoard([], KO).counts)).toEqual({ over: 0, under: 0 });
  });
});

describe('board results (past weeks)', () => {
  const wk11 = (rec: number): PlayerGame => ({ week: 11, opp: 'LAC', rush_yd: 0, rec, rec_yd: 0, rush_td: 0, rec_td: 0 });

  it('no result until week 11 is in the stats', () => {
    const b = buildBoard([ep({ id: 'a', played: [wk11(5)] })], KO);
    expect(b.strongest[0].result).toBeNull();
    const graded = buildBoard([ep({ id: 'a', played: [wk11(5)] })], KO, [10, 11]);
    expect(graded.strongest[0].result).toEqual({ kind: 'hit', actual: 5 });
  });

  it('graded on the lean side: an UNDER 2.5 with 1 catch is a hit', () => {
    const b = buildBoard([ep({ id: 'u', side: 'under', played: [wk11(1)] })], KO, [11]);
    expect(b.strongest[0].result).toEqual({ kind: 'hit', actual: 1 });
  });

  it('a player on IR today who played that week stays on the past board (history fix)', () => {
    const b = buildBoard([ep({ id: 'ir', injury: 'IR', played: [wk11(1)] })], KO, [11]);
    expect(b.strongest.map((r) => r.e.prop.id)).toEqual(['ir']);
    expect(b.strongest[0].result?.kind).toBe('miss');
    expect(b.counts.excludedOut).toBe(0);
  });

  it('Out today and no game that week → still dropped; healthy and no game → DNP row', () => {
    const b = buildBoard([ep({ id: 'out', name: 'Out Guy', injury: 'O' }), ep({ id: 'dnp', name: 'Late Scratch' })], KO, [11]);
    expect(b.strongest.map((r) => r.e.prop.id)).toEqual(['dnp']);
    expect(b.strongest[0].result).toEqual({ kind: 'dnp', actual: null });
    expect(b.counts.excludedOut).toBe(1);
  });

  it('ranking is unchanged by results (a miss keeps its place)', () => {
    const b = buildBoard([ep({ id: 'miss', name: 'Al', played: [wk11(0)] }), ep({ id: 'hit', name: 'Bo', played: [wk11(9)] })], KO, [11]);
    expect(b.strongest.map((r) => r.e.prop.id)).toEqual(['miss', 'hit']);
  });
});

describe('board results — the week being played (bundle.live)', () => {
  const wk11 = (rec: number): PlayerGame => ({ week: 11, opp: 'LAC', rush_yd: 0, rec, rec_yd: 0, rush_td: 0, rec_td: 0 });
  const props = () => [ep({ id: 'a', name: 'Al' }), ep({ id: 'b', name: 'Bo', hits: 3 }), ep({ id: 'o', name: 'Out Guy', injury: 'O' })];
  const live = (games: Record<string, PlayerGame>, teams = ['NYJ', 'LAC']): LiveWeek => ({ week: 11, teams, games });

  it('live undefined: counts and results exactly as before', () => {
    const before = buildBoard(props(), KO, [1, 2, 3]);
    const same = buildBoard(props(), KO, [1, 2, 3], undefined);
    expect(same.counts).toEqual(before.counts);
    expect([...same.strongest, ...same.solid].every((r) => r.result === null)).toBe(true);
  });

  it('settled game: rows graded, counted in the week record; Out today + no line still dropped', () => {
    const b = buildBoard(props(), KO, [1, 2, 3], live({ 'pl-Al': wk11(5) }));
    const rows = [...b.strongest, ...b.solid];
    expect(rows.map((r) => [r.e.prop.id, r.result?.kind])).toEqual([['a', 'hit'], ['b', 'dnp']]);
    expect(b.counts.excludedOut).toBe(1);
    expect(weekRecord(rows.map((r) => r.result), []).props).toEqual({ hit: 1, miss: 0, push: 0, dnp: 1, graded: 2 });
  });

  it('game not settled yet → ungraded', () => {
    const b = buildBoard(props(), KO, [1, 2, 3], live({ 'pl-Al': wk11(5) }, ['BUF', 'MIA']));
    expect([...b.strongest, ...b.solid].every((r) => r.result === null)).toBe(true);
  });
});

describe('gameLabel', () => {
  it('gameLabel: away @ home from either side', () => {
    expect(gameLabel({ team: 'LAC', opp: 'NYJ', home: true })).toBe('NYJ @ LAC');
    expect(gameLabel({ team: 'NYJ', opp: 'LAC', home: false })).toBe('NYJ @ LAC');
  });
});

describe('propsPerGame', () => {
  it('propsPerGame: counts leaning props per game, OUT excluded; a game with none is absent', () => {
    const b = buildBoard([ep({ id: '1', game: 'early' }), ep({ id: '2', game: 'early', hits: 3 }), ep({ id: '3', game: 'late', injury: 'O' }), ep({ id: '4', game: 'late', verdict: 'none' })], KO);
    const m = propsPerGame(b);
    expect(m.get('early')).toBe(2);
    expect(m.has('late')).toBe(false);
  });
});

describe('propsByGame', () => {
  it('propsByGame: each game’s leaning rows in board order (Strongest first), OUT excluded', () => {
    const b = buildBoard([ep({ id: '1', game: 'early', hits: 3 }), ep({ id: '2', game: 'early' }), ep({ id: '3', game: 'late', injury: 'O' })], KO);
    const m = propsByGame(b);
    expect(m.get('early')?.map((r) => r.e.prop.id)).toEqual(['2', '1']);
    expect(m.get('early')?.map((r) => r.tier)).toEqual(['strongest', 'solid']);
    expect(m.has('late')).toBe(false);
  });
});

describe('tierLabel', () => {
  it('reads the window from the lean settings (today: 4 of last 4 / 3 of last 4)', () => {
    expect(tierLabel('strongest')).toBe(`Strongest · ${LEAN_CONFIG.lastN} of last ${LEAN_CONFIG.lastN}`);
    expect(tierLabel('solid')).toBe(`Solid · ${LEAN_CONFIG.prop.lastOverMin} of last ${LEAN_CONFIG.lastN}`);
    expect(tierLabel('strongest')).toBe('Strongest · 4 of last 4');
    expect(tierLabel('solid')).toBe('Solid · 3 of last 4');
  });
});
