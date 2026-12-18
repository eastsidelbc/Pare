/**
 * Round 04 Part B (B-wr): WR receptions · WR rec yds · WR anytime TD prop checks
 * (lib/leans/propChecks/wr.ts) on REAL data — fixtures/wr/samuel-w14.json: the /api/leans/data
 * bundle for W14 LAR @ SF (SF home, kickoff 2026-12-13 21:25Z), fetched from the local dev server,
 * trimmed to Deebo Samuel Sr. (SF WR2) + Mike Evans (SF WR1). Lines = the book feed's W14 openers
 * (game started → the opener): Deebo rec 3.5 (→ 2.5), rec yds 31.5 (→ 27.5), anytime TD (unpriced);
 * Evans rec yds 56.5 (→ 55.5). Game line = the market opener: SF +1.5, total 49.5.
 *
 * Asserts, per prop: the 4 preview lines (text + badge), HIM / MATCHUP / WHAT CHANGED rows, the
 * tally (no lean / data), charts, week columns (his + LAR's, incl. "His-role WR" / "Who scored"),
 * More stats, the lean mode and the Market numbers.
 */
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import PropCard from '@/components/leans/PropCard';
import PropChecksView from '@/components/leans/PropChecksView';
import { evaluateAutoProp } from '../autoProps';
import type { GameMarket } from '../market';
import { ALL_CONFIGS, configFor, hasOwnConfig, leanModeOf, marketFor, openingOdds, propChecks, type PropChecks } from '../propChecks';
import { WR_CONFIGS } from '../propChecks/wr';
import { hydrateBundle } from '../tables';
import type { LeansBundle, PropStat, SavedProp } from '../types';
import fixture from './fixtures/wr/samuel-w14.json';
import { render } from './renderFixtures';

const B = hydrateBundle(fixture as unknown as LeansBundle);
/** The W14 market opener (same game as Round 03's Corum fixture): SF +1.5, total 49.5. */
const MARKET = { homeSpread: { open: 1.5, current: -4.5 }, total: { open: 49.5, current: 46.5 } } as unknown as GameMarket;
const ODDS = openingOdds(MARKET, null, 'LAR', 'SF');

const DEEBO = { playerId: '5872', playerName: 'Deebo Samuel Sr.' };
const EVANS = { playerId: '2216', playerName: 'Mike Evans' };
const wrProp = (who: { playerId: string; playerName: string }, stat: PropStat, line: number): SavedProp => ({
  id: `2026-w14-LAR-SF~${who.playerId}~${stat}`, gameId: '2026-w14-LAR-SF', week: 14, ...who, position: 'WR', team: 'SF', opp: 'LAR',
  home: true, stat, side: 'over', line, createdAt: '2026-12-13T23:02Z',
});
/** The week's book lines for these props (2026 feed: unpriced). */
const LINES = [
  { playerId: '5872', stat: 'rec' as const, open: { target: 3.5, over: null, under: null }, current: { target: 2.5, over: null, under: null } },
  { playerId: '5872', stat: 'rec_yd' as const, open: { target: 31.5, over: null, under: null }, current: { target: 27.5, over: null, under: null } },
  { playerId: '5872', stat: 'anytime_td' as const, open: { target: 0.5, over: null, under: null }, current: { target: 0.5, over: null, under: null } },
  { playerId: '5872', stat: 'td_2plus' as const, open: { target: 1.5, over: null, under: null }, current: { target: 1.5, over: null, under: null } },
];

function build(p: SavedProp) {
  const e = evaluateAutoProp(p, B);
  const c = propChecks(e, B, ODDS);
  if (!c) throw new Error(`no checks for ${p.id}`);
  return { e, c };
}
const rowsOf = (c: PropChecks) => c.groups.map((g) => [g.title, g.rows.map((r) => [r.label, r.value, r.state])]);
const previewOf = (c: PropChecks) => c.preview.map((p) => [p.label, p.state]);
const barsOf = (c: PropChecks, key: string) => c.charts.find((ch) => ch.key === key)?.bars.map((b) => [b.label, b.display, b.rank ?? null, !!b.mine, b.state]);
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

describe('WR registry', () => {
  it('three WR markets, each in the registry with the live lean mode', () => {
    expect(WR_CONFIGS.map((c) => `${c.stat}:${c.position}:${c.leanMode}`)).toEqual(['rec:WR:lean', 'rec_yd:WR:lean', 'anytime_td:WR:data']);
    for (const c of WR_CONFIGS) {
      expect(ALL_CONFIGS).toContain(c);
      expect(c.leanMode).toBe(leanModeOf(c.stat, c.position));
    }
    expect(configFor({ prop: wrProp(DEEBO, 'rec', 3.5) })?.title).toBe('WR receptions checks');
    // Round 07 A10: no dedicated config → the basic one (typical game, record, bars, other lines).
    expect(configFor({ prop: wrProp(DEEBO, 'rush_yd', 11.5) })?.title).toBe('WR rush yds checks');
    expect(hasOwnConfig({ prop: wrProp(DEEBO, 'rush_yd', 11.5) })).toBe(false);
  });
  it('the fixture is the W14 bundle: games before W14 only, Deebo = WR2, Evans = WR1', () => {
    expect(B.week).toBe(14);
    expect(B.tables?.roles).toMatchObject({ '5872': 'WR2', '2216': 'WR1' });
    expect(Object.keys(B.tables?.allowWeeks ?? {})).toHaveLength(32);
  });
});

describe('WR receptions — Deebo Samuel 3.5 (real W14 opener): v1 leans UNDER', () => {
  const { e, c } = build(wrProp(DEEBO, 'rec', 3.5));

  it('lean mode, the lean pill, arrow + line, no tally', () => {
    expect(e.lean?.verdict).toBe('under');
    expect(c.title).toBe('WR receptions checks');
    expect(c.mode).toBe('lean');
    expect(c.top).toEqual({ kind: 'lean', side: 'under' });
    expect(c.lineText).toEqual({ arrow: 'under', text: '3.5' });
    expect(c.tally).toBeNull();
  });
  it('preview: avg (✓) · LAR vs his role (fact) · target share (⚠) · targets × catch rate allowed (fact)', () => {
    expect(previewOf(c)).toEqual([
      ['Deebo’s typical game: **3** rec · **3.5** avg, last 4', 'agrees'],
      ['LAR allows **3.0** rec / game to WR2s, last 6 · 16th-fewest', 'fact'],
      ['Target share **16% → 17%**, last 3', 'watch'],
      ['**4.5** targets / game · LAR lets **58%** get caught', 'fact'],
    ]);
  });
  it('10 checks in HIM / MATCHUP / WHAT CHANGED; the role row is a fact (label check: ~34% mismatch)', () => {
    expect(rowsOf(c)).toEqual([
      ['Him', [
        ['Receptions, last 4 avg', '3.5', 'agrees'],
        ['Median this season', '3', 'agrees'],
        ['Targets / game, season → last 4', '4.4 → 4.5', 'fact'],
        ['His catch rate', '80%', 'fact'],
      ]],
      ['Matchup', [
        ['LAR vs WR2s, last 6', '3.0 · over 3.5 in 2 of 6', 'fact'],
        ['LAR WR catches allowed, season', '9.3 · 2nd-fewest', 'agrees'],
        ['LAR catch rate allowed to WRs', '58% · 8th-fewest', 'agrees'],
        ['Game script: SF +1.5 · **24.0** implied', 'may chase', 'watch'],
      ]],
      ['What changed', [
        ['Share of SF targets, season → last 3', '16% → 17%', 'watch'],
        ['Snap share, season → last 3', '59% → 62%', 'fact'],
      ]],
    ]);
    expect(c.groups.flatMap((g) => g.rows)).toHaveLength(10);
  });
  it('split callout: 4 agree, 2 to watch, one sentence', () => {
    expect(c.split).toEqual({ agree: 4, watch: 2, title: 'Checks split: 4 agree, 2 to watch', sentence: 'SF +1.5: getting points, so they may throw more late.' });
  });
  it('game-log bars: last 6, green = under 3.5', () => {
    expect(c.bars.bars.map((b) => [b.week, b.value, b.hit])).toEqual([[3, 0, true], [4, 5, false], [5, 2, true], [10, 3, true], [11, 3, true], [12, 6, false]]);
    expect(c.bars.line).toBe(3.5);
  });
  it('charts: LAR vs all WRs (season ✓ row, last 6, league tick) + LAR vs each receiver (his WR2 role gold, RBs combined)', () => {
    const all = c.charts.find((ch) => ch.key === 'oppWr');
    expect(all?.title).toBe('LAR vs all WRs · catches / game');
    expect(barsOf(c, 'oppWr')).toEqual([['Season', '9.3', 'tied 2nd-fewest', false, 'agrees'], ['Last 6', '10.2', 'tied 11th-fewest', false, 'fact']]);
    expect(all?.tick).toBeCloseTo(11.18, 2);
    expect(c.charts.find((ch) => ch.key === 'receivers')?.title).toBe('LAR vs each receiver · catches / game, last 6');
    expect(barsOf(c, 'receivers')).toEqual([
      ['RBs (all)', '5.3', null, false, 'fact'],
      ['TE1s', '4.7', null, false, 'fact'],
      ['WR3s', '3.3', null, false, 'fact'],
      ['WR2s', '3.0', null, true, 'fact'],
      ['WR1s', '2.7', null, false, 'fact'],
    ]);
  });
  it('week by week: his W · Opp · Rec · Tgt · Share · Snap · aDOT; LAR = WR rec + his-role WR that game (dot vs 3.5)', () => {
    expect(c.his.cols).toEqual(['W', 'Opp', 'Rec', 'Tgt', 'Share', 'Snap', 'aDOT']);
    expect(c.his.rows.map((w) => [w.week, w.opp, w.value, w.hit, ...w.cells])).toEqual([
      [12, 'SEA', 6, false, '8', '23%', '66%', '−0.1'],
      [11, 'MIN', 3, true, '4', '17%', '52%', '−2.8'],
      [10, 'DAL', 3, true, '3', '11%', '68%', '−0.3'],
      [5, 'SEA', 2, true, '3', '11%', '43%', '1.3'],
      [4, 'DEN', 5, false, '6', '22%', '67%', '0.0'],
      [3, 'ARI', 0, true, '0', '0%', '76%', '—'],
      [2, 'MIA', 3, true, '4', '21%', '60%', '3.8'],
      [1, 'LAR', 6, false, '7', '21%', '42%', '2.9'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'WR rec', 'WR2 that game']);
    expect(c.def?.rows).toEqual([
      { week: 13, faced: 'KC', allowed: '17', extra: [], who: { value: 3, over: false, name: 'Xavier Worthy' } },
      { week: 12, faced: 'GB', allowed: '8', extra: [], who: { value: 4, over: true, name: 'Christian Watson' } },
      { week: 10, faced: 'ARI', allowed: '4', extra: [], who: { value: 2, over: false, name: 'Devin Duvernay' } },
      { week: 9, faced: 'WAS', allowed: '13', extra: [], who: { value: 3, over: false, name: 'Antonio Williams' } },
      { week: 8, faced: 'LAC', allowed: '11', extra: [], who: { value: 4, over: true, name: 'Quentin Johnston' } },
      { week: 7, faced: 'LV', allowed: '8', extra: [], who: { value: 2, over: false, name: 'Jalen Nailor' } },
    ]);
  });
  it('more stats: drops, team pass rate, team targets / game, red-zone targets (facts)', () => {
    expect(c.more.map((r) => [r.label, r.value, r.state])).toEqual([
      ['Drops, season', '2', 'fact'],
      ['SF pass rate', '51% · 6th-least', 'fact'],
      ['SF targets / game, season → last 3', '27.9 → 30.3', 'fact'],
      ['Red-zone targets / game, season → last 3', '0.9 → 0.7', 'fact'],
    ]);
  });
  it('How fold: no slot / coverage data + the unders hint; info text for every check row', () => {
    expect(c.howNote).toContain('no slot / outside, route or coverage data');
    expect(c.howNote).toContain('Unders have done better on this prop in past checks (a hint, not proof).');
    for (const g of c.groups) for (const r of g.rows) expect(c.info[r.key]?.text, r.key).toBeTruthy();
    for (const r of c.more) expect(c.info[r.key]?.text, r.key).toBeTruthy();
    expect(c.info.role.text).toContain('never counts as a check');
  });
  it('Market: unpriced → no book %; his under rate, the opener (game started), ladder ± 1', () => {
    const m = marketFor(c, DEEBO.playerId, LINES, true);
    expect(m?.book).toBeNull();
    expect(m?.rate).toEqual({ hits: 5, games: 8, share: 5 / 8 });
    expect(m?.move).toBe('opened 3.5');
    expect(m?.ladder).toEqual([
      { line: 2.5, hits: 2, games: 8, on: false },
      { line: 3.5, hits: 5, games: 8, on: true },
      { line: 4.5, hits: 5, games: 8, on: false },
    ]);
    expect(marketFor(c, DEEBO.playerId, LINES, false)?.move).toBe('3.5 → 2.5');
  });
});

describe('WR receptions, no lean (Deebo 2.5): ▲ / ▼ + a tally, "O/U"', () => {
  const { e, c } = build(wrProp(DEEBO, 'rec', 2.5));
  it('claims show a way, facts stay plain; the role row is never counted', () => {
    expect(e.lean?.verdict).toBe('none');
    expect(c.top).toEqual({ kind: 'none' });
    expect(c.lineText).toEqual({ arrow: null, text: 'O/U 2.5' });
    expect(c.groups.map((g) => g.rows.map((r) => r.state))).toEqual([
      ['up', 'up', 'fact', 'fact'],
      ['fact', 'down', 'down', 'up'],
      ['up', 'fact'],
    ]);
    expect(c.tally?.text).toBe('5 checks · not tested');
    expect(c.split).toBeNull();
    expect(c.bars.bars.map((b) => b.hit)).toEqual([false, true, false, true, true, true]);
  });
});

describe('WR rec yds — Deebo Samuel 31.5 (real W14 opener): v1 leans UNDER', () => {
  const { e, c } = build(wrProp(DEEBO, 'rec_yd', 31.5));

  it('lean mode, pill, arrow + line', () => {
    expect(e.lean?.verdict).toBe('under');
    expect(c.title).toBe('WR rec yds checks');
    expect(c.mode).toBe('lean');
    expect(c.lineText).toEqual({ arrow: 'under', text: '31.5' });
    expect(c.tally).toBeNull();
  });
  it('preview: avg + season (✓) · LAR vs his role (fact) · air-yards share (✓) · targets × yds per target (fact)', () => {
    expect(previewOf(c)).toEqual([
      ['Deebo’s typical game: **31** yds · **40** avg, last 4', 'mixed'], // median 31 under, last-4 avg 40 over → ⚠ (A2)
      ['LAR allows **39** yds / game to WR2s, last 6 · 14th-fewest', 'fact'],
      ['Share of SF air yards **—** (his targets are mostly behind the line)', 'fact'], // negative share → “—”, no arrow (A10)
      ['**4.5** targets / game · LAR allows **7.5** yds per target', 'fact'],
    ]);
  });
  it('10 checks; aDOT / YAC / role / target share are facts', () => {
    expect(rowsOf(c)).toEqual([
      ['Him', [
        ['Rec yds, last 4 avg', '40', 'mixed'],
        ['Median this season', '31', 'mixed'],
        ['aDOT (avg depth of target)', '0.7', 'fact'],
        ['Yds after catch / catch', '11.4', 'fact'],
      ]],
      ['Matchup', [
        ['LAR vs WR2s, last 6', '39 · over 31.5 in 4 of 6', 'fact'],
        ['LAR WR rec yds allowed, season', '121 · 4th-fewest', 'agrees'],
        ['LAR yds per WR target', '7.5 · 12th-fewest', 'agrees'],
        ['Game script: SF +1.5 · **24.0** implied', 'may chase', 'watch'],
      ]],
      ['What changed', [
        ['Share of SF targets, season → last 3', '16% → 17%', 'fact'],
        ['Share of SF air yards, season → last 3', '—', 'fact'],
      ]],
    ]);
    expect(c.split?.title).toBe('Checks split: 2 agree, 1 to watch'); // the typical-game pair is ⚠ mixed + air share "—": neither counts
  });
  it('bars vs 31.5 (W3: 80 yds on 0 targets is Sleeper’s real line)', () => {
    expect(c.bars.bars.map((b) => [b.week, b.value, b.hit])).toEqual([[3, 80, false], [4, 26, true], [5, 21, true], [10, 31, true], [11, 20, true], [12, 87, false]]);
  });
  it('charts in yards: LAR vs all WRs + each receiver (WR2 gold)', () => {
    expect(c.charts.find((ch) => ch.key === 'oppWr')?.title).toBe('LAR vs all WRs · rec yds / game');
    expect(barsOf(c, 'oppWr')).toEqual([['Season', '121', '4th-fewest', false, 'agrees'], ['Last 6', '138', '12th-fewest', false, 'fact']]);
    expect(c.charts.find((ch) => ch.key === 'oppWr')?.tick).toBeCloseTo(148.29, 2);
    expect(barsOf(c, 'receivers')).toEqual([
      ['RBs (all)', '47', null, false, 'fact'],
      ['WR1s', '46', null, false, 'fact'],
      ['WR3s', '43', null, false, 'fact'],
      ['TE1s', '43', null, false, 'fact'],
      ['WR2s', '39', null, true, 'fact'],
    ]);
  });
  it('week by week: his W · Opp · Yds · Tgt · Rec · Air · aDOT · YAC; LAR = WR yds + his-role WR', () => {
    expect(c.his.cols).toEqual(['W', 'Opp', 'Yds', 'Tgt', 'Rec', 'Air', 'aDOT', 'YAC']);
    expect(c.his.rows.slice(0, 3).map((w) => [w.week, w.opp, w.value, w.hit, ...w.cells])).toEqual([
      [12, 'SEA', 87, false, '8', '6', '−1', '−0.1', '88'],
      [11, 'MIN', 20, true, '4', '3', '−11', '−2.8', '31'],
      [10, 'DAL', 31, true, '3', '3', '−1', '−0.3', '32'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'WR yds', 'WR2 that game']);
    expect(c.def?.rows.map((w) => [w.week, w.faced, w.allowed, w.who && 'value' in w.who ? [w.who.value, w.who.over] : null])).toEqual([
      [13, 'KC', '208', [55, true]],
      [12, 'GB', '127', [65, true]],
      [10, 'ARI', '65', [35, true]],
      [9, 'WAS', '152', [25, false]],
      [8, 'LAC', '154', [37, true]],
      [7, 'LV', '121', [14, false]],
    ]);
  });
  it('more stats: median · average first (moved off card line 1), then the decided rows', () => {
    expect(c.more.map((r) => [r.label, r.value])).toEqual([
      ['Median · average this season', '31 · 43'],
      ['1st downs / target', '20%'],
      ['Catch rate · drops', '80% · 2'],
      ['SF pass rate', '51% · 6th-least'],
      ['Snap share, season → last 3', '59% → 62%'],
      ['LAR air yds allowed / WR target', '4.5 · 4th-fewest'],
      ['LAR YAC allowed / WR catch', '5.2 · 5th-most'],
    ]);
    expect(c.more.every((r) => r.state === 'fact')).toBe(true);
    expect(c.howNote).toContain('no slot / outside, route or coverage data');
  });
  it('Market: ladder at 26.5 / 31.5 / 36.5 (step 5), the opener after kickoff', () => {
    const m = marketFor(c, DEEBO.playerId, LINES, true);
    expect(m?.book).toBeNull();
    expect(m?.move).toBe('opened 31.5');
    expect(m?.ladder?.map((l) => [l.line, l.hits, l.on])).toEqual([[26.5, 3, false], [31.5, 5, true], [36.5, 5, false]]);
  });
});

describe('WR rec yds, no lean (Mike Evans 56.5, WR1)', () => {
  const { e, c } = build(wrProp(EVANS, 'rec_yd', 56.5));
  it('▲ / ▼ on claims, his WR1 role in the chart + role row, a tally', () => {
    expect(e.lean?.verdict).toBe('none');
    expect(c.lineText).toEqual({ arrow: null, text: 'O/U 56.5' });
    expect(previewOf(c)[1]).toEqual(['LAR allows **46** yds / game to WR1s, last 6 · 8th-fewest', 'fact']);
    expect(c.groups.map((g) => g.rows.map((r) => r.state))).toEqual([
      ['mixed', 'mixed', 'fact', 'fact'], // typical game under 56.5, last-4 avg over → ⚠ mixed on both rows (A2)
      ['fact', 'down', 'down', 'up'],
      ['fact', 'down'],
    ]);
    expect(c.tally?.text).toBe('4 checks · not tested');
    expect(barsOf(c, 'receivers')?.find((b) => b[3])?.[0]).toBe('WR1s');
    expect(c.def?.rows[0].who).toEqual({ value: 52, over: false, name: 'Rashee Rice' });
  });
});

describe('WR anytime TD — Deebo Samuel (Data only, one-way, unpriced in 2026)', () => {
  const { e, c } = build(wrProp(DEEBO, 'anytime_td', 0.5));

  it('Data only: never a lean, "Scored in" on top, "O/U 0.5", TD words, count bars vs 0.5', () => {
    expect(e.lean?.verdict).toBe('none');
    expect(c.title).toBe('WR anytime TD checks');
    expect(c.mode).toBe('data');
    expect(c.yes).toBe('td');
    expect(c.top).toEqual({ kind: 'data', yes: { rate: 'Scored in 50%' } });
    expect(c.lineText).toEqual({ arrow: null, text: '50%' });
    expect(c.leanSide).toBeNull();
    expect(c.split).toBeNull();
    expect(c.bars.line).toBe(0.5);
    expect(c.bars.bars.map((b) => [b.week, b.value, b.hit])).toEqual([[3, 1, true], [4, 1, true], [5, 0, false], [10, 2, true], [11, 0, false], [12, 0, false]]);
    expect(c.dataNote).toBe('One-way price: no over / under to grade. Sandbox test planned.');
    expect(c.howNote).toContain('not end-zone targets');
  });
  it('preview: scored count · LAR WR TDs allowed · red-zone target share · red-zone targets (no end-zone data)', () => {
    expect(previewOf(c)).toEqual([
      ['Scored in **3 of last 6** · 4 of 8 this season', 'fact'], // season exactly 50% → no way (A4)
      ['LAR allows **0.8** WR TDs / game, tied 11th-fewest · **0.5** last 6', 'down'],
      ['Red-zone target share **21% → 17%**, last 3', 'down'],
      ['**0.5** red-zone targets / game, last 4 · **0.9** season', 'down'],
    ]);
  });
  it('9 checks; red-zone TD % allowed = "—" (box scores cached before Round 04 lack red-zone TDs)', () => {
    expect(rowsOf(c)).toEqual([
      ['Him', [
        ['Games with a TD, last 6', '3 of 6', 'fact'],
        ['Season TD rate', '4 of 8 (50%)', 'fact'],
        ['Red-zone targets / game, season → last 4', '0.9 → 0.5', 'down'],
      ]],
      ['Matchup', [
        ['LAR WR TDs allowed, season', '0.8 · tied 11th-fewest', 'down'],
        ['LAR WR TDs allowed, last 6', '0.5 · 7th-fewest', 'down'],
        ['LAR red-zone TD % allowed', '—', 'fact'],
        ['SF implied points (avg 28.8)', '24.0', 'fact'],
      ]],
      ['What changed', [
        ['Red-zone target share, season → last 3', '21% → 17%', 'down'],
        ['Share of SF targets, season → last 3', '16% → 17%', 'fact'],
      ]],
    ]);
    expect(c.groups.flatMap((g) => g.rows)).toHaveLength(9);
  });
  it('TD "Scored in" rule (Kobe 2026-12-17, replaces 2026-12-14 "last 6 vs season"): season rate vs 50% (Deebo minus W2 → 4 of 7)', () => {
    // Drop his W2 game (0 TDs): last 6 = 3 of 6 (50%), season = 4 of 7 (57%). The 2026-12-14 rule read last 6 below
    // season → ▼; the 2026-12-17 rule reads 57% > 50% → ▲ (last 6 on 50% exactly → not mixed).
    const players = B.players.map((p) => (p.id === DEEBO.playerId ? { ...p, games: p.games.filter((g) => g.week !== 2) } : p));
    const b2 = { ...B, players };
    const e2 = evaluateAutoProp(wrProp(DEEBO, 'anytime_td', 0.5), b2);
    const c2 = propChecks(e2, b2, ODDS);
    expect(c2?.preview[0]).toEqual({ key: 'scoredL6', label: 'Scored in **3 of last 6** · 4 of 7 this season', state: 'up' });
    expect(c2?.groups[0]?.rows.slice(0, 2).map((r) => [r.label, r.value, r.state])).toEqual([
      ['Games with a TD, last 6', '3 of 6', 'up'],
      ['Season TD rate', '4 of 7 (57%)', 'fact'],
    ]);
  });
  it('TD: no tally (A4 — the checks measure "better than his usual", not "will he score"); the season % stands in', () => {
    expect(c.tally).toBeNull();
    expect(c.scoring).toBe(0.5);
  });
  it('chart: LAR vs all WRs · TDs / game (season vs last 6, league tick)', () => {
    const ch = c.charts.find((x) => x.key === 'oppTd');
    expect(ch?.title).toBe('LAR vs all WRs · TDs / game');
    expect(barsOf(c, 'oppTd')).toEqual([['Season', '0.8', 'tied 11th-fewest', false, 'down'], ['Last 6', '0.5', '7th-fewest', false, 'down']]);
    expect(ch?.tick).toBeCloseTo(0.895, 3);
  });
  it('week by week: his W · Opp · TD · Tgt · RZ tgt · Result; LAR = WR TDs + who scored (by role)', () => {
    expect(c.his.cols).toEqual(['W', 'Opp', 'TD', 'Tgt', 'RZ tgt', 'Result']);
    expect(c.his.rows.map((w) => [w.week, w.opp, w.value, w.hit, ...w.cells])).toEqual([
      [12, 'SEA', 0, false, '8', '1', 'W 20–17'],
      [11, 'MIN', 0, false, '4', '0', 'W 35–10'],
      [10, 'DAL', 2, true, '3', '1', 'W 46–40'],
      [5, 'SEA', 0, false, '3', '0', 'W 32–29'],
      [4, 'DEN', 1, true, '6', '2', 'W 24–14'],
      [3, 'ARI', 1, true, '0', '0', 'W 36–30'],
      [2, 'MIA', 0, false, '4', '0', 'W 35–13'],
      [1, 'LAR', 1, true, '7', '3', 'W 27–7'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'WR TDs', 'Who scored']);
    expect(c.def?.rows.map((w) => [w.week, w.faced, w.allowed, w.who])).toEqual([
      [13, 'KC', '0', { text: '—' }],
      [12, 'GB', '1', { text: 'WR2' }],
      [10, 'ARI', '0', { text: '—' }],
      [9, 'WAS', '1', { text: 'WR3' }],
      [8, 'LAC', '0', { text: '—' }],
      [7, 'LV', '1', { text: 'WR1' }],
    ]);
  });
  it('more stats: his rec · rush TDs, team red-zone targets, team points / game', () => {
    expect(c.more.map((r) => [r.label, r.value, r.state])).toEqual([
      ['His TDs this season: rec · rush', '4 · 1', 'fact'],
      ['SF red-zone targets / game, season → last 3', '4.8 → 7.0', 'fact'],
      ['SF points / game', '30.8', 'fact'],
    ]);
  });
  it('Market: unpriced yes → no book %, no move, no ladder, no 2+ TDs %; scored rate 4 of 8', () => {
    const m = marketFor(c, DEEBO.playerId, LINES, true);
    expect(m).toEqual({ book: null, rate: { hits: 4, games: 8, share: 0.5 }, move: null, ladder: null, twoPlus: null });
  });
});

describe('WR renders (card + page)', () => {
  const card = (p: SavedProp) => {
    const { e, c } = build(p);
    return render(createElement(PropCard, { e, why: [], checks: c, book: null }));
  };
  it('receptions card: lean pill, 4 preview lines with ✓ / ⚠ / plain, bars', () => {
    const html = card(wrProp(DEEBO, 'rec', 3.5));
    expect(html).toContain('Data leans UNDER');
    expect(html).toContain('data-log-bars');
    const lines = html.slice(html.indexOf('data-preview-checks'));
    expect(count(lines, /data-check="/g)).toBe(4);
    expect(count(lines, /data-check="agrees"/g)).toBe(1);
    expect(count(lines, /data-check="watch"/g)).toBe(1);
    expect(count(lines, /data-check="fact"/g)).toBe(2);
  });
  it('rec yds card renders with the season line', () => {
    expect(card(wrProp(DEEBO, 'rec_yd', 31.5))).toMatch(/Deebo’s typical game: <\/span><b[^>]*>31<\/b><span> yds · <\/span><b[^>]*>40<\/b><span> avg, last 4/);
  });
  it('anytime TD card: "Data only" chip, the season % as the line, no tally, ▼ badges, no book % (unpriced)', () => {
    const html = card(wrProp(DEEBO, 'anytime_td', 0.5));
    expect(html).toContain('data-data-only');
    expect(html).not.toContain('Scored in 50%');
    expect(html).not.toContain('data-tally');
    expect(html).toMatch(/data-line-text[^>]*>50%</);
    expect(html).toContain('data-badge="down"');
    expect(html).not.toContain('Book <b');
    expect(html).not.toMatch(/leans over/i);
  });
  it('receptions page: 3 groups, 4 ✓ / 2 ⚠ / 4 facts, both charts, the week table', () => {
    const { e, c } = build(wrProp(DEEBO, 'rec', 3.5));
    const html = render(createElement(PropChecksView, { e, checks: c, market: marketFor(c, DEEBO.playerId, LINES, true), loading: false, hint: false }));
    expect([...html.matchAll(/data-group="([^"]+)"/g)].map((m) => m[1])).toEqual(['Him', 'Matchup', 'What changed']);
    const checks = html.slice(html.indexOf('data-checks'), html.indexOf('data-split'));
    expect(count(checks, /data-check="agrees"/g)).toBe(4);
    expect(count(checks, /data-check="watch"/g)).toBe(2);
    expect(count(checks, /data-check="fact"/g)).toBe(4);
    expect(html).toContain('data-chart="oppWr"');
    expect(html).toContain('data-chart="receivers"');
    expect(html).toContain('data-checks-weeks');
    expect(html).toContain('data-market-card');
  });
  it('anytime TD page: the Data only note, no split', () => {
    const { e, c } = build(wrProp(DEEBO, 'anytime_td', 0.5));
    const html = render(createElement(PropChecksView, { e, checks: c, market: marketFor(c, DEEBO.playerId, LINES, true), loading: false, hint: false }));
    expect(html).toContain('data-data-note');
    expect(html).toContain('One-way price: no over / under to grade. Sandbox test planned.');
    expect(html).toContain('data-chart="oppTd"');
    expect(html).not.toContain('Checks split');
  });
});
