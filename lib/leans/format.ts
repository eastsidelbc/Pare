/**
 * Leans text helpers (pure). One minus sign everywhere: U+2212 "−", like the
 * mockups ("LV −1.5", "−125"), so numbers line up in tabular figures.
 */

import type { PropSide, PropStat } from './types';

const MINUS = '−';

/** 2.5 → "+2.5", −1.8 → "−1.8", 0 → "0" (one decimal unless whole). */
export function signed(n: number, digits = 1): string {
  const abs = Math.abs(n);
  const body = Number.isInteger(abs) ? String(abs) : abs.toFixed(digits);
  if (n > 0) return `+${body}`;
  if (n < 0) return `${MINUS}${body}`;
  return body;
}

/** Line number with a real minus: −1.5, 44.5. */
export function num(n: number): string {
  return n < 0 ? `${MINUS}${Math.abs(n)}` : String(n);
}

/** American odds: −125 / +105. */
export function moneylineText(n: number): string {
  return n > 0 ? `+${n}` : `${MINUS}${Math.abs(n)}`;
}

/** "#24", tied "T-24" (the My Team rank style — never "24th"). */
export function rankLabel(rank: number, isTied = false): string {
  return `${isTied ? 'T-' : '#'}${rank}`;
}

/** Per-game average with one decimal. */
export function avg1(n: number): string {
  return n.toFixed(1);
}

/** 0.667 → "67%". */
export function pct(share: number): string {
  return `${Math.round(share * 100)}%`;
}

export const PROP_STAT_LABEL: Readonly<Record<PropStat, string>> = {
  rush_yd: 'Rush yds',
  rec_yd: 'Rec yds',
  rec: 'Receptions',
  rush_rec_yd: 'Rush + rec yds',
  anytime_td: 'Anytime TD',
  rush_att: 'Rush attempts',
  pass_yd: 'Pass yds',
  pass_cmp: 'Completions',
  pass_td: 'Pass TDs',
  pass_int: 'Interceptions',
  pass_att: 'Pass attempts',
  td_2plus: '2+ TDs',
  td_3plus: '3+ TDs',
};

/** Lowercase stat words for the compact line: "▲85.5 rush yds". */
export const PROP_STAT_SHORT: Readonly<Record<PropStat, string>> = {
  rush_yd: 'rush yds',
  rec_yd: 'rec yds',
  rec: 'receptions',
  rush_rec_yd: 'rush + rec yds',
  anytime_td: 'anytime TD',
  rush_att: 'carries',
  pass_yd: 'pass yds',
  pass_cmp: 'completions',
  pass_td: 'pass TDs',
  pass_int: 'INTs',
  pass_att: 'pass attempts',
  td_2plus: '2+ TDs',
  td_3plus: '3+ TDs',
};

/** Shortest stat words, for the 92px line block and carousel cards (Leans reorg mockups): "2.5 rec". */
export const PROP_STAT_TINY: Readonly<Record<PropStat, string>> = {
  rush_yd: 'rush yds',
  rec_yd: 'rec yds',
  rec: 'rec',
  rush_rec_yd: 'R+R',
  anytime_td: 'TD',
  rush_att: 'car',
  pass_yd: 'pass yds',
  pass_cmp: 'cmp',
  pass_td: 'pass TD',
  pass_int: 'INT',
  pass_att: 'att',
  td_2plus: '2+ TD',
  td_3plus: '3+ TD',
};

export interface PropLineParts {
  /** Arrow direction; null = no arrow (anytime TD reads "TD yes" / "TD no"). */
  dir: PropSide | null;
  /** The visible text after the arrow: "85.5", or "TD yes". */
  text: string;
}

/** A prop line as arrow + number (▲85.5 / ▼6.5); anytime TD reads "TD yes" / "TD no". */
export function propLineParts(side: PropSide, line: number, stat: PropStat): PropLineParts {
  if (stat === 'anytime_td') return { dir: null, text: side === 'over' ? 'TD yes' : 'TD no' };
  return { dir: side, text: String(line) };
}

/**
 * What a line block / carousel card shows for a prop line: the side word (+ an arrow), the big
 * value and the small stat. Anytime TD is a yes / no with no number and no arrow — "YES · TD ·
 * anytime", never "↑ OVER / TD yes / TD".
 */
export function lineDisplay(side: PropSide, line: number, stat: PropStat): { word: string; arrow: boolean; main: string; sub: string } {
  if (stat === 'anytime_td') return { word: side === 'over' ? 'YES' : 'NO', arrow: false, main: 'TD', sub: 'anytime' };
  return { word: side === 'over' ? 'OVER' : 'UNDER', arrow: true, main: propLineParts(side, line, stat).text, sub: PROP_STAT_TINY[stat] };
}
