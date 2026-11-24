/**
 * Closing-line fallback for finished games (lib/schedule.ts → coreBookOdds). ESPN's scoreboard
 * drops odds once a game is final; the per-event odds book must still give Leans the parsed
 * spread line + moneyline, or a lean reads "Data leans BUF 0" and the moneyline "—"
 * (docs/plans/2026-11-24-leans-reorg.md, Task 1).
 */
import { describe, expect, it } from 'vitest';
import { coreBookOdds, teamMoneyline } from '../espnCoreOdds';

describe('coreBookOdds', () => {
  it('keeps spread + total and adds the parsed spread line and both moneylines', () => {
    expect(
      coreBookOdds({
        details: 'BUF -16.5',
        overUnder: 45.5,
        homeTeamOdds: { current: { moneyLine: { american: '-1200' } } },
        awayTeamOdds: { current: { moneyLine: { american: '+750' } } },
      }),
    ).toEqual({ spread: 'BUF -16.5', overUnder: 45.5, spreadLine: { team: 'BUF', line: -16.5 }, moneyline: { away: 750, home: -1200 } });
  });

  it('a pick’em ("EVEN") has no spread line', () => {
    expect(coreBookOdds({ details: 'EVEN', overUnder: 44 })?.spreadLine).toBeNull();
  });

  it('no moneylines on either side → moneyline null', () => {
    expect(coreBookOdds({ details: 'KC -3', overUnder: 47.5 })?.moneyline).toBeNull();
  });

  it('a book without a spread is not a line', () => {
    expect(coreBookOdds({ overUnder: 41 })).toBeNull();
  });
});

describe('teamMoneyline', () => {
  it('current price first, then the plain number, then the opener; else null', () => {
    expect(teamMoneyline({ current: { moneyLine: { american: '-150' } }, moneyLine: -140, open: { moneyLine: { american: '-130' } } })).toBe(-150);
    expect(teamMoneyline({ moneyLine: -140, open: { moneyLine: { american: '-130' } } })).toBe(-140);
    expect(teamMoneyline({ open: { moneyLine: { american: '+125' } } })).toBe(125);
    expect(teamMoneyline({})).toBeNull();
    expect(teamMoneyline(undefined)).toBeNull();
  });
});
