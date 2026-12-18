/**
 * Render tests (react-dom/server): the RB receptions prop page (PropChecksView) on the real Corum
 * W14 fixture in the Round 04 look (corner badges, game-log bars, Market card, charts with a
 * league tick, config week table), a no-lean RB receptions prop (▲ / ▼ + tally + "O/U"), today's
 * layout for other markets, and the prop preview cards on the game screen (4 check lines for
 * rec:RB, no tier bars anywhere).
 */
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import GameView from '@/components/leans/GameView';
import PropChecksView from '@/components/leans/PropChecksView';
import PropDetailView from '@/components/leans/PropDetailView';
import { evaluateProp, leagueFormFor, leansForGame, propWhy } from '../evaluate';
import type { GameMarket } from '../market';
import { hasChecks, marketFor, openingOdds, propChecks } from '../propChecks';
import type { LeansBundle, SavedProp } from '../types';
import fixture from './fixtures/corum-w14.json';
import { bundle as synthBundle, matchup, render, savedProp } from './renderFixtures';

const FOOTER = '21+ · Info only, not betting advice · <span class="whitespace-nowrap">Gambling problem? 1-800-GAMBLER</span>';
const B = fixture as unknown as LeansBundle;
const MARKET = { homeSpread: { open: 1.5, current: -4.5 }, total: { open: 49.5, current: 46.5 } } as unknown as GameMarket;
const ODDS = openingOdds(MARKET, null, 'LAR', 'SF');

const corum = (over: Partial<SavedProp> = {}): SavedProp => ({
  id: 'corum-rec', gameId: '2026-w14-LAR-SF', week: 14, playerId: '11586', playerName: 'Blake Corum', position: 'RB', team: 'LAR', opp: 'SF',
  home: false, stat: 'rec', side: 'under', line: 2.5, createdAt: '2026-12-13T00:00:00.000Z', ...over,
});

/** Corum's W14 receptions line in the book feed (priced like 2025; the 2026 feed is unpriced). */
const LINES = [{ playerId: '11586', stat: 'rec' as const, open: { target: 2.5, over: 110, under: -135 }, current: { target: 2.5, over: 105, under: -130 } }];

function page(p: SavedProp, hint = false) {
  const e = evaluateProp(p, B);
  const checks = propChecks(e, B, ODDS);
  const market = checks ? marketFor(checks, p.playerId, LINES, false) : null;
  return render(createElement(PropChecksView, { e, checks, market, loading: false, hint }));
}
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

describe('RB receptions prop page (Corum W14, real data)', () => {
  const html = page(corum(), true);

  it('the 3 sub-headers, in order, inside the checks card', () => {
    const groups = [...html.matchAll(/data-group="([^"]+)"/g)].map((m) => m[1]);
    expect(groups).toEqual(['Him', 'Matchup', 'What changed']);
    expect(html).toContain('RB receptions checks');
  });
  it('3 ✓ rows, 5 ⚠ rows, 2 facts — the spec’s split, as corner badges (no outline, no "watch" word)', () => {
    const checks = html.slice(html.indexOf('data-checks'), html.indexOf('data-split'));
    expect(count(checks, /data-check="agrees"/g)).toBe(3);
    expect(count(checks, /data-check="watch"/g)).toBe(5);
    expect(count(checks, /data-check="fact"/g)).toBe(2);
    expect(count(checks, /data-badge="agrees"[^>]*>✓</g)).toBe(3);
    expect(count(checks, /data-badge="watch"[^>]*>⚠</g)).toBe(5);
    expect(count(checks, /Agrees with the lean\./g)).toBe(3);
    expect(count(checks, /Watch: points against the lean\./g)).toBe(5);
    expect(html).not.toContain('inset 0 0 0 0.5px var(--green)');
    expect(html).not.toMatch(/class="flex-none"[^>]*>watch</); // the Round 03 word is gone (the legend still names ⚠ watch)
  });
  it('the card: arrow line, lean pill, game-log bars + dashed line (no hit dots)', () => {
    expect(html).toContain('data-line-dir="under"');
    expect(html).toContain('Data leans UNDER');
    expect(html).toContain('data-log-bars');
    expect(count(html, /data-hit="yes"/g)).toBeGreaterThanOrEqual(5);
    expect(html).toContain('data-line-mark');
    expect(html).not.toContain('data-hits');
    expect(html).not.toContain('data-tally');
  });
  it('Market card: book % (under −135 → 57%), his rate, line move, ladder, explainer + MARKET ⓘ', () => {
    const m = html.slice(html.indexOf('data-market-card'));
    expect(m).toMatch(/Book says<\/small><b[^>]*>57%/);
    expect(m).toMatch(/His rate<\/small><b[^>]*>83%/);
    expect(m).toMatch(/Line move<\/small><b[^>]*>2\.5 → 2\.5/);
    expect(count(m, /data-on="yes"/g)).toBe(1);
    expect(m).toContain('<span class="sr-only">: what these numbers mean</span>');
    expect(m).not.toContain('aria-label="Market: what these numbers mean"');
  });
  it('rows are buttons (tap → what it means), no (i) buttons', () => {
    expect(count(html, /<button type="button" data-check=/g)).toBe(10);
    expect(html).not.toMatch(/aria-label="[^"]*info/i);
  });
  it('header link: named by its visible text + a screen-reader hint (no aria-label that hides the text)', () => {
    expect(html).not.toContain('— the full matchup"');
    expect(html).toContain('<span class="sr-only"> — the full matchup</span>');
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
  it('SF vs all RBs (league tick) + SF vs each receiver (filled bars), RBs = his group', () => {
    expect(html).toContain('SF vs all RBs · catches / game');
    expect(html).toContain('data-chart="receivers"');
    expect(html).toContain('SF vs each receiver · catches / game, last 6');
    expect(html).toMatch(/data-bar="RBs \(all\)"[\s\S]*?color:var\(--gold\)/);
    expect(html).toContain('Ranks are out of 32 defenses');
    expect(count(html, /data-tick/g)).toBe(2);
    expect(html).toContain('White tick = league average (4.3).');
  });
  it('week by week (config columns) + folds + footer', () => {
    expect(html).toContain('data-checks-weeks');
    expect(html).toMatch(/role="columnheader"[^>]*>Tgt</);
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
  const html = page(corum({ id: 'c15', line: 1.5, side: 'over' }), true);
  it('▲ / ▼ badges with sr text, "O/U 1.5", the tally, no ✓ / ⚠, no split', () => {
    expect(html).toMatch(/data-lean="none"/);
    expect(count(html, /data-check="agrees"/g)).toBe(0);
    expect(count(html, /data-check="watch"/g)).toBe(0);
    expect(html).toContain('data-badge="up"');
    expect(html).toContain('data-badge="down"');
    expect(html).toContain('Points over.');
    expect(html).toContain('Points under.');
    expect(html).toMatch(/data-line-text[^>]*>O\/U 1\.5</);
    expect(html).toMatch(/\d+ checks · not tested/); // counts, not % (A7)
    expect(html).toMatch(/data-split-up[^>]*>▲ \d+ point over</);
    expect(html).not.toMatch(/leans over/i);
    expect(html).toContain('data-legend');
    expect(html).not.toContain('Checks split');
    expect(html).toContain(FOOTER);
  });
});

describe('other markets keep today’s layout', () => {
  it('a line market with no dedicated config (QB receptions) gets the basic checks (A10); PropDetailView itself still renders tier bars + the old rows', () => {
    const b = synthBundle();
    expect(hasChecks({ prop: savedProp({ position: 'QB', stat: 'rec' }) })).toBe(true);
    const e = evaluateProp(savedProp(), b);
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

  // Round 07 B4: the card is the opened row (key `section:propId`; a lean sits in Pare Leans).
  const openKey = (e: ReturnType<typeof evaluateProp>) => `${e.lean?.verdict === 'over' || e.lean?.verdict === 'under' ? 'lean' : 'tab'}:${e.prop.id}`;

  it('rec:RB card: the Round 04 look + exactly 4 check lines, no tier bars, no "pass yds" row', () => {
    const e = evaluateProp(corum(), B);
    const checks = propChecks(e, B, ODDS);
    const html = render(createElement(GameView, { ...base, props: [{ e, why: propWhy(e, B), checks }], openRows: [openKey(e)] }));
    expect(html).toContain('data-prop-open');
    expect(html).toMatch(/data-lean="under"[^>]*>.*?UNDER<\/span>/);
    expect(html).not.toContain('data-tally'); // no counts on the game screen (B3 / B4)
    expect(html).toContain('data-log-bars');
    expect(html).not.toContain('data-hits');
    const card = html.slice(html.indexOf('data-preview-checks'));
    expect(count(card, /data-check="/g)).toBe(4);
    expect(card).toMatch(/Blake’s typical game: <\/span><b[^>]*>1\.5<\/b><span> rec · <\/span><b[^>]*>1\.8<\/b><span> avg, last 4/);
    expect(count(card, /data-check="agrees"/g)).toBe(1);
    expect(count(card, /data-check="watch"/g)).toBe(1);
    expect(count(card, /data-check="mixed"/g)).toBe(1);
    expect(html).toMatch(/SF allows <\/span><b[^>]*>5\.5<\/b><span> RB rec \/ game, 2nd-most · <\/span><b[^>]*>3\.8<\/b><span> last 6/);
    expect(html).not.toContain('data-meter');
    expect(html).not.toContain('pass yds / game');
    expect(html).not.toContain('<button type="button" data-check'); // the card is the link
  });
  it('rush yds card: no tier bars, the old why rows', () => {
    const b = synthBundle();
    const e = evaluateProp(savedProp(), b);
    const html = render(createElement(GameView, { ...base, matchup: matchup('ATL', 'LV'), props: [{ e, why: propWhy(e, b), checks: null }], openRows: [openKey(e)] }));
    expect(html).toContain('data-prop-open');
    expect(html).not.toContain('data-meter');
    expect(html).not.toContain('data-preview-checks');
    expect(html).toContain('data-why');
    expect(html).toMatch(/rush yds \/ game/);
  });
});
