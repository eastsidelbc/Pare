/**
 * Round 04 Part B (B-rb): RB rush yds · rush attempts · rush + rec yds · rec yds · anytime TD on
 * real data — Blake Corum, LAR @ SF, Week 14 (fixtures/rb/corum-w14-rb.json: the local
 * /api/leans/data bundle with weeks 1–13 final, his real W14 book lines in `_lines`, the game's
 * opener in `_market`). Each prop: the 4 preview lines (text + badge state), the HIM / MATCHUP /
 * WHAT CHANGED rows, the tally, charts, his + the defense's week columns, More stats, lean mode.
 *
 * Every real W14 line reads "No lean" (v1) or "Data only", so the ✓ / ⚠ path is also checked on
 * the same data at higher what-if lines (labelled as such; not lines the book posted).
 */
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import PropCard from '@/components/leans/PropCard';
import PropChecksView from '@/components/leans/PropChecksView';
import { evaluateAutoProp } from '../autoProps';
import type { GameMarket } from '../market';
import { configFor, leanModeOf, marketFor, openingOdds, propChecks, type MarketLine, type PropChecks } from '../propChecks';
import { RB_CONFIGS } from '../propChecks/rb';
import { hydrateBundle } from '../tables';
import type { LeansBundle, PropStat, SavedProp } from '../types';
import raw from './fixtures/rb/corum-w14-rb.json';
import { render } from './renderFixtures';

const B = hydrateBundle(raw as unknown as LeansBundle);
/** W14 opener: SF +1.5 at home (LAR −1.5), total 49.5 → LAR implied 25.5. */
const ODDS = openingOdds(raw._market as unknown as GameMarket, null, 'LAR', 'SF');
const LINES = raw._lines as unknown as MarketLine[];
/** Kickoff (21:25Z) passed when the feed was read: the page reads the OPENER = the real line. */
const openLine = (stat: PropStat) => LINES.find((l) => l.stat === stat)?.open?.target ?? Number.NaN;

const prop = (stat: PropStat, line: number = openLine(stat)): SavedProp => ({
  id: `2026-w14-LAR-SF~11586~${stat}`, gameId: '2026-w14-LAR-SF', week: 14, playerId: '11586', playerName: 'Blake Corum', position: 'RB', team: 'LAR', opp: 'SF',
  home: false, stat, side: 'over', line, createdAt: '2026-12-13T00:00:00.000Z',
});
const build = (stat: PropStat, line?: number) => {
  const e = evaluateAutoProp(prop(stat, line), B);
  return { e, c: propChecks(e, B, ODDS) as PropChecks };
};
const rows = (c: PropChecks) => c.groups.map((g) => [g.title, g.rows.map((r) => [r.label, r.value, r.state])]);
const preview = (c: PropChecks) => c.preview.map((p) => [p.label, p.state]);
const bars = (c: PropChecks, key: string) => c.charts.find((x) => x.key === key)?.bars.map((b) => [b.label, b.display, b.rank ?? null, !!b.mine, b.state]);
const his = (c: PropChecks, n = 2) => c.his.rows.slice(0, n).map((w) => [w.week, w.opp, w.value, w.hit, ...w.cells]);
const who = (c: PropChecks) => c.def?.rows.map((w) => [w.week, w.faced, w.allowed, ...w.extra, w.who === null ? null : 'text' in w.who ? w.who.text : [w.who.value, w.who.over, w.who.name]]);

describe('fixture + registry', () => {
  it('the real W14 lines (openers): rush 76.5 · carries 17.5 · rush + rec 96.5 · rec yds 15.5 · TD 0.5', () => {
    expect(['rush_yd', 'rush_att', 'rush_rec_yd', 'rec_yd', 'anytime_td'].map((s) => openLine(s as PropStat))).toEqual([76.5, 17.5, 96.5, 15.5, 0.5]);
  });
  it('six RB markets, each lean mode = the live gate', () => {
    expect(RB_CONFIGS.map((c) => `${c.stat}:${c.position}:${c.leanMode}`)).toEqual([
      'rec:RB:lean',
      'rush_yd:RB:lean',
      'rush_att:RB:data',
      'rush_rec_yd:RB:lean',
      'rec_yd:RB:lean',
      'anytime_td:RB:data',
    ]);
    for (const c of RB_CONFIGS) expect(c.leanMode).toBe(leanModeOf(c.stat, c.position));
    for (const s of ['rush_yd', 'rush_att', 'rush_rec_yd', 'rec_yd', 'anytime_td'] as const) expect(configFor({ prop: prop(s) })?.stat).toBe(s);
  });
  it('every RB config: 4 preview lines, 9 / 8 / 9 / 10 / 9 checks, keys unique per list', () => {
    const counts = RB_CONFIGS.slice(1).map((c) => [c.preview.length, c.groups.reduce((s, g) => s + g.rows.length, 0)]);
    expect(counts).toEqual([[4, 9], [4, 8], [4, 9], [4, 10], [4, 9]]);
    for (const c of RB_CONFIGS) {
      const keys = c.groups.flatMap((g) => g.rows.map((r) => r.key));
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});

// ── RB rush yds ─────────────────────────────────────────────────────────

describe('RB rush yds (Corum 76.5, real) — no lean', () => {
  const { e, c } = build('rush_yd');

  it('lean mode, v1 = none (4 of 4 over, season under, SF tier Avoid): "O/U 76.5", No lean, the tally', () => {
    expect(c.mode).toBe('lean');
    expect(e.lean?.verdict).toBe('none');
    expect(c.top).toEqual({ kind: 'none' });
    expect(c.lineText).toEqual({ arrow: null, text: 'O/U 76.5' });
    // SF season + last 6 = one idea ("defAllow"); the typical-game pair is mixed (no vote) → 5 votes.
    expect(c.tally?.text).toBe('5 checks · not tested');
    expect(c.split).toBeNull();
  });
  it('preview: avg · SF allowance (season + last 6 agree → ▼) · game script · carries trend', () => {
    expect(preview(c)).toEqual([
      ['Blake’s typical game: **66** rush yds · **112** avg, last 4', 'mixed'], // median under, last 4 over (A2)
      ['SF allows **70** RB rush yds / game, 6th-fewest · **61** last 6', 'down'],
      ['LAR favored by **1.5**, implied **25.5** → leading teams run more', 'up'],
      ['Carries **12.8 → 19.8** / game, last 4', 'up'],
    ]);
  });
  it('checks (9): HIM · MATCHUP (one merged game-script row) · WHAT CHANGED', () => {
    expect(rows(c)).toEqual([
      ['Him', [['Rush yds, last 4 avg', '112', 'mixed'], ['Median this season', '66', 'mixed'], ['Carries / game, season → last 4', '12.8 → 19.8', 'up']]],
      [
        'Matchup',
        [
          ['SF RB rush yds allowed, season', '70 · 6th-fewest', 'down'],
          ['SF RB rush yds allowed, last 6', '61 · 5th-fewest', 'down'],
          ['SF yds per carry allowed to RBs', '3.5 · 3rd-fewest', 'down'],
          ['Game script: LAR −1.5, implied 25.5', 'leads → runs', 'up'],
        ],
      ],
      ['What changed', [['Share of LAR carries, season → last 3', '43% → 57%', 'up'], ['Share of LAR RB carries, season → last 3', '47% → 61%', 'fact']]],
    ]);
  });
  it('charts: SF vs all RBs (season vs last 6, league tick) + LAR backfield carry split (his bar gold)', () => {
    expect(c.charts.map((x) => x.title)).toEqual(['SF vs all RBs · rush yds / game', 'LAR backfield · share of carries, last 3']);
    expect(bars(c, 'oppRb')).toEqual([
      ['Season', '70', '6th-fewest', false, 'down'],
      ['Last 6', '61', '5th-fewest', false, 'down'],
    ]);
    expect(c.charts[0].tick).toBeCloseTo(93.2, 1);
    expect(bars(c, 'split')).toEqual([
      ['B. Corum', '57%', null, true, 'fact'],
      ['K. Williams', '23%', null, false, 'fact'],
      ['R. Rivers', '13%', null, false, 'fact'],
      ['QBs', '5%', null, false, 'fact'],
      ['Others', '3%', null, false, 'fact'],
    ]);
  });
  it('week by week: his W · Opp · Yds · Car · YPC · Car share · Result; SF: RB car + RB yds (two columns) + lead back (most carries, his rush yds)', () => {
    expect(c.his.cols).toEqual(['W', 'Opp', 'Yds', 'Car', 'YPC', 'Car share', 'Result']);
    expect(his(c)).toEqual([
      [13, 'KC', 107, true, '19', '5.6', '70%', 'L 10–17'],
      [12, 'GB', 184, true, '32', '5.8', '68%', 'W 26–13'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'RB car', 'RB yds', 'Lead back']);
    expect(who(c)).toEqual([
      [13, 'NYG', '16', '46', [21, false, 'Devin Singletary']],
      [12, 'SEA', '23', '85', [58, false, 'Zach Charbonnet']],
      [11, 'MIN', '19', '68', [38, false, 'Jordan Mason']],
      [10, 'DAL', '18', '71', [63, false, 'Javonte Williams']],
      [9, 'LV', '12', '22', [25, false, 'Ashton Jeanty']],
      [7, 'ATL', '22', '72', [63, false, 'Bijan Robinson']],
    ]);
  });
  it('more stats: rush rate · YPC trend · yds after contact · broken tackles · rushing 1st downs · QB share', () => {
    expect(c.more.map((r) => [r.label, r.value, r.state])).toEqual([
      ['LAR rush rate', '46% · 16th-most', 'fact'],
      ['His yds per carry, season → last 4', '5.4 → 5.7', 'fact'],
      ['Yds after contact / carry', '2.1', 'fact'],
      ['Broken tackles / game', '0.5', 'fact'],
      ['Rushing 1st downs / game', '3.3', 'fact'],
      ['QB share of LAR carries', '6%', 'fact'],
    ]);
  });
  it('game-log bars vs 76.5 (no lean: green = went over) + info texts', () => {
    expect(c.bars.bars.map((b) => [b.week, b.value, b.hit])).toEqual([
      [7, 93, true],
      [8, 73, false],
      [9, 58, false],
      [10, 100, true],
      [12, 184, true],
      [13, 107, true],
    ]);
    expect(c.info.avg.text).toContain('The line is 76.5: the over needs 77 or more yards, the under 76 or fewer.');
    expect(Object.keys(c.info)).toEqual(expect.arrayContaining(c.groups.flatMap((g) => g.rows.map((r) => r.key))));
  });
  it('Market card: 2026 feed unpriced → no book %; his rate, line move (opener after kickoff), ladder ± 5', () => {
    const m = marketFor(c, '11586', LINES, true);
    expect(m?.book).toBeNull();
    expect(m?.rate).toMatchObject({ hits: 5, games: 12 }); // 79 · 93 · 100 · 184 · 107
    expect(m?.move).toBe('opened 76.5');
    expect(m?.ladder?.map((l) => [l.line, l.hits, l.on])).toEqual([[71.5, 6, false], [76.5, 5, true], [81.5, 4, false]]);
  });
});

describe('RB rush yds, a lean (same data, what-if line 115.5 → v1 UNDER)', () => {
  const { e, c } = build('rush_yd', 115.5);
  it('✓ / ⚠ instead of ▲ / ▼, no tally, the split names the strongest watch row', () => {
    expect(e.lean?.verdict).toBe('under');
    expect(c.lineText).toEqual({ arrow: 'under', text: '115.5' });
    expect(c.groups.map((g) => g.rows.map((r) => r.state))).toEqual([
      ['agrees', 'agrees', 'watch'],
      ['agrees', 'agrees', 'agrees', 'watch'],
      ['watch', 'fact'],
    ]);
    expect(c.tally).toBeNull();
    expect(c.split?.title).toBe('Checks split: 5 agree, 3 to watch');
    expect(c.split?.sentence).toBe('His share of LAR carries went from 43% to 57% the last 3 games.');
    expect(bars(c, 'oppRb')?.map((b) => b[4])).toEqual(['agrees', 'agrees']);
  });
});

// ── RB rush attempts ────────────────────────────────────────────────────

describe('RB rush attempts (Corum 17.5, real) — Data only', () => {
  const { e, c } = build('rush_att');

  it('data mode: "Data only" chip, never a lean, "O/U 17.5", the tally (SF season + last 6 = one vote)', () => {
    expect(c.mode).toBe('data');
    expect(e.lean?.verdict).toBe('none');
    expect(c.top).toEqual({ kind: 'data', yes: null });
    expect(c.leanSide).toBeNull();
    expect(c.lineText).toEqual({ arrow: null, text: 'O/U 17.5' });
    expect(c.tally?.text).toBe('3 checks · not tested');
    expect(c.dataNote).toBe('Not tested yet: sandbox test planned.');
  });
  it('preview: avg carries · RB carries vs SF · carry share · team carries (3 × 4 = his expected carries)', () => {
    expect(preview(c)).toEqual([
      ['Blake’s typical game: **11** carries · **19.8** avg, last 4', 'mixed'],
      ['Teams run **20.1** RB carries / game vs SF, tied 8th-fewest · **18.3** last 6', 'down'],
      ['Carry share **43% → 57%**, last 3', 'up'],
      ['LAR runs **30.2** carries / game (team)', 'fact'],
    ]);
  });
  it('checks (8): HIM avg · median; MATCHUP season · last 6 · script · team carries; WHAT CHANGED shares', () => {
    expect(rows(c)).toEqual([
      ['Him', [['Carries, last 4 avg', '19.8', 'mixed'], ['Median carries this season', '11', 'mixed']]],
      [
        'Matchup',
        [
          ['RB carries vs SF, season', '20.1 · 8th-fewest', 'down'],
          ['RB carries vs SF, last 6', '18.3 · 5th-fewest', 'down'],
          ['Game script: LAR −1.5, implied 25.5', 'leads → runs', 'up'],
          ['LAR team carries / game', '30.2 · 4th-most', 'fact'],
        ],
      ],
      ['What changed', [['Share of LAR carries, season → last 3', '43% → 57%', 'up'], ['Share of LAR RB carries, season → last 3', '47% → 61%', 'fact']]],
    ]);
  });
  it('charts: SF carries faced (league tick) + the carry split', () => {
    expect(c.charts.map((x) => x.title)).toEqual(['SF vs all RBs · carries faced / game', 'LAR backfield · share of carries, last 3']);
    expect(bars(c, 'oppRb')).toEqual([
      ['Season', '20.1', 'tied 8th-fewest', false, 'down'],
      ['Last 6', '18.3', '5th-fewest', false, 'down'],
    ]);
    expect(c.charts[0].tick).toBeCloseTo(22.4, 1);
  });
  it('week by week: his Car (dot) · Team car · Car share · Result; SF RB car + the lead back’s carries vs 17.5', () => {
    expect(c.his.cols).toEqual(['W', 'Opp', 'Car', 'Team car', 'Car share', 'Result']);
    expect(his(c)).toEqual([
      [13, 'KC', 19, true, '27', '70%', 'L 10–17'],
      [12, 'GB', 32, true, '47', '68%', 'W 26–13'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'RB car', 'Lead back']);
    expect(who(c)?.map((w) => [w[0], w[2], w[3]])).toEqual([
      [13, '16', [8, false, 'Devin Singletary']],
      [12, '23', [15, false, 'Zach Charbonnet']],
      [11, '19', [11, false, 'Jordan Mason']],
      [10, '18', [16, false, 'Javonte Williams']],
      [9, '12', [6, false, 'Ashton Jeanty']],
      [7, '22', [20, true, 'Bijan Robinson']],
    ]);
  });
  it('more stats: rush rate · QB share · SF YPC allowed · his YPC; Market ladder ± 2', () => {
    expect(c.more.map((r) => [r.label, r.value])).toEqual([
      ['LAR rush rate', '46% · 16th-most'],
      ['QB share of LAR carries', '6%'],
      ['SF yds per carry allowed to RBs', '3.5 · 3rd-fewest'],
      ['His yds per carry', '5.4'],
    ]);
    expect(marketFor(c, '11586', LINES, true)?.ladder?.map((l) => l.line)).toEqual([15.5, 17.5, 19.5]);
  });
});

// ── RB rush + rec yds ───────────────────────────────────────────────────

describe('RB rush + rec yds (Corum 96.5, real) — no lean', () => {
  const { e, c } = build('rush_rec_yd');

  it('lean mode, v1 none: "O/U 96.5", tally (season + last 6 = one idea), game script = fact', () => {
    expect(c.mode).toBe('lean');
    expect(e.lean?.verdict).toBe('none');
    expect(c.lineText).toEqual({ arrow: null, text: 'O/U 96.5' });
    expect(c.tally?.text).toBe('4 checks · not tested');
  });
  it('preview: avg total · SF season only · touch share · SF last 6 (the key line)', () => {
    expect(preview(c)).toEqual([
      ['Blake’s typical game: **73** total yds · **123** avg, last 4', 'mixed'],
      ['SF allows **104** RB scrimmage yds / game, 3rd-fewest', 'down'],
      ['Touch share **23% → 41%**, last 3', 'up'],
      ['SF last 6: **83** RB scrimmage yds / game, 2nd-fewest', 'down'],
    ]);
  });
  it('checks (9)', () => {
    expect(rows(c)).toEqual([
      ['Him', [['Total yds, last 4 avg', '123', 'mixed'], ['Season hit % vs line', '8 of 12 under', 'down'], ['Touches / game, season → last 4', '14.3 → 21.5', 'fact']]],
      [
        'Matchup',
        [
          ['SF RB scrimmage yds allowed, season', '104 · 3rd-fewest', 'down'],
          ['SF RB scrimmage yds allowed, last 6', '83 · 2nd-fewest', 'down'],
          ['SF yds per touch allowed to RBs', '4.0 · 3rd-fewest', 'down'],
          ['Game script: mixed (implied 25.5)', 'LAR −1.5', 'fact'],
        ],
      ],
      ['What changed', [['Touch share of LAR, season → last 3', '23% → 41%', 'up'], ['Share of LAR RB work, season → last 3', '43% → 58%', 'fact']]],
    ]);
  });
  it('charts: SF scrimmage yds (tick) + the touch split', () => {
    expect(c.charts.map((x) => x.title)).toEqual(['SF vs all RBs · scrimmage yds / game', 'LAR backfield · share of touches, last 3']);
    expect(bars(c, 'oppRb')?.map((b) => b.slice(0, 3))).toEqual([['Season', '104', '3rd-fewest'], ['Last 6', '83', '2nd-fewest']]);
    expect(c.charts[0].tick).toBeCloseTo(125.4, 1);
    expect(bars(c, 'split')?.find((b) => b[3])?.slice(0, 2)).toEqual(['B. Corum', '41%']);
  });
  it('week by week: his Total · Rush · Rec · Touches · Share · Result; SF RB yds + lead back (most touches, total)', () => {
    expect(c.his.cols).toEqual(['W', 'Opp', 'Total', 'Rush', 'Rec', 'Touches', 'Share', 'Result']);
    expect(his(c)).toEqual([
      [13, 'KC', 110, true, '107', '3', '21', '44%', 'L 10–17'],
      [12, 'GB', 205, true, '184', '21', '34', '51%', 'W 26–13'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'RB yds', 'Lead back']);
    expect(who(c)?.map((w) => [w[0], w[2], w[3]])).toEqual([
      [13, '60', [32, false, 'Devin Singletary']],
      [12, '104', [70, false, 'Zach Charbonnet']],
      [11, '90', [37, false, 'Jordan Mason']],
      [10, '77', [67, false, 'Javonte Williams']],
      [9, '17', [20, false, 'Ashton Jeanty']],
      [7, '150', [122, true, 'Bijan Robinson']],
    ]);
  });
  it('more stats', () => {
    expect(c.more.map((r) => [r.label, r.value])).toEqual([
      ['Rush · rec yds / game', '69.8 · 11.8'],
      ['LAR pass rate', '54% · 16th-least'],
      ['Yds per carry · per catch', '5.4 · 8.4'],
      ['Broken tackles / game', '0.5'],
      ['1st downs / game (rush + rec)', '3.7'],
    ]);
  });
  it('a lean (what-if 120.5 → UNDER): ✓ / ⚠, game script stays a fact', () => {
    const w = build('rush_rec_yd', 120.5);
    expect(w.e.lean?.verdict).toBe('under');
    expect(w.c.groups.map((g) => g.rows.map((r) => r.state))).toEqual([
      ['mixed', 'agrees', 'fact'], // typical game: median under 120.5, last-4 avg over → ⚠ mixed (A2)
      ['agrees', 'agrees', 'agrees', 'fact'],
      ['watch', 'fact'],
    ]);
    expect(w.c.split?.sentence).toBe('His touch share jumped from 23% to 41% the last 3 games.');
  });
});

// ── RB rec yds ──────────────────────────────────────────────────────────

describe('RB rec yds (Corum 15.5, real) — the receptions page in yards, no lean', () => {
  const { e, c } = build('rec_yd');

  it('lean mode, v1 none, "O/U 15.5", tally', () => {
    expect(c.mode).toBe('lean');
    expect(e.lean?.verdict).toBe('none');
    expect(c.lineText).toEqual({ arrow: null, text: 'O/U 15.5' });
    expect(c.tally?.text).toBe('7 checks · not tested');
  });
  it('preview: typical game (median 8 < 15.5 → ▼) · SF allows (season most, last 6 fewest → ⚠) · snaps · key = yds after catch / catch', () => {
    expect(preview(c)).toEqual([
      ['Blake’s typical game: **8** rec yds · **11** avg, last 4', 'down'],
      ['SF allows **34** RB rec yds / game, 14th-most · **22** last 6', 'mixed'],
      ['Snaps **40% → 68%**, last 3', 'up'],
      ['**9.3** yds after catch / catch', 'fact'],
    ]);
  });
  it('checks (10): the receptions rows, catches → yards, catch rate → yds per target', () => {
    expect(rows(c)).toEqual([
      ['Him', [['Rec yds, last 4 avg', '11', 'down'], ['Median this season', '8', 'down'], ['Targets / game, season → last 4', '2.2 → 2.8', 'fact']]],
      [
        'Matchup',
        [
          ['SF RB rec yds allowed, season', '34 · 14th-most', 'up'],
          ['SF RB rec yds allowed, last 6', '22 · 4th-fewest', 'down'],
          ['SF yds per target allowed to RBs', '5.5 · 12th-fewest', 'down'],
          ['LAR implied points (avg 23.5)', '25.5', 'up'],
        ],
      ],
      [
        'What changed',
        [['Share of LAR targets, season → last 3', '6% → 13%', 'up'], ['Snaps, season → last 3', '40% → 68%', 'up'], ['Share of LAR RB targets, season → last 3', '31% → 43%', 'fact']],
      ],
    ]);
  });
  it('charts: SF vs all RBs rec yds (tick) + SF vs each receiver (RBs = all backs, his group)', () => {
    expect(c.charts.map((x) => x.title)).toEqual(['SF vs all RBs · rec yds / game', 'SF vs each receiver · rec yds / game, last 6']);
    expect(c.charts[0].tick).toBeCloseTo(32.2, 1);
    expect(bars(c, 'receivers')?.map((b) => [b[0], b[1], b[3]])).toEqual([
      ['WR1s', '74', false],
      ['TE1s', '48', false],
      ['WR3s', '41', false],
      ['WR2s', '35', false],
      ['RBs (all)', '22', true],
    ]);
  });
  it('week by week: his Rec · Tgt · Snap; SF top RB = most catches, his rec yds vs 15.5', () => {
    expect(c.his.cols).toEqual(['W', 'Opp', 'Yds', 'Rec', 'Tgt', 'Snap']);
    expect(his(c)).toEqual([
      [13, 'KC', 3, false, '2', '2', '83%'],
      [12, 'GB', 21, true, '2', '3', '74%'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'RB rec yds', 'Top RB that game']);
    expect(who(c)?.map((w) => [w[0], w[2], w[3]])).toEqual([
      [13, '14', [11, false, 'Devin Singletary']],
      [12, '19', [12, false, 'Zach Charbonnet']],
      [11, '22', [13, false, 'Aaron Jones Sr.']],
      [10, '6', [4, false, 'Javonte Williams']],
      [9, '−5', [-5, false, 'Ashton Jeanty']],
      [7, '78', [59, true, 'Bijan Robinson']],
    ]);
  });
  it('more stats: pass rate + catch rate · drops (as receptions)', () => {
    expect(c.more.map((r) => [r.label, r.value])).toEqual([
      ['LAR pass rate', '54% · 16th-least'],
      ['Catch rate · drops', '65% · 2'],
    ]);
  });
  it('a lean (what-if 20.5 → UNDER): ✓ / ⚠ + the split', () => {
    const w = build('rec_yd', 20.5);
    expect(w.e.lean?.verdict).toBe('under');
    expect(w.c.split?.title).toBe('Checks split: 4 agree, 4 to watch');
    expect(w.c.split?.sentence).toBe('His share of LAR targets went from 6% to 13% the last 3 games.');
  });
});

// ── RB anytime TD ───────────────────────────────────────────────────────

describe('RB anytime TD (Corum, real) — Data only, yes / no', () => {
  const { e, c } = build('anytime_td');

  it('"Data only · Scored in 58%", the line reads the season % ("58%", never O/U 0.5), count bars vs 0.5, no tally (A4)', () => {
    expect(c.mode).toBe('data');
    expect(e.lean?.verdict).not.toMatch(/over|under/);
    expect(c.yes).toBe('td');
    expect(c.top).toEqual({ kind: 'data', yes: { rate: 'Scored in 58%' } });
    expect(c.lineText).toEqual({ arrow: null, text: '58%' });
    expect(c.scoring).toBeCloseTo(7 / 12, 5);
    expect(c.bars.line).toBe(0.5);
    expect(c.bars.bars.map((b) => [b.week, b.value, b.hit])).toEqual([
      [7, 1, true],
      [8, 1, true],
      [9, 1, true],
      [10, 1, true],
      [12, 1, true],
      [13, 0, false],
    ]);
    expect(c.tally).toBeNull();
    expect(c.dataNote).toBe('One-way price: no over / under.');
  });
  it('preview: scored in · SF RB TDs allowed · red-zone carry share · key = implied points (goal-line carries: no data)', () => {
    expect(preview(c)).toEqual([
      ['Scored in **5 of last 6** · 7 of 12 this season', 'up'], // 58% > 50% and 5 of 6 agree → ▲ (A4)
      ['SF allows **0.5** RB TDs / game, 3rd-fewest · **0.3** last 6', 'down'],
      ['Red-zone carry share **34% → 53%**, last 3', 'up'],
      ['LAR implied **25.5** pts (avg 23.5)', 'up'],
    ]);
  });
  it('checks (9): red-zone TD % allowed has no box-score data yet → "—" (no badge)', () => {
    expect(rows(c)).toEqual([
      ['Him', [['Games with a TD, last 6', '5 of 6', 'up'], ['Games with a TD, season', '7 of 12 · 58%', 'fact'], ['Red-zone touches / game, season → last 4', '1.9 → 3.0', 'up']]],
      [
        'Matchup',
        [
          ['SF RB TDs allowed / game, season', '0.5 · 3rd-fewest', 'down'],
          ['SF RB TDs allowed / game, last 6', '0.3 · fewest', 'down'],
          ['SF red-zone TD % allowed', '—', 'fact'],
          ['LAR implied points (avg 23.5)', '25.5', 'up'],
        ],
      ],
      ['What changed', [['Red-zone carry share, season → last 3', '34% → 53%', 'up'], ['Red-zone target share, season → last 3', '5% → 0%', 'down']]],
    ]);
  });
  it('red-zone TD % allowed fills in once box scores carry it (ranked, #1 = lowest)', () => {
    const withRz = { ...B, defenseLog: B.defenseLog.map((g) => ({ ...g, red_zone_td: g.team === 'SF' ? Math.max(0, g.red_zone_att - 1) : Math.min(g.red_zone_att, 1) })) };
    const ce = evaluateAutoProp(prop('anytime_td'), withRz);
    const row = propChecks(ce, withRz, ODDS)?.groups[1].rows.find((r) => r.key === 'rzPct');
    expect(row?.value).toMatch(/^\d+% · (\d+\w+-)?most$/);
    expect(row?.state).toBe('up');
  });
  it('chart: SF vs all RBs · TDs / game (tick); weeks: his Car · RZ car · RZ tgt · Result, SF who scored', () => {
    expect(c.charts.map((x) => [x.title, x.bars.map((b) => [b.label, b.display, b.rank])])).toEqual([
      ['SF vs all RBs · TDs / game', [['Season', '0.5', '3rd-fewest'], ['Last 6', '0.3', 'tied fewest']]],
    ]);
    expect(c.charts[0].tick).toBeCloseTo(0.9, 1);
    expect(c.his.cols).toEqual(['W', 'Opp', 'TD', 'Car', 'RZ car', 'RZ tgt', 'Result']);
    expect(his(c)).toEqual([
      [13, 'KC', 0, false, '19', '1', '0', 'L 10–17'],
      [12, 'GB', 1, true, '32', '5', '0', 'W 26–13'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'RB TDs', 'Who scored']);
    expect(who(c)).toEqual([
      [13, 'NYG', '1', 'D. Singletary'],
      [12, 'SEA', '0', null],
      [11, 'MIN', '1', 'A. Jones Sr.'],
      [10, 'DAL', '0', null],
      [9, 'LV', '0', null],
      [7, 'ATL', '0', null],
    ]);
  });
  it('more stats + Market (one-way, unpriced: no book %, no move, no ladder, no 2+ TDs %)', () => {
    expect(c.more.map((r) => [r.label, r.value])).toEqual([
      ['Touches / game', '14.3'],
      ['LAR red-zone trips / game', '3.8'],
      ['LAR points / game', '23.7'],
    ]);
    const m = marketFor(c, '11586', LINES, true);
    expect(m).toMatchObject({ book: null, move: null, ladder: null, twoPlus: null });
    expect(m?.rate).toMatchObject({ hits: 7, games: 12 });
  });
});

// ── render ──────────────────────────────────────────────────────────────

describe('render (real fixture)', () => {
  it('rush yds page: ▲ / ▼ badges, tally, "O/U 76.5", both charts, the week table, never "leans over"', () => {
    const { e, c } = build('rush_yd');
    const html = render(createElement(PropChecksView, { e, checks: c, market: marketFor(c, '11586', LINES, true), loading: false, hint: false }));
    expect(html).toContain('RB rush yds checks');
    expect(html).toContain('data-badge="up"');
    expect(html).toContain('data-badge="down"');
    expect(html).toContain('5 checks · not tested');
    expect(html).toMatch(/data-line-text[^>]*>O\/U 76\.5</);
    expect(html).toContain('LAR backfield · share of carries, last 3');
    expect(html).toContain('data-checks-weeks');
    expect(html).not.toMatch(/leans over/i);
  });
  it('rush yds page with a lean (what-if 115.5): ✓ / ⚠ + split', () => {
    const { e, c } = build('rush_yd', 115.5);
    const html = render(createElement(PropChecksView, { e, checks: c, market: null, loading: false, hint: false }));
    expect(html).toContain('Data leans UNDER');
    const checks = html.slice(html.indexOf('data-checks'), html.indexOf('data-split'));
    expect((checks.match(/data-check="agrees"/g) ?? []).length).toBe(5);
    expect((checks.match(/data-check="watch"/g) ?? []).length).toBe(3);
    expect(html).toContain('Checks split: 5 agree, 3 to watch');
  });
  it('rush attempts card: "Data only" chip, tally, 4 lines', () => {
    const { e, c } = build('rush_att');
    const html = render(createElement(PropCard, { e, why: [], checks: c, book: null }));
    expect(html).toContain('data-data-only');
    expect(html).toContain('data-tally');
    expect((html.slice(html.indexOf('data-preview-checks')).match(/data-check="/g) ?? []).length).toBe(4);
  });
  it('anytime TD card: "Data only", the season % once (as the line), count bars, no book % (unpriced)', () => {
    const { e, c } = build('anytime_td');
    const html = render(createElement(PropCard, { e, why: [], checks: c, book: null }));
    expect(html).toContain('Data only');
    expect(html).not.toContain('Scored in 58%');
    expect(html).toMatch(/data-line-text[^>]*>58%</);
    expect(html).not.toContain('O/U 0.5');
    expect(html).toContain('data-log-bars');
    expect(html).not.toContain('Book <b');
  });
  it('rush + rec and rec yds pages render', () => {
    for (const s of ['rush_rec_yd', 'rec_yd'] as const) {
      const { e, c } = build(s);
      const html = render(createElement(PropChecksView, { e, checks: c, market: null, loading: false, hint: false }));
      expect(html).toContain(s === 'rec_yd' ? 'RB rec yds checks' : 'RB rush + rec yds checks');
      expect(html).toContain('data-tally');
    }
  });
});
