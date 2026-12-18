/**
 * TE prop checks (Round 04 Part B, B-te): TE receptions · TE rec yds · TE anytime TD on real data —
 * George Kittle (SF TE1), W14 LAR @ SF, from the local /api/leans/data?teams=LAR,SF bundle fetched
 * 2026-12-13 (fixtures/te/kittle-w14.json, wire copy → `hydrateBundle`). Lines = the book feed's
 * W14 openers (`_lines`: rec 3.5, rec yds 48.5, anytime TD 0.5; the 2026 feed is unpriced) and the
 * real W14 market opener (SF +1.5, total 49.5). Kittle's real lines read "No lean", so a ladder line
 * (rec 5.5, same real data) shows the lean look (✓ / ⚠ + split).
 */
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import PropCard from '@/components/leans/PropCard';
import PropChecksView from '@/components/leans/PropChecksView';
import { evaluateAutoProp } from '../autoProps';
import type { GameMarket } from '../market';
import { configFor, leanModeOf, marketFor, openingOdds, propChecks, type MarketLine, type PropChecks } from '../propChecks';
import { REC_TE, REC_YD_TE, TD_TE, TE_CONFIGS } from '../propChecks/te';
import { hydrateBundle } from '../tables';
import type { LeansBundle, PropStat, SavedProp } from '../types';
import fixture from './fixtures/te/kittle-w14.json';
import { render } from './renderFixtures';

const B = hydrateBundle(fixture as unknown as LeansBundle);
const LINES = (fixture as unknown as { _lines: MarketLine[] })._lines;
/** The real W14 LAR @ SF market: SF opened +1.5 (home), total 49.5. */
const MARKET = { homeSpread: { open: 1.5, current: -4.5 }, total: { open: 49.5, current: 46.5 } } as unknown as GameMarket;
const ODDS = openingOdds(MARKET, null, 'LAR', 'SF');

const kittle = (stat: PropStat, line: number): SavedProp => ({
  id: `kittle-${stat}-${line}`, gameId: '2026-w14-LAR-SF', week: 14, playerId: '4217', playerName: 'George Kittle', position: 'TE', team: 'SF', opp: 'LAR',
  home: true, stat, side: 'over', line, createdAt: '2026-12-13T00:00:00.000Z',
});

function build(stat: PropStat, line: number): { e: ReturnType<typeof evaluateAutoProp>; c: PropChecks } {
  const e = evaluateAutoProp(kittle(stat, line), B);
  const c = propChecks(e, B, ODDS);
  if (!c) throw new Error(`no checks for ${stat}`);
  return { e, c };
}
const rowsOf = (c: PropChecks) => c.groups.map((g) => [g.title, g.rows.map((r) => [r.label, r.value, r.state])]);
const preview = (c: PropChecks) => c.preview.map((p) => [p.label, p.state]);
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;
/** Kickoff (21:25Z) passed before the feed was read: the Market card reads the openers only. */
const STARTED = true;

describe('TE registry', () => {
  it('three TE markets, each lean mode = the live gate', () => {
    expect(TE_CONFIGS.map((c) => `${c.stat}:${c.position}`)).toEqual(['rec:TE', 'rec_yd:TE', 'anytime_td:TE']);
    for (const c of TE_CONFIGS) expect(c.leanMode).toBe(leanModeOf(c.stat, c.position));
    expect([REC_TE.leanMode, REC_YD_TE.leanMode, TD_TE.leanMode]).toEqual(['lean', 'lean', 'data']);
    expect(configFor({ prop: kittle('rec', 3.5) })).toBe(REC_TE);
    expect(configFor({ prop: kittle('anytime_td', 0.5) })).toBe(TD_TE);
  });
  it('the fixture lines are Kittle’s real W14 openers', () => {
    const open = Object.fromEntries(LINES.filter((l) => ['rec', 'rec_yd', 'anytime_td'].includes(l.stat)).map((l) => [l.stat, l.open?.target]));
    expect(open).toEqual({ rec: 3.5, rec_yd: 48.5, anytime_td: 0.5 });
  });
});

// ── TE receptions ───────────────────────────────────────────────────────

describe('TE receptions — Kittle 3.5 (real line, no lean)', () => {
  const { e, c } = build('rec', 3.5);

  it('lean mode, no lean: "O/U 3.5", "No lean", the tally (one vote per idea, facts out)', () => {
    expect(e.lean?.verdict).toBe('none');
    expect(c.mode).toBe('lean');
    expect(c.title).toBe('TE receptions checks');
    expect(c.lineText).toEqual({ arrow: null, text: 'O/U 3.5' });
    expect(c.top).toEqual({ kind: 'none' });
    expect(c.tally?.text).toBe('6 checks · not tested');
    expect(c.split).toBeNull();
  });
  it('preview: 4 lines — typical game (median 4 > 3.5 → ▲) · all-TE matchup (season vs last 6 disagree → ⚠ mixed) · target share · TE share × targets', () => {
    expect(preview(c)).toEqual([
      ['George’s typical game: **4** rec · **3.5** avg, last 4', 'up'], // last-4 avg sits on the line → not mixed
      ['LAR allows **5.1** TE rec / game, tied 15th-fewest · **6.2** last 6', 'mixed'],
      ['Target share **23% → 18%**, last 3', 'down'],
      ['**76%** of SF TE targets · **5.3** targets / game, last 3', 'fact'],
    ]);
  });
  it('checks: HIM 3 · MATCHUP 4 (all TEs season / last 6, vs TE1 = fact, catch rate) · WHAT CHANGED 3 = 10', () => {
    expect(rowsOf(c)).toEqual([
      ['Him', [['Receptions, last 4 avg', '3.5', 'up'], ['Median this season', '4', 'up'], ['Targets / game, season → last 4', '6.5 → 6.3', 'down']]],
      [
        'Matchup',
        [
          ['LAR TE catches allowed, season', '5.1 · tied 15th-fewest', 'down'],
          ['LAR TE catches allowed, last 6', '6.2 · tied 5th-most', 'up'],
          ['LAR vs TE1s, last 6', '4.7 · over 3.5 in 4 of 6', 'fact'],
          ['LAR catch rate allowed to TEs', '63% · 3rd-fewest', 'down'],
        ],
      ],
      [
        'What changed',
        [
          ['Share of SF targets, season → last 3', '23% → 18%', 'down'],
          ['Targets per snap (rough stand-in for routes), season → last 3', '0.13 → 0.10', 'fact'],
          ['Share of SF TE targets, season → last 3', '88% → 76%', 'fact'],
        ],
      ],
    ]);
  });
  it('game-log bars: last 6 vs 3.5, no lean → green = went over', () => {
    expect(c.bars.line).toBe(3.5);
    expect(c.bars.bars.map((b) => [b.week, b.value, b.hit])).toEqual([
      [7, 8, true],
      [9, 4, true],
      [10, 6, true],
      [11, 3, false],
      [12, 2, false],
      [13, 3, false],
    ]);
  });
  it('charts: LAR vs all TEs (season vs last 6, league tick) + vs each receiver (TE1s gold, RBs all)', () => {
    const [opp, recv] = c.charts;
    expect(opp.title).toBe('LAR vs all TEs · catches / game');
    expect(opp.bars.map((b) => [b.label, b.display, b.rank, b.state])).toEqual([
      ['Season', '5.1', 'tied 15th-fewest', 'down'],
      ['Last 6', '6.2', 'tied 5th-most', 'up'],
    ]);
    expect(opp.tick).toBeCloseTo(5.14, 2);
    expect(opp.note).toBe('Line is 3.5 for George alone. Ranks are out of 32 defenses.');
    expect(recv.title).toBe('LAR vs each receiver · catches / game, last 6');
    expect(recv.bars.map((b) => [b.label, b.display, !!b.mine, b.state])).toEqual([
      ['RBs (all)', '5.3', false, 'fact'],
      ['TE1s', '4.7', true, 'fact'],
      ['WR3s', '3.3', false, 'fact'],
      ['WR2s', '3.0', false, 'fact'],
      ['WR1s', '2.7', false, 'fact'],
    ]);
  });
  it('week by week: his Rec · Tgt · Share · Snap · Tgt / snap · aDOT; LAR = TE rec + top TE that game', () => {
    expect(c.his.cols).toEqual(['W', 'Opp', 'Rec', 'Tgt', 'Share', 'Snap', 'Tgt / snap', 'aDOT']);
    expect(c.his.rows.slice(0, 3).map((r) => [r.week, r.opp, r.value, r.hit, ...r.cells])).toEqual([
      [13, 'NYG', 3, false, '5', '16%', '88%', '0.08', '7.6'],
      [12, 'SEA', 2, false, '8', '23%', '92%', '0.14', '5.3'],
      [11, 'MIN', 3, false, '3', '13%', '74%', '0.07', '7.0'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'TE rec', 'Top TE that game']);
    expect(c.def?.rows.map((r) => [r.week, r.faced, r.allowed, r.who])).toEqual([
      [13, 'KC', '5', { value: 3, over: false, name: 'Travis Kelce' }],
      [12, 'GB', '3', { value: 3, over: false, name: 'Tucker Kraft' }],
      [10, 'ARI', '6', { value: 5, over: true, name: 'Trey McBride' }],
      [9, 'WAS', '7', { value: 6, over: true, name: 'Chig Okonkwo' }],
      [8, 'LAC', '6', { value: 5, over: true, name: 'Oronde Gadsden' }],
      [7, 'LV', '10', { value: 6, over: true, name: 'Brock Bowers' }],
    ]);
  });
  it('More stats: pass rate · catch rate + drops · snaps (includes blocking) · game script · TE2, all facts', () => {
    expect(c.more.map((r) => [r.label, r.value, r.state])).toEqual([
      ['SF pass rate', '51% · 6th-least', 'fact'],
      ['Catch rate · drops', '67% · 1', 'fact'],
      ['Snap share (includes blocking), season → last 3', '81% → 85%', 'fact'],
      ['Game script: SF +1.5, total 49.5', 'implied 24.0 (avg 28.8)', 'fact'],
      ['TE2: Luke Farrell, targets / game', '0.9 → 1.7', 'fact'],
    ]);
  });
  it('info + How note: routes stand-in labeled, the under hint is a hint', () => {
    expect(c.info.avg.text).toContain('The line is 3.5: the over needs 4 or more, the under 3 or fewer.');
    expect(c.info.perSnap.text).toContain('rough stand-in for routes');
    expect(c.howNote).toContain('a hint, not proof');
    expect(c.dataNote).toBeNull();
    expect(Object.keys(c.info)).toEqual(expect.arrayContaining(c.groups.flatMap((g) => g.rows.map((r) => r.key))));
  });
  it('Market card (unpriced feed, kickoff passed): no book %, his rate, opener only, ladder 2.5 · 3.5 · 4.5', () => {
    const m = marketFor(c, '4217', LINES, STARTED);
    expect(m?.book).toBeNull();
    expect(m?.rate).toEqual({ hits: 8, games: 12, share: 8 / 12 });
    expect(m?.move).toBe('opened 3.5');
    expect(m?.ladder?.map((l) => [l.line, l.hits, l.on])).toEqual([
      [2.5, 10, false],
      [3.5, 8, true],
      [4.5, 5, false],
    ]);
  });
});

describe('TE receptions — ladder line 5.5 (same real data): the lean look', () => {
  const { e, c } = build('rec', 5.5);
  it('v1 leans UNDER: arrow + line, the pill, ✓ / ⚠ rows, the split, no tally', () => {
    expect(e.lean?.verdict).toBe('under');
    expect(c.lineText).toEqual({ arrow: 'under', text: '5.5' });
    expect(c.top).toEqual({ kind: 'lean', side: 'under' });
    expect(c.tally).toBeNull();
    expect(c.groups.map((g) => g.rows.map((r) => r.state))).toEqual([
      ['agrees', 'agrees', 'agrees'],
      ['agrees', 'watch', 'fact', 'agrees'],
      ['agrees', 'fact', 'fact'],
    ]);
    expect(c.split).toEqual({ agree: 6, watch: 1, title: 'Checks split: 6 agree, 1 to watch', sentence: 'Over its last 6 games, LAR allows 6.2 TE catches a game (tied 5th-most).' });
    expect(c.preview.map((p) => p.state)).toEqual(['agrees', 'mixed', 'agrees', 'fact']);
  });
  it('bars green on the under; chart bars follow their rows (vs-TE1 row is a fact → plain TE1s bar)', () => {
    expect(c.bars.bars.map((b) => b.hit)).toEqual([false, true, false, true, true, true]);
    expect(c.charts[0].bars.map((b) => b.state)).toEqual(['agrees', 'watch']);
    expect(c.charts[1].bars.find((b) => b.label === 'TE1s')?.state).toBe('fact');
  });
});

// ── TE rec yds ──────────────────────────────────────────────────────────

describe('TE rec yds — Kittle 48.5 (real line, no lean)', () => {
  const { e, c } = build('rec_yd', 48.5);

  it('lean mode, no lean: "O/U 48.5", tally', () => {
    expect(e.lean?.verdict).toBe('none');
    expect(c.mode).toBe('lean');
    expect(c.title).toBe('TE rec yds checks');
    expect(c.lineText).toEqual({ arrow: null, text: 'O/U 48.5' });
    expect(c.top).toEqual({ kind: 'none' });
    expect(c.tally?.text).toBe('7 checks · not tested');
  });
  it('preview: avg + season (median moved off the card) · all-TE yds · target share · targets × yds per TE target', () => {
    expect(preview(c)).toEqual([
      ['George’s typical game: **64** yds · **55** avg, last 4', 'up'],
      ['LAR allows **44** TE yds / game, tied 5th-fewest · **59** last 6', 'mixed'],
      ['Target share **23% → 18%**, last 3', 'down'],
      ['**6.3** targets / game, last 4 · LAR allows **5.5** yds per TE target', 'fact'],
    ]);
  });
  it('checks (10): HIM avg · median · yds per target; MATCHUP yds season / last 6 · yds per target · YAC; WHAT CHANGED share · aDOT · air share', () => {
    expect(rowsOf(c)).toEqual([
      ['Him', [['Rec yds, last 4 avg', '55', 'up'], ['Median this season', '63.5', 'up'], ['Yds per target, season → last 4', '9.0 → 8.8', 'fact']]],
      [
        'Matchup',
        [
          ['LAR TE yds allowed, season', '44 · tied 5th-fewest', 'down'],
          ['LAR TE yds allowed, last 6', '59 · 9th-most', 'up'],
          ['LAR yds per target allowed to TEs', '5.5 · 2nd-fewest', 'down'],
          ['LAR YAC allowed to TEs / catch', '4.5 · 10th-fewest', 'fact'],
        ],
      ],
      [
        'What changed',
        [
          ['Share of SF targets, season → last 3', '23% → 18%', 'down'],
          ['aDOT, season → last 3', '4.7 → 6.3', 'up'],
          ['Share of SF air yards, season → last 3', '23% → 26%', 'up'],
        ],
      ],
    ]);
  });
  it('bars vs 48.5 (green = over); ladder step 5', () => {
    expect(c.bars.bars.map((b) => [b.week, b.value, b.hit])).toEqual([
      [7, 88, true],
      [9, 58, true],
      [10, 74, true],
      [11, 34, false],
      [12, 55, true],
      [13, 58, true],
    ]);
    expect(c.ladderStep).toBe(5);
    expect(marketFor(c, '4217', LINES, STARTED)?.ladder?.map((l) => [l.line, l.hits])).toEqual([
      [43.5, 9],
      [48.5, 9],
      [53.5, 9],
    ]);
  });
  it('charts: LAR vs all TEs in yds (tick) + vs each receiver in yds (TE1s gold)', () => {
    const [opp, recv] = c.charts;
    expect(opp.title).toBe('LAR vs all TEs · rec yds / game');
    expect(opp.bars.map((b) => [b.label, b.display, b.rank])).toEqual([
      ['Season', '44', 'tied 5th-fewest'],
      ['Last 6', '59', '9th-most'],
    ]);
    expect(opp.tick).toBeCloseTo(52.6, 1);
    expect(recv.title).toBe('LAR vs each receiver · rec yds / game, last 6');
    expect(recv.bars.map((b) => [b.label, b.display, !!b.mine])).toEqual([
      ['RBs (all)', '47', false],
      ['WR1s', '46', false],
      ['WR3s', '43', false],
      ['TE1s', '43', true],
      ['WR2s', '39', false],
    ]);
  });
  it('week by week: his Yds · Rec · Tgt · aDOT · YAC · Snap; LAR = TE yds + TE YAC (own column) + top TE (most catches) yds vs the line', () => {
    expect(c.his.cols).toEqual(['W', 'Opp', 'Yds', 'Rec', 'Tgt', 'aDOT', 'YAC', 'Snap']);
    expect(c.his.rows.slice(0, 2).map((r) => [r.week, r.value, r.hit, ...r.cells])).toEqual([
      [13, 58, true, '3', '5', '7.6', '20', '88%'],
      [12, 55, true, '2', '8', '5.3', '13', '92%'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'TE yds', 'TE YAC', 'Top TE that game']);
    expect(c.def?.rows.map((r) => [r.week, r.allowed, ...r.extra, r.who && 'value' in r.who ? [r.who.value, r.who.over] : null])).toEqual([
      [13, '35', '19', [14, false]],
      [12, '24', '23', [24, false]],
      [10, '44', '15', [37, false]],
      [9, '63', '26', [57, true]],
      [8, '72', '37', [52, true]],
      [7, '113', '43', [73, true]],
    ]);
  });
  it('More stats: snaps (includes blocking) · implied points (game script) · 1st downs · catch rate', () => {
    expect(c.more.map((r) => [r.label, r.value, r.state])).toEqual([
      ['Snap share (includes blocking), season → last 3', '81% → 85%', 'fact'],
      ['Game script: SF +1.5, total 49.5', 'implied 24.0 (avg 28.8)', 'fact'],
      ['Receiving 1st downs / game, season → last 4', '1.8 → 1.5', 'fact'],
      ['Catch rate', '67%', 'fact'],
    ]);
    expect(c.howNote).toContain('coverage aren’t in Pare’s data');
  });
});

// ── TE anytime TD ───────────────────────────────────────────────────────

describe('TE anytime TD — Kittle (Data only)', () => {
  const { e, c } = build('anytime_td', 0.5);

  it('Data only: never a lean, the season % as the line, scored rate on top, TD words, no tally (A4)', () => {
    expect(e.lean?.verdict).not.toMatch(/over|under/);
    expect(c.mode).toBe('data');
    expect(c.yes).toBe('td');
    expect(c.leanSide).toBeNull();
    expect(c.lineText).toEqual({ arrow: null, text: '58%' });
    expect(c.top).toEqual({ kind: 'data', yes: { rate: 'Scored in 58%' } });
    expect(c.tally).toBeNull();
    expect(c.split).toBeNull();
    expect(c.dataNote).toBe('One-way price: no over / under.');
  });
  it('preview: scored in N of last 6 · TE TDs allowed (+ last 6) · red-zone share trend · red-zone targets × TE red-zone share', () => {
    expect(preview(c)).toEqual([
      ['Scored in **3 of last 6** · 7 of 12 this season', 'up'], // 58% > 50%; last 6 sits on 50% → not mixed (A4)
      ['LAR allows **0.1** TE TDs / game, tied fewest · **0.0** last 6', 'down'],
      ['Red-zone target share **30% → 29%**, last 3', 'down'],
      ['**1.4** red-zone targets / game · **85%** of SF TE red-zone targets', 'fact'],
    ]);
  });
  it('checks: HIM TD rate · red-zone targets · share; MATCHUP TE TDs · TE red-zone targets · implied; WHAT CHANGED share trend · TE red-zone share', () => {
    expect(rowsOf(c)).toEqual([
      ['Him', [['TD rate, season · last 6', '7 of 12 · 3 of 6', 'down'], ['Red-zone targets / game, season → last 4', '1.4 → 1.5', 'up'], ['Share of SF red-zone targets, season', '30%', 'fact']]],
      [
        'Matchup',
        [
          ['LAR TE TDs allowed / game, season', '0.1 · tied fewest', 'down'],
          ['LAR TE red-zone targets allowed, season · last 6', '0.5 · 0.0', 'down'],
          ['SF implied points (avg 28.8)', '24.0', 'down'],
        ],
      ],
      ['What changed', [['Red-zone target share, season → last 3', '30% → 29%', 'down'], ['Share of SF TE red-zone targets, season → last 3', '85% → 86%', 'fact']]],
    ]);
  });
  it('count bars vs 0.5 (green = scored)', () => {
    expect(c.bars.line).toBe(0.5);
    expect(c.bars.bars.map((b) => [b.week, b.value, b.hit])).toEqual([
      [7, 0, false],
      [9, 0, false],
      [10, 0, false],
      [11, 2, true],
      [12, 1, true],
      [13, 1, true],
    ]);
  });
  it('chart: LAR vs all TEs · TDs / game (season vs last 6, tick)', () => {
    expect(c.charts.map((ch) => ch.title)).toEqual(['LAR vs all TEs · TDs / game']);
    expect(c.charts[0].bars.map((b) => [b.label, b.display, b.rank])).toEqual([
      ['Season', '0.1', 'tied fewest'],
      ['Last 6', '0.0', 'tied fewest'],
    ]);
    expect(c.charts[0].tick).toBeCloseTo(0.46, 2);
  });
  it('week by week: his TD · RZ tgt · Tgt · Result; LAR = TE TDs + who scored', () => {
    expect(c.his.cols).toEqual(['W', 'Opp', 'TD', 'RZ tgt', 'Tgt', 'Result']);
    expect(c.his.rows.slice(0, 4).map((r) => [r.week, r.opp, r.value, r.hit, ...r.cells])).toEqual([
      [13, 'NYG', 1, true, '2', '5', 'W 33–23'],
      [12, 'SEA', 1, true, '2', '8', 'W 20–17'],
      [11, 'MIN', 2, true, '2', '3', 'W 35–10'],
      [10, 'DAL', 0, false, '0', '9', 'W 46–40'],
    ]);
    expect(c.def?.cols).toEqual(['W', 'Faced', 'TE TDs', 'Who scored']);
    expect(c.def?.rows.map((r) => [r.week, r.faced, r.allowed, r.who])).toEqual([
      [13, 'KC', '0', { text: '—' }],
      [12, 'GB', '0', { text: '—' }],
      [10, 'ARI', '0', { text: '—' }],
      [9, 'WAS', '0', { text: '—' }],
      [8, 'LAC', '0', { text: '—' }],
      [7, 'LV', '0', { text: '—' }],
    ]);
  });
  it('More stats: team red-zone looks (trips stand-in) · team points / game', () => {
    expect(c.more.map((r) => [r.label, r.value, r.state])).toEqual([
      ['SF red-zone looks / game (targets + carries), season → last 3', '9.9 → 12.0', 'fact'],
      ['SF points / game', '30.8', 'fact'],
    ]);
  });
  it('Market: unpriced → no book %, scored rate, no ladder, no 2+ TD %', () => {
    const m = marketFor(c, '4217', LINES, STARTED);
    expect(m).toMatchObject({ book: null, ladder: null, twoPlus: null, move: null });
    expect(m?.rate).toEqual({ hits: 7, games: 12, share: 7 / 12 });
  });
});

// ── renders ─────────────────────────────────────────────────────────────

describe('TE renders (card + page)', () => {
  it('receptions card: "O/U 3.5", No lean, the tally, ▲ / ▼ badges, 4 lines, game-log bars', () => {
    const { e, c } = build('rec', 3.5);
    const html = render(createElement(PropCard, { e, why: [], checks: c, book: null }));
    expect(html).toMatch(/data-line-text[^>]*>O\/U 3\.5</);
    expect(html).toContain('data-tally');
    expect(html).toContain('data-log-bars');
    const card = html.slice(html.indexOf('data-preview-checks'));
    expect(count(card, /data-check="/g)).toBe(4);
    expect(count(card, /data-check="down"/g)).toBe(1);
    expect(count(card, /data-check="mixed"/g)).toBe(1);
    expect(html).not.toMatch(/leans over/i);
  });
  it('receptions page at the ladder line 5.5: ✓ / ⚠ badges + the split', () => {
    const { e, c } = build('rec', 5.5);
    const html = render(createElement(PropChecksView, { e, checks: c, market: marketFor(c, '4217', LINES, STARTED), loading: false, hint: false }));
    const checks = html.slice(html.indexOf('data-checks'), html.indexOf('data-split'));
    expect(count(checks, /data-check="agrees"/g)).toBe(6);
    expect(count(checks, /data-check="watch"/g)).toBe(1);
    expect(html).toContain('Checks split: 6 agree, 1 to watch');
    expect(html).toContain('LAR vs all TEs · catches / game');
  });
  it('rec yds page: every group, both charts, the week table, the tally', () => {
    const { e, c } = build('rec_yd', 48.5);
    const html = render(createElement(PropChecksView, { e, checks: c, market: marketFor(c, '4217', LINES, STARTED), loading: false, hint: false }));
    expect([...html.matchAll(/data-group="([^"]+)"/g)].map((m) => m[1])).toEqual(['Him', 'Matchup', 'What changed']);
    expect(html).toContain('TE rec yds checks');
    expect(html).toContain('LAR vs each receiver · rec yds / game, last 6');
    expect(html).toContain('data-checks-weeks');
    expect(html).toContain('7 checks · not tested');
    // Round 07 A7: counts, not % (shape + word, never color alone), right-side row icons.
    expect(html).toMatch(/data-split-up[^>]*>▲ \d+ point over</);
    expect(html).toMatch(/data-split-down[^>]*>\d+ point under ▼</);
    expect(html).not.toMatch(/Over \d+%/);
    expect(html).toMatch(/data-badge="(up|down)"[^>]*color:var\(--(green|red)\)/);
  });
  it('anytime TD card + page: Data only chip, the season % as the line, count bars, no Book % (unpriced), no tally', () => {
    const { e, c } = build('anytime_td', 0.5);
    const card = render(createElement(PropCard, { e, why: [], checks: c, book: null }));
    expect(card).toContain('data-data-only');
    expect(card).toMatch(/data-line-text[^>]*>58%</);
    expect(card).not.toContain('O/U 0.5');
    expect(card).not.toContain('Book <b');
    expect(card).not.toContain('data-tally');
    const page = render(createElement(PropChecksView, { e, checks: c, market: marketFor(c, '4217', LINES, STARTED), loading: false, hint: false }));
    expect(page).toContain('TE anytime TD checks');
    expect(page).toContain('One-way price: no over / under.');
    expect(page).not.toMatch(/leans over/i);
  });
});
