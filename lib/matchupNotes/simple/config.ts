/**
 * Home matchup notes (simple, face value) — every threshold and stat name in ONE place.
 * Plan: docs/plans/2026-12-15-home-matchup-notes-simple.md ("Final picks — round 6").
 *
 * Facts only, neutral to both teams. Ranks are per-game (Compare's default view); defense
 * rows are "allowed", so defense rank 1 = fewest allowed.
 */

import { LEAN_CONFIG } from '@/lib/leans/config';

export const SIMPLE_NOTES_CONFIG = {
  /** Notes per game (closed card shows the first; the "+N" pill shows the rest). */
  maxNotes: 3,
  /** Plain fact = one side top N vs the other bottom N, same stat (decided: 5). */
  plainBand: 5,
  /** Best vs. best = both sides top N, same stat. */
  bestBand: 5,
  /** Combo legs (perfect fit, funnel, one-dimensional, …) = top / bottom N (Claude's pick: 8). */
  comboBand: 8,
  /** Momentum = rank moved at least this many places, season vs last 4 games (Claude's pick: 14). */
  momentumMove: 14,
  /** Either team below this many games played → no notes. */
  minGames: LEAN_CONFIG.minGames,
} as const;

export type StoryKey =
  | 'scoring'
  | 'passing'
  | 'rushing'
  | 'downs'
  | 'redzone'
  | 'bigplays'
  | 'possession'
  | 'turnovers';

/** How the opened card prints a per-game value. */
export type ValueFormat = 'decimal' | 'pct' | 'clock';

export interface Story {
  key: StoryKey;
  /** Headline stat (same field on the offense and defense rows). */
  field: string;
  offName: string;
  defName: string;
  /** Opened-card value line: `{t}` = nickname, `{v}` = per-game value. */
  offValue: string;
  defValue: string;
  format: ValueFormat;
}

/** Offense-vs-defense stories, headline stat only (no side-stat fallback yet). Order = tie-break order. */
export const STORIES: readonly Story[] = [
  { key: 'scoring', field: 'points', offName: 'scoring offense', defName: 'scoring defense', offValue: '{t} score {v} pts/game', defValue: '{t} allow {v} pts/game', format: 'decimal' },
  { key: 'passing', field: 'pass_net_yds_per_att', offName: 'passing offense', defName: 'pass defense', offValue: '{t} gain {v} net yds/att', defValue: '{t} allow {v} net yds/att', format: 'decimal' },
  { key: 'rushing', field: 'rush_yds_per_att', offName: 'rushing offense', defName: 'run defense', offValue: '{t} gain {v} yds/carry', defValue: '{t} allow {v} yds/carry', format: 'decimal' },
  { key: 'downs', field: 'third_down_pct', offName: '3rd-down offense', defName: '3rd-down defense', offValue: '{t} convert {v} on 3rd down', defValue: '{t} allow {v} on 3rd down', format: 'pct' },
  { key: 'redzone', field: 'red_zone_td_pct', offName: 'red-zone offense', defName: 'red-zone defense', offValue: '{t} score TDs on {v} of red-zone trips', defValue: '{t} allow TDs on {v} of red-zone trips', format: 'pct' },
  { key: 'bigplays', field: 'explosive_plays', offName: 'big-play offense', defName: 'big-play defense', offValue: '{t} make {v} big plays/game', defValue: '{t} allow {v} big plays/game', format: 'decimal' },
  { key: 'possession', field: 'time_of_possession', offName: 'time-of-possession offense', defName: 'time-of-possession defense', offValue: '{t} hold the ball {v}/game', defValue: '{t} allow {v} of possession/game', format: 'clock' },
];

/** Turnovers story: one team's giveaways vs the other's takeaways (both on the offense rows). */
export const TURNOVERS = {
  key: 'turnovers' as const,
  giveField: 'turnovers',
  takeField: 'takeaways',
  giveName: 'ball security',
  takeName: 'takeaways',
  giveValue: '{t} {v} giveaways/game',
  takeValue: '{t} {v} takeaways/game',
};

/** Momentum compares these offense stats, season vs last 4 games. */
export const MOMENTUM_STORIES: readonly StoryKey[] = ['scoring', 'rushing', 'passing'];
/** Momentum value line unit: "4.6 yds/carry season · 3.6 last 4". */
export const MOMENTUM_UNITS: Partial<Record<StoryKey, string>> = {
  scoring: 'pts/game',
  rushing: 'yds/carry',
  passing: 'net yds/att',
};

/** Gold labels. Setup words only — never a result. */
export const LABELS = {
  perfectFit: 'Perfect fit',
  funnel: 'Funnel',
  oneDimensional: 'One-dimensional',
  glassCannon: 'Glass cannon',
  firepower: 'Firepower on both sides',
  groundGame: 'Ground game on both sides',
  momentum: 'Momentum',
  bestVsBest: 'Best vs. best',
} as const;

export type ComboType = Exclude<keyof typeof LABELS, 'bestVsBest'>;

/** Combo order when several fire (first = shown first). */
export const COMBO_ORDER: readonly ComboType[] = [
  'perfectFit',
  'funnel',
  'oneDimensional',
  'glassCannon',
  'firepower',
  'groundGame',
  'momentum',
];
