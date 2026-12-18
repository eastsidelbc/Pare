/**
 * Round 07 Part A (docs/plans/leans/prompts/07-game-props-cleanup.md) on real data — SF @ LAC, Week 15
 * (`fixtures/game/sf-lac-w15.json`: the pare.gg /api/leans/data bundle for LAC + SF, weeks 1–14 final;
 * `_market` = the Dec 16–17 pregame snapshot: opened LAC −2.5 / 47.5, SF −10.5 / 50.5 now; `_lines` =
 * the book's openers). Lines the prompt names are set per test (the feed was read in-game, so its
 * `current` prop lines were live and are left out of the fixture).
 */
import { describe, expect, it } from 'vitest';
import { buildGameProps, evaluateAutoProp } from '../autoProps';
import type { GameMarket } from '../market';
import { hasOwnConfig, openingOdds, pregameOdds, propChecks, type PropChecks } from '../propChecks';
import { tdScoringWay, twoWindowWay, typicalGameWay } from '../propChecks/rules';
import { otherLines, previewMixed, previewOf, recordLine } from '../propPreview';
import type { GamePropLine } from '../propLines';
import { hydrateBundle } from '../tables';
import type { LeansBundle, PropStat, SavedProp } from '../types';
import type { Matchup } from '@/lib/schedule';
import raw from './fixtures/game/sf-lac-w15.json';

type Fixture = LeansBundle & { _matchup: Matchup; _market: GameMarket; _lines: GamePropLine[] };
const R = raw as unknown as Fixture;
const B = hydrateBundle(R);
const ODDS = pregameOdds(R._market, null, 'SF', 'LAC');
const OPEN = openingOdds(R._market, null, 'SF', 'LAC');

const PLAYERS = {
  ladd: '11635',
  keenan: '1479',
  qj: '9754',
  purdy: '8183',
  cmc: '4034',
  herbert: '6797',
  hampton: '12507',
  evans: '2216',
  deebo: '5872',
  kittle: '4217',
} as const;

function prop(who: keyof typeof PLAYERS, stat: PropStat, line: number): SavedProp {
  const p = B.players.find((x) => x.id === PLAYERS[who]);
  if (!p) throw new Error(`no ${who} in the fixture`);
  const home = p.team === 'LAC';
  return {
    id: `2026-w15-SF-LAC~${p.id}~${stat}`,
    gameId: '2026-w15-SF-LAC',
    week: 15,
    playerId: p.id,
    playerName: p.name,
    position: p.position,
    team: p.team,
    opp: home ? 'SF' : 'LAC',
    home,
    stat,
    side: 'over',
    line,
    createdAt: '2026-12-17T00:00:00.000Z',
  };
}
const build = (who: keyof typeof PLAYERS, stat: PropStat, line: number, odds = ODDS) => {
  const e = evaluateAutoProp(prop(who, stat, line), B);
  return { e, c: propChecks(e, B, odds) as PropChecks };
};

describe('A1 — shown lines read today’s pregame line, not the opener', () => {
  it('SF −10.5 / 50.5 (opened LAC −2.5 / 47.5)', () => {
    expect(ODDS).toMatchObject({ spread: 'SF -10.5', overUnder: 50.5, spreadLine: { team: 'SF', line: -10.5 } });
    expect(OPEN).toMatchObject({ overUnder: 47.5, spreadLine: { team: 'LAC', line: -2.5 } });
  });
  it('implied points 30.5 SF / 20.0 LAC (the opener said 22.5 / 25.0)', () => {
    const sf = build('purdy', 'pass_yd', 255.5).c.preview.find((p) => p.key === 'script')?.label;
    const lac = build('herbert', 'pass_yd', 208.5).c.preview.find((p) => p.key === 'script')?.label;
    expect(sf).toBe('SF −10.5, expected **30.5** pts → may run more late');
    expect(lac).toBe('LAC +10.5, expected **20.0** pts → likely throwing late');
    expect(build('purdy', 'pass_yd', 255.5, OPEN).c.preview.find((p) => p.key === 'script')?.label).toBe('SF +2.5, expected **22.5** pts → likely throwing late');
  });
  it('script rows flip: Hampton (LAC) now trails → runs less (▼); the opener read LAC leading → runs more (▲)', () => {
    const now = build('hampton', 'rush_yd', 54.5).c.preview.find((p) => p.key === 'script');
    const then = build('hampton', 'rush_yd', 54.5, OPEN).c.preview.find((p) => p.key === 'script');
    expect(now).toMatchObject({ label: 'LAC getting **10.5**, implied **20.0** → trailing teams run less', state: 'down' });
    expect(then?.state).toBe('up');
  });
  it('the lean itself never reads odds: same verdict either way', () => {
    for (const [who, stat, line] of [['hampton', 'rec', 1.5], ['hampton', 'rec_yd', 7.5], ['ladd', 'rec', 5.5]] as const) {
      expect(build(who, stat, line).e.lean?.verdict).toBe(build(who, stat, line, OPEN).e.lean?.verdict);
    }
  });
});

describe('A2 — "typical game" row: season median vs the line', () => {
  it('Ladd rec 5.5 → median 4 ▼', () => {
    const { c } = build('ladd', 'rec', 5.5);
    expect(c.preview[0]).toMatchObject({ key: 'avg', label: 'Ladd’s typical game: **4** rec · **4.8** avg, last 4', state: 'down' });
  });
  it('Keenan rec yds 30.5 → median 38 ▲', () => {
    const { c } = build('keenan', 'rec_yd', 30.5);
    expect(c.preview[0]).toMatchObject({ label: 'Keenan’s typical game: **38** yds · **45** avg, last 4', state: 'up' });
  });
  it('Quentin Johnston rec yds 32.5 → median 30 ▼ but last-4 avg 47 over → ⚠ mixed (the full page’s HIM pair too, one idea)', () => {
    const { c } = build('qj', 'rec_yd', 32.5);
    expect(c.preview[0]).toMatchObject({ label: 'Quentin’s typical game: **30** yds · **47** avg, last 4', state: 'mixed' });
    expect(c.groups[0].rows.filter((r) => r.key === 'avg' || r.key === 'median').map((r) => r.state)).toEqual(['mixed', 'mixed']);
  });
  it('the rule (one pure function): median > line ▲, < ▼, = none; last 4 across → mixed', () => {
    expect(typicalGameWay(4, 4.8, 5.5)).toBe('down');
    expect(typicalGameWay(38, 44.8, 30.5)).toBe('up');
    expect(typicalGameWay(29.5, 46.5, 32.5)).toBe('mixed');
    expect(typicalGameWay(5.5, 7, 5.5)).toBeNull();
    expect(typicalGameWay(6, 5.5, 5.5)).toBe('up'); // last 4 on the line → not across it
    expect(typicalGameWay(6, null, 5.5)).toBe('up');
  });
});

describe('A3 — record line from the side that happened more', () => {
  it('Ladd rec 5.5: "Under in 8 of 10 this season · last 4: 2 over, 2 under" (red)', () => {
    expect(recordLine(build('ladd', 'rec', 5.5).e)).toEqual({ text: 'Under in 8 of 10 this season · last 4: 2 over, 2 under', side: 'under' });
  });
  it('a dead split reads "Split 6–6" (grey)', () => {
    expect(recordLine(build('purdy', 'pass_yd', 255.5).e)).toEqual({ text: 'Split 6–6 this season · last 4: 2 over, 2 under', side: 'split' });
  });
  it('TD: "Scored in 11 of 13 this season · 5 of last 6" / "No TD in 10 of 12 …"', () => {
    expect(recordLine(build('cmc', 'anytime_td', 0.5).e)).toEqual({ text: 'Scored in 11 of 13 this season · 5 of last 6', side: 'over' });
    expect(recordLine(build('purdy', 'anytime_td', 0.5).e)).toEqual({ text: 'No TD in 10 of 12 this season · 5 of last 6', side: 'under' });
  });
  it('a lean prop reads from the lean’s side (Hampton receptions UNDER 1.5)', () => {
    const { e } = build('hampton', 'rec', 1.5);
    expect(e.lean?.verdict).toBe('under');
    expect(recordLine(e)).toEqual({ text: 'Under in 8 of 13 this season · last 4: 1 over, 3 under', side: 'under' });
  });
});

describe('A4 — TD "Scored in" row: season rate vs 50%', () => {
  it('McCaffrey 11 of 13 ▲ · Purdy 2 of 12 ▼ · Herbert 3 of 12 (last 6: 3 of 6) ▼', () => {
    expect(build('cmc', 'anytime_td', 0.5).c.preview[0]).toMatchObject({ label: 'Scored in **5 of last 6** · 11 of 13 this season', state: 'up' });
    expect(build('purdy', 'anytime_td', 0.5).c.preview[0].state).toBe('down');
    expect(build('herbert', 'anytime_td', 0.5).c.preview[0]).toMatchObject({ label: 'Scored in **3 of last 6** · 3 of 12 this season', state: 'down' });
  });
  it('the rule: > 50% ▲, < 50% ▼; last 6 across 50% → mixed; on 50% → no way / not mixed', () => {
    expect(tdScoringWay(11 / 13, 5 / 6)).toBe('up');
    expect(tdScoringWay(3 / 12, 3 / 6)).toBe('down');
    expect(tdScoringWay(7 / 12, 2 / 6)).toBe('mixed');
    expect(tdScoringWay(0.5, 1)).toBeNull();
    expect(tdScoringWay(1 / 12, 1 / 6)).toBe('down'); // 1 of 6 beats his 8% season, but he usually doesn't score → ▼
  });
  it('TD: no tally; the line + the page show his season % once ("85%")', () => {
    const { c } = build('cmc', 'anytime_td', 0.5);
    expect(c.tally).toBeNull();
    expect(c.lineText).toEqual({ arrow: null, text: '85%' });
    expect(c.preview[0].label).not.toMatch(/%/);
  });
});

describe('A5 / A6 — two windows that disagree → ⚠ mixed; mixed never counts', () => {
  it('McCaffrey rec: "LAC allows 4.2 RB rec / game, 13th-fewest · 5.0 last 6" → mixed', () => {
    const { c } = build('cmc', 'rec', 3.5);
    expect(c.preview[1]).toEqual({ key: 'allowS', label: 'LAC allows **4.2** RB rec / game, 13th-fewest · **5.0** last 6', state: 'mixed' });
    const counted = (c.tally?.up ?? 0) + (c.tally?.down ?? 0);
    expect(counted).toBe(c.tally?.total);
  });
  it('both windows agree → that way (SF RB rush yds allowed: 6th-fewest · last 6 too → ▼)', () => {
    expect(build('hampton', 'rush_yd', 54.5).c.preview[1]).toMatchObject({ label: 'SF allows **75** RB rush yds / game, 6th-fewest · **70** last 6', state: 'down' });
  });
  it('the rule', () => {
    expect(twoWindowWay('up', 'up')).toBe('up');
    expect(twoWindowWay('down', 'up')).toBe('mixed');
    expect(twoWindowWay('down', null)).toBe('down');
    expect(twoWindowWay(null, null)).toBeNull();
  });
});

describe('A7 — full-page tally in counts', () => {
  it('Herbert pass yds 208.5: "▲ 3 point over" · "3 point under ▼" · "6 checks · not tested"', () => {
    const t = build('herbert', 'pass_yd', 208.5).c.tally;
    expect([t?.upText, t?.downText, t?.text]).toEqual(['▲ 3 point over', '3 point under ▼', '6 checks · not tested']);
  });
});

describe('A8 — the row preview: record · last-6 dots · ⚠ Mixed', () => {
  const mixedOf = (who: keyof typeof PLAYERS, stat: PropStat, line: number) => {
    const { e, c } = build(who, stat, line);
    return previewOf(e, c)?.mixed;
  };
  it('the prompt’s mixed six: Purdy completions + pass yds, Evans receptions, Hampton carries + rush yds, Quentin Johnston rec yds', () => {
    expect(mixedOf('purdy', 'pass_cmp', 20.5)).toBe(true);
    expect(mixedOf('purdy', 'pass_yd', 255.5)).toBe(true);
    expect(mixedOf('evans', 'rec', 3.5)).toBe(true);
    expect(mixedOf('hampton', 'rush_att', 15.5)).toBe(true);
    expect(mixedOf('hampton', 'rush_yd', 54.5)).toBe(true);
    expect(mixedOf('qj', 'rec_yd', 32.5)).toBe(true);
  });
  it('not mixed: Ladd rec 5.5 (under 8 of 10, last 6 mostly under) · McCaffrey TD', () => {
    expect(mixedOf('ladd', 'rec', 5.5)).toBe(false);
    expect(mixedOf('cmc', 'anytime_td', 0.5)).toBe(false);
  });
  it('dots: last 6, oldest → newest; TD = scored / not', () => {
    const { e, c } = build('cmc', 'anytime_td', 0.5);
    expect(previewOf(e, c)?.dots).toEqual(['over', 'over', 'over', 'over', 'over', 'under']);
    const l = build('ladd', 'rec', 5.5);
    expect(previewOf(l.e, l.c)?.dots).toEqual(['under', 'under', 'under', 'under', 'over', 'over']);
  });
  it('the row’s short record (B3): the season part only', () => {
    const l = build('ladd', 'rec', 5.5);
    expect(previewOf(l.e, l.c)?.short).toBe('Under in 8 of 10');
    const p = build('purdy', 'pass_yd', 255.5);
    expect(previewOf(p.e, p.c)?.short).toBe('Split 6–6');
    const t = build('cmc', 'anytime_td', 0.5);
    expect(previewOf(t.e, t.c)?.short).toBe('Scored in 11 of 13');
  });
  it('the mixed rule: record vs last-6 majority, or a dead split', () => {
    expect(previewMixed('split', ['over'])).toBe(true);
    expect(previewMixed('under', ['over', 'over', 'over', 'over', 'under', 'under'])).toBe(true);
    expect(previewMixed('under', ['over', 'over', 'over', 'under', 'under', 'under'])).toBe(false);
  });
});

describe('A9 — other lines', () => {
  it('Purdy pass TDs: 1.5 "Over 10 of 12" · 2.5 now "Under 7 of 12" · 3.5 "Under 10 of 12"', () => {
    expect(otherLines(build('purdy', 'pass_td', 2.5).c)).toEqual([
      { line: 1.5, now: false, text: 'Over 10 of 12', side: 'over' },
      { line: 2.5, now: true, text: 'Under 7 of 12', side: 'under' },
      { line: 3.5, now: false, text: 'Under 10 of 12', side: 'under' },
    ]);
  });
  it('hidden for TDs / INTs and with no games; never a line ≤ 0', () => {
    expect(otherLines(build('cmc', 'anytime_td', 0.5).c)).toBeNull();
    expect(otherLines(build('purdy', 'pass_int', 0.5).c)).toBeNull();
    // A 0.5 line has no line below it: two chips (0.5 now, 1.5); no games → hidden.
    expect(otherLines({ stat: 'rec', line: 0.5, ladderStep: 1, hits: [{ week: 1, value: 1, over: true }] })?.map((o) => o.line)).toEqual([0.5, 1.5]);
    expect(otherLines({ stat: 'rec', line: 4.5, ladderStep: 1, hits: [] })).toBeNull();
  });
});

describe('A10 — small display bugs', () => {
  it('QB anytime TD: "Rushing TDs only" note', () => {
    expect(build('purdy', 'anytime_td', 0.5).c.note).toBe('Rushing TDs only — his passing TDs don’t count.');
    expect(build('cmc', 'anytime_td', 0.5).c.note).toBeNull();
  });
  it('Deebo’s WR rush yds / rush + rec yds: no dedicated config → the basic checks (typical game), never the old card', () => {
    for (const [stat, line] of [['rush_yd', 8.5], ['rush_rec_yd', 47.5]] as const) {
      const { e, c } = build('deebo', stat, line);
      expect(hasOwnConfig(e)).toBe(false);
      expect(c.preview[0].label).toMatch(/^Deebo’s typical game: /);
      expect(c.groups[0].rows.map((r) => r.key)).toEqual(['avg', 'median']);
      expect(c.bars.bars).toHaveLength(6);
      expect(otherLines(c)).toHaveLength(3);
    }
  });
});

describe('the whole game builds', () => {
  it('every book line becomes a prop with checks (74 incl. Out players); TD 23', () => {
    const props = buildGameProps(R._matchup, R._lines, B).map((p) => evaluateAutoProp(p, B));
    expect(props).toHaveLength(74);
    expect(props.every((e) => propChecks(e, B, ODDS) !== null)).toBe(true);
    expect(props.filter((e) => e.prop.stat === 'anytime_td')).toHaveLength(23);
  });
});
