/**
 * Results on past weeks — render tests (react-dom/server, synthetic data). Plan
 * docs/plans/2026-12-03-leans-results.md, mockup option A + the 2-box record card.
 */
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import GameCard from '@/components/leans/GameCard';
import PropBoard from '@/components/leans/PropBoard';
import PropCarousel from '@/components/leans/PropCarousel';
import PropResultBar from '@/components/leans/PropResultBar';
import WeekRecordCard from '@/components/leans/WeekRecordCard';
import { buildBoard } from '../board';
import { evaluateProp, leansForGame } from '../evaluate';
import { gradeGameLeans, weekRecord } from '../grade';
import type { LeansBundle } from '../types';
import { BIJAN, bundle, matchup, render, savedProp, WEEK } from './renderFixtures';

/** Week 7 played: Bijan ran for `rushYd`; the stats for weeks 1–7 are in. */
function graded(rushYd: number): LeansBundle {
  const b = bundle();
  const bijan = { ...BIJAN, games: [...BIJAN.games, { week: WEEK, opp: 'LV', rush_yd: rushYd, rec: 2, rec_yd: 10, rush_td: 0, rec_td: 0 }] };
  return { ...b, completedWeeks: [...b.completedWeeks, WEEK], players: [bijan, ...b.players.filter((p) => p.id !== BIJAN.id)] };
}

const atl = matchup('ATL', 'LV');
const KO = new Map([[atl.id, atl.kickoff.getTime()]]);

function boardFor(b: LeansBundle) {
  // Leans read games BEFORE week 7, so the week-7 game never changes the lean itself.
  const perfect = evaluateProp(savedProp({ id: 'p4', line: 60.5 }), b);
  const solid = evaluateProp(savedProp({ id: 'p3', line: 85.5 }), b);
  return buildBoard([solid, perfect], KO, b.completedWeeks);
}

describe('graded props board', () => {
  it('hit: result block replaces the line block — ✓ HIT, the actual stat, the line', () => {
    const html = render(createElement(PropBoard, { board: boardFor(graded(112)), filter: 'all', onFilter: () => {} }));
    expect(html.match(/data-result="hit"/g)).toHaveLength(2);
    expect(html).not.toContain('data-lineblock');
    expect(html).toContain('>HIT<');
    expect(html).toContain('>112<');
    expect(html).toContain('o60.5 rush');
    expect(html).toContain('aria-label="Hit: 112 rush yds, over 60.5"');
  });

  it('miss: ✕ MISS and the name dims to --subtext', () => {
    const html = render(createElement(PropBoard, { board: boardFor(graded(41)), filter: 'all', onFilter: () => {} }));
    expect(html.match(/data-result="miss"/g)).toHaveLength(2);
    expect(html).toContain('>MISS<');
    expect(html).toMatch(/color:var\(--subtext\)"[^>]*title="Bijan Robinson"/);
  });

  it('not graded yet: the line block stays', () => {
    const b = bundle();
    const html = render(createElement(PropBoard, { board: buildBoard([evaluateProp(savedProp({ id: 'p4', line: 60.5 }), b)], KO, b.completedWeeks), filter: 'all', onFilter: () => {} }));
    expect(html).toContain('data-lineblock');
    expect(html).not.toContain('data-result');
  });

  it('carousel corner shows ✓ 112 instead of 4/4', () => {
    const html = render(createElement(PropCarousel, { items: boardFor(graded(112)).carousel }));
    expect(html).toContain('data-result="hit"');
    expect(html).toContain('112');
    expect(html).not.toContain('4/4');
  });
});

describe('week record card', () => {
  it('hidden while nothing is graded', () => {
    expect(render(createElement(WeekRecordCard, { week: 7, record: weekRecord([null], []) }))).toBe('');
  });
  it('2 boxes: props 1–1 with the push + DNP, game leans 1–0', () => {
    const rec = weekRecord(
      [{ kind: 'hit', actual: 9 }, { kind: 'miss', actual: 1 }, { kind: 'push', actual: 5 }, { kind: 'dnp', actual: null }],
      [{ line: 'total', kind: 'hit', text: '37' }],
    );
    const html = render(createElement(WeekRecordCard, { week: 7, record: rec }));
    expect(html).toContain('aria-label="Week 7 results"');
    expect(html).toContain('Week 7 · Game leans');
    expect(html).toContain('1 push · 1 didn&#x27;t play');
    expect(html.indexOf('Game leans')).toBeLessThan(html.indexOf('>Props<'));
    expect(html.match(/>1–1</g)).toHaveLength(1);
    expect(html).toContain('>1–0<');
  });
  it('one order everywhere (game leans left, props right); props "—" until the stats are in', () => {
    const html = render(createElement(WeekRecordCard, { week: 7, record: weekRecord([], [{ line: 'total', kind: 'miss', text: '51' }]) }));
    expect(html.indexOf('Week 7 · Game leans')).toBeGreaterThan(-1);
    expect(html).toContain('>—<');
    expect(html).toContain('after each game ends');
  });
});

describe('game card result chip', () => {
  const b = bundle();
  it('final game: ✓ chip with the final total next to the UNDER pill', () => {
    const m = { ...atl, state: 'post' as const, completed: true, awayScore: 17, homeScore: 20 };
    const leans = leansForGame(b, m);
    const html = render(createElement(GameCard, { matchup: m, leans, props: [], results: gradeGameLeans(m, leans) }));
    expect(html).toContain('data-game-result="hit"');
    expect(html).toContain('aria-label="Hit: total 37"');
  });
  it('not final: no chip', () => {
    const leans = leansForGame(b, atl);
    const html = render(createElement(GameCard, { matchup: atl, leans, props: [], results: gradeGameLeans(atl, leans) }));
    expect(html).not.toContain('data-game-result');
  });
});

describe('prop screen result bar', () => {
  it('lean: FINAL · HIT, the stat, how far past the line, then the pregame label', () => {
    const html = render(createElement(PropResultBar, { result: { kind: 'hit', actual: 112 }, leaned: true, side: 'over', line: 85.5, stat: 'rush_yd' }));
    expect(html).toContain('data-prop-result="hit"');
    expect(html).toContain('Final · HIT');
    expect(html).toContain('cleared by 26.5');
    expect(html).toContain('Before kickoff · the lean');
  });
  it('no lean: the stat only, never a grade', () => {
    const html = render(createElement(PropResultBar, { result: { kind: 'miss', actual: 41 }, leaned: false, side: 'over', line: 85.5, stat: 'rush_yd' }));
    expect(html).toContain('data-prop-result="final"');
    expect(html).toContain('No lean on this line');
    expect(html).not.toContain('MISS');
  });
  it("DNP: didn't play", () => {
    const html = render(createElement(PropResultBar, { result: { kind: 'dnp', actual: null }, leaned: true, side: 'over', line: 85.5, stat: 'rush_yd' }));
    expect(html).toContain('Didn’t play');
  });
});
