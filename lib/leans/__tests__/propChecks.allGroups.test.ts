/**
 * Round 04 Part C — every registered prop, every group, on the groups' REAL fixtures (W14 2026):
 * one card + one full page per prop render without errors, and the shared look holds per group:
 *
 *   lean prop (a line the v1 lean fires on)  → ✓ / ⚠ badges, no tally
 *   data / no-lean prop                      → ▲ / ▼ badges + the "Data points" tally
 *   anytime TD                               → "O/U 0.5", count bars, Book % (a priced yes line)
 *
 * The 2026 feed is unpriced, so the TD book price here is a stand-in (+150 → 40%) to prove the
 * "Book X%" path renders; every other number is the fixture's.
 */
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import PropCard from '@/components/leans/PropCard';
import PropChecksView from '@/components/leans/PropChecksView';
import { evaluateAutoProp } from '../autoProps';
import type { GameMarket } from '../market';
import { ALL_CONFIGS, marketFor, openingOdds, propChecks, type MarketConfig, type MarketLine, type PropChecks } from '../propChecks';
import { QB_CONFIGS } from '../propChecks/qb';
import { RB_CONFIGS } from '../propChecks/rb';
import { TE_CONFIGS } from '../propChecks/te';
import { WR_CONFIGS } from '../propChecks/wr';
import { hydrateBundle } from '../tables';
import type { LeansBundle, PropStat, SavedProp } from '../types';
import qbFixture from './fixtures/qb/allen-w14.json';
import rbFixture from './fixtures/rb/corum-w14-rb.json';
import teFixture from './fixtures/te/kittle-w14.json';
import wrFixture from './fixtures/wr/samuel-w14.json';
import { render } from './renderFixtures';

/** LAR @ SF opener: SF +1.5, total 49.5 · BUF @ GB opener: GB −1.5, total 49.5. */
const LAR_SF = { homeSpread: { open: 1.5, current: -4.5 }, total: { open: 49.5, current: 46.5 } } as unknown as GameMarket;
const BUF_GB = { homeSpread: { open: -1.5, current: 2.5 }, total: { open: 49.5, current: 51.5 } } as unknown as GameMarket;

interface Group {
  name: 'RB' | 'WR' | 'TE' | 'QB';
  configs: readonly MarketConfig[];
  bundle: LeansBundle;
  odds: ReturnType<typeof openingOdds>;
  player: Pick<SavedProp, 'playerId' | 'playerName' | 'position' | 'team' | 'opp' | 'home'>;
  /** The real W14 opener per stat (game started → the opener). */
  lines: Partial<Record<PropStat, number>>;
  /** A line the v1 lean fires on (same real data, a what-if line the group's own tests use). */
  lean: { stat: PropStat; line: number };
  /** A data-mode or no-lean prop on its real line. */
  data: { stat: PropStat; line: number };
}

const GROUPS: readonly Group[] = [
  {
    name: 'RB',
    configs: RB_CONFIGS,
    bundle: hydrateBundle(rbFixture as unknown as LeansBundle),
    odds: openingOdds(LAR_SF, null, 'LAR', 'SF'),
    player: { playerId: '11586', playerName: 'Blake Corum', position: 'RB', team: 'LAR', opp: 'SF', home: false },
    lines: { rec: 2.5, rush_yd: 76.5, rush_att: 17.5, rush_rec_yd: 96.5, rec_yd: 15.5, anytime_td: 0.5 },
    lean: { stat: 'rush_yd', line: 115.5 },
    data: { stat: 'rush_att', line: 17.5 },
  },
  {
    name: 'WR',
    configs: WR_CONFIGS,
    bundle: hydrateBundle(wrFixture as unknown as LeansBundle),
    odds: openingOdds(LAR_SF, null, 'LAR', 'SF'),
    player: { playerId: '5872', playerName: 'Deebo Samuel Sr.', position: 'WR', team: 'SF', opp: 'LAR', home: true },
    lines: { rec: 3.5, rec_yd: 31.5, anytime_td: 0.5 },
    lean: { stat: 'rec', line: 3.5 },
    data: { stat: 'rec', line: 2.5 },
  },
  {
    name: 'TE',
    configs: TE_CONFIGS,
    bundle: hydrateBundle(teFixture as unknown as LeansBundle),
    odds: openingOdds(LAR_SF, null, 'LAR', 'SF'),
    player: { playerId: '4217', playerName: 'George Kittle', position: 'TE', team: 'SF', opp: 'LAR', home: true },
    lines: { rec: 3.5, rec_yd: 48.5, anytime_td: 0.5 },
    lean: { stat: 'rec', line: 5.5 },
    data: { stat: 'rec', line: 3.5 },
  },
  {
    name: 'QB',
    configs: QB_CONFIGS,
    bundle: hydrateBundle(qbFixture as unknown as LeansBundle),
    odds: openingOdds(BUF_GB, null, 'BUF', 'GB'),
    player: { playerId: '4984', playerName: 'Josh Allen', position: 'QB', team: 'BUF', opp: 'GB', home: false },
    lines: { rush_yd: 30.5, pass_yd: 225.5, pass_att: 30.5, pass_cmp: 19.5, pass_td: 1.5, pass_int: 0.5, anytime_td: 0.5 },
    lean: { stat: 'rush_yd', line: 45.5 },
    data: { stat: 'pass_yd', line: 225.5 },
  },
];

const saved = (g: Group, stat: PropStat, line: number): SavedProp => ({
  id: `partc-${g.name}-${stat}-${line}`, gameId: `2026-w14-${g.player.home ? g.player.opp : g.player.team}-${g.player.home ? g.player.team : g.player.opp}`, week: 14,
  ...g.player, stat, side: 'over', line, createdAt: '2026-12-14T00:00:00.000Z',
});

function build(g: Group, stat: PropStat, line: number) {
  const e = evaluateAutoProp(saved(g, stat, line), g.bundle);
  const c = propChecks(e, g.bundle, g.odds);
  if (!c) throw new Error(`${g.name} ${stat}: no checks`);
  return { e, c };
}
const card = (e: ReturnType<typeof evaluateAutoProp>, c: PropChecks, book: number | null = null) => render(createElement(PropCard, { e, why: [], checks: c, book }));
const page = (e: ReturnType<typeof evaluateAutoProp>, c: PropChecks, market: ReturnType<typeof marketFor> = null) =>
  render(createElement(PropChecksView, { e, checks: c, market, loading: false, hint: false }));

describe('Part C: the registry is exactly the four groups', () => {
  it('RB 6 · WR 3 · TE 3 · QB 7 = 19 markets, all in ALL_CONFIGS', () => {
    expect(GROUPS.map((g) => g.configs.length)).toEqual([6, 3, 3, 7]);
    expect(ALL_CONFIGS).toHaveLength(19);
    for (const g of GROUPS) for (const c of g.configs) expect(ALL_CONFIGS).toContain(c);
  });
});

describe('week tables fit 393px (Part C)', () => {
  it('7+ columns go dense, each extra column weighted by its longest text (Result gets the most room)', () => {
    const rb = GROUPS[0]!;
    const { e, c } = build(rb, 'rush_rec_yd', 96.5);
    expect(c.his.cols).toEqual(['W', 'Opp', 'Total', 'Rush', 'Rec', 'Touches', 'Share', 'Result']);
    const html = page(e, c);
    expect(html).toContain('data-dense="yes"');
    // Rush (3–4 chars) 1fr · Rec 0.8 · Touches 1.6 · Share 1.25 · Result ("W 26–13") 1.6.
    expect(html).toContain('grid-template-columns:22px minmax(0,1fr) minmax(0,1.1fr) minmax(0,1.00fr) minmax(0,0.80fr) minmax(0,1.60fr) minmax(0,1.25fr) minmax(0,1.60fr)');
    const narrow = build(rb, 'rec', 2.5); // W · Opp · Rec · Tgt · Snap
    expect(page(narrow.e, narrow.c)).not.toContain('data-dense');
  });
});

describe.each(GROUPS)('$name group (real W14 fixture)', (g) => {
  it.each(g.configs.map((c) => [c.stat, c] as const))('%s: card + full page render without errors', (stat, cfg) => {
    const line = g.lines[stat];
    expect(line, `${g.name} ${stat} has a fixture line`).toBeDefined();
    const { e, c } = build(g, stat, line ?? 0);
    expect(c.title).toBe(cfg.title);
    const h = card(e, c);
    expect(h).toContain('data-prop-card');
    expect(h).toContain('data-log-bars');
    expect(c.preview.length).toBeGreaterThanOrEqual(3);
    const p = page(e, c);
    expect(p).toContain('data-prop-checks-view');
    expect(p).toContain('data-checks-weeks');
    expect(p).not.toMatch(/undefined|NaN/);
    expect(h).not.toMatch(/undefined|NaN/);
  });

  it('a lean prop shows ✓ / ⚠ (no tally); a data / no-lean prop shows ▲ / ▼ + the tally', () => {
    const lean = build(g, g.lean.stat, g.lean.line);
    expect(lean.c.leanSide).not.toBeNull();
    const lp = page(lean.e, lean.c);
    expect(lp).toContain('data-badge="agrees"');
    expect(lp).not.toContain('data-tally');
    expect(lp).not.toMatch(/data-badge="(up|down)"/);

    const data = build(g, g.data.stat, g.data.line);
    expect(data.c.leanSide).toBeNull();
    const dp = page(data.e, data.c);
    expect(dp).toMatch(/data-badge="(up|down)"/);
    expect(dp).toContain('data-tally');
    expect(dp).not.toMatch(/data-badge="(agrees|watch)"/);
    expect(card(data.e, data.c)).toContain('data-tally');
  });

  it('anytime TD: the season % as the line (never "O/U 0.5"), count bars vs 0.5, Book % on the card + Market card when the yes line is priced', () => {
    const { e, c } = build(g, 'anytime_td', 0.5);
    expect(c.yes).toBe('td');
    expect(c.lineText).toEqual({ arrow: null, text: `${Math.round((c.scoring ?? 0) * 100)}%` });
    expect(c.tally).toBeNull();
    expect(c.bars.line).toBe(0.5);
    expect(c.bars.bars.every((b) => Number.isInteger(b.value) && b.hit === b.value > 0.5)).toBe(true);
    // Stand-in price (the 2026 feed is unpriced): yes +150 → 40%.
    const lines: MarketLine[] = [{ playerId: g.player.playerId, stat: 'anytime_td', open: { target: 0.5, over: 150, under: null }, current: { target: 0.5, over: 150, under: null } }];
    const market = marketFor(c, g.player.playerId, lines, false);
    expect(market?.book).toBeCloseTo(0.4, 5);
    const h = card(e, c, market?.book ?? null);
    expect(h).toMatch(/data-line-text[^>]*>\d+%</);
    expect(h).not.toContain('O/U 0.5');
    expect(h).toMatch(/Book <b[^>]*>40%<\/b>/);
    expect(h).toContain('data-data-only');
    const p = page(e, c, market);
    expect(p).toContain('data-market-card');
    expect(p).toContain('40%');
    // Unpriced (today's 2026 feed): Book % hides.
    expect(card(e, c, null)).not.toContain('Book <b');
  });
});
