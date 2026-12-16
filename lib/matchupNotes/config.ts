/**
 * Matchup Notes — every knob in one place (study phase, nothing ships).
 * Plan: claude/plan-home-matchup-notes.md · study: docs/devnotes/matchup-notes-study-preregistration.md.
 *
 * Weights are hand-set judgment calls (Kobe + chat, 2026-12-15), to be tuned by a backtest.
 */

/** Note families — two notes from the same family never both make the list. */
export type NoteFamily =
  | 'moving-ball' // scoring + yards per play + passing + total yards + first downs (one story)
  | 'run'
  | 'red-zone'
  | 'downs' // 3rd + 4th down
  | 'explosive'
  | 'possession'
  | 'turnovers'
  | 'discipline'
  | 'tempo'
  | 'game-script' // shootout, defensive grind, glass cannon
  | 'run-pass-split' // funnel, one-dimensional
  | 'momentum';

/** A stat that exists on BOTH offense and defense rows (defense = allowed, lower is better). */
export interface PairMetric {
  field: string;
  weight: number;
  family: NoteFamily;
  /** "scoring offense" / "scoring defense" style nouns for the wording. */
  offNoun: string;
  defNoun: string;
}

export const PAIR_METRICS: readonly PairMetric[] = [
  { field: 'points', weight: 1.0, family: 'moving-ball', offNoun: 'scoring offense', defNoun: 'scoring defense' },
  { field: 'yds_per_play_offense', weight: 0.9, family: 'moving-ball', offNoun: 'offense in yards per play', defNoun: 'defense in yards per play' },
  { field: 'total_yards', weight: 0.6, family: 'moving-ball', offNoun: 'offense in total yards', defNoun: 'defense in yards allowed' },
  { field: 'first_down', weight: 0.5, family: 'moving-ball', offNoun: 'offense in first downs', defNoun: 'defense in first downs allowed' },
  { field: 'rush_yds_per_att', weight: 0.85, family: 'run', offNoun: 'run game (yards per carry)', defNoun: 'run defense (yards per carry)' },
  { field: 'rush_yds', weight: 0.7, family: 'run', offNoun: 'rushing offense', defNoun: 'run defense' },
  { field: 'rush_td', weight: 0.55, family: 'run', offNoun: 'offense in rushing TDs', defNoun: 'defense in rushing TDs allowed' },
  { field: 'rush_fd', weight: 0.5, family: 'run', offNoun: 'offense in rushing first downs', defNoun: 'defense in rushing first downs allowed' },
  { field: 'pass_net_yds_per_att', weight: 0.9, family: 'moving-ball', offNoun: 'pass offense (net yards per attempt)', defNoun: 'pass defense (net yards per attempt)' },
  { field: 'passer_rating', weight: 0.75, family: 'moving-ball', offNoun: 'offense in passer rating', defNoun: 'defense in passer rating allowed' },
  { field: 'pass_yds', weight: 0.7, family: 'moving-ball', offNoun: 'passing offense', defNoun: 'pass defense' },
  { field: 'pass_cmp_pct', weight: 0.6, family: 'moving-ball', offNoun: 'offense in completion %', defNoun: 'defense in completion % allowed' },
  { field: 'pass_td', weight: 0.55, family: 'moving-ball', offNoun: 'offense in passing TDs', defNoun: 'defense in passing TDs allowed' },
  { field: 'pass_fd', weight: 0.5, family: 'moving-ball', offNoun: 'offense in passing first downs', defNoun: 'defense in passing first downs allowed' },
  { field: 'red_zone_td_pct', weight: 0.85, family: 'red-zone', offNoun: 'red-zone offense (TD %)', defNoun: 'red-zone defense (TD %)' },
  { field: 'third_down_pct', weight: 0.8, family: 'downs', offNoun: '3rd-down offense', defNoun: '3rd-down defense' },
  { field: 'explosive_plays', weight: 0.7, family: 'explosive', offNoun: 'offense in explosive plays', defNoun: 'defense in explosive plays allowed' },
  { field: 'fourth_down_pct', weight: 0.5, family: 'downs', offNoun: '4th-down offense', defNoun: '4th-down defense' },
  { field: 'time_of_possession', weight: 0.5, family: 'possession', offNoun: 'offense in time of possession', defNoun: 'defense in opponent time of possession' },
];

export const MATCHUP_NOTES_CONFIG = {
  /** Below this a game is an "even matchup" (study: still tracked, flagged belowCutoff). */
  cutoff: 0.45,
  /** Candidates tracked per game in the study (how many SHOW is a later UI decision). */
  trackedPerGame: 5,
  /** No one offense owns more than this many tracked notes (fixes one-sided cards; game-level notes exempt). */
  maxPerSubject: 3,
  /** Style-note legs must sit inside the top N or bottom N. */
  extremeBand: 10,
  /** Combo multiplier on style notes — tuning knob only, 1.0 = off. */
  comboMultiplier: 1.0,
  /** One-team spotlight = this × the stat's weight (lower than a pairing). */
  spotlightWeight: 0.6,
  /** Spotlight only for a unit this close to either end (rank ≤ N or ≥ teams − N + 1). */
  spotlightBand: 8,
  /** Funnel / one-dimensional: pass and run ranks at least this far apart. */
  splitGap: 15,
  /** Momentum clash: each unit's last-4 rank moved at least this many places. */
  momentumMinSwing: 12,
  /** Momentum clash leg = min(1, swing / this) — PROPOSAL, Kobe approves. */
  momentumFullSwing: 20,
  /** Team-vs-team notes (not offense-vs-defense) from team rows. */
  weights: {
    turnoverBattle: 0.8, // giveaways vs. takeaways
    turnoverDiff: 0.7,
    penalties: 0.5,
    tempo: 0.5,
    shootout: 0.85,
    grind: 0.85,
    funnel: 0.85,
    mirror: 0.9, // cap; a mirror uses min(this, the stat's weight)
    glassCannon: 0.8,
    stallsInRedZone: 0.8,
    oneDimensional: 0.8,
    bendDontBreak: 0.7,
    boomOrBust: 0.7,
    chainMover: 0.7,
    clockEater: 0.7,
    momentum: 0.7,
  },
  /** Small additive bonus for less common families (hand-set; tune from the backtest). */
  rarityBonus: {
    'moving-ball': 0,
    run: 0.01,
    'red-zone': 0.02,
    downs: 0.02,
    explosive: 0.02,
    possession: 0.02,
    turnovers: 0.02,
    discipline: 0.02,
    tempo: 0.02,
    'game-script': 0.03,
    'run-pass-split': 0.03,
    momentum: 0.03,
  } satisfies Record<NoteFamily, number>,
  /** Stats used for momentum clash (present in season AND last-4 rows). */
  momentumFields: ['points', 'total_yards', 'yds_per_play_offense', 'rush_yds', 'pass_yds', 'third_down_pct'],
} as const;
