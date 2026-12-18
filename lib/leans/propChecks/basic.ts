/**
 * The basic config (Round 07 A10): markets with no dedicated config (e.g. Deebo Samuel's WR rush yds
 * or rush + rec yds) still get the checks layout with the rows they can fill — his typical game
 * (card line 1 + the HIM avg / median pair), the record, the game bars and other lines (those come
 * from the view model, not rows). Never the old "#18" rank card. Display only; lean mode = the gate's.
 */

import type { PropPosition, PropStat } from '../types';
import { avgLine, avg1, LAST, medianOf, one, TYPICAL_RULE_TEXT, typicalOf, valuesOf, whole, type MarketConfig, type RowSpec } from './core';
import { leanModeOf } from './mode';

/** Card word + number format per line stat. */
const WORDS: Partial<Record<PropStat, { word: string; title: string; yards: boolean }>> = {
  rec: { word: 'rec', title: 'Receptions', yards: false },
  rec_yd: { word: 'rec yds', title: 'Rec yds', yards: true },
  rush_yd: { word: 'rush yds', title: 'Rush yds', yards: true },
  rush_rec_yd: { word: 'total yds', title: 'Rush + rec yds', yards: true },
  rush_att: { word: 'carries', title: 'Carries', yards: false },
  pass_yd: { word: 'pass yds', title: 'Pass yds', yards: true },
  pass_cmp: { word: 'completions', title: 'Completions', yards: false },
  pass_att: { word: 'attempts', title: 'Attempts', yards: false },
  pass_td: { word: 'pass TDs', title: 'Pass TDs', yards: false },
};

/** A basic config for a line market with no dedicated one; null for yes / no props (every TD market has its own). */
export function basicConfig(stat: PropStat, position: PropPosition): MarketConfig | null {
  const w = WORDS[stat];
  if (!w) return null;
  const fmt = w.yards ? whole : avg1;
  const avg: RowSpec = {
    key: 'avg',
    kind: 'claim',
    idea: 'typical',
    dir: { by: 'typical' },
    build: (f) => {
      const t = typicalOf(f);
      return t.recent === null ? null : { label: `${w.title}, last ${LAST} avg`, value: fmt(t.recent) };
    },
  };
  const median: RowSpec = {
    key: 'median',
    kind: 'claim',
    idea: 'typical',
    dir: { by: 'typical' },
    build: (f) => {
      const m = medianOf(valuesOf(f));
      return m === null ? null : { label: 'Median this season', value: w.yards ? whole(m) : one(m) };
    },
  };
  return {
    stat,
    position,
    title: `${position} ${w.title.toLowerCase()} checks`,
    leanMode: leanModeOf(stat, position),
    preview: [{ key: 'avg', kind: 'claim', dir: { by: 'typical' }, build: (f) => avgLine(f, w.word, fmt) }],
    groups: [{ title: 'Him', rows: [avg, median] }],
    more: [],
    charts: [],
    weeks: { his: [], def: null },
    info: () => ({
      avg: { title: `${w.title}, last ${LAST}`, text: `His average over his last ${LAST} games. ${TYPICAL_RULE_TEXT}` },
      median: { title: 'Median', text: `The middle number of his games this season: half above, half below. ${TYPICAL_RULE_TEXT}` },
    }),
    dataNote: 'Pare has no matchup checks for this prop yet: his own numbers only.',
  };
}
