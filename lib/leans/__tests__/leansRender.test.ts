/**
 * Leans render tests (react-dom/server, synthetic data — renderFixtures.ts).
 * Each /leans screen's pure view must show the responsible-gambling footer, a
 * lean pill and the "No lean" state where the data says so.
 */
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import GameView from '@/components/leans/GameView';
import PlayerVsDefenseView from '@/components/leans/PlayerVsDefenseView';
import PropDetailView from '@/components/leans/PropDetailView';
import { buildRanks, cellFor } from '@/lib/myteam/viewModel';
import LeansListView, { groupByDay, type LeansListViewProps } from '@/components/leans/LeansListView';
import LeansLoading from '@/components/leans/LeansLoading';
import { buildBoard } from '../board';
import { evaluateProp, fpaBefore, leagueFormFor, leansForGame, propWhy, ratingFor, whyFor } from '../evaluate';
import { propMatchupData } from '../matchupData';
import { BIJAN, JEANTY, LONDON, ODDS, bundle, matchup, render, savedProp, v2Tables } from './renderFixtures';

const FOOTER = '21+ · Info only, not betting advice · <span class="whitespace-nowrap">Gambling problem? 1-800-GAMBLER</span>';

describe('Leans list (/leans)', () => {
  const b = bundle();
  const league = leagueFormFor(b, 7);
  const atl = matchup('ATL', 'LV');
  const groups = groupByDay([{ matchup: atl, leans: leansForGame(b, atl, league) }]);
  // Bijan rush yds: over 85.5 in 3 of last 4 (lean), over 60.5 in 4 of 4 (lean); London 64.5: 2 of 4 (no lean).
  const props = [
    evaluateProp(savedProp(), b),
    evaluateProp(savedProp({ id: 'p4', line: 60.5 }), b),
    evaluateProp(savedProp({ id: 'p2', playerId: LONDON.id, playerName: LONDON.name, position: 'WR', stat: 'rec_yd', line: 64.5 }), b),
  ];
  const board = buildBoard(props, new Map([[atl.id, atl.kickoff.getTime()]]));
  const list = (over: Partial<LeansListViewProps> = {}) =>
    render(createElement(LeansListView, { week: 7, view: 'games', status: 'ready', groups, board, propsState: 'ready', side: 'all', onSide: () => {}, ...over }));
  const html = list();

  it('list: footer on both views', () => {
    expect(html).toContain(FOOTER);
    expect(list({ view: 'props' })).toContain(FOOTER);
  });
  it('games: the game card = Home card (spread + O/U in the centre) + lean pill; no lines row', () => {
    expect(html).toContain('Data leans UNDER 44.5');
    expect(html).toContain('LV -1.5');
    expect(html).toContain('O/U 44.5');
    expect(html).not.toContain('Moneyline');
    expect(html).not.toContain('data-lines');
  });
  it('games: the card opens the game, so no accordion semantics ("Compare …" label / aria-expanded)', () => {
    expect(html).not.toContain('aria-label="Compare');
    expect(html).not.toMatch(/leans-frame-card"><button[^>]*aria-expanded/);
  });
  it('games: "N props" counts the game’s leaning props; hidden at 0', () => {
    expect(html).toMatch(/data-props-link[^>]*>2 props<svg/);
    const none = list({ board: buildBoard([], new Map()) });
    expect(none).not.toContain('data-props-link');
  });
  it('games: "N props" is a closed toggle (opens the rows under the card, not the Props tab)', () => {
    expect(html).toMatch(/data-props-link[^>]*aria-expanded="false"/);
    expect(html).not.toContain('data-game-props');
  });
  it('games: the strongest carousel on top, no board', () => {
    expect(html).toContain('data-carousel-card');
    expect(html.indexOf('data-carousel-card')).toBeLessThan(html.indexOf('Data leans UNDER 44.5'));
    expect(html).not.toContain('data-tier=');
  });
  it('props: the board + record line, no game cards', () => {
    const p = list({ view: 'props' });
    expect(p).toContain('data-tier="strongest"');
    expect(p).toContain('data-tier="solid"');
    expect(p).toContain('How prop leans did on past seasons');
    expect(p).not.toContain('Data leans UNDER 44.5');
    expect(p).not.toContain('data-carousel-card');
  });
  it('props: loading / error / none notes', () => {
    expect(list({ view: 'props', board: null, propsState: 'loading' })).toContain('Checking this week');
    expect(list({ view: 'props', board: null, propsState: 'error' })).toContain('Prop lines didn’t load');
    expect(list({ view: 'props', board: buildBoard([], new Map()) })).toContain('No prop leans this week yet');
  });
  it('list: empty week', () => {
    expect(list({ week: 9, status: 'empty', groups: [] })).toContain('No games this week');
  });
  it('first paint (Suspense fallback): header shape + carousel + game-card skeletons + footer, not a blank screen', () => {
    const shell = render(createElement(LeansLoading));
    expect(shell).toContain('data-leans-loading');
    expect(shell).toContain('data-carousel-skeleton');
    expect((shell.match(/skeleton/g) ?? []).length).toBeGreaterThan(8);
    expect(shell).toContain(FOOTER);
  });
  it('games: while props load, the carousel’s space is held (no jump under a finger); none once loaded and empty', () => {
    const loading = list({ board: null, propsState: 'loading' });
    expect(loading).toContain('data-carousel-skeleton');
    expect(loading.indexOf('data-carousel-skeleton')).toBeLessThan(loading.indexOf('Data leans UNDER 44.5'));
    expect(list({ board: buildBoard([], new Map()) })).not.toContain('data-carousel-skeleton');
    expect(list({ board: null, propsState: 'error' })).not.toContain('data-carousel-skeleton');
  });
});

describe('Leans game screen (/leans/[gameId])', () => {
  const b = bundle();
  const league = leagueFormFor(b, 7);
  const m = matchup('ATL', 'LV');
  const leans = leansForGame(b, m, league);
  const base = {
    matchup: m, leans, league, openLine: null, onToggleLine: () => {}, statsOpen: false, onToggleStats: () => {},
    compare: createElement('div', null, 'COMPARE'), props: [],
  } as const;
  const closed = render(createElement(GameView, base));
  const totalOpen = render(createElement(GameView, { ...base, openLine: 'total' as const }));

  it('game: footer', () => {
    expect(closed).toContain(FOOTER);
  });
  it('game: lean pill on the total ("Data leans UNDER")', () => {
    expect(closed).toMatch(/data-line-row="total"[\s\S]*?data-lean="under"[^>]*>.*?Data leans UNDER<\/span>/);
  });
  it('game: No lean on the spread + "Same story as the spread" on the moneyline', () => {
    expect(closed).toMatch(/data-line-row="spread"[\s\S]*?data-lean="none"[^>]*>No lean<\/span>/);
    expect(closed).toContain('Same story as the spread — no clear side');
  });
  it('game: 3 signals when the total row is open', () => {
    expect(totalOpen).toContain('Why — 3 of 3 signals agree');
    expect((totalOpen.match(/data-signal="ok"/g) ?? []).length).toBe(3);
    expect(totalOpen).toContain('Game totals, last 4 (line 44.5)');
  });
  it('game: props empty state (no add row since 2026-10-23)', () => {
    expect(closed).toContain('No prop lines yet');
    expect(closed).not.toContain('Add a prop line');
  });
  it('game: leans go in Pare Leans; other lines sit in their position tab (Round 07 B2 — no "Show all")', () => {
    const lean = evaluateProp(savedProp(), b);
    const flat = evaluateProp(savedProp({ id: 'p2', playerId: LONDON.id, playerName: LONDON.name, position: 'WR', stat: 'rec_yd', line: 64.5 }), b);
    const html = render(createElement(GameView, { ...base, props: [lean, flat].map((e) => ({ e, why: propWhy(e, b) })) }));
    expect(html).toMatch(/Pare Leans[\s\S]*data-section="leans"[\s\S]*Bijan Robinson[\s\S]*data-section="props"/);
    expect(html).toContain('Tested · an edge, can still miss');
    // The lean isn't repeated in its position tab: RB has none left, so the tabs are WR only (default).
    expect(html).toMatch(/data-prop-tab="WR"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-prop-tab="WR"/);
    expect(html).not.toContain('data-prop-tab="RB"');
    expect(html).toMatch(/data-section="props"[\s\S]*Drake London/);
    expect(html).not.toContain('Show all');
    expect(html).not.toContain('Likely to score');
  });
  it('game: hero names are not buttons; "Compare these teams" is', () => {
    expect(closed).not.toContain('tap to change team');
    expect(closed).toContain('Compare these teams');
    expect(closed).not.toContain('COMPARE');
    expect(render(createElement(GameView, { ...base, statsOpen: true }))).toContain('Hide team stats');
  });
  it('game: a prop is a closed row (record · dots, no body); open → dots, why rows, "Full prop page" (Round 07 B3 / B4)', () => {
    const e = evaluateProp(savedProp(), b);
    const props = [{ e, why: propWhy(e, b) }];
    const closed = render(createElement(GameView, { ...base, props }));
    expect(closed).toMatch(/data-prop-row="[^"]+"[^>]*data-open="no"/);
    expect(closed).toMatch(/aria-expanded="false"/);
    expect(closed).toContain('data-lean="over"');
    expect(closed).toContain('data-row-preview');
    expect(closed).not.toContain('data-hits');
    expect(closed).not.toContain('Full prop page');
    const open = render(createElement(GameView, { ...base, props, openRows: [`lean:${e.prop.id}`] }));
    expect(open).toMatch(/aria-expanded="true"/);
    expect(open).toContain('data-hits');
    expect(open).not.toContain('data-meter');
    expect(open).toMatch(/LV allows <\/span><b[^>]*>132\.0<\/b><span> rush yds \/ game/);
    expect(open).toContain('Full prop page');
    expect(open).not.toContain('No prop lines yet');
  });
  it('game: a player who is Out / on IR shows no props at all (lean or not); the count skips them', () => {
    const withOut = { ...b, players: [...b.players, { ...BIJAN, id: 'out1', name: 'Outa Player', injury: 'O' as const }, { ...BIJAN, id: 'ir1', name: 'Irene Reserve', injury: 'IR' as const }] };
    const row = (p: Parameters<typeof savedProp>[0]) => {
      const e = evaluateProp(savedProp(p), withOut);
      return { e, why: propWhy(e, withOut) };
    };
    const html = render(
      createElement(GameView, {
        ...base,
        props: [row({}), row({ id: 'po', playerId: 'out1', playerName: 'Outa Player' }), row({ id: 'pir', playerId: 'ir1', playerName: 'Irene Reserve', line: 300.5 })],
      }),
    );
    expect(html).not.toContain('Outa Player');
    expect(html).not.toContain('Irene Reserve');
    expect((html.match(/data-prop-row=/g) ?? []).length).toBe(1);
  });
});

describe('Leans prop detail (/leans/prop/[propId])', () => {
  const b = bundle();
  const view = (p: ReturnType<typeof savedProp>) => {
    const e = evaluateProp(p, b);
    return render(createElement(PropDetailView, { e, why: propWhy(e, b), loading: false }));
  };
  const over = view(savedProp());
  const none = view(savedProp({ id: 'p2', playerId: LONDON.id, playerName: LONDON.name, position: 'WR', stat: 'rec_yd', line: 64.5 }));
  const thin = view(savedProp({ id: 'p3', playerId: JEANTY.id, playerName: JEANTY.name, team: 'LV', opp: 'ATL', home: true }));

  it('prop: footer', () => {
    for (const html of [over, none, thin]) expect(html).toContain(FOOTER);
  });
  it('prop: lean pill + "Why — 3 of 3 signals agree"', () => {
    expect(over).toMatch(/data-lean="over"[^>]*>.*?Data leans OVER<\/span>/);
    expect(over).toContain('Why — 3 of 3 signals agree');
    expect(over).toMatch(/LV allows <\/span><b[^>]*>132\.0<\/b><span> rush yds \/ game/);
    expect(over).not.toContain('Edit line');
  });
  it('prop: No lean + "Why no lean — signals split" + the reason', () => {
    expect(none).toMatch(/data-lean="none"[^>]*>No lean<\/span>/);
    expect(none).toContain('Why no lean — signals split (');
    expect(none).toContain('Pare only shows a lean when all three signals point the same way');
    expect(none).toContain('data-injury="Q"');
  });
  it('prop: line arrow (green ▲ over / red ▼ under in the direction tokens, spoken "over 85.5")', () => {
    expect(over).toMatch(/role="img" aria-label="over" data-line-dir="over"[^>]*><svg[^>]*color:var\(--lean-over\)[^>]*>.*?<\/svg><\/span>85\.5/);
    expect(over).not.toContain('o85.5');
    const under = view(savedProp({ id: 'p4', side: 'under', line: 6.5 }));
    expect(under).toMatch(/aria-label="under" data-line-dir="under"[^>]*><svg[^>]*color:var\(--lean-under\);transform:rotate\(180deg\)/);
    expect(under).not.toContain('u6.5');
  });
  it('prop: not enough games (2 played)', () => {
    expect(thin).toContain('Not enough games yet');
    expect(thin).toContain('has played 2 games so far');
  });
});

describe('Leans prop detail — matchup data (prop engine v2, info only)', () => {
  const b = { ...bundle(), tables: v2Tables() };
  const e = evaluateProp(savedProp(), b);
  const data = propMatchupData(e, b, ODDS);
  const html = render(createElement(PropDetailView, { e, why: propWhy(e, b), loading: false, data }));

  it('prop: matchup data block with the defense-vs-role row and facts', () => {
    expect(html).toContain('Matchup data · info only');
    expect(html).toMatch(/vs RB1s, last 5: LV allowed <\/span><b[^>]*>97<\/b><span> rush yds · over 85\.5 in <\/span><b[^>]*>4 of 5<\/b>/);
    expect(html).toContain('LV allows rush yds / game to RBs');
    expect(html).toContain('ATL points the line implies');
  });
  it('prop: data rows never add a lean (one lean pill only, the v1 one)', () => {
    expect(html.match(/data-lean=/g)).toHaveLength(1);
  });
  it('prop: no tables in the bundle → no matchup data block', () => {
    expect(propMatchupData(e, bundle(), ODDS)).toBeNull();
    const plain = render(createElement(PropDetailView, { e, why: propWhy(e, bundle()), loading: false }));
    expect(plain).not.toContain('data-matchup-data');
  });
  it('prop: receptions → the defense vs each receiver role, his role marked; rushing → none', () => {
    const rec = evaluateProp(savedProp({ id: 'p8', playerId: LONDON.id, playerName: LONDON.name, position: 'WR', stat: 'rec', line: 5.5 }), b);
    const d = propMatchupData(rec, b, ODDS);
    expect(d?.roles.map((r) => [r.label, r.value])).toEqual([
      ["vs WR1s, last 4 · **Drake's role**", '5.5'],
      ['vs WR2s, last 4', '3.5'],
      ['vs RB1s, last 5', '3'],
    ]);
    expect(data?.roles).toEqual([]);
    const out = render(createElement(PropDetailView, { e: rec, why: propWhy(rec, b), loading: false, data: d }));
    expect(out).toContain('LV vs each receiver · receptions / game');
  });
  it('prop: anytime TD has no matchup data', () => {
    const td = evaluateProp(savedProp({ id: 'p9', stat: 'anytime_td', line: 0.5 }), b);
    expect(propMatchupData(td, b, ODDS)).toBeNull();
  });
});

describe('Leans week by week (prop research v3)', () => {
  const b = { ...bundle(), tables: v2Tables() };
  const e = evaluateProp(savedProp(), b);
  const data = propMatchupData(e, b, ODDS);

  it('prop: his weeks newest first, dot = cleared tonight’s line', async () => {
    const { default: PropHistory } = await import('@/components/leans/PropHistory');
    const html = render(createElement(PropHistory, { his: data?.his ?? [], defense: data?.defense ?? [], name: BIJAN.name, opp: 'LV', position: 'RB', stat: 'rush_yd', side: 'over', role: data?.role ?? null }));
    expect(html).toContain('Week by week');
    const weeks = [...html.matchAll(/data-hit="(yes|no)"/g)].map((m) => m[1]);
    // Bijan 64, 92, 112, 71, 97, 104 (W1–W6) vs 85.5 → newest first: W6 yes, W5 yes, W4 no, W3 yes, W2 yes, W1 no.
    expect(weeks).toEqual(['yes', 'yes', 'no', 'yes', 'yes', 'no']);
  });
  it('prop: the defense’s weeks — who it faced, allowed to RBs, his role’s player by name', async () => {
    const { default: PropHistory } = await import('@/components/leans/PropHistory');
    const html = render(createElement(PropHistory, { his: data?.his ?? [], defense: data?.defense ?? [], name: BIJAN.name, opp: 'LV', position: 'RB', stat: 'rush_yd', side: 'over', role: 'RB1', initialView: 'def' }));
    expect(html).toContain('data-view="def"');
    expect(html).toContain('RB1 that week');
    expect(html).toContain('I. Pacheco');
    expect((html.match(/role="row"/g) ?? []).length).toBe(1 + 6);
  });
  it('player: game log Usage view (targets, carries, share, snaps, aDOT, red zone)', async () => {
    const { default: GameLog } = await import('@/components/leans/GameLog');
    const html = render(createElement(GameLog, { games: BIJAN.games, position: 'RB', tables: v2Tables(), initialView: 'usage' }));
    expect(html).toContain('data-view="usage"');
    for (const h of ['Tgt', 'Car', 'Share', 'Snap', 'aDOT', 'RZ']) expect(html).toContain(`>${h}</span>`);
  });
  it('prop: a past week’s prop only sees the defense’s weeks before it (no later games)', () => {
    const past = evaluateProp(savedProp({ id: 'p5', week: 5, gameId: '2026-w5-ATL-LV' }), b);
    const d = propMatchupData(past, b, ODDS);
    expect(d?.defense.map((w) => w.week)).toEqual([4, 3, 2, 1]);
    expect(d?.his.map((w) => w.week)).toEqual([4, 3, 2, 1]);
    // LV's RB1 games before week 5 = weeks 2–4 → 3 < roleMinCells → the "vs RB1s" row sits out.
    expect(d?.vsRole).toBeNull();
  });
  it('prop: depth rows — red-zone looks the defense allows, with a rank', () => {
    expect(data?.rows.some((r) => r.label === 'LV allows red-zone looks / game to RBs' && r.rank.startsWith('#'))).toBe(true);
  });
});

describe('Leans prop screen dropdowns (player vs defense + team compare, in place)', () => {
  const b = bundle();
  const m = matchup('ATL', 'LV');
  const { rating, of } = ratingFor(b, 'RB', 'LV', 7, 'season');
  const pvd = {
    player: BIJAN, matchup: m, window: 'season' as const, onWindow: () => {}, rating, of,
    why: whyFor(b, 'RB', 'LV', 7, 'season'), cells: [], weekRange: null,
    bars: { label: 'rush yds', games: BIJAN.games.slice(-4).map((g) => ({ week: g.week, value: g.rush_yd })) },
    propsHref: '/leans/2026-w7-ATL-LV#props',
  };
  it('embedded player view: no header card, no props link, no footer — the meter + game log stay', () => {
    const html = render(createElement(PlayerVsDefenseView, { ...pvd, embedded: true }));
    expect(html).not.toContain(FOOTER);
    expect(html).not.toContain('See prop lines for Bijan');
    expect(html).toContain('LV allows the 1st-most RB pts');
    expect(html).toContain('Season game log');
  });
  it('rows start closed and open in place; the slot sits under the prop card', async () => {
    const { default: ExpandRow } = await import('@/components/leans/ExpandRow');
    const row = (open: boolean) => createElement(ExpandRow, { id: 'player-vs-defense', title: 'Bijan Robinson vs LV', note: 'player vs defense', open, onToggle: () => {} }, createElement('p', null, 'INSIDE'));
    const closed = render(row(false));
    expect(closed).toContain('aria-expanded="false"');
    expect(closed).not.toContain('INSIDE');
    expect(render(row(true))).toContain('INSIDE');
    const e = evaluateProp(savedProp(), b);
    const html = render(createElement(PropDetailView, { e, why: propWhy(e, b), loading: false, below: row(false) }));
    expect(html).toContain('data-expand="player-vs-defense"');
    expect(html.indexOf('data-prop-detail')).toBeLessThan(html.indexOf('data-expand="player-vs-defense"'));
  });
});

describe('Leans player vs defense (/leans/player/[playerId])', () => {
  const b = bundle();
  const m = matchup('ATL', 'LV');
  const { rating, of } = ratingFor(b, 'RB', 'LV', 7, 'season');
  const ranks = buildRanks(fpaBefore(b.fpa, 7), 'season');
  const rp = { playerId: BIJAN.id, name: BIJAN.name, position: 'RB' as const, nflTeam: 'ATL', group: 'starter' as const, slot: null, injury: null };
  const cells = [7, 8, 9].map((w) => cellFor(rp, w, b.schedule, ranks));
  const html = render(
    createElement(PlayerVsDefenseView, {
      player: BIJAN, matchup: m, window: 'season', onWindow: () => {}, rating, of,
      why: whyFor(b, 'RB', 'LV', 7, 'season'), cells, weekRange: 'Oct 22 – Oct 26',
      bars: { label: 'rush yds', games: BIJAN.games.slice(-4).map((g) => ({ week: g.week, value: g.rush_yd })) },
      propsHref: '/leans/2026-w7-ATL-LV#props',
    }),
  );
  it('player: footer', () => {
    expect(html).toContain(FOOTER);
  });
  it('player: allows the Nth-most + PPR pts/g line + meter + why-stats', () => {
    expect(html).toContain('LV allows the 1st-most RB pts');
    expect(html).toContain('PPR pts/g to RBs · #32 of 32');
    expect(html).toContain('data-meter');
    expect(html).toContain('Rush yds / game');
  });
  it('player: last-4 bars, week cells with a bye, Season | Last 4, props link', () => {
    expect(html).toContain('Bijan · rush yds, last 4');
    expect((html.match(/data-weekcell/g) ?? []).length).toBe(3);
    expect(html).toContain('data-bye="true"');
    expect(html).toContain('Last 4');
    expect(html).toContain('href="/leans/2026-w7-ATL-LV#props"');
    expect(html).toContain('See prop lines for Bijan');
  });
});

describe('Leans track record (honesty note)', () => {
  it('list: shows the measured prop-lean record under the Props board', () => {
    const html = render(
      createElement(LeansListView, { week: 7, view: 'props', status: 'ready', groups: [], board: buildBoard([], new Map()), propsState: 'ready', side: 'all', onSide: () => {} }),
    );
    expect(html).toContain('2025 317–273 (−2.7%) · 2024 439–355 (−5.6%)');
    expect(html).toContain('not an edge');
  });
});

describe('Leans player game log (Wave C1)', () => {
  it('player: every game, newest first, TD column', async () => {
    const { GameLog } = await import('@/components/leans/PlayerVsDefenseView');
    const html = render(createElement(GameLog, { games: BIJAN.games }));
    expect(html).toContain('Season game log');
    expect((html.match(/role="row"/g) ?? []).length).toBe(BIJAN.games.length + 1);
    const weeks = [...html.matchAll(/role="cell" style="[^"]*">(\d+)<\/span>/g)].map((m) => Number(m[1]));
    expect(weeks[0]).toBe(Math.max(...BIJAN.games.map((g) => g.week)));
  });
});
