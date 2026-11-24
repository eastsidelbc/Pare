/**
 * What a line block / carousel card shows. Anytime TD has no number and no over/under — it's a
 * yes/no ("YES · TD · anytime"), never "↑ OVER / TD yes / TD" (review follow-up 2026-11-24).
 */
import { describe, expect, it } from 'vitest';
import { lineDisplay } from '../format';

describe('lineDisplay', () => {
  it('a yardage / catches line: arrow + OVER / UNDER, the number, the short stat', () => {
    expect(lineDisplay('over', 2.5, 'rec')).toEqual({ word: 'OVER', arrow: true, main: '2.5', sub: 'rec' });
    expect(lineDisplay('under', 17.5, 'rec_yd')).toEqual({ word: 'UNDER', arrow: true, main: '17.5', sub: 'rec yds' });
  });
  it('anytime TD: YES / NO, no arrow, "TD", "anytime"', () => {
    expect(lineDisplay('over', 0.5, 'anytime_td')).toEqual({ word: 'YES', arrow: false, main: 'TD', sub: 'anytime' });
    expect(lineDisplay('under', 0.5, 'anytime_td')).toEqual({ word: 'NO', arrow: false, main: 'TD', sub: 'anytime' });
  });
});
