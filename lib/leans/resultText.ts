/**
 * Result copy (pure) for graded rows, chips and the week record card (plan
 * docs/plans/2026-12-03-leans-results.md, mockup option A). Words only — "Hit / Miss / Push /
 * DNP" — never money, never a promise (design-system §9.5).
 */

import type { PropResult, ResultKind, WeekRecord } from './grade';
import { num, PROP_STAT_SHORT } from './format';
import type { PropSide, PropStat } from './types';

export const RESULT_WORD: Readonly<Record<ResultKind, string>> = { hit: 'HIT', miss: 'MISS', push: 'PUSH', dnp: 'DNP' };

/** Stat words that fit under the number in the 92px result block. */
const MICRO: Readonly<Record<PropStat, string>> = {
  rush_yd: 'rush',
  rec_yd: 'rec yd',
  rec: 'rec',
  rush_rec_yd: 'R+R',
  anytime_td: 'TD',
  rush_att: 'car',
  pass_yd: 'pass yd',
  pass_cmp: 'cmp',
  pass_td: 'pass TD',
  pass_int: 'INT',
  pass_att: 'att',
  td_2plus: '2+ TD',
  td_3plus: '3+ TD',
};

/** The big number: "112", "2 TD", "—" (didn't play). */
export function resultMain(r: PropResult, stat: PropStat): string {
  if (r.actual === null) return '—';
  return stat === 'anytime_td' ? `${r.actual} TD` : String(r.actual);
}

/** The small line under it (the arrow is drawn separately): "o85.5 rec yd" · "u6.5 rec" · "YES · anytime". */
export function resultLine(side: PropSide, line: number, stat: PropStat): string {
  if (stat === 'anytime_td') return `${side === 'over' ? 'YES' : 'NO'} · anytime`;
  return `${side === 'over' ? 'o' : 'u'}${num(line)} ${MICRO[stat]}`;
}

/** Screen-reader text: "Hit: 112 rec yds, over 85.5" · "Didn't play: over 58.5 rec yds". */
export function resultAria(r: PropResult, side: PropSide, line: number, stat: PropStat): string {
  const lineText = stat === 'anytime_td' ? `anytime TD ${side === 'over' ? 'yes' : 'no'}` : `${side} ${num(line)}`;
  if (r.kind === 'dnp' || r.actual === null) return `Didn't play: ${lineText} ${stat === 'anytime_td' ? '' : PROP_STAT_SHORT[stat]}`.trim();
  const word = r.kind === 'hit' ? 'Hit' : r.kind === 'miss' ? 'Miss' : 'Push';
  const value = stat === 'anytime_td' ? `${r.actual} TD${r.actual === 1 ? '' : 's'}` : `${r.actual} ${PROP_STAT_SHORT[stat]}`;
  return `${word}: ${value}, ${lineText}`;
}

/** "3–1" (hits–misses), "—" when nothing is graded. */
export function recordMain(r: { hit: number; miss: number; graded: number }): string {
  return r.graded === 0 ? '—' : `${r.hit}–${r.miss}`;
}

/** Props box sub line: "1 push · 1 didn't play", "" when neither. */
export function propsRecordSub(r: WeekRecord['props']): string {
  const parts: string[] = [];
  if (r.push > 0) parts.push(`${r.push} push${r.push === 1 ? '' : 'es'}`);
  if (r.dnp > 0) parts.push(`${r.dnp} didn't play`);
  return parts.join(' · ');
}

/** Unit after the big number on the prop screen: "rec yds" · "TDs". */
export function resultUnit(stat: PropStat, actual: number): string {
  if (stat === 'anytime_td') return actual === 1 ? 'TD' : 'TDs';
  return PROP_STAT_SHORT[stat];
}

/** How far from the line, on the side shown: "cleared by 26.5" · "short by 31.5" · "on the line" · "didn't play". */
export function resultMargin(r: PropResult, side: PropSide, line: number, stat: PropStat): string {
  if (r.actual === null) return "didn't play";
  if (stat === 'anytime_td') return r.actual > 0 ? 'scored' : 'no TD';
  const d = Math.round((r.actual - line) * 10) / 10;
  if (d === 0) return 'on the line';
  const by = Math.abs(d);
  if (side === 'over') return d > 0 ? `cleared by ${by}` : `short by ${by}`;
  return d < 0 ? `under by ${by}` : `over by ${by}`;
}
