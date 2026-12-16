/**
 * Home matchup notes (simple) on the real Week 15 tables — the same live pare.gg rows the plan's
 * week15-facts.ts read (fixture pulled 2026-12-16, season through Week 14).
 * Plan: docs/plans/2026-12-15-home-matchup-notes-simple.md.
 */
import { describe, expect, it } from 'vitest';
import fx from '@/lib/__fixtures__/matchupNotes/league-2026-thru-w14.json';
import { SIMPLE_NOTES_CONFIG } from '@/lib/matchupNotes/simple/config';
import { buildMatchupNotes, buildSimpleTables, pickNotes, type SimpleNote } from '@/lib/matchupNotes/simple/notes';
import { noteText } from '@/lib/matchupNotes/simple/wording';
import { getTeamByAbbr } from '@/lib/teams';
import type { TeamData } from '@/lib/useNflStats';

const LEAGUE = fx as unknown as { offense: TeamData[]; defense: TeamData[]; last4: { offense: TeamData[] } };
const TABLES = buildSimpleTables({ offense: LEAGUE.offense, defense: LEAGUE.defense, last4Offense: LEAGUE.last4.offense });
const name = (abbr: string) => getTeamByAbbr(abbr)!.name;
const notes = (away: string, home: string, max?: number) => buildMatchupNotes(name(away), name(home), TABLES, max);
const texts = (ns: SimpleNote[]) => ns.map(noteText);

/** Week 15 (away @ home) → the closed card's preview note ('' = no row). */
const PREVIEW: ReadonlyArray<[string, string, string]> = [
  ['SF', 'LAC', '49ers 4th takeaways vs. Chargers T-30th ball security.'],
  ['SEA', 'PHI', 'Seahawks best pass defense vs. Eagles worst passing offense.'],
  ['CHI', 'BUF', 'Bears 30th run defense vs. Bills T-4th rushing offense.'],
  ['MIA', 'GB', 'Dolphins 28th passing offense vs. Packers 5th pass defense.'],
  ['IND', 'TEN', ''],
  ['CLE', 'NYG', 'Momentum: Browns rushing offense: T-21st this season, up to 6th over the last 4 games.'],
  ['BAL', 'PIT', 'Ravens T-27th takeaways vs. Steelers 5th ball security.'],
  ['NO', 'TB', 'Saints T-30th ball security vs. Buccaneers best takeaways.'],
  ['ATL', 'WAS', 'Falcons T-30th ball security vs. Commanders T-5th takeaways.'],
  ['CIN', 'CAR', 'Bengals 2nd 3rd-down offense vs. Panthers worst 3rd-down defense.'],
  ['JAX', 'HOU', 'Momentum: Jaguars passing offense: 6th this season, down to 25th over the last 4 games.'],
  ['NYJ', 'ARI', ''],
  ['DEN', 'LV', 'Broncos 4th red-zone offense vs. Raiders worst red-zone defense.'],
  ['DAL', 'LAR', 'Cowboys worst run defense vs. Rams T-1st rushing offense.'],
  ['DET', 'MIN', 'Best vs. best: Lions 2nd passing offense vs. Vikings 2nd pass defense.'],
  ['NE', 'KC', 'Momentum: Chiefs rushing offense: T-4th this season, down to 29th over the last 4 games.'],
];

describe('Week 15 preview note per game', () => {
  it.each(PREVIEW)('%s @ %s', (away, home, preview) => {
    const ns = notes(away, home);
    expect(ns.length).toBeLessThanOrEqual(SIMPLE_NOTES_CONFIG.maxNotes);
    expect(ns[0] ? noteText(ns[0]) : '').toBe(preview);
  });
});

describe('ordering', () => {
  it('SEA @ PHI: widest gaps first, 1 slot held for the combo', () => {
    expect(texts(notes('SEA', 'PHI'))).toEqual([
      'Seahawks best pass defense vs. Eagles worst passing offense.',
      'Seahawks best big-play defense vs. Eagles T-30th big-play offense.',
      'Momentum: Eagles scoring offense: 29th this season, up to 11th over the last 4 games.',
    ]);
  });

  it('CIN @ CAR: the perfect fit skips variants whose stories plain facts already hold', () => {
    const ns = notes('CIN', 'CAR');
    expect(ns.map((n) => n.kind)).toEqual(['plain', 'plain', 'combo']);
    expect(noteText(ns[2])).toBe(
      'Perfect fit: Bengals T-7th scoring offense meets Panthers 27th scoring defense. Bengals T-30th big-play defense meets Panthers T-6th big-play offense.',
    );
  });

  it('no combo → plain facts fill every slot; pool holds 1 slot only when it has a note', () => {
    const p = (id: string, gap: number): SimpleNote => ({ id, kind: 'plain', lines: [], gap, claims: [id] });
    const plain = [p('a', 30), p('b', 20), p('c', 10), p('d', 5)];
    expect(pickNotes(plain, [], 3).map((n) => n.id)).toEqual(['a', 'b', 'c']);
    const combo: SimpleNote = { id: 'x', kind: 'combo', lines: [], gap: 1, claims: ['x'] };
    expect(pickNotes(plain, [combo], 3).map((n) => n.id)).toEqual(['a', 'b', 'x']);
    // A pool note that clashes leaves its slot to the next plain fact.
    expect(pickNotes(plain, [{ ...combo, claims: ['a'] }], 3).map((n) => n.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('story de-dupe', () => {
  it('SEA @ PHI with room for 5: the Eagles scoring offense shows once (plain Scoring OR Momentum)', () => {
    const ns = notes('SEA', 'PHI', 5);
    const eaglesScoring = ns.filter((n) => n.claims.includes('Philadelphia Eagles:scoring'));
    expect(eaglesScoring).toHaveLength(1);
    // Every claim is unique across the picked notes.
    const claims = ns.flatMap((n) => n.claims);
    expect(new Set(claims).size).toBe(claims.length);
  });
});

describe('best vs. best', () => {
  it('DET @ MIN: only best-vs-best notes (no strong-vs-weak fact, no combo)', () => {
    const ns = notes('DET', 'MIN');
    expect(ns).toHaveLength(3);
    expect(ns.every((n) => n.kind === 'best' && n.label === 'Best vs. best')).toBe(true);
    expect(texts(ns)).toContain('Best vs. best: Lions 4th scoring offense vs. Vikings best scoring defense.');
  });
});

describe('empty + guards', () => {
  it('a game with nothing worth saying has no notes (no filler row)', () => {
    expect(notes('IND', 'TEN')).toEqual([]);
    expect(notes('NYJ', 'ARI')).toEqual([]);
  });

  it('either team under minGames → no notes', () => {
    const offense = LEAGUE.offense.map((r) => (r.team === name('SEA') ? { ...r, g: '3' } : r));
    const t = buildSimpleTables({ offense, defense: LEAGUE.defense });
    expect(buildMatchupNotes(name('SEA'), name('PHI'), t)).toEqual([]);
  });

  it('no last-4 rows yet → no momentum notes (they appear once L4 loads)', () => {
    const t = buildSimpleTables({ offense: LEAGUE.offense, defense: LEAGUE.defense });
    expect(buildMatchupNotes(name('CLE'), name('NYG'), t)).toEqual([]);
    expect(buildMatchupNotes(name('SEA'), name('PHI'), t).some((n) => n.combo === 'momentum')).toBe(false);
  });
});

describe('side order + value line', () => {
  it('two-team lines read away first; values split away (left) / home (right)', () => {
    for (const [a, h] of PREVIEW) {
      for (const n of notes(a, h, 10)) {
        for (const l of n.lines) {
          if (l.a.team !== l.b.team) expect([l.a.side, l.b.side]).toEqual(['away', 'home']);
        }
        if (n.values && n.combo !== 'momentum') {
          expect(n.values.away.startsWith(getTeamByAbbr(a)!.nickname)).toBe(true);
          expect(n.values.home.startsWith(getTeamByAbbr(h)!.nickname)).toBe(true);
        }
      }
    }
  });

  it('DAL @ LAR value line', () => {
    expect(notes('DAL', 'LAR')[0].values).toEqual({ away: 'Cowboys allow 5.1 yds/carry', home: 'Rams gain 4.8 yds/carry' });
  });

  it('combos carry no value line (momentum aside)', () => {
    expect(notes('MIA', 'GB').filter((n) => n.kind === 'combo').every((n) => !n.values)).toBe(true);
  });
});

describe('momentum wording (down to / up to)', () => {
  it('NE @ KC: a drop reads "down to", the values sit on the team\'s side', () => {
    const ns = notes('NE', 'KC');
    const kc = ns.find((n) => n.id === 'combo:momentum:rushing:Kansas City Chiefs')!;
    expect(noteText(kc)).toBe('Momentum: Chiefs rushing offense: T-4th this season, down to 29th over the last 4 games.');
    expect(kc.values).toEqual({ away: '', home: '4.6 yds/carry season · 3.6 last 4' });
    const ne = ns.find((n) => n.id === 'combo:momentum:passing:New England Patriots')!;
    expect(noteText(ne)).toBe('Momentum: Patriots passing offense: 10th this season, down to 30th over the last 4 games.');
    expect(ne.values).toEqual({ away: '6.8 net yds/att season · 5.0 last 4', home: '' });
  });

  it('a rise reads "up to"; the last-4 rank is a plain ordinal ("32nd", never "worst")', () => {
    expect(texts(notes('SEA', 'PHI'))).toContain('Momentum: Eagles scoring offense: 29th this season, up to 11th over the last 4 games.');
    expect(texts(notes('BAL', 'PIT'))).toContain('Momentum: Steelers rushing offense: T-11th this season, down to 32nd over the last 4 games.');
  });
});
