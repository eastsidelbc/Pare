/**
 * Round 07 B2–B4 — the game screen on SF @ LAC, Week 15 (`fixtures/game/sf-lac-w15.json`, the book's
 * openers): Pare Leans → Likely to score → Props tabs; closed rows (record · dots · ⚠ Mixed, no counts);
 * an opened row (bars, checks, Other lines, Full prop page); TD long shots.
 */
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import GameView from '@/components/leans/GameView';
import { buildGameProps, evaluateAutoProp } from '../autoProps';
import { propWhy } from '../evaluate';
import type { GameMarket } from '../market';
import { pregameOdds, propChecks } from '../propChecks';
import type { GamePropLine } from '../propLines';
import { hydrateBundle } from '../tables';
import type { LeansBundle } from '../types';
import type { Matchup } from '@/lib/schedule';
import { render } from './renderFixtures';
import raw from './fixtures/game/sf-lac-w15.json';

type Fixture = LeansBundle & { _matchup: Matchup; _market: GameMarket; _lines: GamePropLine[] };
const R = raw as unknown as Fixture;
const B = hydrateBundle(R);
const M = { ...R._matchup, kickoff: new Date(R._matchup.kickoff) };
const ODDS = pregameOdds(R._market, null, 'SF', 'LAC');
const PROPS = buildGameProps(M, R._lines, B)
  .map((p) => evaluateAutoProp(p, B))
  .map((e) => ({ e, why: propWhy(e, B), checks: propChecks(e, B, ODDS) }));
const base = { matchup: M, leans: null, league: null, openLine: null, onToggleLine: () => {}, statsOpen: false, onToggleStats: () => {}, compare: null, props: PROPS } as const;
const idOf = (name: string, stat: string) => PROPS.find((x) => x.e.prop.playerName === name && x.e.prop.stat === stat)?.e.prop.id ?? '';
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

describe('Round 07 — game screen (SF @ LAC)', () => {
  const html = render(createElement(GameView, base));

  it('order: Pare Leans → Likely to score · not tested → Props; notes on one line', () => {
    expect(html).toMatch(/Pare Leans[\s\S]*Tested · an edge, can still miss[\s\S]*Likely to score · not tested[\s\S]*60%\+ · 4 of last 6[\s\S]*Props[\s\S]*by position · both teams/);
  });
  it('Pare Leans: Hampton receptions + rec yds, gold-edged, UNDER chip + red ▼ line', () => {
    const leans = html.slice(html.indexOf('data-section="leans"'), html.indexOf('data-section="likely"'));
    expect(count(leans, /data-prop-row=/g)).toBe(2);
    expect(count(leans, /data-lean="under"/g)).toBe(2);
    expect(leans).toContain('data-line-dir="under"');
  });
  it('Likely to score: McCaffrey 85%, Kittle 62% — chip "Likely to score"', () => {
    const likely = html.slice(html.indexOf('data-section="likely"'), html.indexOf('data-section="props"'));
    expect(likely).toMatch(/Christian McCaffrey[\s\S]*85%[\s\S]*Likely to score[\s\S]*George Kittle[\s\S]*62%/);
    expect(likely).toContain('Scored in 11 of 13');
  });
  it('tabs with counts, QB on by default; sticky under the title bar', () => {
    for (const [t, n] of [['QB', 12], ['RB', 13], ['WR', 14], ['TE', 8], ['TD', 22]] as const) {
      expect(html).toMatch(new RegExp(`data-prop-tab="${t}"[\\s\\S]*?<span>${t}</span><span[^>]*>${n}</span>`));
    }
    expect(html).toMatch(/aria-pressed="true"[^>]*data-prop-tab="QB"/);
    expect(html).toMatch(/data-prop-tabs[^>]*class="sticky[^"]*"[^>]*style="top:var\(--header-h, 0px\)/);
    const list = html.slice(html.indexOf('data-section="props"'));
    expect(count(list, /data-prop-row=/g)).toBe(12);
  });
  it('closed rows: record (words) + 6 dots + ⚠ Mixed where mixed; no ▲ / ▼ counts, no tally, no body', () => {
    expect(html).toContain('data-row-dots');
    expect(html).toMatch(/data-mixed[^>]*>.*?Mixed<\/span>/);
    expect(html).not.toContain('data-tally');
    expect(html).not.toContain('data-prop-open');
    expect(html).not.toMatch(/point over|point under/);
  });
  it('an opened row: record line, side-toned bars, the check rows, Other lines (now gold), Full prop page', () => {
    const id = idOf('Brock Purdy', 'pass_td');
    const open = render(createElement(GameView, { ...base, openRows: [`tab:${id}`] }));
    const card = open.slice(open.indexOf('data-prop-open'));
    expect(card).toMatch(/data-record="(over|under|split)"/);
    expect(card).toContain('data-log-bars');
    expect(card).toContain('data-preview-checks');
    expect(card).toContain('Other lines · his games this season');
    expect(count(card, /data-other-line="now"/g)).toBe(1);
    expect(card).toContain('Lower line = over hits more · higher line = under hits more. Both usually pay less.');
    expect(card).toContain(`href="/leans/prop/${encodeURIComponent(id)}"`);
    expect(card).not.toContain('data-tally');
    expect(open).toMatch(/aria-expanded="true"/);
  });
  it('TD tab: highest % first, "Show 7 long shots"; open → long shots listed', () => {
    const td = render(createElement(GameView, { ...base, tab: 'TD' as const }));
    const list = td.slice(td.indexOf('data-section="props"'));
    expect(count(list, /data-prop-row=/g)).toBe(15);
    expect(list).toContain('Show 7 long shots');
    expect(list).not.toContain('David Njoku');
    const all = render(createElement(GameView, { ...base, tab: 'TD' as const, longShots: true }));
    const listAll = all.slice(all.indexOf('data-section="props"'));
    expect(count(listAll, /data-prop-row=/g)).toBe(22);
    expect(listAll).toContain('Hide long shots');
    expect(listAll).toContain('David Njoku');
  });
  it('TD row never reads "O/U 0.5"', () => {
    const td = render(createElement(GameView, { ...base, tab: 'TD' as const, longShots: true }));
    expect(td).not.toContain('O/U 0.5');
  });
  it('the same prop opens per section (Likely to score vs the TD tab)', () => {
    const id = idOf('Christian McCaffrey', 'anytime_td');
    const both = render(createElement(GameView, { ...base, tab: 'TD' as const, openRows: [`likely:${id}`] }));
    expect(count(both, /data-prop-open/g)).toBe(1);
  });
});
