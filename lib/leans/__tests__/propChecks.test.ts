/**
 * Prop checks (Round 03, moved into the Round 04 registry) — rank words, row states, preview lines,
 * split counts, the top-RB pick, the pregame line, and the real Corum W14 fixture (pare.gg bundle
 * fetched 2026-12-13, trimmed: fixtures/corum-w14.json) against the round-4 spec's grouping +
 * 3 agree / 5 watch / 2 fact split — same rows, now in the Round 04 look (4 preview lines, charts,
 * config week columns, ▲ / ▼ + tally with no lean).
 */
import { describe, expect, it } from 'vitest';
import { evaluateProp } from '../evaluate';
import type { GameMarket } from '../market';
import { propMatchupData } from '../matchupData';
import { hasChecks, hasOwnConfig, openingOdds, pregameOdds, propChecks, rankWords, rowState, splitCounts, topRbWeeks } from '../propChecks';
import { allowWeeksFor, type AllowWeek, type PropTables } from '../tables';
import type { LeansBundle, SavedProp } from '../types';
import fixture from './fixtures/corum-w14.json';
import { matchup } from './renderFixtures';

const CORUM_BUNDLE = fixture as unknown as LeansBundle;

const corumProp = (over: Partial<SavedProp> = {}): SavedProp => ({
  id: 'corum-rec', gameId: '2026-w14-LAR-SF', week: 14, playerId: '11586', playerName: 'Blake Corum', position: 'RB', team: 'LAR', opp: 'SF',
  home: false, stat: 'rec', side: 'under', line: 2.5, createdAt: '2026-12-13T00:00:00.000Z', ...over,
});

/** The W14 market: SF opened +1.5 (LAR −1.5), total 49.5; by kickoff SF −4.5, 46.5. */
const MARKET = { homeSpread: { open: 1.5, current: -4.5 }, total: { open: 49.5, current: 46.5 } } as unknown as GameMarket;
/** The scoreboard's line once it moved (pregame, not in-game). */
const MOVED = { spread: 'SF -4.5', overUnder: 46.5, spreadLine: { team: 'SF', line: -4.5 }, moneyline: null };

describe('rankWords', () => {
  it('defense: counts from the nearer end (#1 = allows the fewest)', () => {
    expect(rankWords(31, 32, 'defense')).toBe('2nd-most');
    expect(rankWords(11, 32, 'defense')).toBe('11th-fewest');
    expect(rankWords(32, 32, 'defense')).toBe('most');
    expect(rankWords(1, 32, 'defense')).toBe('fewest');
    expect(rankWords(16, 32, 'defense')).toBe('16th-fewest');
    expect(rankWords(17, 32, 'defense')).toBe('16th-most');
    expect(rankWords(30, 32, 'defense')).toBe('3rd-most');
  });
  it('pass rate: #1 = most pass-heavy', () => {
    expect(rankWords(1, 32, 'passRate')).toBe('most');
    expect(rankWords(17, 32, 'passRate')).toBe('16th-least');
    expect(rankWords(2, 32, 'passRate')).toBe('2nd-most');
  });
  it('edge cases: odd league size, ties, 21st / 22nd suffixes, out of range', () => {
    expect(rankWords(16, 31, 'defense')).toBe('16th-most');
    expect(rankWords(15, 31, 'defense')).toBe('15th-fewest');
    expect(rankWords(31, 32, 'defense', true)).toBe('tied 2nd-most');
    expect(rankWords(21, 64, 'defense')).toBe('21st-fewest');
    expect(rankWords(22, 64, 'defense')).toBe('22nd-fewest');
    expect(rankWords(1, 1, 'defense')).toBe('most');
    for (const [r, n] of [[0, 32], [33, 32], [1, 0], [1.5, 32]]) expect(rankWords(r, n, 'defense')).toBe('—');
  });
});

describe('row states', () => {
  it('claim: same sign as the lean = agrees, opposite = watch', () => {
    expect(rowState(-1, 'under')).toBe('agrees');
    expect(rowState(0.9, 'under')).toBe('watch');
    expect(rowState(0.9, 'over')).toBe('agrees');
    expect(rowState(-0.2, 'over')).toBe('watch');
  });
  it('0 / null / a fact / no lean → fact', () => {
    expect(rowState(0, 'under')).toBe('fact');
    expect(rowState(null, 'under')).toBe('fact');
    expect(rowState(undefined, 'over')).toBe('fact');
    expect(rowState(-1, 'under', false)).toBe('fact');
    expect(rowState(-1, null)).toBe('fact');
    expect(rowState(Number.NaN, 'over')).toBe('fact');
  });
  it('split counts', () => {
    expect(splitCounts([{ state: 'agrees' }, { state: 'watch' }, { state: 'watch' }, { state: 'fact' }])).toEqual({ agree: 1, watch: 2, fact: 1 });
  });
});

describe('pregame line (implied points) — Round 07 A1: today’s pregame line, not the opener', () => {
  it('the market’s current line wins: SF −4.5, 46.5 → in the scoreboard shape', () => {
    expect(pregameOdds(MARKET, null, 'LAR', 'SF')).toMatchObject({ spread: 'SF -4.5', overUnder: 46.5, spreadLine: { team: 'SF', line: -4.5 } });
  });
  it('openingOdds keeps the opener (research / backtest callers): LAR −1.5, 49.5', () => {
    expect(openingOdds(MARKET, MOVED, 'LAR', 'SF')).toMatchObject({ overUnder: 49.5, spreadLine: { team: 'LAR', line: -1.5 } });
  });
  it('per number: current, else the opener; home favored / pick’em', () => {
    const fav = { homeSpread: { open: -3, current: null }, total: { open: 44, current: 45 } } as unknown as GameMarket;
    expect(pregameOdds(fav, null, 'LAR', 'SF')).toMatchObject({ overUnder: 45, spreadLine: { team: 'SF', line: -3 } });
    const pk = { homeSpread: { open: 1, current: 0 }, total: { open: 44, current: 44 } } as unknown as GameMarket;
    expect(pregameOdds(pk, null, 'LAR', 'SF')?.spreadLine).toBeNull();
  });
  it('no market line (not loaded / a number missing at both ends) → the scoreboard line', () => {
    expect(pregameOdds(null, MOVED, 'LAR', 'SF')).toBe(MOVED);
    const half = { homeSpread: { open: 1.5, current: -4.5 }, total: { open: null, current: null } } as unknown as GameMarket;
    expect(pregameOdds(half, MOVED, 'LAR', 'SF')).toBe(MOVED);
  });
  it('a live game: the market’s pregame book (live books skipped) → its last pregame line, never the opener', () => {
    const live = { ...matchup('LAR', 'SF', null), state: 'in' as const, statusDetail: 'Q2 7:12', awayScore: 7, homeScore: 17 };
    expect(pregameOdds(MARKET, live.odds, live.away.abbr, live.home.abbr)).toMatchObject({ overUnder: 46.5, spreadLine: { team: 'SF', line: -4.5 } });
    const e = evaluateProp(corumProp(), CORUM_BUNDLE);
    const implied = (odds: Parameters<typeof propChecks>[2]) => propChecks(e, CORUM_BUNDLE, odds)?.groups[1].rows.find((r) => r.key === 'implied')?.value;
    expect(implied(pregameOdds(MARKET, null, 'LAR', 'SF'))).toBe('21.0');
    expect(implied(openingOdds(MARKET, null, 'LAR', 'SF'))).toBe('25.5');
    // Other markets' matchup data reads the same object.
    const rush = evaluateProp(corumProp({ id: 'r', stat: 'rush_yd', line: 76.5, side: 'over' }), CORUM_BUNDLE);
    const row = propMatchupData(rush, CORUM_BUNDLE, pregameOdds(MARKET, null, 'LAR', 'SF'))?.rows.find((r) => r.label.startsWith('LAR points the line implies'));
    expect(row?.value).toBe('21');
  });
});

describe('top RB that game (the defense’s week-by-week view)', () => {
  const wk = (week: number, team: string, rec: number): AllowWeek => ({ week, team, rec, tgt: rec + 1, recYd: 0, rushAtt: 0, rushYd: 0, air: 0, rzTgt: 0, rzAtt: 0, yac: 0 });
  const cell = (week: number, playerId: string, rec: number) => ({ week, team: 'X', playerId, rec, recYd: 0, rushYd: 0 });
  const tables = {
    allowWeeks: { SF: { RB: [1, 2, 3, 4, 5, 6, 7].map((w) => wk(w, `T${w}`, w === 7 ? 6 : 4)) } },
    roleLog: { SF: { RB1: [cell(7, 'a', 2), cell(6, 'c', 3)], RB2: [cell(7, 'b', 3), cell(5, 'd', 1)] } },
    names: { b: 'Bo Back' },
  } as unknown as PropTables;
  const weeks = topRbWeeks(tables, 'SF', 'rec', 2.5);

  it('last 6 games, newest first', () => {
    expect(weeks.map((w) => w.week)).toEqual([7, 6, 5, 4, 3, 2]);
  });
  it('the higher of RB1 / RB2; sure when nobody else could have had more', () => {
    expect(weeks[0].top).toMatchObject({ playerId: 'b', name: 'Bo Back', value: 3, over: true, sure: true }); // 6 − 2 − 3 = 1 ≤ 3
    expect(weeks[1].top).toMatchObject({ playerId: 'c', value: 3, sure: true }); // 4 − 3 = 1
    expect(weeks[2].top).toMatchObject({ playerId: 'd', value: 1, over: false, sure: false }); // 4 − 1 = 3 > 1
  });
  it('no RB cell that week → no top back', () => {
    expect(weeks[3].top).toBeNull();
    expect(topRbWeeks(null, 'SF', 'rec', 2.5)).toEqual([]);
  });
});

describe('bundle: RB weeks for every defense', () => {
  it('keeps all positions for the asked defenses, RB only for the rest', () => {
    const a = (w: number) => [{ week: w, team: 'X', rec: 1, tgt: 1, recYd: 0, rushAtt: 0, rushYd: 0, air: 0, rzTgt: 0, rzAtt: 0, yac: 0 }];
    const out = allowWeeksFor({ SF: { RB: a(1), WR: a(1) }, KC: { RB: a(2), WR: a(2) }, NE: { WR: a(3) } }, new Set(['SF']));
    expect(Object.keys(out.SF)).toEqual(['RB', 'WR']);
    expect(Object.keys(out.KC)).toEqual(['RB']);
    expect(out.NE).toEqual({});
  });
});

describe('Corum W14 receptions (real data) — the round-4 spec', () => {
  const e = evaluateProp(corumProp(), CORUM_BUNDLE);
  // The spec was written against the opener (LAR −1.5, 49.5 → implied 25.5).
  const c = propChecks(e, CORUM_BUNDLE, openingOdds(MARKET, MOVED, 'LAR', 'SF'));

  it('v1 still leans UNDER (3 of 4, 10 of 12, Avoid #5)', () => {
    expect(e.lean?.verdict).toBe('under');
    expect(e.rating?.label).toBe('Avoid');
  });
  it('three groups, the spec’s rows and values', () => {
    expect(c?.title).toBe('RB receptions checks');
    expect(c?.groups.map((g) => g.title)).toEqual(['Him', 'Matchup', 'What changed']);
    expect(c?.groups.map((g) => g.rows.map((r) => [r.label, r.value]))).toEqual([
      [['Receptions, last 4 avg', '1.8'], ['Median this season', '1.5'], ['Targets / game, season → last 4', '2.2 → 2.8']],
      [
        ['SF RB catches allowed, season', '5.5 · 2nd-most'],
        ['SF RB catches allowed, last 6', '3.8 · 11th-fewest'],
        ['SF catch rate allowed to RBs', '89% · most'],
        ['LAR implied points (avg 23.5)', '25.5'],
      ],
      [['Share of LAR targets, season → last 3', '6% → 13%'], ['Snaps, season → last 3', '40% → 68%'], ['Share of LAR RB targets, season → last 3', '31% → 43%']],
    ]);
  });
  it('3 agree / 5 watch / 2 fact, in the spec’s places', () => {
    expect(c?.groups.map((g) => g.rows.map((r) => r.state))).toEqual([
      ['agrees', 'agrees', 'fact'],
      ['watch', 'agrees', 'watch', 'watch'],
      ['watch', 'watch', 'fact'],
    ]);
    expect(splitCounts(c?.groups.flatMap((g) => g.rows) ?? [])).toEqual({ agree: 3, watch: 5, fact: 2 });
  });
  it('split callout: counts + one sentence from the strongest watch row', () => {
    expect(c?.split?.title).toBe('Checks split: 3 agree, 5 to watch');
    expect(c?.split?.sentence).toBe('His share of LAR targets went from 6% to 13% the last 3 games.');
  });
  it('preview: 4 lines (gallery round 2) — line 1 adds the season, line 4 = his RB target share', () => {
    expect(c?.preview.map((p) => [p.label, p.state])).toEqual([
      ['Blake’s typical game: **1.5** rec · **1.8** avg, last 4', 'agrees'],
      ['SF allows **5.5** RB rec / game, 2nd-most · **3.8** last 6', 'mixed'], // season most, last 6 fewest → ⚠ mixed (A5)
      ['Snaps **40% → 68%**, last 3', 'watch'],
      ['**43%** of LAR RB targets, last 3', 'fact'],
    ]);
  });
  it('lean prop: arrow + line, the lean pill, no tally, bars green on the under', () => {
    expect(c?.mode).toBe('lean');
    expect(c?.lineText).toEqual({ arrow: 'under', text: '2.5' });
    expect(c?.top).toEqual({ kind: 'lean', side: 'under' });
    expect(c?.tally).toBeNull();
    expect(c?.bars.bars.map((b) => [b.week, b.value, b.hit])).toEqual([
      [7, 1, true],
      [8, 0, true],
      [9, 0, true],
      [10, 3, false],
      [12, 2, true],
      [13, 2, true],
    ]);
    expect(c?.bars.line).toBe(2.5);
  });
  it('charts: SF vs all RBs (season vs last 6, league tick) + vs each receiver (RBs = all backs, his group)', () => {
    const [opp, recv] = c?.charts ?? [];
    expect(opp.title).toBe('SF vs all RBs · catches / game');
    expect(opp.bars.map((b) => [b.label, b.value.toFixed(1), b.rank, b.state])).toEqual([
      ['Season', '5.5', '2nd-most', 'watch'],
      ['Last 6', '3.8', '11th-fewest', 'agrees'],
    ]);
    expect(opp.tick).toBeCloseTo(4.31, 2);
    expect(recv.bars.map((r) => [r.label, r.value.toFixed(1), !!r.mine])).toEqual([
      ['WR1s', '5.7', false],
      ['TE1s', '5.0', false],
      ['RBs (all)', '3.8', true],
      ['WR2s', '3.0', false],
      ['WR3s', '2.8', false],
    ]);
  });
  it('week by week: his Tgt + Snap columns; SF view = top RB each of the last 6 games', () => {
    expect(c?.his.cols).toEqual(['W', 'Opp', 'Rec', 'Tgt', 'Snap']);
    expect(c?.his.rows.slice(0, 2).map((w) => [w.week, w.opp, w.value, w.hit, ...w.cells])).toEqual([
      [13, 'KC', 2, true, '2', '83%'],
      [12, 'GB', 2, true, '3', '74%'],
    ]);
    expect(c?.def?.cols).toEqual(['W', 'Faced', 'RB rec', 'Top RB that game']);
    expect(c?.def?.rows.map((w) => [w.week, w.faced, w.allowed, w.who && 'value' in w.who ? w.who.value : null])).toEqual([
      [13, 'NYG', '3', 2],
      [12, 'SEA', '4', 3],
      [11, 'MIN', '3', 1],
      [10, 'DAL', '2', 1],
      [9, 'LV', '5', 5],
      [7, 'ATL', '6', 5],
    ]);
  });
  it('more stats (receptions): pass rate + catch rate · drops, facts only', () => {
    expect(c?.more.map((r) => [r.label, r.value, r.state])).toEqual([
      ['LAR pass rate', '54% · 16th-least', 'fact'],
      ['Catch rate · drops', '65% · 2', 'fact'],
    ]);
  });
  it('info texts are filled in with names + teams', () => {
    expect(c?.info.avg.text).toContain('The line is 2.5: the over needs 3 or more, the under 2 or fewer.');
    expect(c?.info.allowR.text).toContain('SF’s last 6 games');
    expect(c?.info.share.text).toContain('Of all passes LAR throws');
  });
});

describe('no lean / other markets', () => {
  it('no lean (line 1.5 → none): claims show ▲ / ▼, facts stay plain, a tally, "O/U", no split', () => {
    const e = evaluateProp(corumProp({ id: 'c15', line: 1.5, side: 'over' }), CORUM_BUNDLE);
    expect(e.lean?.verdict).toBe('none');
    const c = propChecks(e, CORUM_BUNDLE, null);
    expect(c?.groups.map((g) => g.rows.map((r) => r.state))).toEqual([
      ['fact', 'fact', 'fact'], // typical game (median 1.5) = the line → no way (A2), on both the avg and median rows
      ['up', 'down', 'up'], // no pregame line → no implied-points row
      ['up', 'up', 'fact'],
    ]);
    expect(c?.preview.map((p) => p.state)).toEqual(['fact', 'mixed', 'up', 'fact']);
    expect([c?.tally?.upText, c?.tally?.downText, c?.tally?.text]).toEqual(['▲ 4 point over', '1 point under ▼', '5 checks · not tested']);
    expect(c?.lineText).toEqual({ arrow: null, text: 'O/U 1.5' });
    expect(c?.top).toEqual({ kind: 'none' });
    expect(c?.split).toBeNull();
    expect(c?.bars.bars.map((b) => b.hit)).toEqual([false, false, false, true, true, true]); // no lean: green = went over
  });
  it('lean not loaded yet → all plain, no tally', () => {
    const e = { ...evaluateProp(corumProp(), CORUM_BUNDLE), lean: null };
    const c = propChecks(e, CORUM_BUNDLE, null);
    expect(c?.groups.flatMap((g) => g.rows).every((r) => r.state === 'fact')).toBe(true);
    expect(c?.tally).toBeNull();
  });
  it('a market with no config (QB receptions) → the basic config; every group’s markets have their own', () => {
    // Round 07 A10: a line market with no dedicated config gets the basic one (typical game + record), never the old card.
    const odd = evaluateProp(corumProp({ id: 'q', position: 'QB', stat: 'rec' }), CORUM_BUNDLE);
    expect(hasChecks(odd)).toBe(true);
    expect(hasOwnConfig(odd)).toBe(false);
    expect(propChecks(odd, CORUM_BUNDLE, null)?.title).toBe('QB receptions checks');
    expect(hasChecks({ prop: corumProp({ stat: 'rush_yd' }) })).toBe(true);
    expect(hasChecks({ prop: corumProp({ position: 'WR' }) })).toBe(true);
    expect(propChecks(evaluateProp(corumProp(), CORUM_BUNDLE), null, null)).toBeNull();
  });
});
