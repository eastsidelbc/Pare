/**
 * QB prop checks (Round 04 Part B, B-qb) on real data: Josh Allen, BUF @ GB, 2026 Week 14
 * (`/api/leans/data?teams=BUF,GB` from the local dev server 2026-12-13, weeks 1–13 completed;
 * trimmed to Allen + GB / BUF role logs + QB fantasy rows: fixtures/qb/allen-w14.json). Lines =
 * the book feed's pregame openers for that game (the 2026 feed is unpriced): rush yds 30.5 · pass
 * yds 225.5 · attempts 30.5 · completions 19.5 · pass TDs 1.5 · INTs 0.5 · anytime TD 0.5. Game
 * line = the market opener (GB −1.5, total 49.5 → BUF +1.5, implied 24.0).
 *
 * Per prop: the 4 preview lines (text + badge), HIM / MATCHUP / WHAT CHANGED rows, the tally, the
 * charts, the week columns (his + "QB that game"), More stats and the lean mode. Data-mode props
 * never lean; rush yds is the one lean-mode QB prop (✓ / ⚠ shown on a line the v1 lean fires on).
 */
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import PropCard from '@/components/leans/PropCard';
import PropChecksView from '@/components/leans/PropChecksView';
import { evaluateAutoProp } from '../autoProps';
import { evaluateProp } from '../evaluate';
import type { GameMarket } from '../market';
import { configFor, hasChecks, leanModeOf, marketFor, openingOdds, propChecks, type MarketLine, type PropChecks } from '../propChecks';
import { QB_CONFIGS } from '../propChecks/qb';
import { hydrateBundle } from '../tables';
import type { LeansBundle, PropStat, SavedProp } from '../types';
import fixture from './fixtures/qb/allen-w14.json';
import { render } from './renderFixtures';

const B = hydrateBundle(fixture as unknown as LeansBundle);
const MARKET = { homeSpread: { open: -1.5, current: 2.5 }, total: { open: 49.5, current: 51.5 } } as unknown as GameMarket;
const ODDS = openingOdds(MARKET, null, 'BUF', 'GB');

const allen = (stat: PropStat, line: number): SavedProp => ({
  id: `allen-${stat}`, gameId: '2026-w14-BUF-GB', week: 14, playerId: '4984', playerName: 'Josh Allen', position: 'QB', team: 'BUF', opp: 'GB',
  home: false, stat, side: 'over', line, createdAt: '2026-12-13T00:00:00.000Z',
});

const LINES: Readonly<Record<PropStat, number>> = {
  rush_yd: 30.5, pass_yd: 225.5, pass_att: 30.5, pass_cmp: 19.5, pass_td: 1.5, pass_int: 0.5, anytime_td: 0.5,
  rec: 0, rec_yd: 0, rush_rec_yd: 0, rush_att: 0, td_2plus: 1.5, td_3plus: 2.5,
};
const QB_STATS: readonly PropStat[] = ['rush_yd', 'pass_yd', 'pass_att', 'pass_cmp', 'pass_td', 'pass_int', 'anytime_td'];

function build(stat: PropStat, line: number = LINES[stat]): PropChecks {
  const c = propChecks(evaluateAutoProp(allen(stat, line), B), B, ODDS);
  if (!c) throw new Error(`no checks for ${stat}`);
  return c;
}
const rows = (c: PropChecks) => c.groups.map((g) => [g.title, g.rows.map((r) => [r.label, r.value, r.state])]);
const preview = (c: PropChecks) => c.preview.map((p) => [p.label, p.state]);
const chart = (c: PropChecks, i: number) => {
  const ch = c.charts[i];
  return [ch.title, ch.bars.map((b) => [b.label, b.display ?? b.value.toFixed(1), b.rank ?? null, b.state, !!b.mine])];
};
const defRows = (c: PropChecks) => c.def?.rows.map((w) => [w.week, w.faced, w.allowed, w.who && 'value' in w.who ? [w.who.value, w.who.over, w.who.name] : null]);

describe('QB registry', () => {
  it('7 QB markets, each with its decided mode (= leanModeOf)', () => {
    expect(QB_CONFIGS.map((c) => c.stat)).toEqual(QB_STATS);
    for (const c of QB_CONFIGS) {
      expect(c.position).toBe('QB');
      expect(c.leanMode).toBe(leanModeOf(c.stat, 'QB'));
      expect(hasChecks({ prop: allen(c.stat, LINES[c.stat]) })).toBe(true);
    }
    expect(QB_CONFIGS.map((c) => [c.stat, c.leanMode, c.yes?.word ?? null])).toEqual([
      ['rush_yd', 'lean', null],
      ['pass_yd', 'data', null],
      ['pass_att', 'data', null],
      ['pass_cmp', 'data', null],
      ['pass_td', 'data', null],
      ['pass_int', 'data', 'int'],
      ['anytime_td', 'data', 'td'],
    ]);
  });
  it('every preview has 4 lines, every page the 3 groups, every row key unique', () => {
    for (const s of QB_STATS) {
      const c = build(s);
      expect(c.preview).toHaveLength(4);
      expect(c.groups.map((g) => g.title)).toEqual(['Him', 'Matchup', 'What changed']);
      const keys = c.groups.flatMap((g) => g.rows.map((r) => r.key));
      expect(new Set(keys).size).toBe(keys.length);
      const info = configFor({ prop: allen(s, LINES[s]) })?.info;
      expect(info).toBeTruthy();
      for (const k of keys) expect(c.info[k], `${s}:${k} info`).toBeTruthy();
    }
  });
});

describe('a data-mode QB prop never leans', () => {
  it('lines where the raw v1 lean fires → still "Data only", ▲ / ▼, a tally, no split', () => {
    const probes: Array<[PropStat, number]> = [
      ['pass_yd', 150.5], ['pass_yd', 320.5], ['pass_att', 20.5], ['pass_att', 45.5], ['pass_cmp', 12.5], ['pass_cmp', 28.5],
      ['pass_td', 0.5], ['pass_td', 3.5], ['pass_int', 0.5], ['pass_int', 2.5], ['anytime_td', 0.5],
    ];
    let rawLeans = 0;
    for (const [s, l] of probes) {
      const raw = evaluateProp(allen(s, l), B).lean?.verdict;
      if (raw === 'over' || raw === 'under') rawLeans++;
      const e = evaluateAutoProp(allen(s, l), B);
      expect(e.lean?.verdict).not.toMatch(/^(over|under)$/);
      const c = propChecks(e, B, ODDS);
      expect(c?.mode).toBe('data');
      expect(c?.leanSide).toBeNull();
      expect(c?.top.kind).toBe('data');
      if (s === 'anytime_td') expect(c?.tally).toBeNull(); // TD: no tally, the season % stands in (A4)
      else expect(c?.tally).not.toBeNull();
      expect(c?.split).toBeNull();
      expect(c?.lineText.arrow).toBeNull();
      for (const r of [...(c?.groups.flatMap((g) => g.rows) ?? []), ...(c?.preview ?? [])]) expect(r.state).not.toMatch(/agrees|watch/);
      expect(c?.tally?.text ?? '').not.toMatch(/leans/i);
    }
    expect(rawLeans).toBeGreaterThan(0); // the gate actually had something to block
  });
});

describe('QB rush yds (lean mode) — Allen 30.5', () => {
  const c = build('rush_yd');

  it('v1 gives no lean at 30.5 → ▲ / ▼, "O/U 30.5", the tally', () => {
    expect(c.mode).toBe('lean');
    expect(c.top).toEqual({ kind: 'none' });
    expect(c.lineText).toEqual({ arrow: null, text: 'O/U 30.5' });
    expect(c.tally?.text).toBe('4 checks · not tested');
  });
  it('preview: season on line 1, GB vs QBs, his carries, yds per QB carry', () => {
    expect(preview(c)).toEqual([
      ['Josh’s typical game: **22.5** rush yds · **29.5** avg, last 4', 'down'],
      ['GB allows **12.0** QB rush yds / game, 9th-fewest · **6.3** last 6', 'down'],
      ['His carries **6.8 → 5.0** / game, last 3', 'down'],
      ['GB allows **3.7** yds per QB carry · **3.3** QB carries / game', 'fact'],
    ]);
  });
  it('10 checks in the 3 groups', () => {
    expect(rows(c)).toEqual([
      ['Him', [['Rush yds, last 4 avg', '29.5', 'down'], ['Median this season', '22.5', 'down'], ['Carries / game, season', '6.8', 'fact']]],
      [
        'Matchup',
        [
          ['GB QB rush yds allowed, season', '12.0 · 9th-fewest', 'down'],
          ['GB QB rush yds allowed, last 6', '6.3 · 4th-fewest', 'down'],
          ['GB QB carries allowed / game', '3.3 · tied 6th-fewest', 'fact'],
          ['Game script: BUF +1.5', 'trails → no kneel-downs', 'up'],
        ],
      ],
      ['What changed', [['His carries, season → last 3', '6.8 → 5.0', 'down'], ['Red-zone carries / game, season → last 3', '1.9 → 1.3', 'fact'], ['Snap share, last 3', '100%', 'fact']]],
    ]);
  });
  it('charts: GB vs QBs (season vs last 6, league tick) + QBs vs RBs', () => {
    expect(chart(c, 0)).toEqual(['GB vs QBs · rush yds / game', [['Season', '12.0', '9th-fewest', 'down', false], ['Last 6', '6.3', '4th-fewest', 'down', false]]]);
    expect(c.charts[0].tick).toBeCloseTo(15.72, 2);
    expect(chart(c, 1)).toEqual(['GB rush yds allowed · QBs vs RBs', [['QBs', '12.0', '9th-fewest', 'fact', true], ['RBs', '116.3', '2nd-most', 'fact', false]]]);
  });
  it('weeks: his Car + RZ car; GB view = QB carries + "QB that game" (QBs combined, no name)', () => {
    expect(c.his.cols).toEqual(['W', 'Opp', 'Yds', 'Car', 'RZ car']);
    expect(c.his.rows.slice(0, 2).map((w) => [w.week, w.opp, w.value, w.hit, ...w.cells])).toEqual([
      [13, 'NE', 70, true, '8', '3'],
      [12, 'KC', 43, true, '7', '1'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'QB car', 'QB that game']);
    expect(defRows(c)).toEqual([
      [13, 'NO', '4', [25, false, null]],
      [12, 'LAR', '1', [0, false, null]],
      [10, 'MIN', '3', [11, false, null]],
      [9, 'NE', '1', [3, false, null]],
      [8, 'CAR', '0', [0, false, null]],
      [7, 'DET', '2', [-1, false, null]],
    ]);
  });
  it('bars: last 6 games vs the dashed 30.5 line (no lean: green = went over)', () => {
    expect(c.bars.bars.map((b) => [b.week, b.value, b.hit])).toEqual([[8, 30, false], [9, 15, false], [10, 5, false], [11, 0, false], [12, 43, true], [13, 70, true]]);
    expect(c.bars.line).toBe(30.5);
  });
  it('More stats: yds after contact, broken tackles, rushing 1st downs (no "low line" tag at 30.5)', () => {
    expect(c.more.map((r) => [r.label, r.value])).toEqual([['Yds after contact / game', '12.2'], ['Broken tackles, season', '3'], ['Rushing 1st downs / game', '2.4']]);
  });
  it('a tiny line gets the "low line, noisy" tag', () => {
    expect(build('rush_yd', 8.5).more[0]).toMatchObject({ label: 'Low line, noisy', state: 'fact' });
  });
  it('Market card from the real (unpriced) feed line: no book %, line move, ladder ±5', () => {
    const lines: MarketLine[] = [{ playerId: '4984', stat: 'rush_yd', open: { target: 30.5, over: null, under: null }, current: { target: 33.5, over: null, under: null } }];
    const m = marketFor(c, '4984', lines, true);
    expect(m?.book).toBeNull();
    expect(m?.rate).toEqual({ hits: 4, games: 12, share: 4 / 12 });
    expect(m?.move).toBe('opened 30.5');
    expect(m?.ladder?.map((l) => [l.line, l.hits, l.on])).toEqual([[25.5, 5, false], [30.5, 4, true], [35.5, 4, false]]);
    expect(marketFor(c, '4984', lines, false)?.move).toBe('30.5 → 33.5');
  });
});

describe('QB rush yds with a lean (45.5: v1 leans UNDER) — ✓ / ⚠', () => {
  const c = build('rush_yd', 45.5);
  it('lean pill, arrow line, no tally; 5 agree / 1 to watch (kneel-down script)', () => {
    expect(c.top).toEqual({ kind: 'lean', side: 'under' });
    expect(c.lineText).toEqual({ arrow: 'under', text: '45.5' });
    expect(c.tally).toBeNull();
    expect(c.groups.map((g) => g.rows.map((r) => r.state))).toEqual([
      ['agrees', 'agrees', 'fact'],
      ['agrees', 'agrees', 'fact', 'watch'],
      ['agrees', 'fact', 'fact'],
    ]);
    expect(c.split?.title).toBe('Checks split: 5 agree, 1 to watch');
    expect(c.split?.sentence).toBe('BUF is getting points: no kneel-downs if it trails.');
    expect(c.charts[0].bars.map((b) => b.state)).toEqual(['agrees', 'agrees']);
  });
  it('renders on the page: ✓ + ⚠ corner badges, the lean pill', () => {
    const e = evaluateAutoProp(allen('rush_yd', 45.5), B);
    const html = render(createElement(PropChecksView, { e, checks: c, market: null, loading: false, hint: false }));
    expect(html).toContain('QB rush yds checks');
    expect((html.match(/data-badge="agrees"/g) ?? []).length).toBeGreaterThanOrEqual(5);
    expect(html).toContain('data-badge="watch"');
    expect(html).toContain('Data leans UNDER');
    expect(html).not.toContain('data-tally');
  });
});

describe('QB pass yds (data) — Allen 225.5', () => {
  const c = build('pass_yd');
  it('"Data only", O/U, tally (avg + median = one idea; season + last 6 = one idea)', () => {
    expect(c.mode).toBe('data');
    expect(c.top).toEqual({ kind: 'data', yes: null });
    expect(c.lineText).toEqual({ arrow: null, text: 'O/U 225.5' });
    expect(c.tally?.text).toBe('5 checks · not tested');
    expect(c.dataNote).toBe('Not tested yet: sandbox test planned.');
    expect(c.howNote).toBe('No pressure or weather data in these checks.');
  });
  it('preview: real QB numbers (season + last 6, one source; Kobe 2026-12-14); key line = game script', () => {
    expect(preview(c)).toEqual([
      ['Josh’s typical game: **241** pass yds · **200** avg, last 4', 'mixed'], // median over 225.5, last-4 avg under → ⚠ (A2)
      ['GB allows **212** pass yds / game, 6th-fewest · **216** last 6', 'down'],
      ['BUF pass attempts **29.5 → 32.3** / game, last 3', 'up'],
      ['BUF +1.5, expected **24.0** pts → likely throwing late', 'up'],
    ]);
  });
  it('10 checks', () => {
    expect(rows(c)).toEqual([
      ['Him', [['Pass yds, last 4 avg', '200', 'mixed'], ['Median this season', '241', 'mixed'], ['Yds / attempt, season → last 4', '8.0 → 6.8', 'down']]],
      [
        'Matchup',
        [
          ['GB pass yds allowed, season', '212 · 6th-fewest', 'down'],
          ['GB pass yds allowed, last 6', '216 · 8th-fewest', 'down'],
          ['GB yds / attempt allowed', '6.3 · 3rd-fewest', 'down'],
          ['Game script: BUF +1.5', 'trails → throws late', 'up'],
        ],
      ],
      ['What changed', [['Team pass attempts, season → last 3', '29.5 → 32.3', 'up'], ['Team pass rate, season → last 3', '48% → 50%', 'up'], ['His snap share, last 3', '100%', 'fact']]],
    ]);
  });
  it('charts: GB pass yds allowed to QBs (season vs last 6, both real, tick) + where the yards go', () => {
    expect(chart(c, 0)).toEqual(['GB pass yds allowed / game', [['Season', '212', '6th-fewest', 'down', false], ['Last 6', '216', '8th-fewest', 'down', false]]]);
    expect(c.charts[0].tick).toBeCloseTo(233.42, 1);
    expect(chart(c, 1)).toEqual([
      'GB vs each receiver · rec yds / game, last 6 (where the yards go)',
      [['WR1s', '78', null, 'fact', false], ['WR2s', '40', null, 'fact', false], ['RBs (all)', '29', null, 'fact', false], ['WR3s', '25', null, 'fact', false], ['TE1s', '20', null, 'fact', false]],
    ]);
  });
  it('weeks: Att · Cmp · Y/A; GB = QB att faced + QB pass yds that game', () => {
    expect(c.his.cols).toEqual(['W', 'Opp', 'Pass yds', 'Att', 'Cmp', 'Y/A']);
    expect(c.his.rows.slice(0, 2).map((w) => [w.week, w.opp, w.value, w.hit, ...w.cells])).toEqual([
      [13, 'NE', 217, false, '31', '18', '7.0'],
      [12, 'KC', 81, false, '21', '10', '3.9'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'Att faced', 'QB that game']);
    expect(defRows(c)?.slice(0, 2)).toEqual([
      [13, 'NO', '24', [114, false, null]],
      [12, 'LAR', '23', [140, false, null]],
    ]);
  });
  it('More stats: pass rate + completion % allowed (real)', () => {
    expect(c.more.map((r) => [r.label, r.value])).toEqual([['BUF pass rate, season', '48%'], ['GB completion % allowed', '63% · 13th-fewest']]);
  });
  it('renders on a card + page: Data only chip, ▲ / ▼ badges, tally, O/U', () => {
    const e = evaluateAutoProp(allen('pass_yd', 225.5), B);
    const card = render(createElement(PropCard, { e, why: [], checks: c, book: null }));
    expect(card).toContain('data-data-only');
    expect(card).toContain('data-tally');
    expect(card).toMatch(/data-line-text[^>]*>O\/U 225\.5</);
    expect(card).toContain('data-log-bars');
    const html = render(createElement(PropChecksView, { e, checks: c, market: null, loading: false, hint: false }));
    expect(html).toContain('data-badge="up"');
    expect(html).toContain('data-badge="down"');
    expect(html).not.toContain('data-badge="agrees"');
    expect(html).not.toContain('Data leans');
  });
});

describe('QB pass attempts (data) — Allen 30.5', () => {
  const c = build('pass_att');
  it('preview + 8 checks + tally', () => {
    expect(preview(c)).toEqual([
      ['Josh’s typical game: **31** attempts · **29.5** avg, last 4', 'mixed'],
      ['GB faces **33.6** pass attempts / game, 10th-most · **32.0** last 6', 'up'],
      ['BUF pass rate **48% → 50%**, last 3', 'up'],
      ['BUF +1.5, expected **24.0** pts → throwing to catch up', 'up'],
    ]);
    expect(rows(c)).toEqual([
      ['Him', [['Attempts, last 4 avg', '29.5', 'mixed'], ['Median this season', '31.0', 'mixed']]],
      [
        'Matchup',
        [
          ['GB pass attempts faced, season', '33.6 · 10th-most', 'up'],
          ['GB pass attempts faced, last 6', '32.0 · 13th-most', 'up'],
          ['Game script: BUF +1.5', 'trails → throws late', 'up'],
        ],
      ],
      ['What changed', [['Team pass rate, season → last 3', '48% → 50%', 'up'], ['Team plays / game, season → last 3', '63.8 → 66.0', 'up'], ['His snap share, last 3', '100%', 'fact']]],
    ]);
    expect(c.tally?.text).toBe('4 checks · not tested');
  });
  it('chart, weeks (Pass % + Result), More stats', () => {
    expect(chart(c, 0)).toEqual(['GB pass attempts faced / game', [['Season', '33.6', '10th-most', 'up', false], ['Last 6', '32.0', '13th-most', 'up', false]]]);
    expect(c.charts[0].tick).toBeCloseTo(32.52, 2);
    expect(c.his.cols).toEqual(['W', 'Opp', 'Att', 'Pass %', 'Result']);
    expect(c.his.rows.slice(0, 2).map((w) => [w.week, w.value, ...w.cells])).toEqual([
      [13, 31, '54%', 'L 24–26'],
      [12, 21, '33%', 'W 13–10'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'Pass yds', 'QB that game']);
    expect(defRows(c)?.slice(0, 2)).toEqual([
      [13, 'NO', '114', [24, false, null]],
      [12, 'LAR', '140', [23, false, null]],
    ]);
    expect(c.more.map((r) => [r.label, r.value])).toEqual([['BUF carries / game', '32.4']]);
  });
});

describe('QB completions (data) — Allen 19.5', () => {
  const c = build('pass_cmp');
  it('preview: season / last 6 split → ⚠ mixed (A5); key = his cmp % · GB completion % allowed', () => {
    expect(preview(c)).toEqual([
      ['Josh’s typical game: **20** completions · **16.5** avg, last 4', 'mixed'],
      ['GB allows **21.0** completions / game, 10th-most · **19.3** last 6', 'mixed'],
      ['BUF pass attempts **29.5 → 32.3** / game, last 3', 'up'],
      ['His completion % **63%** · GB allows **63%**', 'fact'],
    ]);
  });
  it('10 checks + tally', () => {
    expect(rows(c)).toEqual([
      ['Him', [['Completions, last 4 avg', '16.5', 'mixed'], ['Median this season', '20.0', 'mixed'], ['Completion %, season → last 4', '63% → 56%', 'down']]],
      [
        'Matchup',
        [
          ['GB completions allowed, season', '21.0 · 10th-most', 'up'],
          ['GB completions allowed, last 6', '19.3 · tied 11th-fewest', 'down'],
          ['GB completion % allowed', '63% · 13th-fewest', 'down'],
          ['Game script: BUF +1.5', 'trails → short throws', 'up'],
        ],
      ],
      ['What changed', [['Team pass attempts, season → last 3', '29.5 → 32.3', 'up'], ['Short-area target share (RB + TE), season → last 3', '44% → 43%', 'fact'], ['His snap share, last 3', '100%', 'fact']]],
    ]);
    expect(c.tally?.text).toBe('5 checks · not tested'); // the typical-game pair is ⚠ mixed → no vote
  });
  it('charts, weeks, More stats', () => {
    expect(chart(c, 0)).toEqual(['GB completions allowed / game', [['Season', '21.0', '10th-most', 'up', false], ['Last 6', '19.3', 'tied 11th-fewest', 'down', false]]]);
    expect(chart(c, 1)).toEqual([
      'GB vs each receiver · catches / game, last 6',
      [['WR1s', '5.7', null, 'fact', false], ['RBs (all)', '4.0', null, 'fact', false], ['WR2s', '2.8', null, 'fact', false], ['WR3s', '2.5', null, 'fact', false], ['TE1s', '1.7', null, 'fact', false]],
    ]);
    expect(c.his.cols).toEqual(['W', 'Opp', 'Cmp', 'Att', 'Cmp %']);
    expect(c.his.rows[0].cells).toEqual(['31', '58%']);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'Att faced', 'QB that game']);
    expect(defRows(c)?.[0]).toEqual([13, 'NO', '24', [12, false, null]]);
    expect(c.more.map((r) => [r.label, r.value])).toEqual([['BUF pass rate, season', '48%']]);
  });
});

describe('QB passing allowed = REAL QB numbers (Kobe 2026-12-14), "derived" only where no real number exists', () => {
  it('pass yds / attempts / completions: season + last 6 both from QB_ALLOWED (one source), no "derived" label', () => {
    for (const stat of ['pass_yd', 'pass_att', 'pass_cmp'] as const) {
      const c = build(stat);
      const all = [...c.preview.map((p) => p.label), ...c.groups.flatMap((g) => g.rows.map((r) => r.label)), ...c.more.map((r) => r.label), ...c.charts.flatMap((ch) => [ch.title, ...ch.bars.map((b) => b.label)])];
      expect(all.filter((l) => /derived/i.test(l)), stat).toEqual([]);
    }
    // Same number in the season row and the season chart bar (QB lines: 212 gross, not the 195 net box score).
    const yds = build('pass_yd');
    expect(yds.groups[1]?.rows[0]).toMatchObject({ label: 'GB pass yds allowed, season', value: '212 · 6th-fewest' });
    expect(yds.charts[0]?.bars[0]).toMatchObject({ label: 'Season', display: '212' });
  });
  it('pass TDs: red-zone throws faced has no real number → stays derived and says so', () => {
    const c = build('pass_td');
    expect(c.groups[1]?.rows.map((r) => r.label)).toContain('GB red-zone targets allowed / game (derived)');
    expect(c.info.rzA?.text).toMatch(/^Throws aimed at receivers inside the 20 .*Derived:/);
  });
});

describe('QB pass TDs (data; counts) — Allen 1.5', () => {
  const c = build('pass_td');
  it('preview: counts, not averages; key = implied points', () => {
    expect(preview(c)).toEqual([
      ['Threw **2+ TDs in 1 of last 4** · 5 of 12 this season', 'down'],
      ['GB allows **1.4** pass TDs / game, tied 13th-fewest · **1.7** last 6', 'mixed'],
      ['BUF red-zone pass share **37% → 36%**, last 3', 'down'],
      ['BUF implied **24.0** pts (avg 27.6)', 'down'],
    ]);
  });
  it('9 checks + tally (2+ TD last 4 + season = one idea)', () => {
    expect(rows(c)).toEqual([
      ['Him', [['2+ TD games, last 4', '1 of 4', 'down'], ['2+ TD games, season', '5 of 12', 'down'], ['0-TD games, season', '2 of 12', 'fact']]],
      [
        'Matchup',
        [
          ['GB pass TDs allowed / game', '1.4 · tied 13th-fewest', 'down'],
          ['GB red-zone targets allowed / game (derived)', '3.5 · tied 9th-fewest', 'down'],
          ['BUF implied points vs avg', '24.0 vs 27.6', 'down'],
        ],
      ],
      ['What changed', [['Team red-zone pass share, season → last 3', '37% → 36%', 'down'], ['Team red-zone trips / game, season → last 3', '3.9 → 3.7', 'down'], ['His snap share, last 3', '100%', 'fact']]],
    ]);
    expect(c.tally?.text).toBe('6 checks · not tested');
  });
  it('count bars vs 1.5, chart, weeks (Att + RZ trips; QB that game), More stats', () => {
    expect(c.bars.line).toBe(1.5);
    expect(c.bars.bars.map((b) => [b.value, b.hit])).toEqual([[2, true], [1, false], [1, false], [1, false], [0, false], [2, true]]);
    expect(chart(c, 0)).toEqual(['GB pass TDs allowed / game', [['Season', '1.4', 'tied 13th-fewest', 'down', false], ['Last 6', '1.7', 'tied 16th-most', 'fact', false]]]);
    expect(c.charts[0].tick).toBeCloseTo(1.48, 2);
    expect(c.his.cols).toEqual(['W', 'Opp', 'TD', 'Att', 'RZ trips']);
    expect(c.his.rows.slice(0, 2).map((w) => [w.week, w.value, ...w.cells])).toEqual([
      [13, 2, '31', '3'],
      [12, 0, '21', '3'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'Pass TD', 'QB that game']);
    expect(defRows(c)?.slice(0, 2)).toEqual([
      [13, 'NO', '2', [2, true, null]],
      [12, 'LAR', '0', [0, false, null]],
    ]);
    expect(c.more.map((r) => [r.label, r.value])).toEqual([['His rush TDs, season (context)', '11'], ['BUF points / game', '29.2']]);
  });
});

describe('QB interceptions (data, yes / no style, never a lean) — Allen 0.5', () => {
  const c = build('pass_int');
  it('top = "Data only" + "Threw an INT in 75%"; O/U 0.5; INT words on the tally', () => {
    expect(c.yes).toBe('int');
    expect(c.top).toEqual({ kind: 'data', yes: { rate: 'Threw an INT in 75%' } });
    expect(c.lineText).toEqual({ arrow: null, text: 'O/U 0.5' });
    expect([c.tally?.upText, c.tally?.text]).toEqual(['▲ 4 point toward an INT', '4 checks · not tested']);
    expect(c.dataNote).toBe('No lean ever: the price is the signal.');
  });
  it('preview + 6 checks', () => {
    expect(preview(c)).toEqual([
      ['Threw an INT in **4 of last 4** · 9 of 12 this season', 'up'],
      ['GB makes **1.3** INTs / game, 2nd-most', 'up'],
      ['BUF pass attempts **29.5 → 32.3** / game, last 3', 'up'],
      ['BUF +1.5, expected **24.0** pts → may force throws late', 'up'],
    ]);
    expect(rows(c)).toEqual([
      ['Him', [['Games with an INT, last 4', '4 of 4', 'up'], ['Games with an INT, season', '9 of 12', 'fact'], ['INTs per 100 attempts, season', '3.4', 'fact']]],
      ['Matchup', [['GB INTs made / game', '1.3 · 2nd-most', 'up'], ['Game script: BUF +1.5', 'trails → riskier throws', 'up']]],
      ['What changed', [['Team pass attempts, season → last 3', '29.5 → 32.3', 'up']]],
    ]);
  });
  it('count bars vs 0.5, chart, weeks, More stats, no ladder on the Market card', () => {
    expect(c.bars.line).toBe(0.5);
    expect(c.bars.bars.every((b) => b.hit)).toBe(true);
    expect(chart(c, 0)).toEqual(['GB INTs made / game', [['Season', '1.3', '2nd-most', 'up', false], ['Last 6', '1.2', 'tied 7th-most', 'fact', false]]]);
    expect(c.his.cols).toEqual(['W', 'Opp', 'INT', 'Att']);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'INTs made', 'QB that game']);
    expect(defRows(c)?.slice(0, 2)).toEqual([
      [13, 'NO', '1', [1, true, null]],
      [12, 'LAR', '1', [1, true, null]],
    ]);
    expect(c.more.map((r) => [r.label, r.value])).toEqual([['Fumbles lost, season', '1']]);
    const m = marketFor(c, '4984', [{ playerId: '4984', stat: 'pass_int', open: { target: 0.5, over: null, under: null }, current: null }], true);
    expect(m?.ladder).toBeNull();
    expect(m?.book).toBeNull();
  });
  it('renders on a card: Data only, "Threw an INT in 75%", Book % when priced, the INT tally', () => {
    const e = evaluateAutoProp(allen('pass_int', 0.5), B);
    const card = render(createElement(PropCard, { e, why: [], checks: c, book: 0.58 }));
    expect(card).toContain('data-data-only');
    expect(card).toContain('Threw an INT in 75%');
    expect(card).toMatch(/Book <b[^>]*>58%<\/b>/);
    expect(card).toMatch(/data-line-text[^>]*>O\/U 0\.5</);
    expect(card).toContain('toward an INT');
  });
});

describe('QB anytime TD (data, yes / no; his own TDs) — Allen 0.5', () => {
  const c = build('anytime_td');
  it('top = "Data only" + "Scored in 58%"; the season % as the line; no tally (A4); the rushing-TDs-only note (A10)', () => {
    expect(c.yes).toBe('td');
    expect(c.top).toEqual({ kind: 'data', yes: { rate: 'Scored in 58%' } });
    expect(c.lineText).toEqual({ arrow: null, text: '58%' });
    expect(c.tally).toBeNull();
    expect(c.note).toBe('Rushing TDs only — his passing TDs don’t count.');
    expect(c.dataNote).toBe('One-way price: no over / under.');
  });
  it('preview: key line 4 = red-zone carries · share of the team’s', () => {
    expect(preview(c)).toEqual([
      ['Scored in **2 of last 6** · 7 of 12 this season', 'mixed'], // 58% season > 50%, last 6 33% < 50% → ⚠ (A4)
      ['GB allows **0.3** red-zone QB carries / game, tied 3rd-fewest', 'down'],
      ['Red-zone carries **1.9 → 1.3** / game, last 3', 'down'],
      ['**1.3** red-zone carries / game · **17%** of BUF’s, last 3', 'fact'],
    ]);
  });
  it('7 checks', () => {
    expect(rows(c)).toEqual([
      ['Him', [['Games with a TD, season · last 6', '7 of 12 · 2 of 6', 'mixed'], ['Red-zone carries / game, season', '1.9', 'fact']]],
      [
        'Matchup',
        [
          ['GB red-zone QB carries allowed / game', '0.3 · tied 3rd-fewest', 'down'],
          ['GB QB rush TDs allowed / game', '0.0 · tied fewest', 'down'],
          ['BUF implied points vs avg', '24.0 vs 27.6', 'down'],
        ],
      ],
      ['What changed', [['Red-zone carries, season → last 3', '1.9 → 1.3', 'down'], ['Team red-zone carry share, last 3', '64%', 'fact']]],
    ]);
  });
  it('count bars vs 0.5, chart, weeks (QB RZ car + QB TD), More stats', () => {
    expect(c.bars.bars.map((b) => [b.value, b.hit])).toEqual([[1, true], [0, false], [2, true], [0, false], [0, false], [0, false]]);
    expect(chart(c, 0)).toEqual(['GB vs QBs · red-zone carries / game', [['Season', '0.3', 'tied 3rd-fewest', 'down', false], ['Last 6', '0.3', 'tied 5th-fewest', 'fact', false]]]);
    expect(c.his.cols).toEqual(['W', 'Opp', 'TD', 'Car', 'RZ car']);
    expect(c.his.rows.slice(0, 2).map((w) => [w.week, w.value, w.hit, ...w.cells])).toEqual([
      [13, 0, false, '8', '3'],
      [12, 0, false, '7', '1'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'QB RZ car', 'QB TD']);
    expect(defRows(c)?.[0]).toEqual([13, 'NO', '1', [0, false, null]]);
    expect(c.more.map((r) => [r.label, r.value])).toEqual([['BUF rush TDs / game', '1.9']]);
  });
});

describe('no look-ahead', () => {
  it('week 14 numbers ignore week 14+ rows (a fake huge W14 game changes nothing)', () => {
    const before = build('pass_yd');
    const player = B.players[0];
    const fake = { ...player, games: [...player.games, { ...player.games[player.games.length - 1], week: 14, opp: 'GB', passYd: 999, passAtt: 99 }] };
    const B2 = { ...B, players: [fake], defenseLog: [...B.defenseLog, { ...B.defenseLog[0], team: 'GB', week: 14, pass_yds: 999, int: 9, pass_td: 9 }] };
    const after = propChecks(evaluateAutoProp(allen('pass_yd', 225.5), B2), B2, ODDS);
    expect(after?.groups).toEqual(before.groups);
    expect(after?.preview).toEqual(before.preview);
  });
});
