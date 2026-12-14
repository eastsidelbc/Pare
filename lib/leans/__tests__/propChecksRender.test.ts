/**
 * Round 03 render tests (react-dom/server): the RB receptions prop page (PropChecksView) on the
 * real Corum W14 fixture, a no-lean RB receptions prop, today's layout for other markets, and the
 * prop preview cards on the game screen (3 check lines for rec:RB, no tier bars anywhere).
 */
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import GameView from '@/components/leans/GameView';
import PropChecksView from '@/components/leans/PropChecksView';
import PropDetailView from '@/components/leans/PropDetailView';
import { evaluateProp, leagueFormFor, leansForGame, propWhy } from '../evaluate';
import type { GameMarket } from '../market';
import { propMatchupData } from '../matchupData';
import { hasChecks, pregameOdds, propChecks } from '../propChecks';
import type { LeansBundle, SavedProp } from '../types';
import fixture from './fixtures/corum-w14.json';
import { bundle as synthBundle, matchup, render, savedProp } from './renderFixtures';

const FOOTER = '21+ · Info only, not betting advice · <span class="whitespace-nowrap">Gambling problem? 1-800-GAMBLER</span>';
const B = fixture as unknown as LeansBundle;
const MARKET = { homeSpread: { open: 1.5, current: -4.5 }, total: { open: 49.5, current: 46.5 } } as unknown as GameMarket;
const ODDS = pregameOdds(MARKET, null, 'LAR', 'SF');

const corum = (over: Partial<SavedProp> = {}): SavedProp => ({
  id: 'corum-rec', gameId: '2026-w14-LAR-SF', week: 14, playerId: '11586', playerName: 'Blake Corum', position: 'RB', team: 'LAR', opp: 'SF',
  home: false, stat: 'rec', side: 'under', line: 2.5, createdAt: '2026-12-13T00:00:00.000Z', ...over,
});

function page(p: SavedProp, hint = false) {
  const e = evaluateProp(p, B);
  return render(createElement(PropChecksView, { e, checks: propChecks(e, B, ODDS), data: propMatchupData(e, B, ODDS), loading: false, hint }));
}
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;
/** The visible "watch" word (WatchWord span), not the legend's sentence or sr-only text. */
const WATCH_WORD = /aria-hidden="true" class="flex-none"[^>]*>watch<\/span>/g;

describe('RB receptions prop page (Corum W14, real data)', () => {
  const html = page(corum(), true);

  it('the 3 sub-headers, in order, inside the checks card', () => {
    const groups = [...html.matchAll(/data-group="([^"]+)"/g)].map((m) => m[1]);
    expect(groups).toEqual(['Him', 'Matchup', 'What changed']);
    expect(html).toContain('RB receptions checks');
  });
  it('3 green-outlined rows, 5 "watch" rows, 2 facts — the spec’s split', () => {
    expect(count(html, /data-check="agrees"/g)).toBe(3);
    expect(count(html, /data-check="watch"/g)).toBe(5);
    expect(count(html, /data-check="fact"/g)).toBe(2);
    // 5 rows + the legend's word.
    expect(count(html, WATCH_WORD)).toBe(6);
    expect(html).toContain('border-color:var(--green)');
  });
  it('rows are buttons (tap → what it means), no (i) buttons', () => {
    expect(count(html, /<button type="button" data-check=/g)).toBe(10);
    expect(html).not.toMatch(/aria-label="[^"]*info/i);
  });
  it('the one-time hint, legend, split callout', () => {
    expect(html).toContain('Tap any row to see what it means');
    expect(html).toContain('aria-label="Dismiss hint"');
    expect(html).toContain('data-legend');
    expect(html).toContain('Checks split: 3 agree, 5 to watch');
    expect(html).toContain('His share of LAR targets went from 6% to 13% the last 3 games.');
  });
  it('Why: the v1 checks, the fantasy tier tagged "failed Round 02"', () => {
    expect(html).toContain('Why — 3 of 3 signals agree');
    expect(count(html, /data-signal="ok"/g)).toBe(3);
    expect(html).toMatch(/data-tag[^>]*>failed Round 02</);
  });
  it('SF vs all RBs + SF vs each receiver (filled bars), RBs = his group', () => {
    expect(html).toContain('SF vs all RBs · catches / game');
    expect(html).toContain('data-receivers');
    expect(html).toContain('SF vs each receiver · catches / game, last 6');
    expect(html).toMatch(/data-bar="RBs \(all\)"[\s\S]*?color:var\(--gold\)/);
    expect(html).toContain('Ranks are out of 32 defenses');
  });
  it('week by week (his weeks) + folds + footer', () => {
    expect(html).toContain('data-prop-history');
    for (const id of ['fantasy-tier', 'more-stats', 'how-pare']) expect(html).toContain(`data-expand="${id}"`);
    expect(html).toContain(FOOTER);
    // Tier bars only inside the (closed) fold → not rendered.
    expect(html).not.toContain('data-meter');
  });
  it('2 columns on wide screens via an auto-fit grid (no breakpoints)', () => {
    expect(html).toContain('grid-template-columns:repeat(auto-fit, minmax(min(100%, 354px), 1fr))');
  });
  it('the hint stays away once dismissed (hint=false)', () => {
    expect(page(corum())).not.toContain('Tap any row to see what it means');
  });
});

describe('RB receptions prop, no lean', () => {
  const html = page(corum({ id: 'c15', line: 1.5 }), true);
  it('0 outlines, 0 "watch", no legend, no split — every row a fact', () => {
    expect(html).toMatch(/data-lean="none"/);
    expect(count(html, /data-check="agrees"/g)).toBe(0);
    expect(count(html, /data-check="watch"/g)).toBe(0);
    expect(count(html, WATCH_WORD)).toBe(0);
    expect(html).not.toContain('border-color:var(--green)');
    expect(html).not.toContain('data-legend');
    expect(html).not.toContain('Checks split');
    expect(count(html, /data-check="fact"/g)).toBe(10);
    expect(html).toContain(FOOTER);
  });
});

describe('other markets keep today’s layout', () => {
  it('rush yds (RB) → no checks config → PropDetailView with tier bars + the old rows', () => {
    const b = synthBundle();
    const e = evaluateProp(savedProp(), b);
    expect(hasChecks(e)).toBe(false);
    const html = render(createElement(PropDetailView, { e, why: propWhy(e, b), loading: false }));
    expect(html).toContain('data-meter');
    expect(html).toContain('LV allows the 1st-most RB pts');
    expect(html).toMatch(/LV allows <\/span><b[^>]*>132\.0<\/b><span> rush yds \/ game/);
    expect(html).not.toContain('data-checks');
  });
});

describe('prop preview cards (game screen)', () => {
  const m = matchup('LAR', 'SF');
  const base = {
    matchup: m, leans: leansForGame(B, m, leagueFormFor(B, 14)), league: null, openLine: null, onToggleLine: () => {}, statsOpen: false, onToggleStats: () => {},
    compare: createElement('div', null, 'COMPARE'),
  } as const;

  it('rec:RB card: today’s format + exactly 3 check lines, no tier bars, no "pass yds" row', () => {
    const e = evaluateProp(corum(), B);
    const preview = propChecks(e, B, ODDS)?.preview ?? null;
    const html = render(createElement(GameView, { ...base, props: [{ e, why: propWhy(e, B), preview }] }));
    expect(html).toContain('data-prop-card');
    expect(html).toContain('Data leans UNDER');
    expect(html).toContain('data-hits');
    const card = html.slice(html.indexOf('data-preview-checks'));
    expect(count(card, /data-check="/g)).toBe(3);
    expect(count(card, /data-check="agrees"/g)).toBe(1);
    expect(count(card, /data-check="watch"/g)).toBe(1);
    expect(html).toMatch(/SF allows <\/span><b[^>]*>5\.5<\/b><span> RB rec \/ game, 2nd-most · <\/span><b[^>]*>3\.8<\/b><span> last 6/);
    expect(html).not.toContain('data-meter');
    expect(html).not.toContain('pass yds / game');
    expect(html).not.toContain('<button type="button" data-check'); // the card is the link
  });
  it('rush yds card: no tier bars, the old why rows', () => {
    const b = synthBundle();
    const e = evaluateProp(savedProp(), b);
    const html = render(createElement(GameView, { ...base, matchup: matchup('ATL', 'LV'), props: [{ e, why: propWhy(e, b), preview: null }] }));
    expect(html).not.toContain('data-meter');
    expect(html).not.toContain('data-preview-checks');
    expect(html).toContain('data-why');
    expect(html).toMatch(/rush yds \/ game/);
  });
});
