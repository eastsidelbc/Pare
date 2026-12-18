/**
 * Round 04 Part A — the prop-checks core (lib/leans/propChecks/core.ts), the registry, the new
 * prop types (ESPN 8–16, 32, 33), the QB stats copy, the new defense numbers (no look-ahead) and
 * the wire copy of the tables.
 */
import { describe, expect, it } from 'vitest';
import type { PlayerGameLine } from '@/lib/myteam/types';
import { buildGameProps, dataOnly, evaluateAutoProp } from '../autoProps';
import { evaluateProp } from '../evaluate';
import { PROP_STAT_LABEL, PROP_STAT_SHORT, PROP_STAT_TINY } from '../format';
import { toPlayerGame } from '../players';
import { effectiveLine, propHits, statValue } from '../propLean';
import {
  ALL_CONFIGS,
  allowed,
  avgLine,
  buildChecks,
  countLine,
  defenseWeeksOf,
  defFact,
  defRank,
  defText,
  DERIVED,
  DIR_WORDS,
  directionOf,
  gameLogBars,
  leagueAvg,
  leanModeOf,
  logFact,
  logLeague,
  logWeek,
  minus,
  lineText,
  marketCard,
  marketFor,
  propChecks,
  QB_ALLOWED,
  rankWords,
  redZoneTdPct,
  scriptLine,
  scriptRow,
  signed1,
  signedPct,
  stateOf,
  tallyOf,
  tdsAllowed,
  topOfRoles,
  tripsOf,
  yesRate,
  type MarketConfig,
  type PropFacts,
} from '../propChecks';
import { BACKTEST_PROP_TYPES, parseBookLines, PROP_TYPES, statFitsPosition, type EspnPropBet, type GamePropLine } from '../propLines';
import { buildPropTables, compactTables, hydrateTables, type AllowWeek, type PropTables } from '../tables';
import type { LeansBundle, PlayerGame, PropStat, SavedProp } from '../types';
import fixture from './fixtures/corum-w14.json';
import { BIJAN, bundle as synthBundle, matchup } from './renderFixtures';
import { createElement } from 'react';
import PropCard from '@/components/leans/PropCard';
import { render } from './renderFixtures';

const B = fixture as unknown as LeansBundle;
const ALL_STATS = Object.keys(PROP_STAT_LABEL) as PropStat[];

// ── new prop types ──────────────────────────────────────────────────────

const ath = (id: string) => ({ $ref: `http://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/athletes/${id}?lang=en` });
const side = (target: number, over?: string, under?: string) => ({ target: { value: target }, ...(over ? { over: { american: over } } : {}), ...(under ? { under: { american: under } } : {}) });

describe('ESPN prop types (Round 04 A1)', () => {
  it('reads 8 / 9 / 10 / 11 / 15 / 16 + 32 / 33; not 17 / 19 / 21 / 29 / milestones', () => {
    expect(PROP_TYPES).toMatchObject({ '8': 'pass_yd', '9': 'pass_cmp', '10': 'pass_td', '11': 'rush_att', '15': 'pass_int', '16': 'pass_att', '31': 'anytime_td', '32': 'td_2plus', '33': 'td_3plus' });
    for (const t of ['17', '19', '21', '29', '194', '207']) expect(PROP_TYPES[t]).toBeUndefined();
  });
  it('backtests + the leans lab keep the original five types', () => {
    expect(BACKTEST_PROP_TYPES).toEqual({ '12': 'rush_yd', '13': 'rec_yd', '14': 'rec', '20': 'rush_rec_yd', '31': 'anytime_td' });
  });
  it('parses every new line type (2026 unpriced shape)', () => {
    const items: EspnPropBet[] = (
      [
        ['8', 245.5],
        ['9', 21.5],
        ['10', 1.5],
        ['11', 14.5],
        ['15', 0.5],
        ['16', 33.5],
      ] as const
    ).map(([id, t]) => ({ athlete: ath('7'), type: { id }, open: side(t), current: side(t) }));
    expect(parseBookLines(items).map((l) => [l.stat, l.open?.target])).toEqual([
      ['pass_yd', 245.5],
      ['pass_cmp', 21.5],
      ['pass_td', 1.5],
      ['rush_att', 14.5],
      ['pass_int', 0.5],
      ['pass_att', 33.5],
    ]);
  });
  it('one-way 31 / 32 / 33 with EMPTY bodies (2026 feed) get their fixed target; a priced yes is kept', () => {
    const items: EspnPropBet[] = [
      { athlete: ath('9'), type: { id: '31' }, open: {}, current: {} },
      { athlete: ath('9'), type: { id: '32' }, open: {}, current: {} },
      { athlete: ath('9'), type: { id: '33' } },
      { athlete: ath('8'), type: { id: '31' }, open: { over: { american: '+150' } }, current: { over: { american: '+130' } } },
    ];
    const out = parseBookLines(items);
    expect(out.find((l) => l.espnId === '9' && l.stat === 'anytime_td')?.open).toEqual({ target: 0.5, over: null, under: null });
    expect(out.find((l) => l.stat === 'td_2plus')?.open?.target).toBe(1.5);
    expect(out.find((l) => l.espnId === '8')?.current).toEqual({ target: 0.5, over: 130, under: null });
  });
  it('carries are RBs only, passing QBs only; 2+ / 3+ TDs never become props', () => {
    expect(statFitsPosition('rush_att', 'RB')).toBe(true);
    expect(statFitsPosition('rush_att', 'QB')).toBe(false);
    expect(statFitsPosition('pass_yd', 'QB')).toBe(true);
    expect(statFitsPosition('pass_int', 'WR')).toBe(false);
    expect(statFitsPosition('rec', 'TE')).toBe(true);
    const l = (stat: PropStat): GamePropLine => ({ playerId: BIJAN.id, stat, open: { target: 10.5, over: null, under: null }, current: null, updatedAt: null });
    const props = buildGameProps(matchup('ATL', 'LV'), [l('rush_att'), l('pass_yd'), l('td_2plus'), l('td_3plus')], synthBundle());
    expect(props.map((p) => p.stat)).toEqual(['rush_att']);
  });
  it('labels + short words for every stat', () => {
    for (const s of ALL_STATS) {
      expect(PROP_STAT_LABEL[s]).toBeTruthy();
      expect(PROP_STAT_SHORT[s]).toBeTruthy();
      expect(PROP_STAT_TINY[s]).toBeTruthy();
    }
    expect(PROP_STAT_LABEL.rush_att).toBe('Rush attempts');
    expect(PROP_STAT_SHORT.pass_int).toBe('INTs');
  });
});

// ── QB stats copy (A2) ──────────────────────────────────────────────────

describe('QB passing stats per game (Sleeper keys, A2)', () => {
  const line = (position: PlayerGameLine['position'], stats: Record<string, number>): PlayerGameLine => ({ playerId: '421', position, team: 'LAR', opponent: 'SF', week: 13, stats: { gp: 1, ...stats } });
  it('copies pass_yd / pass_att / pass_cmp / pass_td / pass_int / pass_sack / pass_rz_att / fum_lost for QBs', () => {
    const g = toPlayerGame(line('QB', { pass_yd: 126, pass_att: 22, pass_cmp: 14, pass_td: 1, pass_sack: 3, pass_rz_att: 2, rush_yd: 4 }));
    expect(g).toMatchObject({ passYd: 126, passAtt: 22, passCmp: 14, passTd: 1, passInt: 0, sacks: 3, rzPass: 2, fumLost: 0, rush_yd: 4 });
  });
  it('other positions carry none (rows stay small)', () => {
    expect(toPlayerGame(line('WR', { pass_att: 1, rec: 5 })).passAtt).toBeUndefined();
  });
  it('statValue reads them (absent = 0); TD markets count rush + rec TDs', () => {
    const g: PlayerGame = { week: 1, opp: 'SF', rush_yd: 0, rec: 0, rec_yd: 0, rush_td: 1, rec_td: 1, att: 9, passYd: 250, passAtt: 30, passCmp: 20, passTd: 2, passInt: 1 };
    expect([statValue(g, 'pass_yd'), statValue(g, 'pass_att'), statValue(g, 'pass_cmp'), statValue(g, 'pass_td'), statValue(g, 'pass_int'), statValue(g, 'rush_att')]).toEqual([250, 30, 20, 2, 1, 9]);
    expect([statValue(g, 'anytime_td'), statValue(g, 'td_2plus'), statValue(g, 'td_3plus')]).toEqual([2, 2, 2]);
    expect(statValue({ week: 1, opp: 'SF', rush_yd: 0, rec: 0, rec_yd: 0, rush_td: 0, rec_td: 0 }, 'pass_yd')).toBe(0);
  });
});

// ── lean mode + registry ────────────────────────────────────────────────

const corum = (over: Partial<SavedProp> = {}): SavedProp => ({
  id: 'corum-rec', gameId: '2026-w14-LAR-SF', week: 14, playerId: '11586', playerName: 'Blake Corum', position: 'RB', team: 'LAR', opp: 'SF',
  home: false, stat: 'rec', side: 'under', line: 2.5, createdAt: '', ...over,
});

describe('lean mode ("Data only") + the registry', () => {
  it('data mode: TDs, RB carries, every QB passing prop; lean mode: the rest', () => {
    for (const s of ['anytime_td', 'td_2plus', 'td_3plus', 'rush_att', 'pass_yd', 'pass_cmp', 'pass_td', 'pass_int', 'pass_att'] as const) expect(leanModeOf(s, 'QB')).toBe('data');
    for (const s of ['rec', 'rec_yd', 'rush_yd', 'rush_rec_yd'] as const) expect(leanModeOf(s, 'RB')).toBe('lean');
  });
  it('every config’s lean mode matches the live gate; no duplicate markets', () => {
    for (const c of ALL_CONFIGS) expect(c.leanMode).toBe(leanModeOf(c.stat, c.position));
    const keys = ALL_CONFIGS.map((c) => `${c.stat}:${c.position}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('dataOnly: a v1 lean becomes "none" (history kept); none / not enough stay', () => {
    const e = evaluateProp(corum(), B);
    expect(e.lean?.verdict).toBe('under');
    const d = dataOnly(e);
    expect(d.lean?.verdict).toBe('none');
    expect(d.lean?.hits).toBe(e.lean?.hits);
    expect(d.lean?.short).toBe('Data only');
    const none = evaluateProp(corum({ line: 1.5 }), B);
    expect(dataOnly(none)).toBe(none);
  });
  it('evaluateAutoProp: a data-mode market never leans (Corum TDs), a lean market still does', () => {
    expect(evaluateAutoProp(corum({ stat: 'anytime_td', side: 'over', line: 0.5 }), B).lean?.verdict).not.toMatch(/over|under/);
    expect(evaluateAutoProp(corum({ side: 'over' }), B).lean?.verdict).toBe('under');
  });
});

// ── core helpers ────────────────────────────────────────────────────────

describe('rank words (core)', () => {
  it('defense / passRate / most', () => {
    expect(rankWords(31, 32)).toBe('2nd-most');
    expect(rankWords(1, 32, 'passRate')).toBe('most');
    expect(rankWords(1, 32, 'most')).toBe('most');
    expect(rankWords(32, 32, 'most')).toBe('fewest');
    expect(rankWords(30, 32, 'most')).toBe('3rd-fewest');
  });
  it('ties read "tied …" (B-te request 1)', () => {
    expect(rankWords(1, 32, 'defense', true)).toBe('tied fewest');
    expect(rankWords(28, 32, 'defense', true)).toBe('tied 5th-most');
    expect(rankWords(5, 32, 'defense', false)).toBe('5th-fewest');
  });
});

describe('signed numbers (B-wr helpers, promoted to core)', () => {
  it('a real minus on negatives; a rounded -0 reads 0', () => {
    expect(signed1(-0.31)).toBe('−0.3');
    expect(signed1(-0.04)).toBe('0.0');
    expect(signed1(2.25)).toBe('2.3');
    expect(signedPct(-0.034)).toBe('−3%');
    expect(signedPct(-0.004)).toBe('0%');
    expect(minus('-12')).toBe('−12');
  });
});

describe('direction rules', () => {
  const sig = { l4Hits: -0.5, oppAllow: 0 };
  it('signal: the sign of the signal x', () => {
    expect(directionOf({ by: 'signal', signal: 'l4Hits' }, { label: '' }, 2.5, sig)).toBe('down');
    expect(directionOf({ by: 'signal', signal: 'oppAllow' }, { label: '' }, 2.5, sig)).toBeNull();
    expect(directionOf({ by: 'signal', signal: 'usageTrend' }, { label: '' }, 2.5, sig)).toBeNull();
  });
  it('line: his number vs the prop line (equal = no way)', () => {
    expect(directionOf({ by: 'line' }, { label: '', at: 3 }, 2.5, {})).toBe('up');
    expect(directionOf({ by: 'line' }, { label: '', at: 2 }, 2.5, {})).toBe('down');
    expect(directionOf({ by: 'line' }, { label: '', at: 2.5 }, 2.5, {})).toBeNull();
    expect(directionOf({ by: 'line' }, { label: '' }, 2.5, {})).toBeNull();
  });
  it('trend: season → recent', () => {
    expect(directionOf({ by: 'trend' }, { label: '', from: 0.4, to: 0.68 }, 0, {})).toBe('up');
    expect(directionOf({ by: 'trend' }, { label: '', from: 0.4, to: 0.3 }, 0, {})).toBe('down');
    expect(directionOf({ by: 'trend' }, { label: '', from: 0.4, to: null }, 0, {})).toBeNull();
  });
  it('rank half: #1 = allows the least → down; the "most" half → up; the exact middle → none', () => {
    expect(directionOf({ by: 'rank' }, { label: '', rank: { rank: 31, n: 32 } }, 0, {})).toBe('up');
    expect(directionOf({ by: 'rank' }, { label: '', rank: { rank: 2, n: 32 } }, 0, {})).toBe('down');
    expect(directionOf({ by: 'rank' }, { label: '', rank: { rank: 16, n: 31 } }, 0, {})).toBeNull();
  });
  it('sign + invert', () => {
    expect(directionOf({ by: 'sign' }, { label: '', x: 0.2 }, 0, {})).toBe('up');
    expect(directionOf({ by: 'sign', invert: true }, { label: '', x: 0.2 }, 0, {})).toBe('down');
    expect(directionOf({ by: 'line', invert: true }, { label: '', at: 1 }, 2.5, {})).toBe('up');
    expect(directionOf(undefined, { label: '', x: 1 }, 0, {})).toBeNull();
  });
});

describe('row states', () => {
  it('lean: agrees / watch; no lean: up / down; facts + no way + not loaded: plain', () => {
    expect(stateOf('claim', 'down', 'under')).toBe('agrees');
    expect(stateOf('claim', 'up', 'under')).toBe('watch');
    expect(stateOf('claim', 'up', null)).toBe('up');
    expect(stateOf('claim', 'down', null)).toBe('down');
    expect(stateOf('fact', 'up', null)).toBe('fact');
    expect(stateOf('claim', null, 'over')).toBe('fact');
    expect(stateOf('claim', 'up', null, false)).toBe('fact');
  });
});

describe('tally', () => {
  it('one vote per idea (the first row with a way), facts never count', () => {
    const t = tallyOf([
      { kind: 'claim', idea: 'form', dir: 'up' },
      { kind: 'claim', idea: 'form', dir: 'down' }, // duplicate idea → ignored
      { kind: 'claim', idea: 'matchup', dir: null }, // no way yet …
      { kind: 'claim', idea: 'matchup', dir: 'down' }, // … so this row votes for the idea
      { kind: 'fact', idea: 'share', dir: 'up' }, // facts never count
      { kind: 'claim', idea: 'snaps', dir: 'up' },
    ]);
    expect([t.up, t.down]).toEqual([2, 1]);
    // Round 07 A7: counts, not % ("5 of 6 / 83%" read like a win chance).
    expect([t.upText, t.downText, t.text]).toEqual(['▲ 2 point over', '1 point under ▼', '3 checks · not tested']);
  });
  it('TD / INT words name ▲; never "leans"', () => {
    const td = tallyOf([{ kind: 'claim', idea: 'a', dir: 'up' }], DIR_WORDS.td);
    expect([td.upText, td.downText, td.text]).toEqual(['▲ 1 point toward scoring', '0 point against ▼', '1 check · not tested']);
    expect(tallyOf([{ kind: 'claim', idea: 'a', dir: 'down' }], DIR_WORDS.int).upText).toBe('▲ 0 point toward an INT');
    expect(tallyOf([], DIR_WORDS.int).text).toBe('No checks point either way · not tested');
    expect(tallyOf([{ kind: 'claim', idea: 'a', dir: 'up' }]).text).not.toMatch(/lean/i);
  });
  it('mixed rows take their idea’s turn but never vote (A6)', () => {
    const t = tallyOf([
      { kind: 'claim', idea: 'typical', dir: 'mixed' },
      { kind: 'claim', idea: 'typical', dir: 'up' }, // same idea: the mixed row already took its turn
      { kind: 'claim', idea: 'snaps', dir: 'down' },
    ]);
    expect([t.up, t.down, t.total]).toEqual([0, 1, 1]);
  });
  it('bar width + counts: rounded, ties and zero worded', () => {
    const t = tallyOf([
      { kind: 'claim', idea: 'a', dir: 'up' },
      { kind: 'claim', idea: 'b', dir: 'down' },
      { kind: 'claim', idea: 'c', dir: 'down' },
    ]);
    expect([t.total, t.upPct]).toEqual([3, 33]);
    expect([t.upText, t.downText, t.text]).toEqual(['▲ 1 point over', '2 point under ▼', '3 checks · not tested']);
    const tie = tallyOf([{ kind: 'claim', idea: 'a', dir: 'up' }, { kind: 'claim', idea: 'b', dir: 'down' }], DIR_WORDS.td);
    expect(tie.upPct).toBe(50);
    expect(tie.text).toBe('2 checks · not tested');
    expect(tallyOf([]).upPct).toBe(0);
  });
});

describe('O/U text', () => {
  it('lean → arrow + line; none → "O/U X"; TD → "O/U 0.5"', () => {
    expect(lineText('under', 'rec', 2.5)).toEqual({ arrow: 'under', text: '2.5' });
    expect(lineText(null, 'rush_att', 14.5)).toEqual({ arrow: null, text: 'O/U 14.5' });
    expect(lineText(null, 'anytime_td', 0)).toEqual({ arrow: null, text: 'O/U 0.5' });
    expect(lineText(null, 'pass_int', 0.5)).toEqual({ arrow: null, text: 'O/U 0.5' });
  });
});

describe('game-log bars', () => {
  const hits = propHits(
    [1, 2, 3, 4, 5, 6, 7].map((w) => ({ week: w, opp: 'SF', rush_yd: 0, rec: [0, 1, 3, 2, 5, 0, 4][w - 1], rec_yd: 0, rush_td: 0, rec_td: 0 })),
    'rec',
    2.5,
  );
  it('last 6 games; green = the lean’s side', () => {
    const under = gameLogBars(hits, 2.5, 'under');
    expect(under.bars.map((b) => [b.week, b.hit])).toEqual([[2, true], [3, false], [4, true], [5, false], [6, true], [7, false]]);
    expect(under.line).toBe(2.5);
    expect(under.max).toBe(5);
  });
  it('no lean: green = went over; scale floor = line × 1.6', () => {
    expect(gameLogBars(hits, 2.5, null).bars.map((b) => b.hit)).toEqual([false, true, false, true, false, true]);
    expect(gameLogBars(hits.map((h) => ({ ...h, value: 0, over: false })), 2.5, null).max).toBe(4);
  });
  it('TD count bars vs 0.5', () => {
    const td = propHits([{ week: 1, opp: 'SF', rush_yd: 0, rec: 0, rec_yd: 0, rush_td: 1, rec_td: 1 }], 'anytime_td', 0);
    expect(effectiveLine('anytime_td', 0)).toBe(0.5);
    expect(gameLogBars(td, 0.5, null)).toEqual({ bars: [{ week: 1, value: 2, hit: true }], line: 0.5, max: 2 });
  });
});

describe('season-average line (card line 1)', () => {
  it('Round 07 A2: "typical game: median · last-4 avg"; the median alone under 4 games; null with none', () => {
    const e = evaluateProp(corum(), B);
    const c = propChecks(e, B, null);
    expect(c?.preview[0].label).toBe('Blake’s typical game: **1.5** rec · **1.8** avg, last 4');
    const f = { first: 'Blake', stat: 'rec', games: B.players.find((p) => p.id === '11586')?.games.slice(0, 3) ?? [] } as unknown as PropFacts;
    expect(avgLine(f, 'rec')?.label).toMatch(/^Blake’s typical game: \*\*[\d.]+\*\* rec$/);
    expect(avgLine({ ...f, games: [] } as unknown as PropFacts, 'rec')).toBeNull();
  });
});

describe('Market card numbers', () => {
  const hits = [3, 2, 0, 1, 2, 4, 1, 2].map((value, i) => ({ week: i + 1, value, over: value > 2.5 }));
  it('priced: book % of the shown side, his rate, line move, ladder ± one step', () => {
    const m = marketCard({ stat: 'rec', open: { target: 2.5, over: 110, under: -135 }, current: { target: 3.5, over: -120, under: 100 }, started: false, side: 'under', hits, line: 2.5 });
    expect(m.book).toBeCloseTo(0.5, 5); // under +100
    expect(m.rate).toEqual({ hits: 6, games: 8, share: 0.75 });
    expect(m.move).toBe('2.5 → 3.5');
    expect(m.ladder).toEqual([
      { line: 1.5, hits: 3, games: 8, on: false },
      { line: 2.5, hits: 6, games: 8, on: true },
      { line: 3.5, hits: 7, games: 8, on: false },
    ]);
    expect(m.twoPlus).toBeNull();
  });
  it('unpriced (2026 feed): no book %, the rest stays', () => {
    const m = marketCard({ stat: 'rec', open: { target: 2.5, over: null, under: null }, current: { target: 2.5, over: null, under: null }, started: false, side: 'over', hits, line: 2.5 });
    expect(m.book).toBeNull();
    expect(m.move).toBe('2.5 → 2.5');
    expect(m.rate?.hits).toBe(2);
  });
  it('after kickoff: the opener only (current is never read)', () => {
    const m = marketCard({ stat: 'rec', open: { target: 2.5, over: 110, under: -135 }, current: { target: 6.5, over: 500, under: -900 }, started: true, side: 'under', hits, line: 2.5 });
    expect(m.book).toBeCloseTo(135 / 235, 5);
    expect(m.move).toBe('opened 2.5');
  });
  it('one-way TD: yes price move, no ladder, 2+ TDs book %', () => {
    const m = marketCard({
      stat: 'anytime_td',
      open: { target: 0.5, over: 150, under: null },
      current: { target: 0.5, over: 130, under: null },
      started: false,
      side: 'over',
      hits: [{ week: 1, value: 1, over: true }, { week: 2, value: 0, over: false }],
      line: 0.5,
      twoPlus: { open: { target: 1.5, over: 600, under: null }, current: null },
    });
    expect(m.book).toBeCloseTo(100 / 230, 5);
    expect(m.move).toBe('+150 → +130');
    expect(m.ladder).toBeNull();
    expect(m.twoPlus).toBeCloseTo(100 / 700, 5);
    expect(m.rate).toEqual({ hits: 1, games: 2, share: 0.5 });
  });
  it('marketFor: finds his line (+ 2+ TDs for anytime TD); not in the feed → null', () => {
    const c = propChecks(evaluateProp(corum(), B), B, null);
    if (!c) throw new Error('no checks');
    const lines = [{ playerId: '11586', stat: 'rec' as const, open: { target: 2.5, over: 110, under: -135 }, current: null }];
    expect(marketFor(c, '11586', lines, false)?.book).toBeCloseTo(135 / 235, 5);
    expect(marketFor(c, '11586', [], false)).toBeNull();
    expect(marketFor(c, 'nobody', lines, false)).toBeNull();
  });
  it('yes rate words', () => {
    expect(yesRate('td', [{ week: 1, value: 1, over: true }, { week: 2, value: 0, over: false }], 0.5)).toBe('Scored in 50%');
    expect(yesRate('int', [], 0.5)).toBe('Threw an INT in —');
  });
});

// ── tables: new fields, wire copy, no look-ahead ────────────────────────

const L = (playerId: string, position: PlayerGameLine['position'], team: string, opponent: string, week: number, stats: Record<string, number>): PlayerGameLine => ({
  playerId,
  position,
  team,
  opponent,
  week,
  stats: { gp: 1, ...stats },
});

/** 3 teams round-robin, weeks 1–6: QB / RB / WR / TE per team; week 5–6 numbers are huge (the future). */
function season(): PlayerGameLine[] {
  const pairs: Record<number, Array<[string, string]>> = { 1: [['A', 'B']], 2: [['A', 'C']], 3: [['B', 'C']], 4: [['A', 'B']], 5: [['A', 'C']], 6: [['B', 'C']] };
  const out: PlayerGameLine[] = [];
  for (const [w, games] of Object.entries(pairs)) {
    const week = Number(w);
    const big = week >= 5 ? 100 : 1;
    for (const [x, y] of games) {
      for (const [team, opp] of [[x, y], [y, x]]) {
        const n = team.charCodeAt(0) - 64; // A 1, B 2, C 3
        out.push(L(`${team}qb`, 'QB', team, opp, week, { pass_yd: 200 * big + n, pass_att: 30 + n, pass_cmp: 20 + n, pass_td: n, pass_int: week % 2, pass_sack: 2, rush_yd: 10 }));
        out.push(L(`${team}rb`, 'RB', team, opp, week, { rush_att: 15, rush_yd: 70 * big, rush_td: week % 2 ? 1 : 0, rec: 3, rec_tgt: 4, rec_yd: 20 }));
        out.push(L(`${team}wr`, 'WR', team, opp, week, { rec: 5 * big, rec_tgt: 8, rec_yd: 60, rec_td: n === 1 ? 1 : 0, rec_rz_tgt: 1 }));
        out.push(L(`${team}te`, 'TE', team, opp, week, { rec: 4, rec_tgt: 5, rec_yd: 40, rec_rz_tgt: 1 }));
      }
    }
  }
  return out;
}

const factsAt = (tables: PropTables, week: number, opp: string, bundle: Partial<LeansBundle> = {}) =>
  ({ tables, week, opp, team: 'A', line: 0.5, bundle: { defenseLog: [], ...bundle } }) as unknown as PropFacts;

describe('tables: Round 04 fields (A3)', () => {
  const t = buildPropTables(season(), 7);
  it('allowWeeks: TDs by position + passing allowed to QBs (QB rows only)', () => {
    const b1 = t.allowWeeks.B?.QB?.[0];
    expect(b1).toMatchObject({ week: 1, team: 'A', passYd: 201, passAtt: 31, passCmp: 21, passTd: 1, passInt: 1 });
    expect(t.allowWeeks.B?.RB?.[0]).toMatchObject({ rushTd: 1, recTd: 0 });
    expect(t.allowWeeks.B?.WR?.[0]).toMatchObject({ recTd: 1 });
    expect(t.allowWeeks.B?.WR?.[0].passYd).toBeUndefined();
  });
  it('teamWeek: passing, sacks, TDs', () => {
    expect(t.teamWeek.A?.[1]).toMatchObject({ passYd: 201, passCmp: 21, passTd: 1, passInt: 1, sacks: 2, rushTd: 1, recTd: 1 });
  });
  it('wire copy: drops zeros, hydrate puts the required ones back (round trip)', () => {
    const wire = compactTables(t);
    expect(JSON.stringify(wire).length).toBeLessThan(JSON.stringify(t).length);
    const back = hydrateTables(JSON.parse(JSON.stringify(wire)) as PropTables);
    expect(back.allowWeeks.B?.QB?.[0]).toMatchObject({ rec: 0, tgt: 0, passYd: 201 });
    // Nothing lost: only zeros were dropped (optional counters stay absent = 0).
    expect(JSON.parse(JSON.stringify(compactTables(back)))).toEqual(JSON.parse(JSON.stringify(wire)));
    expect(back.allowWeeks.B?.RB?.map((w) => [w.week, w.rushTd ?? 0, w.rec])).toEqual(t.allowWeeks.B?.RB?.map((w) => [w.week, w.rushTd ?? 0, w.rec]));
  });
  it('wire copy: teams outside `keep` → thin WR1–3 / TE1 role cells, no Round 04 team counters', () => {
    const wire = compactTables(t, new Set(['A']));
    for (const cells of Object.values(wire.roleLog.B ?? {})) for (const c of cells ?? []) expect(c.playerId).toBeUndefined();
    expect(Object.keys(wire.roleLog.B ?? {}).every((r) => ['WR1', 'WR2', 'WR3', 'TE1'].includes(r))).toBe(true);
    expect(wire.teamWeek.B?.[1].passYd).toBeUndefined();
    expect(wire.teamWeek.A?.[1].passYd).toBe(201);
  });
});

describe('new defense numbers: no look-ahead (week 5 prop vs weeks 1–4 only)', () => {
  const full = buildPropTables(season(), 7);
  // The same season with nothing after week 4 (what the prop could have known).
  const cut = buildPropTables(
    season().filter((l) => l.week < 5),
    7,
  );
  const at = (t: PropTables) => factsAt(t, 5, 'B');
  it('defense weeks stop before the prop week', () => {
    expect(defenseWeeksOf(at(full), 'B', ['QB', 'RB']).map((w) => w.week)).toEqual([1, 3, 4]);
  });
  it('QB passing allowed, derived "vs passers", TDs allowed + league average: same with or without the future weeks', () => {
    const queries = [QB_ALLOWED.passYds, QB_ALLOWED.attempts, QB_ALLOWED.ints, QB_ALLOWED.ydsPerAtt, DERIVED.completions, DERIVED.passYds, DERIVED.attempts, DERIVED.rzThrows, DERIVED.catchRate, tdsAllowed('RB'), tdsAllowed('WR', 2)];
    for (const q of queries) {
      expect(defFact(at(full), q)).toEqual(defFact(at(cut), q));
      expect(leagueAvg(at(full), q)).toEqual(leagueAvg(at(cut), q));
      expect(defFact(at(full), q)).not.toBeNull();
    }
    // The future is huge (×100): had it leaked, these would be ~20 000, not ~200.
    expect(defFact(at(full), QB_ALLOWED.passYds)?.perGame).toBeLessThan(300);
  });
  it('values: B faced A (wk 1, 4) and C (wk 3)', () => {
    const d = defFact(at(full), QB_ALLOWED.passYds);
    expect(d?.perGame).toBeCloseTo((201 + 203 + 201) / 3, 5);
    expect(d?.n).toBe(3);
    expect(defFact(at(full), DERIVED.completions)?.perGame).toBeCloseTo(12, 5); // 5 WR + 4 TE + 3 RB catches a game
    expect(defFact(at(full), tdsAllowed('RB'))?.perGame).toBeCloseTo(2 / 3, 5); // RB TD in odd weeks 1, 3
    expect(allowed(undefined, 'rec')).toBe(0);
  });
  it('ties: DefFact.tied → "tied fewest" in defText / defRank (every defense allows 70 RB rush yds a game before wk 5)', () => {
    const q = { positions: 'RB' as const, num: (r: Partial<Record<'RB', AllowWeek>>) => allowed(r.RB, 'rushYd') };
    const d = defFact(at(full), q);
    expect(d).toMatchObject({ perGame: 70, rank: 1, n: 3, tied: true });
    expect(defText(d!)).toBe('70.0 · tied fewest');
    expect(defRank(d!)).toBe('tied fewest');
    const solo = defFact(at(full), QB_ALLOWED.passYds);
    expect(solo?.tied).toBe(false);
  });
  it('box-score helpers (B-qb, promoted): logFact / logLeague / logWeek / tripsOf — games before the week, ranked, no look-ahead', () => {
    const g = (team: string, week: number, passYds: number, int: number, rz: number) => ({ team, week, pass_yds: passYds, rush_yds: 0, pass_td: 1, rush_td: 0, int, sacks: 0, points: 0, red_zone_att: rz, drives: 10 });
    const defenseLog = [g('B', 1, 200, 1, 3), g('B', 3, 220, 0, 2), g('B', 5, 9999, 9, 9), g('A', 1, 250, 2, 4), g('A', 2, 260, 0, 1), g('C', 2, 150, 1, 2), g('C', 3, 170, 1, 5)];
    const teamLog = [{ team: 'A', week: 1, opp: 'B', points: 20, pointsAllowed: 17 }];
    const f = factsAt(full, 5, 'B', { defenseLog, teamLog } as unknown as Partial<LeansBundle>);
    expect(logFact(f, 'pass_yds')).toEqual({ perGame: 210, rank: 2, n: 3, games: 2, tied: false });
    expect(logFact(f, 'int', 1)).toBeNull(); // last 1 < the 2-game minimum
    expect(logFact(f, 'int')).toEqual({ perGame: 0.5, rank: 1, n: 3, games: 2, tied: false });
    expect(logLeague(f, 'pass_yds')).toBeCloseTo((210 + 255 + 160) / 3, 5);
    expect(logWeek(f, 'B', 3)?.pass_yds).toBe(220);
    // A's red-zone trips in week 1 = the trips B allowed that week.
    expect(tripsOf(f, 1, 'A')).toBe(3);
    expect(tripsOf(f, 2, 'A')).toBeNull();
  });
  it('red-zone TD % allowed: games before the week, unknown (old cache) games left out', () => {
    const g = (team: string, week: number, td: number | undefined, att: number) => ({ team, week, pass_yds: 0, rush_yds: 0, pass_td: 0, rush_td: 0, int: 0, sacks: 0, points: 0, red_zone_att: att, drives: 10, ...(td === undefined ? {} : { red_zone_td: td }) });
    const defenseLog = [g('B', 1, 1, 2), g('B', 3, 2, 2), g('B', 4, undefined, 5), g('B', 5, 0, 9), g('A', 1, 0, 2), g('C', 2, 2, 2)];
    const r = redZoneTdPct(factsAt(full, 5, 'B', { defenseLog }));
    expect(r).toEqual({ rate: 0.75, rank: 2, n: 3, trips: 4 });
  });
  it('top of roles: newest first, last N, sure only when no one else could have had more', () => {
    const tables = {
      allowWeeks: { B: { TE: [1, 2, 3].map((w): AllowWeek => ({ week: w, team: 'X', rec: 6, tgt: 8, recYd: 0, rushAtt: 0, rushYd: 0, air: 0, rzTgt: 0, rzAtt: 0, yac: 0 })) } },
      roleLog: { B: { TE1: [{ week: 3, team: 'X', playerId: 't', rec: 4, recYd: 0, rushYd: 0 }] } },
      names: { t: 'Tee End' },
    } as unknown as PropTables;
    const top = topOfRoles({ tables, opp: 'B', week: 4, line: 3.5 }, ['TE1'], 'TE', (c) => c.rec, (c) => c.rec, (w) => w.rec, 2);
    expect(top.map((w) => [w.week, w.top?.value ?? null, w.top?.sure ?? null, w.top?.over ?? null])).toEqual([
      [3, 4, true, true],
      [2, null, null, null],
    ]);
  });
});

// ── a data-only yes / no config (the shape Part B's TD configs take) ────

describe('buildChecks: a "Data only" TD config', () => {
  const TD: MarketConfig = {
    stat: 'anytime_td',
    position: 'RB',
    title: 'RB anytime TD checks',
    leanMode: 'data',
    yes: { word: 'td' },
    preview: [{ key: 'scored', kind: 'claim', dir: { by: 'sign' }, build: (f) => countLine(f, 'Scored in') }],
    groups: [
      {
        title: 'Him',
        rows: [
          { key: 'scored', kind: 'claim', idea: 'scoring', dir: { by: 'sign' }, build: (f) => countLine(f, 'Scored in') },
          { key: 'scored2', kind: 'claim', idea: 'scoring', dir: { by: 'sign', invert: true }, build: (f) => countLine(f, 'Scored in') },
          { key: 'games', kind: 'fact', build: (f) => ({ label: 'Games', value: String(f.games.length) }) },
        ],
      },
    ],
    more: [],
    charts: [],
    weeks: { his: [{ label: 'Car', cell: ({ g }) => String(g.att ?? 0) }], def: null },
    info: () => ({}),
    dataNote: 'One-way price: no over / under.',
  };
  const e = evaluateAutoProp(corum({ stat: 'anytime_td', side: 'over', line: 0.5 }), B);
  const c = buildChecks(TD, e, B, null);
  it('defense week table: extra allowed columns + a whoLabel read from the facts (B-rb / B-te / B-wr requests)', () => {
    const withDef: MarketConfig = {
      ...TD,
      weeks: {
        his: TD.weeks.his,
        def: {
          allowedLabel: 'RB car',
          allowed: (x) => String(allowed(x.rows.RB, 'rushAtt')),
          extra: [{ label: 'RB yds', cell: (x) => String(allowed(x.rows.RB, 'rushYd')) }, { label: 'RB TDs', cell: (x) => String(allowed(x.rows.RB, 'rushTd')) }],
          whoLabel: (f) => `${f.opp} lead back`,
          who: () => ({ text: '—' }),
        },
      },
    };
    const d = buildChecks(withDef, e, B, null)?.def;
    expect(d?.cols).toEqual(['W', 'Faced', 'RB car', 'RB yds', 'RB TDs', 'SF lead back']);
    expect(d?.rows).toHaveLength(6);
    for (const r of d?.rows ?? []) expect(r.extra).toHaveLength(2);
    // A config with no extra columns still gets an empty list (one row shape for ChecksWeeks).
    const plain = buildChecks({ ...withDef, weeks: { his: [], def: { ...withDef.weeks.def!, extra: undefined, whoLabel: 'Lead back' } } }, e, B, null)?.def;
    expect(plain?.cols).toEqual(['W', 'Faced', 'RB car', 'Lead back']);
    expect(plain?.rows[0]?.extra).toEqual([]);
  });
  it('game-script rows (B-qb, promoted): getting points = up; card line names the read', () => {
    const odds = { spread: 'SF -1.5', overUnder: 49.5, spreadLine: { team: 'SF', line: -1.5 }, moneyline: null };
    const withScript: MarketConfig = { ...TD, preview: [scriptLine({ fav: 'runs late', dog: 'throws late' })], groups: [{ title: 'Matchup', rows: [scriptRow({ fav: 'leads', dog: 'trails' })] }] };
    const s = buildChecks(withScript, e, B, odds);
    expect(s?.preview[0]).toMatchObject({ label: 'LAR +1.5, expected **24.0** pts → throws late', state: 'up' });
    expect(s?.groups[0]?.rows[0]).toMatchObject({ label: 'Game script: LAR +1.5', value: 'trails', state: 'up' });
  });
  it('"Data only" top with the scored rate, the season % as the line (never "O/U 0.5"), TD words, count bars vs 0.5', () => {
    expect(c?.mode).toBe('data');
    expect(c?.top).toEqual({ kind: 'data', yes: { rate: expect.stringMatching(/^Scored in \d+%$/) } });
    expect(c?.lineText).toEqual({ arrow: null, text: expect.stringMatching(/^\d+%$/) });
    expect(c?.lineText.text).toBe(c?.top.kind === 'data' ? c.top.yes?.rate.replace('Scored in ', '') : '');
    expect(c?.dirWords).toBe(DIR_WORDS.td);
    expect(c?.bars.line).toBe(0.5);
    expect(c?.leanSide).toBeNull();
    expect(c?.def).toBeNull();
    expect(c?.his.cols).toEqual(['W', 'Opp', 'TD', 'Car']);
  });
  it('TD: no tally (A4: the season % stands in); facts plain; never a lean', () => {
    const states = c?.groups[0].rows.map((r) => r.state);
    expect(states?.[2]).toBe('fact');
    expect(c?.tally).toBeNull();
    expect(c?.scoring).toBeGreaterThan(0);
    expect(c?.split).toBeNull();
  });
  it('renders on a card: "Data only" chip, Book %, the season % once (as the line), no tally, count bars', () => {
    const html = render(createElement(PropCard, { e, why: [], checks: c, book: 0.42 }));
    expect(html).toContain('data-data-only');
    expect(html).toContain('Data only');
    expect(html).toMatch(/Book <b[^>]*>42%<\/b>/);
    expect(html).not.toMatch(/Scored in \d+%/);
    expect(html).not.toContain('data-tally');
    expect(html).toMatch(/data-line-text[^>]*>\d+%</);
    expect(html).not.toContain('O/U 0.5');
    expect(html).toContain('data-log-bars');
    const unpriced = render(createElement(PropCard, { e, why: [], checks: c, book: null }));
    expect(unpriced).not.toContain('Book <b');
  });
});
