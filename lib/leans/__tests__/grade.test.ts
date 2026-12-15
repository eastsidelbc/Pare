/**
 * Results on past weeks (plan docs/plans/2026-12-03-leans-results.md): props graded on the
 * line the row shows once the week's stats are in, game leans graded on the final score,
 * and the week's record. Pushes on the line, DNP voided.
 */
import { describe, expect, it } from 'vitest';
import { gameLeans } from '../gameLean';
import { gradeCover, gradeGameLeans, gradeMoneyline, gradeOverUnder, gradeProp, marginText, weekRecord, type PropResult } from '../grade';
import type { EvaluatedProp } from '../evaluate';
import type { LiveWeek, PlayerGame, PropStat } from '../types';
import { bundle, matchup, savedProp, BIJAN } from './renderFixtures';

const g = (week: number, over: Partial<PlayerGame> = {}): PlayerGame => ({ week, opp: 'X', rush_yd: 0, rec: 0, rec_yd: 0, rush_td: 0, rec_td: 0, ...over });

function ep(games: PlayerGame[], stat: PropStat = 'rush_yd', line = 85.5, week = 7): Pick<EvaluatedProp, 'prop' | 'player'> {
  return { prop: savedProp({ stat, line, week }), player: { ...BIJAN, games } };
}

describe('grade helpers (moved from backtest)', () => {
  it('over / under: strictly past the line wins, on it pushes', () => {
    expect(gradeOverUnder('over', 44.5, 45)).toBe('win');
    expect(gradeOverUnder('under', 44.5, 45)).toBe('loss');
    expect(gradeOverUnder('under', 5, 5)).toBe('push');
  });
  it('spread and moneyline', () => {
    expect(gradeCover(4, -3)).toBe('win');
    expect(gradeCover(3, -3)).toBe('push');
    expect(gradeMoneyline(-4)).toBe('loss');
  });
});

describe('gradeProp', () => {
  it('null until the week is in the stats (game not graded yet)', () => {
    expect(gradeProp(ep([g(7, { rush_yd: 112 })]), 'over', [1, 2, 3, 4, 5, 6])).toBeNull();
  });
  it('hit: over cleared, actual = the stat', () => {
    expect(gradeProp(ep([g(6), g(7, { rush_yd: 112 })]), 'over', [6, 7])).toEqual({ kind: 'hit', actual: 112 });
  });
  it('miss on the over, hit on the under for the same number', () => {
    const e = ep([g(7, { rush_yd: 41 })]);
    expect(gradeProp(e, 'over', [7])).toEqual({ kind: 'miss', actual: 41 });
    expect(gradeProp(e, 'under', [7])).toEqual({ kind: 'hit', actual: 41 });
  });
  it('push on a whole-number line', () => {
    expect(gradeProp(ep([g(7, { rec: 5 })], 'rec', 5), 'under', [7])).toEqual({ kind: 'push', actual: 5 });
  });
  it('rush + rec adds both', () => {
    expect(gradeProp(ep([g(7, { rush_yd: 40, rec_yd: 50 })], 'rush_rec_yd', 80.5), 'over', [7])).toEqual({ kind: 'hit', actual: 90 });
  });
  it('anytime TD: any rush or rec TD clears 0.5, actual = TDs', () => {
    expect(gradeProp(ep([g(7, { rush_td: 1, rec_td: 1 })], 'anytime_td', 0.5), 'over', [7])).toEqual({ kind: 'hit', actual: 2 });
    expect(gradeProp(ep([g(7)], 'anytime_td', 0.5), 'over', [7])).toEqual({ kind: 'miss', actual: 0 });
  });
  it("didn't play that week → dnp (a book voids it)", () => {
    expect(gradeProp(ep([g(6, { rush_yd: 90 })]), 'over', [6, 7])).toEqual({ kind: 'dnp', actual: null });
  });
  it('no player → null', () => {
    expect(gradeProp({ prop: savedProp(), player: null }, 'over', [7])).toBeNull();
  });
});

describe('gradeProp — the week being played (bundle.live)', () => {
  // BIJAN plays for ATL; week 7 is not in the completed weeks yet.
  const live = (games: Record<string, PlayerGame>, teams = ['ATL', 'LV'], week = 7): LiveWeek => ({ week, teams, games });
  const before = [1, 2, 3, 4, 5, 6];
  it('completed-week path unchanged (live ignored)', () => {
    expect(gradeProp(ep([g(7, { rush_yd: 112 })]), 'over', [7], live({ [BIJAN.id]: g(7, { rush_yd: 10 }) }))).toEqual({ kind: 'hit', actual: 112 });
  });
  it('live hit / miss / push', () => {
    expect(gradeProp(ep([]), 'over', before, live({ [BIJAN.id]: g(7, { rush_yd: 112 }) }))).toEqual({ kind: 'hit', actual: 112 });
    expect(gradeProp(ep([]), 'over', before, live({ [BIJAN.id]: g(7, { rush_yd: 41 }) }))).toEqual({ kind: 'miss', actual: 41 });
    expect(gradeProp(ep([], 'rec', 5), 'under', before, live({ [BIJAN.id]: g(7, { rec: 5 }) }))).toEqual({ kind: 'push', actual: 5 });
  });
  it('team settled, no line for him → dnp', () => {
    expect(gradeProp(ep([]), 'over', before, live({}))).toEqual({ kind: 'dnp', actual: null });
  });
  it('team not settled → null', () => {
    expect(gradeProp(ep([]), 'over', before, live({ [BIJAN.id]: g(7, { rush_yd: 112 }) }, ['LV']))).toBeNull();
  });
  it('different week → null', () => {
    expect(gradeProp(ep([]), 'over', before, live({ [BIJAN.id]: g(8, { rush_yd: 112 }) }, ['ATL'], 8))).toBeNull();
  });
  it('live missing → null', () => {
    expect(gradeProp(ep([]), 'over', before)).toBeNull();
    expect(gradeProp(ep([]), 'over', before, undefined)).toBeNull();
  });
});

describe('gradeGameLeans', () => {
  // Fixture league: ATL + LV both bottom-10 offenses → total UNDER 44.5.
  const b = bundle();
  const final = (away: number, home: number) => ({ ...matchup(), state: 'post' as const, completed: true, awayScore: away, homeScore: home });
  const leansOf = (m: ReturnType<typeof matchup>) =>
    gameLeans(b.teamLog, { awayTeam: 'ATL', homeTeam: 'LV', week: 7, total: m.odds?.overUnder ?? null, spreadLine: m.odds?.spreadLine, hasSpread: true, hasMoneyline: true });

  it('not final → nothing', () => {
    const m = matchup();
    expect(gradeGameLeans(m, leansOf(m))).toEqual([]);
  });
  it('total under graded on the final total', () => {
    const m = final(17, 20);
    const res = gradeGameLeans(m, leansOf(m));
    expect(res.find((r) => r.line === 'total')).toEqual({ line: 'total', kind: 'hit', text: '37' });
  });
  it('total over the line → miss', () => {
    const m = final(27, 24);
    expect(gradeGameLeans(m, leansOf(m)).find((r) => r.line === 'total')?.kind).toBe('miss');
  });
  it('only lines that lean are graded', () => {
    const m = final(17, 20);
    const l = leansOf(m);
    const leaning = (['total', 'spread', 'moneyline'] as const).filter((k) => ['over', 'under', 'side'].includes(l[k].verdict));
    expect(gradeGameLeans(m, l).map((r) => r.line)).toEqual(leaning);
  });
  it('margin text', () => {
    expect(marginText(3)).toBe('won by 3');
    expect(marginText(-4)).toBe('lost by 4');
    expect(marginText(0)).toBe('tied');
  });
});

describe('weekRecord', () => {
  const r = (kind: PropResult['kind']): PropResult => ({ kind, actual: kind === 'dnp' ? null : 1 });
  it('counts props and game leans; null = not graded', () => {
    const rec = weekRecord([r('hit'), r('hit'), r('miss'), r('push'), r('dnp'), null], [
      { line: 'total', kind: 'hit', text: '37' },
      { line: 'spread', kind: 'miss', text: 'lost by 4' },
    ]);
    expect(rec).toEqual({ props: { hit: 2, miss: 1, push: 1, dnp: 1, graded: 5 }, games: { hit: 1, miss: 1, push: 0, graded: 2 } });
  });
  it('nothing graded', () => {
    expect(weekRecord([null], [])).toEqual({ props: { hit: 0, miss: 0, push: 0, dnp: 0, graded: 0 }, games: { hit: 0, miss: 0, push: 0, graded: 0 } });
  });
});

describe('result copy', () => {
  it('main number, small line, aria', async () => {
    const { resultMain, resultLine, resultAria, recordMain, propsRecordSub } = await import('../resultText');
    expect(resultMain({ kind: 'hit', actual: 112 }, 'rec_yd')).toBe('112');
    expect(resultMain({ kind: 'hit', actual: 2 }, 'anytime_td')).toBe('2 TD');
    expect(resultMain({ kind: 'dnp', actual: null }, 'rec_yd')).toBe('—');
    expect(resultLine('over', 85.5, 'rec_yd')).toBe('o85.5 rec yd');
    expect(resultLine('under', 6.5, 'rec')).toBe('u6.5 rec');
    expect(resultLine('over', 0.5, 'anytime_td')).toBe('YES · anytime');
    expect(resultAria({ kind: 'hit', actual: 112 }, 'over', 85.5, 'rec_yd')).toBe('Hit: 112 rec yds, over 85.5');
    expect(resultAria({ kind: 'push', actual: 5 }, 'under', 5, 'rec')).toBe('Push: 5 receptions, under 5');
    expect(resultAria({ kind: 'hit', actual: 1 }, 'over', 0.5, 'anytime_td')).toBe('Hit: 1 TD, anytime TD yes');
    expect(resultAria({ kind: 'dnp', actual: null }, 'over', 58.5, 'rec_yd')).toBe("Didn't play: over 58.5 rec yds");
    expect(recordMain({ hit: 3, miss: 1, graded: 6 })).toBe('3–1');
    expect(recordMain({ hit: 0, miss: 0, graded: 0 })).toBe('—');
    expect(propsRecordSub({ hit: 3, miss: 1, push: 1, dnp: 1, graded: 6 })).toBe("1 push · 1 didn't play");
    expect(propsRecordSub({ hit: 3, miss: 1, push: 2, dnp: 0, graded: 6 })).toBe('2 pushes');
  });
});

describe('prop screen margin', () => {
  it('reads on the side shown', async () => {
    const { resultMargin, resultUnit } = await import('../resultText');
    expect(resultMargin({ kind: 'hit', actual: 112 }, 'over', 85.5, 'rec_yd')).toBe('cleared by 26.5');
    expect(resultMargin({ kind: 'miss', actual: 41 }, 'over', 72.5, 'rush_yd')).toBe('short by 31.5');
    expect(resultMargin({ kind: 'hit', actual: 4 }, 'under', 6.5, 'rec')).toBe('under by 2.5');
    expect(resultMargin({ kind: 'miss', actual: 8 }, 'under', 6.5, 'rec')).toBe('over by 1.5');
    expect(resultMargin({ kind: 'push', actual: 5 }, 'under', 5, 'rec')).toBe('on the line');
    expect(resultMargin({ kind: 'dnp', actual: null }, 'over', 5, 'rec')).toBe("didn't play");
    expect(resultMargin({ kind: 'hit', actual: 2 }, 'over', 0.5, 'anytime_td')).toBe('scored');
    expect(resultUnit('anytime_td', 1)).toBe('TD');
    expect(resultUnit('rec_yd', 112)).toBe('rec yds');
  });
});
