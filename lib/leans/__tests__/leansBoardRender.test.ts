/**
 * Props board + strongest carousel render tests (react-dom/server, synthetic data —
 * renderFixtures.ts). Plan docs/plans/2026-11-24-leans-reorg.md Task 4; look:
 * docs/plans/2026-11-24-leans-reorg/iphone-props*.png + iphone-games.png.
 */
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import PropBoard from '@/components/leans/PropBoard';
import PropCarousel from '@/components/leans/PropCarousel';
import LineBlock from '@/components/leans/LineBlock';
import { buildBoard } from '../board';
import { evaluateProp } from '../evaluate';
import type { LeansBundle } from '../types';
import { BIJAN, bundle, matchup, render, savedProp } from './renderFixtures';

const OUT_ID = 'out1';
function withOutPlayer(): LeansBundle {
  const b = bundle();
  return { ...b, players: [...b.players, { ...BIJAN, id: OUT_ID, name: 'Outa Player', injury: 'O' }] };
}

const b = withOutPlayer();
const atl = matchup('ATL', 'LV');
const KO = new Map([[atl.id, atl.kickoff.getTime()]]);
// Bijan's last 4 rush yds: 112 · 71 · 97 · 104 → over 60.5 in 4 of 4, over 85.5 in 3 of 4.
const perfect = evaluateProp(savedProp({ id: 'p4', line: 60.5 }), b);
const solid = evaluateProp(savedProp({ id: 'p3', line: 85.5 }), b);
const out = evaluateProp(savedProp({ id: 'pout', playerId: OUT_ID, playerName: 'Outa Player', line: 60.5 }), b);
const board = buildBoard([solid, out, perfect], KO);

describe('Leans props board', () => {
  it('fixture sanity: one 4/4 and one 3/4 over lean, the OUT one excluded', () => {
    expect(board.counts).toEqual({ carousel: 1, strongest: 1, solid: 1, over: 2, under: 0, excludedOut: 1 });
  });

  const html = render(createElement(PropBoard, { board, filter: 'all', onFilter: () => {} }));

  it('board: tiers in order, rows numbered 1…N across both', () => {
    expect(html.indexOf('data-tier="strongest"')).toBeGreaterThan(-1);
    expect(html.indexOf('data-tier="strongest"')).toBeLessThan(html.indexOf('data-tier="solid"'));
    expect([...html.matchAll(/data-rank="(\d+)"/g)].map((m) => m[1])).toEqual(['1', '2']);
    expect(html).toContain('Strongest · 4 of last 4');
    expect(html).toContain('Solid · 3 of last 4');
  });

  it('board: filter buttons with counts (All · Over · Under), All pressed', () => {
    expect(html).toMatch(/aria-pressed="true"[^>]*>All<span[^>]*>2<\/span>/);
    expect(html).toMatch(/aria-pressed="false"[^>]*>.*?Over<span[^>]*>2<\/span>/);
    expect(html).toMatch(/aria-pressed="false"[^>]*>.*?Under<span[^>]*>0<\/span>/);
  });

  it('row: links to the prop, line block = arrow + OVER + line + stat, "4/4 · ATL @ LV"', () => {
    expect(html).toContain('href="/leans/prop/p4"');
    expect(html).toMatch(/data-lineblock="over"[^>]*>.*?OVER.*?60\.5.*?rush yds/);
    expect(html).toMatch(/4\/4<\/span>\s*<span[^>]*>· ATL @ LV/);
    expect(html).toContain('data-dots="compact"');
  });

  it('row: an OUT player never renders', () => {
    expect(html).not.toContain('Outa Player');
    expect(html).not.toContain('/leans/prop/pout');
  });

  it('board: empty Under filter → a quiet note, no tier cards', () => {
    const under = render(createElement(PropBoard, { board, filter: 'under', onFilter: () => {} }));
    expect(under).toContain('No ↓ Under leans this week.');
    expect(under).not.toContain('data-tier=');
  });
});

describe('Leans strongest carousel', () => {
  it('carousel: one card per 4/4 prop, linking to the prop, with "4/4" and the game', () => {
    const html = render(createElement(PropCarousel, { items: board.carousel }));
    expect((html.match(/data-carousel-card/g) ?? []).length).toBe(1);
    expect(html).toContain('href="/leans/prop/p4"');
    expect(html).toContain('Strongest · 4 of last 4');
    expect(html).toMatch(/OVER.*?4\/4.*?Bijan Robinson.*?60\.5.*?ATL @ LV/);
  });

  it('carousel: nothing at all with zero perfect props', () => {
    expect(render(createElement(PropCarousel, { items: [] }))).toBe('');
  });
});

describe('Leans board — headings and anytime TD', () => {
  it('tier and carousel labels are headings (screen readers can jump between them)', () => {
    const html = render(createElement(PropBoard, { board, filter: 'all', onFilter: () => {} }));
    expect(html).toMatch(/<h2[^>]*>Strongest · 4 of last 4<\/h2>/);
    expect(html).toMatch(/<h2[^>]*>Solid · 3 of last 4<\/h2>/);
    expect(render(createElement(PropCarousel, { items: board.carousel }))).toMatch(/<h2[^>]*>Strongest · 4 of last 4<\/h2>/);
  });

  it('anytime TD: line block and carousel card say YES / NO with no arrow, never OVER', () => {
    const block = render(createElement(LineBlock, { side: 'over', line: 0.5, stat: 'anytime_td' }));
    expect(block).toContain('YES');
    expect(block).toContain('anytime');
    expect(block).not.toContain('OVER');
    expect(block).not.toContain('<svg');
    const item = board.carousel[0];
    const td = { ...item, e: { ...item.e, prop: { ...item.e.prop, stat: 'anytime_td' as const } } };
    const card = render(createElement(PropCarousel, { items: [td] }));
    expect(card).toContain('YES');
    expect(card).not.toContain('OVER');
  });
});
