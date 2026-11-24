/**
 * leanText never shows a made-up number: with no spread line (pick'em, or a final whose
 * closing book had none) a spread lean reads "Data leans BUF", never "Data leans BUF 0".
 */
import { describe, expect, it } from 'vitest';
import { leanText, type LeanTextContext } from '../copy';
import type { LeanVerdict } from '../types';

const base: Omit<LeanTextContext, 'kind'> = { awayTeam: 'MIA', homeTeam: 'BUF', withNumber: true, total: null, spreadLine: null };

describe('leanText', () => {
  it('spread lean without a spread line → team only, no number', () => {
    expect(leanText({ verdict: 'side', side: 'home' }, { ...base, kind: 'spread' })).toBe('Data leans BUF');
  });

  it('spread lean with a line → team + line from that side', () => {
    expect(leanText({ verdict: 'side', side: 'home' }, { ...base, kind: 'spread', spreadLine: { team: 'BUF', line: -16.5 } })).toBe('Data leans BUF −16.5');
    expect(leanText({ verdict: 'side', side: 'away' }, { ...base, kind: 'spread', spreadLine: { team: 'BUF', line: -16.5 } })).toBe('Data leans MIA 16.5');
  });

  it('total lean without a total → no number', () => {
    expect(leanText({ verdict: 'over' }, { ...base, kind: 'total' })).toBe('Data leans OVER');
  });

  it('never ends in a bare 0 when the lines are missing', () => {
    const verdicts: LeanVerdict[] = ['over', 'under', 'side', 'none', 'not-enough'];
    const kinds: LeanTextContext['kind'][] = ['total', 'spread', 'moneyline', 'prop'];
    for (const verdict of verdicts)
      for (const kind of kinds)
        for (const side of ['away', 'home'] as const) expect(leanText({ verdict, side }, { ...base, kind })).not.toMatch(/\s0$/);
  });
});
