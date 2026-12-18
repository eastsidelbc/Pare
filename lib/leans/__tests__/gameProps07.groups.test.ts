/**
 * Round 07 B1 — the game screen's prop groups (lib/leans/gameProps.ts) on SF @ LAC, Week 15
 * (`fixtures/game/sf-lac-w15.json`). The fixture's `_lines` are the book's openers, which include depth
 * players the book pulled by Dec 16–17 (Keaton Mitchell, Charlie Kolar, David Njoku, …), so the tab
 * counts are the fixture's (QB 12 · RB 13 · WR 14 · TE 8 · TD 22 = 15 + 7) — the prompt's mockup
 * counted the Dec 16–17 board (RB 10 · TE 4 · TD 23). Same rules either way.
 */
import { describe, expect, it } from 'vitest';
import { buildGameProps, evaluateAutoProp } from '../autoProps';
import type { EvaluatedProp } from '../evaluate';
import { groupGameProps, isLikelyToScore, isLongShot, LIKELY_TO_SCORE, LONG_SHOT, scoringRate, type GamePropItem } from '../gameProps';
import type { GameMarket } from '../market';
import { pregameOdds, propChecks } from '../propChecks';
import type { PropHit } from '../propLean';
import type { GamePropLine } from '../propLines';
import { hydrateBundle } from '../tables';
import type { LeansBundle } from '../types';
import type { Matchup } from '@/lib/schedule';
import raw from './fixtures/game/sf-lac-w15.json';

type Fixture = LeansBundle & { _matchup: Matchup; _market: GameMarket; _lines: GamePropLine[] };
const R = raw as unknown as Fixture;
const B = hydrateBundle(R);
const ODDS = pregameOdds(R._market, null, 'SF', 'LAC');
const LIST = buildGameProps(R._matchup, R._lines, B)
  .map((p) => evaluateAutoProp(p, B))
  .map((e) => ({ e, checks: propChecks(e, B, ODDS) }));
const G = groupGameProps(LIST);
const label = (x: GamePropItem) => `${x.e.prop.playerName} ${x.e.prop.stat}`;
const tab = (t: string) => G.tabs.find((g) => g.tab === t);

describe('B1 — Pare Leans / Likely to score / position tabs (SF @ LAC)', () => {
  it('Pare Leans = the tested leans only: Hampton receptions UNDER 1.5 + rec yds UNDER 7.5', () => {
    expect(G.leans.map((x) => `${label(x)} ${x.e.prop.side} ${x.e.prop.line}`)).toEqual(['Omarion Hampton rec under 1.5', 'Omarion Hampton rec_yd under 7.5']);
  });
  it('Likely to score: McCaffrey 85%, Kittle 62% (60%+ · 4 of last 6 · 8+ games)', () => {
    expect(G.likely.map((x) => `${x.e.prop.playerName} ${Math.round(scoringRate(x) * 100)}%`)).toEqual(['Christian McCaffrey 85%', 'George Kittle 62%']);
  });
  it('tabs + counts: QB 12 · RB 13 · WR 14 · TE 8 · TD 22 (15 + 7 long shots); default QB', () => {
    expect(G.tabs.map((t) => `${t.tab} ${t.count}`)).toEqual(['QB 12', 'RB 13', 'WR 14', 'TE 8', 'TD 22']);
    expect(tab('TD')).toMatchObject({ count: 22 });
    expect([tab('TD')?.items.length, tab('TD')?.longShots.length]).toEqual([15, 7]);
    expect(G.defaultTab).toBe('QB');
  });
  it('Out / IR dropped first (Tre’ Harris "O": none of his 3 lines anywhere)', () => {
    const all = [...G.leans, ...G.tabs.flatMap((t) => [...t.items, ...t.longShots])];
    expect(all.some((x) => x.e.prop.playerName === "Tre' Harris")).toBe(false);
    expect(all).toHaveLength(LIST.length - 3);
  });
  it('leans are not repeated in their position tab; TDs are in the TD tab only', () => {
    expect(tab('RB')?.items.some((x) => x.e.prop.playerName === 'Omarion Hampton' && (x.e.prop.stat === 'rec' || x.e.prop.stat === 'rec_yd'))).toBe(false);
    expect(G.tabs.filter((t) => t.tab !== 'TD').every((t) => t.items.every((x) => x.e.prop.stat !== 'anytime_td'))).toBe(true);
  });
  it('QB tab: away (SF) first, fixed market order', () => {
    expect(tab('QB')?.items.map(label)).toEqual([
      'Brock Purdy pass_yd', 'Brock Purdy pass_td', 'Brock Purdy pass_cmp', 'Brock Purdy pass_att', 'Brock Purdy pass_int', 'Brock Purdy rush_yd',
      'Justin Herbert pass_yd', 'Justin Herbert pass_td', 'Justin Herbert pass_cmp', 'Justin Herbert pass_att', 'Justin Herbert pass_int', 'Justin Herbert rush_yd',
    ]);
  });
  it('WR tab: players in role order (season targets + carries), markets rec → rec yds → rush + rec → rush yds', () => {
    const order = [...new Set(tab('WR')?.items.map((x) => x.e.prop.playerName))];
    expect(order).toEqual(['Keenan Allen', 'Deebo Samuel Sr.', 'Mike Evans', 'Ladd McConkey', 'Quentin Johnston', 'Derius Davis']);
    expect(tab('WR')?.items.filter((x) => x.e.prop.playerName === 'Deebo Samuel Sr.').map((x) => x.e.prop.stat)).toEqual(['rec', 'rec_yd', 'rush_rec_yd', 'rush_yd']);
  });
  it('RB tab: McCaffrey first, RB market order', () => {
    expect(tab('RB')?.items.slice(0, 5).map((x) => x.e.prop.stat)).toEqual(['rush_yd', 'rush_att', 'rec', 'rec_yd', 'rush_rec_yd']);
    expect(tab('RB')?.items[0].e.prop.playerName).toBe('Christian McCaffrey');
  });
  it('TD tab: highest season % first; long shots = 0 TDs in last 6 and < 15% season', () => {
    const rates = tab('TD')?.items.map(scoringRate) ?? [];
    expect(rates).toEqual([...rates].sort((a, b) => b - a));
    expect(tab('TD')?.items[0].e.prop.playerName).toBe('Christian McCaffrey');
    expect(tab('TD')?.longShots.every((x) => scoringRate(x) < 0.15)).toBe(true);
    expect(tab('TD')?.longShots.map((x) => x.e.prop.playerName)).toContain('David Njoku');
  });
});

describe('B1 — the rules (one place each)', () => {
  const hits = (scored: boolean[]): PropHit[] => scored.map((s, i) => ({ week: i + 1, value: s ? 1 : 0, over: s }) as PropHit);
  const td = (scored: boolean[]): GamePropItem => ({ e: { prop: { stat: 'anytime_td' } } as EvaluatedProp, checks: { hits: hits(scored), scoring: null } });
  it('thresholds', () => {
    expect(LIKELY_TO_SCORE).toEqual({ rate: 0.6, lastScored: 4, games: 8 });
    expect(LONG_SHOT).toEqual({ rate: 0.15, lastScored: 0 });
  });
  it('likely: 5 of 8 with 4 of last 6 → yes; 7 games → no; 3 of last 6 → no; a line prop → no', () => {
    expect(isLikelyToScore(td([true, false, false, true, true, true, false, true]))).toBe(true);
    expect(isLikelyToScore(td([true, true, true, true, true, true, false]))).toBe(false);
    expect(isLikelyToScore(td([true, true, true, true, false, true, false, false, true]))).toBe(false);
    expect(isLikelyToScore({ ...td(Array(10).fill(true)), e: { prop: { stat: 'rec' } } as EvaluatedProp })).toBe(false);
  });
  it('long shot: 1 of 10 with none in the last 6 → yes; a TD in the last 6 → no; 2 of 12 none lately (16.7%) → no', () => {
    expect(isLongShot(td([true, ...Array(9).fill(false)]))).toBe(true);
    expect(isLongShot(td([...Array(9).fill(false), true]))).toBe(false);
    expect(isLongShot(td([true, true, ...Array(10).fill(false)]))).toBe(false);
  });
  it('no props → no tabs, no default', () => {
    expect(groupGameProps([])).toEqual({ leans: [], likely: [], tabs: [], defaultTab: null });
  });
});
