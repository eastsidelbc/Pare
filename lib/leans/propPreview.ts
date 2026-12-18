/**
 * Prop row preview pieces (Round 07, docs/plans/leans/prompts/07-game-props-cleanup.md A3 / A8 / A9).
 * Pure. DISPLAY ONLY: these read his games vs the line; nothing feeds the v1 lean.
 *
 *   recordLine  the record from the side that happened more (a lean prop: the lean's side)
 *   previewOf   record + last-6 dots + the ⚠ Mixed flag (the closed row's preview line)
 *   otherLines  his record at the nearby lines (the ladder the Market card builds), each read
 *               from the side that happened more at that line
 */

import { LEAN_CONFIG } from './config';
import type { EvaluatedProp } from './evaluate';
import type { PropChecks } from './propChecks/core';
import type { PropHit } from './propLean';
import type { PropStat } from './types';

export type RecordSide = 'over' | 'under' | 'split';

export interface RecordLine {
  text: string;
  side: RecordSide;
}

/** "last 4" on line props, "last 6" on yes / no props (the TD dots window). */
const LAST_LINE = LEAN_CONFIG.lastN;
const LAST_YES = LEAN_CONFIG.prop.dotsShown;

const isTd = (stat: PropStat) => stat === 'anytime_td' || stat === 'td_2plus' || stat === 'td_3plus';
const isYesNo = (stat: PropStat) => isTd(stat) || stat === 'pass_int';

/** The record's side: the lean's when there is one, else the side that happened more this season (tie → split). */
function sideOf(e: EvaluatedProp, hits: readonly PropHit[]): RecordSide {
  const v = e.lean?.verdict;
  if (v === 'over' || v === 'under') return v;
  const over = hits.filter((h) => h.over).length;
  const under = hits.length - over;
  return over > under ? 'over' : under > over ? 'under' : 'split';
}

/**
 * The record line (A3). Line props: "Under in 8 of 10 this season · last 4: 2 over, 2 under"
 * ("Split 6–6 this season · …" on a tie). TD: "Scored in 11 of 13 this season · 5 of last 6" /
 * "No TD in 10 of 12 this season · 5 of last 6". INT: "Threw an INT in …" / "No INT in …".
 * Null without games.
 */
export function recordLine(e: EvaluatedProp, hits: readonly PropHit[] | null = e.lean?.hits ?? null): RecordLine | null {
  if (!hits || hits.length === 0) return null;
  const stat = e.prop.stat;
  const side = sideOf(e, hits);
  const games = hits.length;
  const over = hits.filter((h) => h.over).length;
  const under = games - over;

  if (isYesNo(stat)) {
    const last = hits.slice(-LAST_YES);
    const lastYes = last.filter((h) => h.over).length;
    const [yes, no] = isTd(stat) ? ['Scored in', 'No TD in'] : ['Threw an INT in', 'No INT in'];
    if (side === 'split') return { text: `Split ${over}–${under} this season · ${yes.toLowerCase()} ${lastYes} of last ${last.length}`, side };
    const n = side === 'over' ? over : under;
    const k = side === 'over' ? lastYes : last.length - lastYes;
    return { text: `${side === 'over' ? yes : no} ${n} of ${games} this season · ${k} of last ${last.length}`, side };
  }

  const last = hits.slice(-LAST_LINE);
  const o = last.filter((h) => h.over).length;
  const tail = ` · last ${last.length}: ${o} over, ${last.length - o} under`;
  if (side === 'split') return { text: `Split ${over}–${under} this season${tail}`, side };
  const n = side === 'over' ? over : under;
  return { text: `${side === 'over' ? 'Over' : 'Under'} in ${n} of ${games} this season${tail}`, side };
}

export type Dot = 'over' | 'under';

export interface PropPreview {
  record: RecordLine;
  /** The closed row's short form (B3): "Under in 8 of 10" / "Split 6–6" / "Scored in 11 of 13". */
  short: string;
  /** Last 6 games, oldest → newest (TD: over = scored). */
  dots: Dot[];
  /** ⚠ Mixed: the record's side vs the last-6 majority disagree, or the record is a dead split. */
  mixed: boolean;
}

/** The ⚠ mixed rule for a row (A8): one pure function, swappable after Round 06 research. */
export function previewMixed(side: RecordSide, dots: readonly Dot[]): boolean {
  if (side === 'split') return true;
  const over = dots.filter((d) => d === 'over').length;
  const under = dots.length - over;
  if (over === under) return false;
  return (over > under ? 'over' : 'under') !== side;
}

/** The closed row's preview line (A8). Null without games. `checks` (when built) gives the hits at the shown line. */
export function previewOf(e: EvaluatedProp, checks: Pick<PropChecks, 'hits'> | null = null): PropPreview | null {
  const hits = checks?.hits ?? e.lean?.hits ?? null;
  const record = recordLine(e, hits);
  if (!record || !hits) return null;
  const dots: Dot[] = hits.slice(-LEAN_CONFIG.prop.dotsShown).map((h) => (h.over ? 'over' : 'under'));
  return { record, short: record.text.split(' this season')[0], dots, mixed: previewMixed(record.side, dots) };
}

export interface OtherLine {
  line: number;
  /** Today's line. */
  now: boolean;
  /** "Over 10 of 12" / "Under 7 of 12" / "Split 6–6". */
  text: string;
  side: RecordSide;
}

/**
 * Other lines (A9): his games this season at the line ± one ladder step (the Market card's ladder),
 * each read from the side that happened more there. Hidden (null) for TDs / INTs and with ≤ 1 line.
 */
export function otherLines(c: Pick<PropChecks, 'stat' | 'line' | 'hits' | 'ladderStep'>): OtherLine[] | null {
  if (isYesNo(c.stat) || c.hits.length === 0) return null;
  const lines = [c.line - c.ladderStep, c.line, c.line + c.ladderStep].filter((x) => x > 0);
  if (lines.length <= 1) return null;
  const games = c.hits.length;
  return lines.map((line) => {
    const over = c.hits.filter((h) => h.value > line).length;
    const under = c.hits.filter((h) => h.value < line).length;
    const side: RecordSide = over > under ? 'over' : under > over ? 'under' : 'split';
    const text = side === 'split' ? `Split ${over}–${under}` : side === 'over' ? `Over ${over} of ${games}` : `Under ${under} of ${games}`;
    return { line, now: line === c.line, text, side };
  });
}
