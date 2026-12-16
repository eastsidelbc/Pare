/**
 * Matchup Notes scorer — pure. Two teams + the league's offense/defense rows (+ last-4 rows)
 * → scored candidate notes, each with a family, the ranks behind it, wording and a testable
 * claim. Facts about a matchup, not picks. Study phase only: no UI, no route.
 *
 * Ranks: per-game values (Compare's default view), ranked with the app's own tie-aware
 * ranking (`calculateBulkRanking` → lib/ranking.ts). Defense rows are "allowed" stats, so
 * rank 1 = fewest allowed. Knobs: ./config.ts.
 */

import { LEAN_CONFIG } from '@/lib/leans/config';
import { AVAILABLE_METRICS } from '@/lib/metricsConfig';
import { getTeamByName } from '@/lib/teams';
import type { TeamStats } from '@/lib/types';
import type { TeamData } from '@/lib/useNflStats';
import { calculateBulkRanking } from '@/lib/useRanking';
import { formatRank } from '@/utils/ordinal';
import { transformAllTeamDataByMode } from '@/utils/teamDataTransform';
import { MATCHUP_NOTES_CONFIG as C, PAIR_METRICS, type NoteFamily, type PairMetric } from './config';

export type Side = 'offense' | 'defense';

export interface LeagueRows {
  offense: readonly TeamStats[];
  defense: readonly TeamStats[];
  /** Compare L4 rows (needed for momentum clash only). */
  last4?: { offense: readonly TeamStats[]; defense: readonly TeamStats[] };
}

/** One unit's place in the league for one stat. */
export interface UnitRank {
  rank: number;
  formatted: string;
  isTied: boolean;
  tiedCount: number;
  total: number;
  /** Per-game value (rates as-is). */
  value: number;
}

export type NoteKind =
  | 'pairing'
  | 'defense-edge'
  | 'strength-vs-strength'
  | 'mirror'
  | 'shootout'
  | 'grind'
  | 'glass-cannon'
  | 'funnel'
  | 'one-dimensional'
  | 'stalls-in-red-zone'
  | 'bend-dont-break'
  | 'boom-or-bust'
  | 'chain-mover'
  | 'clock-eater'
  | 'momentum-clash'
  | 'turnover-battle'
  | 'turnover-diff'
  | 'penalties'
  | 'tempo'
  | 'spotlight';

/**
 * A claim about the game result, fixed BEFORE the game. `template` regenerates the same
 * kind of claim for any team-game (the luck baseline / control).
 */
export type Claim =
  | {
      kind: 'unit-vs-own-avg';
      /** offense = the team's own stat in the game; defense = what it allowed (opponent's stat). */
      team: string;
      side: Side;
      field: string;
      direction: 'above' | 'below';
      /** Pre-game per-game average (or season rate). */
      baseline: number;
      /** Season vs last-4 baseline (momentum uses season). */
      text: string;
    }
  | {
      kind: 'game-total-vs-sum';
      teams: [string, string];
      field: string;
      direction: 'above' | 'below';
      /** 'offenses' = sum of both offenses' averages; 'team-off-plus-def' = one team's scored + allowed averages. */
      baselineRule: 'offenses' | 'team-off-plus-def';
      baselineTeam?: string;
      baseline: number;
      text: string;
    }
  | {
      /** `team` wins the game's turnover battle (takes it away more than it gives it away). */
      kind: 'turnover-battle';
      team: string;
      opponent: string;
      text: string;
    }
  | {
      /** `team` is flagged for fewer penalties than its opponent. */
      kind: 'penalty-battle';
      team: string;
      opponent: string;
      text: string;
    };

export interface NoteLeg {
  team: string;
  side: Side | 'team';
  field: string;
  window: 'season' | 'last4';
  rank: number;
  formatted: string;
  total: number;
  value: number;
  /** 0–1: how strongly this leg fits the note's direction. */
  fit: number;
}

export interface MatchupNote {
  id: string;
  kind: NoteKind;
  family: NoteFamily;
  /**
   * Whose story it is: the team with the ball for offense-vs-defense notes, 'game' for
   * game-level notes. One note per family PER subject, so "Lions O vs Vikings D" and
   * "Vikings O vs Lions D" are different stories.
   */
  subject: string;
  weight: number;
  /** weight × leg math (product for a pairing, average for a style note). */
  base: number;
  rarity: number;
  score: number;
  style: boolean;
  spotlight: boolean;
  belowCutoff: boolean;
  legs: NoteLeg[];
  /** Ids of the pairings this note replaces (a style note never shows next to its parts). */
  covers: string[];
  text: string;
  /** null = nothing testable (e.g. equal pre-game turnover margins). */
  claim: Claim | null;
}

export type MatchupStatus = 'notes' | 'spotlight' | 'even' | 'not-enough-games';

export interface MatchupNotesResult {
  status: MatchupStatus;
  away: string;
  home: string;
  /** The tracked list (≤ trackedPerGame), best first; belowCutoff flags what would not show. */
  notes: MatchupNote[];
  /** Every candidate that fired, best first (debug / study). */
  candidates: MatchupNote[];
}

// ── ranking ───────────────────────────────────────────────────────────────────

export type RankTable = Map<string, Map<string, UnitRank>>;

const hasNumber = (row: TeamData, field: string): boolean => {
  const v = row[field];
  return v !== undefined && v !== '' && Number.isFinite(parseFloat(String(v)));
};

/** Per-game ranks for every field present on the rows. Defense = allowed (lower is better). */
export function rankTable(rows: readonly TeamData[], side: Side, fields: readonly string[]): RankTable {
  const perGame = transformAllTeamDataByMode([...rows], 'per-game');
  const out: RankTable = new Map();
  for (const field of fields) {
    const data = perGame.filter((r) => hasNumber(r, field));
    if (data.length < 2) continue;
    const higherIsBetter = side === 'defense' ? false : (AVAILABLE_METRICS[field]?.higherIsBetter ?? true);
    const ranks = calculateBulkRanking(data, field, data.map((r) => r.team), { higherIsBetter });
    const byTeam = new Map<string, UnitRank>();
    for (const row of data) {
      const r = ranks[row.team];
      if (!r) continue;
      byTeam.set(row.team, {
        rank: r.rank,
        formatted: r.formattedRank,
        isTied: r.isTied,
        tiedCount: r.teamsWithSameValue,
        total: r.totalTeams,
        value: parseFloat(String(row[field])),
      });
    }
    out.set(field, byTeam);
  }
  return out;
}

/** Rank 1 → 1.0, last → 0.0. */
export const goodness = (u: UnitRank): number => (u.total > 1 ? (u.total - u.rank) / (u.total - 1) : 0);
/** Rank 1 → 0.0, last → 1.0. */
export const weakness = (u: UnitRank): number => 1 - goodness(u);

/** Place counted from the bottom; a tie counts from the group's lowest spot (rank 25 of 32 → 8). */
export const worstRank = (u: UnitRank): number => u.total - (u.rank + u.tiedCount - 1) + 1;
const inTop = (u: UnitRank, n: number = C.extremeBand) => u.rank <= n;
const inBottom = (u: UnitRank, n: number = C.extremeBand) => worstRank(u) <= n;

/** "4th-ranked" in the top half, "5th-worst" in the bottom half. Never "top 5". */
export function rankWords(u: UnitRank): string {
  if (u.rank <= u.total / 2) return `${u.formatted}-ranked`;
  return worstWords(u);
}

/** "8th-worst"; the very bottom reads "worst" / "tied-worst". */
export function worstWords(u: UnitRank): string {
  const w = worstRank(u);
  if (w === 1) return u.isTied ? 'tied-worst' : 'worst';
  return `${formatRank(w, u.isTied)}-worst`;
}

const nickname = (team: string): string => getTeamByName(team)?.nickname ?? team.split(' ').slice(-1)[0];
const poss = (team: string): string => {
  const n = nickname(team);
  return n.endsWith('s') ? `${n}'` : `${n}'s`;
};

// ── candidates ────────────────────────────────────────────────────────────────

interface Tables {
  off: RankTable;
  def: RankTable;
  offL4?: RankTable;
  defL4?: RankTable;
}

const leg = (team: string, side: NoteLeg['side'], field: string, u: UnitRank, fit: number, window: NoteLeg['window'] = 'season'): NoteLeg => ({
  team,
  side,
  field,
  window,
  rank: u.rank,
  formatted: u.formatted,
  total: u.total,
  value: u.value,
  fit,
});

const avg = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

type Draft = Omit<MatchupNote, 'rarity' | 'score' | 'belowCutoff'>;

const unitClaim = (team: string, side: Side, field: string, direction: 'above' | 'below', baseline: number, what: string): Claim => ({
  kind: 'unit-vs-own-avg',
  team,
  side,
  field,
  direction,
  baseline,
  text:
    side === 'offense'
      ? `In this game the ${nickname(team)} finish ${direction} their pre-game average in ${what.toLowerCase()} (${round(baseline)}).`
      : `In this game the ${poss(team)} defense finishes ${direction} its pre-game average allowed in ${what.toLowerCase()} (${round(baseline)}).`,
});

const round = (n: number) => Math.round(n * 100) / 100;

const metricLabel = (field: string) => AVAILABLE_METRICS[field]?.name ?? field;

/** Offense-vs-defense notes for one direction: `x` has the ball, `y` defends. */
function pairNotes(x: string, y: string, t: Tables, pm: PairMetric): Draft[] {
  const o = t.off.get(pm.field)?.get(x);
  const d = t.def.get(pm.field)?.get(y);
  if (!o || !d) return [];
  const label = metricLabel(pm.field);
  const pairId = `pair:${pm.field}:${x}`;
  const edgeId = `dedge:${pm.field}:${x}`;
  const out: Draft[] = [
    {
      id: pairId,
      kind: 'pairing',
      family: pm.family,
      subject: x,
      weight: pm.weight,
      base: pm.weight * goodness(o) * weakness(d),
      style: false,
      spotlight: false,
      legs: [leg(x, 'offense', pm.field, o, goodness(o)), leg(y, 'defense', pm.field, d, weakness(d))],
      covers: [],
      text: `The ${poss(x)} ${rankWords(o)} ${pm.offNoun} vs. the ${poss(y)} ${rankWords(d)} ${pm.defNoun}.`,
      claim: unitClaim(x, 'offense', pm.field, 'above', o.value, label),
    },
    {
      id: edgeId,
      kind: 'defense-edge',
      family: pm.family,
      subject: x,
      weight: pm.weight,
      base: pm.weight * goodness(d) * weakness(o),
      style: false,
      spotlight: false,
      legs: [leg(y, 'defense', pm.field, d, goodness(d)), leg(x, 'offense', pm.field, o, weakness(o))],
      covers: [],
      text: `The ${poss(y)} ${rankWords(d)} ${pm.defNoun} vs. the ${poss(x)} ${rankWords(o)} ${pm.offNoun}.`,
      claim: unitClaim(x, 'offense', pm.field, 'below', o.value, label),
    },
  ];
  if (inTop(o) && inTop(d)) {
    out.push({
      id: `svs:${pm.field}:${x}`,
      kind: 'strength-vs-strength',
      family: pm.family,
      subject: x,
      weight: pm.weight,
      base: pm.weight * avg([goodness(o), goodness(d)]),
      style: true,
      spotlight: false,
      legs: [leg(x, 'offense', pm.field, o, goodness(o)), leg(y, 'defense', pm.field, d, goodness(d))],
      covers: [pairId, edgeId],
      text: `Strength vs. strength: the ${poss(x)} ${rankWords(o)} ${pm.offNoun} vs. the ${poss(y)} ${rankWords(d)} ${pm.defNoun}.`,
      claim: unitClaim(x, 'offense', pm.field, 'below', o.value, label),
    });
  }
  return out;
}

/** Both offenses beat both defenses on the same stat. */
function mirrorNote(a: string, b: string, t: Tables, pm: PairMetric): Draft[] {
  const oA = t.off.get(pm.field)?.get(a);
  const oB = t.off.get(pm.field)?.get(b);
  const dA = t.def.get(pm.field)?.get(a);
  const dB = t.def.get(pm.field)?.get(b);
  if (!oA || !oB || !dA || !dB) return [];
  if (!(inTop(oA) && inTop(oB) && inBottom(dA) && inBottom(dB))) return [];
  const weight = Math.min(C.weights.mirror, pm.weight);
  return [
    {
      id: `mirror:${pm.field}`,
      kind: 'mirror',
      family: pm.family,
      subject: 'game',
      weight,
      base: weight * avg([goodness(oA), goodness(oB), weakness(dA), weakness(dB)]),
      style: true,
      spotlight: false,
      legs: [
        leg(a, 'offense', pm.field, oA, goodness(oA)),
        leg(b, 'defense', pm.field, dB, weakness(dB)),
        leg(b, 'offense', pm.field, oB, goodness(oB)),
        leg(a, 'defense', pm.field, dA, weakness(dA)),
      ],
      covers: [`pair:${pm.field}:${a}`, `pair:${pm.field}:${b}`, `dedge:${pm.field}:${a}`, `dedge:${pm.field}:${b}`],
      text:
        `Mirror matchup: the ${poss(a)} ${rankWords(oA)} ${pm.offNoun} meets the ${poss(b)} ${rankWords(dB)} ${pm.defNoun}, ` +
        `and the ${poss(b)} ${rankWords(oB)} ${pm.offNoun} meets the ${poss(a)} ${rankWords(dA)} ${pm.defNoun}.`,
      claim: {
        kind: 'game-total-vs-sum',
        teams: [a, b],
        field: pm.field,
        direction: 'above',
        baselineRule: 'offenses',
        baseline: oA.value + oB.value,
        text: `Both teams' ${metricLabel(pm.field)} added together is above the sum of their pre-game averages (${round(oA.value + oB.value)}).`,
      },
    },
  ];
}

/** Shootout + defensive grind (points). */
function gameScriptNotes(a: string, b: string, t: Tables): Draft[] {
  const oA = t.off.get('points')?.get(a);
  const oB = t.off.get('points')?.get(b);
  const dA = t.def.get('points')?.get(a);
  const dB = t.def.get('points')?.get(b);
  if (!oA || !oB || !dA || !dB) return [];
  const covers = [`pair:points:${a}`, `pair:points:${b}`, `dedge:points:${a}`, `dedge:points:${b}`, `svs:points:${a}`, `svs:points:${b}`, 'mirror:points'];
  const sum = oA.value + oB.value;
  const out: Draft[] = [];
  if (inTop(oA) && inTop(oB) && !inTop(dA) && !inTop(dB)) {
    out.push({
      id: 'shootout',
      kind: 'shootout',
      family: 'game-script',
      subject: 'game',
      weight: C.weights.shootout,
      base: C.weights.shootout * avg([goodness(oA), goodness(oB)]),
      style: true,
      spotlight: false,
      legs: [leg(a, 'offense', 'points', oA, goodness(oA)), leg(b, 'offense', 'points', oB, goodness(oB))],
      covers,
      text: `Shootout setup: the ${poss(a)} ${rankWords(oA)} scoring offense and the ${poss(b)} ${rankWords(oB)} scoring offense face the ${rankWords(dB)} and ${rankWords(dA)} scoring defenses.`,
      claim: {
        kind: 'game-total-vs-sum',
        teams: [a, b],
        field: 'points',
        direction: 'above',
        baselineRule: 'offenses',
        baseline: sum,
        text: `Total points are above the sum of both teams' pre-game scoring averages (${round(sum)}).`,
      },
    });
  }
  if (inTop(dA) && inTop(dB) && !inTop(oA) && !inTop(oB)) {
    out.push({
      id: 'grind',
      kind: 'grind',
      family: 'game-script',
      subject: 'game',
      weight: C.weights.grind,
      base: C.weights.grind * avg([goodness(dA), goodness(dB)]),
      style: true,
      spotlight: false,
      legs: [leg(a, 'defense', 'points', dA, goodness(dA)), leg(b, 'defense', 'points', dB, goodness(dB))],
      covers,
      text: `Defensive grind: the ${poss(a)} ${rankWords(dA)} scoring defense and the ${poss(b)} ${rankWords(dB)} scoring defense face the ${rankWords(oB)} and ${rankWords(oA)} scoring offenses.`,
      claim: {
        kind: 'game-total-vs-sum',
        teams: [a, b],
        field: 'points',
        direction: 'below',
        baselineRule: 'offenses',
        baseline: sum,
        text: `Total points are below the sum of both teams' pre-game scoring averages (${round(sum)}).`,
      },
    });
  }
  return out;
}

/** Notes about one team `x` (style built on its own units), facing `y`. */
function teamStyleNotes(x: string, y: string, t: Tables): Draft[] {
  const out: Draft[] = [];
  const o = (f: string) => t.off.get(f)?.get(x);
  const dx = (f: string) => t.def.get(f)?.get(x);
  const dy = (f: string) => t.def.get(f)?.get(y);

  // Glass cannon: x scores a lot and allows a lot.
  const op = o('points');
  const dp = dx('points');
  if (op && dp && inTop(op) && inBottom(dp)) {
    const baseline = op.value + dp.value;
    out.push({
      id: `glass:${x}`,
      kind: 'glass-cannon',
      family: 'game-script',
      subject: 'game',
      weight: C.weights.glassCannon,
      base: C.weights.glassCannon * avg([goodness(op), weakness(dp)]),
      style: true,
      spotlight: false,
      legs: [leg(x, 'offense', 'points', op, goodness(op)), leg(x, 'defense', 'points', dp, weakness(dp))],
      covers: [`pair:points:${x}`, `dedge:points:${x}`],
      text: `Glass cannon: the ${poss(x)} ${rankWords(op)} scoring offense comes with the ${rankWords(dp)} scoring defense.`,
      claim: {
        kind: 'game-total-vs-sum',
        teams: [x, y],
        field: 'points',
        direction: 'above',
        baselineRule: 'team-off-plus-def',
        baselineTeam: x,
        baseline,
        text: `Total points are above the ${poss(x)} pre-game points scored + allowed per game (${round(baseline)}).`,
      },
    });
  }

  // One-dimensional offense: run and pass ranks far apart (yards per carry vs. net yards per attempt).
  const or = o('rush_yds_per_att');
  const ops = o('pass_net_yds_per_att');
  if (or && ops && Math.abs(or.rank - ops.rank) >= C.splitGap) {
    const runStrong = inTop(or) && inBottom(ops);
    const passStrong = inTop(ops) && inBottom(or);
    if (runStrong || passStrong) {
      const strong = runStrong ? or : ops;
      const weak = runStrong ? ops : or;
      const weakField = runStrong ? 'pass_net_yds_per_att' : 'rush_yds_per_att';
      out.push({
        id: `onedim:${x}`,
        kind: 'one-dimensional',
        family: 'run-pass-split',
        subject: x,
        weight: C.weights.oneDimensional,
        base: C.weights.oneDimensional * avg([goodness(strong), weakness(weak)]),
        style: true,
        spotlight: false,
        legs: [
          leg(x, 'offense', runStrong ? 'rush_yds_per_att' : 'pass_net_yds_per_att', strong, goodness(strong)),
          leg(x, 'offense', weakField, weak, weakness(weak)),
        ],
        covers: ['rush_yds_per_att', 'pass_net_yds_per_att'].flatMap((f) => [`pair:${f}:${x}`, `dedge:${f}:${x}`, `svs:${f}:${x}`]),
        text: `One-dimensional: the ${poss(x)} offense is ${rankWords(strong)} ${runStrong ? 'on the ground' : 'through the air'} (yards per ${runStrong ? 'carry' : 'pass'}) but ${rankWords(weak)} ${runStrong ? 'through the air' : 'on the ground'}.`,
        claim: unitClaim(x, 'offense', weakField, 'below', weak.value, metricLabel(weakField)),
      });
    }
  }

  // Funnel defense (y): strong one way, weak the other.
  const yr = dy('rush_yds_per_att');
  const yp = dy('pass_net_yds_per_att');
  const xr = o('rush_yds_per_att');
  const xp = o('pass_net_yds_per_att');
  if (yr && yp && xr && xp && Math.abs(yr.rank - yp.rank) >= C.splitGap) {
    const runWall = inTop(yr) && inBottom(yp);
    const passWall = inTop(yp) && inBottom(yr);
    if (runWall || passWall) {
      const strong = runWall ? yr : yp;
      const weak = runWall ? yp : yr;
      const weakField = runWall ? 'pass_net_yds_per_att' : 'rush_yds_per_att';
      const xWeakSide = runWall ? xp : xr;
      out.push({
        id: `funnel:${x}`,
        kind: 'funnel',
        family: 'run-pass-split',
        subject: x,
        weight: C.weights.funnel,
        base: C.weights.funnel * avg([goodness(strong), weakness(weak)]),
        style: true,
        spotlight: false,
        legs: [
          leg(y, 'defense', runWall ? 'rush_yds_per_att' : 'pass_net_yds_per_att', strong, goodness(strong)),
          leg(y, 'defense', weakField, weak, weakness(weak)),
        ],
        covers: ['rush_yds_per_att', 'pass_net_yds_per_att'].flatMap((f) => [`pair:${f}:${x}`, `dedge:${f}:${x}`, `svs:${f}:${x}`]),
        text: `Funnel: the ${poss(y)} defense is ${rankWords(strong)} against the ${runWall ? 'run' : 'pass'} but ${rankWords(weak)} against the ${runWall ? 'pass' : 'run'}; the ${poss(x)} ${runWall ? 'pass' : 'run'} offense ranks ${xWeakSide.formatted}.`,
        claim: unitClaim(x, 'offense', weakField, 'above', xWeakSide.value, metricLabel(weakField)),
      });
    }
  }

  // Stalls in the red zone: moves the ball, doesn't finish.
  const oy = o('yds_per_play_offense');
  const orz = o('red_zone_td_pct');
  if (oy && orz && inTop(oy) && inBottom(orz)) {
    out.push({
      id: `stalls:${x}`,
      kind: 'stalls-in-red-zone',
      family: 'red-zone',
      subject: x,
      weight: C.weights.stallsInRedZone,
      base: C.weights.stallsInRedZone * avg([goodness(oy), weakness(orz)]),
      style: true,
      spotlight: false,
      legs: [leg(x, 'offense', 'yds_per_play_offense', oy, goodness(oy)), leg(x, 'offense', 'red_zone_td_pct', orz, weakness(orz))],
      covers: [`pair:red_zone_td_pct:${x}`, `dedge:red_zone_td_pct:${x}`, `svs:red_zone_td_pct:${x}`],
      text: `Stalls in the red zone: the ${poss(x)} offense is ${rankWords(oy)} in yards per play but ${rankWords(orz)} in red-zone TD %.`,
      claim: unitClaim(x, 'offense', 'red_zone_td_pct', 'below', orz.value, 'red-zone TD %'),
    });
  }

  // Bend don't break (y's defense): gives up yards, not touchdowns.
  const yy = dy('yds_per_play_offense');
  const yrz = dy('red_zone_td_pct');
  const xrz = o('red_zone_td_pct');
  if (yy && yrz && xrz && inBottom(yy) && inTop(yrz)) {
    out.push({
      id: `bend:${x}`,
      kind: 'bend-dont-break',
      family: 'red-zone',
      subject: x,
      weight: C.weights.bendDontBreak,
      base: C.weights.bendDontBreak * avg([weakness(yy), goodness(yrz)]),
      style: true,
      spotlight: false,
      legs: [leg(y, 'defense', 'yds_per_play_offense', yy, weakness(yy)), leg(y, 'defense', 'red_zone_td_pct', yrz, goodness(yrz))],
      covers: [`pair:red_zone_td_pct:${x}`, `dedge:red_zone_td_pct:${x}`, `svs:red_zone_td_pct:${x}`],
      text: `Bend, don't break: the ${poss(y)} defense is ${rankWords(yy)} in yards per play allowed but ${rankWords(yrz)} in red-zone TD % allowed.`,
      claim: unitClaim(x, 'offense', 'red_zone_td_pct', 'below', xrz.value, 'red-zone TD %'),
    });
  }

  // Boom or bust: big plays, poor 3rd downs.
  const oe = o('explosive_plays');
  const o3 = o('third_down_pct');
  if (oe && o3 && inTop(oe) && inBottom(o3)) {
    out.push({
      id: `boom:${x}`,
      kind: 'boom-or-bust',
      family: 'explosive',
      subject: x,
      weight: C.weights.boomOrBust,
      base: C.weights.boomOrBust * avg([goodness(oe), weakness(o3)]),
      style: true,
      spotlight: false,
      legs: [leg(x, 'offense', 'explosive_plays', oe, goodness(oe)), leg(x, 'offense', 'third_down_pct', o3, weakness(o3))],
      covers: [`pair:explosive_plays:${x}`, `dedge:explosive_plays:${x}`, `svs:explosive_plays:${x}`],
      text: `Boom or bust: the ${poss(x)} offense is ${rankWords(oe)} in explosive plays but ${rankWords(o3)} on 3rd down.`,
      claim: unitClaim(x, 'offense', 'third_down_pct', 'below', o3.value, '3rd-down %'),
    });
  }

  // Chain mover: converts 3rd downs and piles up first downs.
  const ofd = o('first_down');
  if (o3 && ofd && inTop(o3) && inTop(ofd)) {
    out.push({
      id: `chain:${x}`,
      kind: 'chain-mover',
      family: 'downs',
      subject: x,
      weight: C.weights.chainMover,
      base: C.weights.chainMover * avg([goodness(o3), goodness(ofd)]),
      style: true,
      spotlight: false,
      legs: [leg(x, 'offense', 'third_down_pct', o3, goodness(o3)), leg(x, 'offense', 'first_down', ofd, goodness(ofd))],
      covers: [`pair:third_down_pct:${x}`, `dedge:third_down_pct:${x}`, `svs:third_down_pct:${x}`],
      text: `Chain mover: the ${poss(x)} offense is ${rankWords(o3)} on 3rd down and ${rankWords(ofd)} in first downs.`,
      claim: unitClaim(x, 'offense', 'third_down_pct', 'above', o3.value, '3rd-down %'),
    });
  }

  // Clock eater: holds the ball and runs it.
  const otop = o('time_of_possession');
  const oatt = o('rush_att');
  if (otop && oatt && inTop(otop) && inTop(oatt)) {
    out.push({
      id: `clock:${x}`,
      kind: 'clock-eater',
      family: 'possession',
      subject: x,
      weight: C.weights.clockEater,
      base: C.weights.clockEater * avg([goodness(otop), goodness(oatt)]),
      style: true,
      spotlight: false,
      legs: [leg(x, 'offense', 'time_of_possession', otop, goodness(otop)), leg(x, 'offense', 'rush_att', oatt, goodness(oatt))],
      covers: [`pair:time_of_possession:${x}`, `dedge:time_of_possession:${x}`, `svs:time_of_possession:${x}`],
      text: `Clock eater: the ${poss(x)} offense is ${rankWords(otop)} in time of possession and ${rankWords(oatt)} in rush attempts.`,
      claim: unitClaim(x, 'offense', 'time_of_possession', 'above', otop.value, 'time of possession'),
    });
  }
  return out;
}

/**
 * Momentum clash (PROPOSAL): `x`'s offense vs `y`'s defense on one stat, both units' last-4
 * ranks moved ≥ momentumMinSwing places from their season ranks, in the same team's favor.
 * Leg = min(1, swing / momentumFullSwing); score = 0.7 × average of the two legs.
 */
function momentumNotes(x: string, y: string, t: Tables): Draft[] {
  if (!t.offL4 || !t.defL4) return [];
  const out: Draft[] = [];
  for (const field of C.momentumFields) {
    const oS = t.off.get(field)?.get(x);
    const oL = t.offL4.get(field)?.get(x);
    const dS = t.def.get(field)?.get(y);
    const dL = t.defL4.get(field)?.get(y);
    if (!oS || !oL || !dS || !dL) continue;
    const offUp = oS.rank - oL.rank; // + = offense improving
    const defUp = dS.rank - dL.rank; // + = defense improving
    const fit = (swing: number) => Math.min(1, swing / C.momentumFullSwing);
    const label = metricLabel(field).toLowerCase();
    const both = (offWord: string, defWord: string) =>
      `The ${poss(x)} offense has ${offWord} from ${oS.formatted} on the season to ${oL.formatted} over the last 4 in ${label}. ` +
      `The ${poss(y)} defense has ${defWord} from ${dS.formatted} to ${dL.formatted} over the same stretch.`;
    const legs = [leg(x, 'offense', field, oL, fit(Math.abs(offUp)), 'last4'), leg(y, 'defense', field, dL, fit(Math.abs(defUp)), 'last4')];
    const base = C.weights.momentum * avg(legs.map((l) => l.fit));
    if (offUp >= C.momentumMinSwing && -defUp >= C.momentumMinSwing) {
      out.push({
        id: `momentum:${field}:${x}:off`,
        kind: 'momentum-clash',
        family: 'momentum',
        subject: x,
        weight: C.weights.momentum,
        base,
        style: true,
        spotlight: false,
        legs,
        covers: [],
        text: both('climbed', 'slipped'),
        claim: unitClaim(x, 'offense', field, 'above', oS.value, metricLabel(field)),
      });
    } else if (-offUp >= C.momentumMinSwing && defUp >= C.momentumMinSwing) {
      out.push({
        id: `momentum:${field}:${x}:def`,
        kind: 'momentum-clash',
        family: 'momentum',
        subject: x,
        weight: C.weights.momentum,
        base,
        style: true,
        spotlight: false,
        legs,
        covers: [],
        text: both('slipped', 'climbed'),
        claim: unitClaim(y, 'defense', field, 'below', dS.value, metricLabel(field)),
      });
    }
  }
  return out;
}

/** Team-vs-team notes from offense rows (turnovers, penalties, tempo). */
function teamVsTeamNotes(a: string, b: string, t: Tables): Draft[] {
  const out: Draft[] = [];
  const get = (f: string, team: string) => t.off.get(f)?.get(team);
  const diffA = get('turnover_diff', a);
  const diffB = get('turnover_diff', b);
  const battle = (): Claim | null => {
    if (!diffA || !diffB || diffA.value === diffB.value) return null;
    const [team, opponent] = diffA.value > diffB.value ? [a, b] : [b, a];
    return { kind: 'turnover-battle', team, opponent, text: `The ${nickname(team)} (better pre-game turnover margin) win the turnover battle in this game.` };
  };

  for (const [x, y] of [[a, b], [b, a]] as const) {
    const give = get('turnovers', x); // x's ball security (fewer = better)
    const take = get('takeaways', y); // y's takeaways (more = better)
    if (give && take) {
      const w = C.weights.turnoverBattle;
      out.push({
        id: `to:${y}`,
        kind: 'turnover-battle',
        family: 'turnovers',
        subject: 'game',
        weight: w,
        base: w * goodness(take) * weakness(give),
        style: false,
        spotlight: false,
        legs: [leg(y, 'team', 'takeaways', take, goodness(take)), leg(x, 'team', 'turnovers', give, weakness(give))],
        covers: [],
        text: `Turnover battle: the ${poss(y)} ${rankWords(take)} takeaway defense vs. the ${poss(x)} ${rankWords(give)} ball security.`,
        claim: battle(),
      });
      if (inTop(give) && inTop(take)) {
        out.push({
          id: `to-svs:${x}`,
          kind: 'turnover-battle',
          family: 'turnovers',
          subject: 'game',
          weight: w,
          base: w * avg([goodness(give), goodness(take)]),
          style: true,
          spotlight: false,
          legs: [leg(x, 'team', 'turnovers', give, goodness(give)), leg(y, 'team', 'takeaways', take, goodness(take))],
          covers: [`to:${y}`],
          text: `Turnover battle, strength vs. strength: the ${poss(x)} ${rankWords(give)} ball security (fewest giveaways) vs. the ${poss(y)} ${rankWords(take)} takeaway defense.`,
          claim: battle(),
        });
      }
    }
    const dx = get('turnover_diff', x);
    const dy = get('turnover_diff', y);
    if (dx && dy) {
      const w = C.weights.turnoverDiff;
      out.push({
        id: `todiff:${x}`,
        kind: 'turnover-diff',
        family: 'turnovers',
        subject: 'game',
        weight: w,
        base: w * goodness(dx) * weakness(dy),
        style: false,
        spotlight: false,
        legs: [leg(x, 'team', 'turnover_diff', dx, goodness(dx)), leg(y, 'team', 'turnover_diff', dy, weakness(dy))],
        covers: [],
        text: `Turnover margin: the ${poss(x)} ${rankWords(dx)} vs. the ${poss(y)} ${rankWords(dy)}.`,
        claim: battle(),
      });
    }
    const px = get('penalties', x);
    const py = get('penalties', y);
    if (px && py) {
      const w = C.weights.penalties;
      out.push({
        id: `pen:${x}`,
        kind: 'penalties',
        family: 'discipline',
        subject: 'game',
        weight: w,
        base: w * goodness(px) * weakness(py),
        style: false,
        spotlight: false,
        legs: [leg(x, 'team', 'penalties', px, goodness(px)), leg(y, 'team', 'penalties', py, weakness(py))],
        covers: [],
        text: `Discipline: the ${poss(x)} offense is ${rankWords(px)} in penalties (fewest), the ${poss(y)} ${rankWords(py)}.`,
        claim: { kind: 'penalty-battle', team: x, opponent: y, text: `The ${nickname(x)} are flagged fewer times than the ${nickname(y)} in this game.` },
      });
    }
  }

  // Tempo: both offenses run a lot of plays (or very few).
  const pa = get('plays_offense', a);
  const pb = get('plays_offense', b);
  if (pa && pb) {
    const fast = inTop(pa) && inTop(pb);
    const slow = inBottom(pa) && inBottom(pb);
    if (fast || slow) {
      const fit = fast ? [goodness(pa), goodness(pb)] : [weakness(pa), weakness(pb)];
      out.push({
        id: 'tempo',
        kind: 'tempo',
        family: 'tempo',
        subject: 'game',
        weight: C.weights.tempo,
        base: C.weights.tempo * avg(fit),
        style: true,
        spotlight: false,
        legs: [leg(a, 'team', 'plays_offense', pa, fit[0]), leg(b, 'team', 'plays_offense', pb, fit[1])],
        covers: [],
        text: `Tempo: the ${poss(a)} offense is ${rankWords(pa)} in plays per game, the ${poss(b)} ${rankWords(pb)}.`,
        claim: {
          kind: 'game-total-vs-sum',
          teams: [a, b],
          field: 'plays_offense',
          direction: fast ? 'above' : 'below',
          baselineRule: 'offenses',
          baseline: pa.value + pb.value,
          text: `Total offensive plays are ${fast ? 'above' : 'below'} the sum of both teams' pre-game averages (${round(pa.value + pb.value)}).`,
        },
      });
    }
  }
  return out;
}

/** One-team spotlight on an extreme unit (used only when nothing else clears the cutoff). */
function spotlightNotes(team: string, t: Tables): Draft[] {
  const out: Draft[] = [];
  for (const pm of PAIR_METRICS) {
    for (const side of ['offense', 'defense'] as const) {
      const u = (side === 'offense' ? t.off : t.def).get(pm.field)?.get(team);
      if (!u) continue;
      const strong = inTop(u, C.spotlightBand);
      const weak = inBottom(u, C.spotlightBand);
      if (!strong && !weak) continue;
      const fit = strong ? goodness(u) : weakness(u);
      const weight = C.spotlightWeight * pm.weight;
      const noun = side === 'offense' ? pm.offNoun : pm.defNoun;
      // Strong offense → above its average; weak offense → below; strong defense → allows less; weak → more.
      const direction: 'above' | 'below' = side === 'offense' ? (strong ? 'above' : 'below') : strong ? 'below' : 'above';
      out.push({
        id: `spot:${side}:${pm.field}:${team}`,
        kind: 'spotlight',
        family: pm.family,
        subject: team,
        weight,
        base: weight * fit,
        style: false,
        spotlight: true,
        legs: [leg(team, side, pm.field, u, fit)],
        covers: [],
        text: `The ${poss(team)} ${noun} ranks ${u.formatted}${weak && u.rank > u.total / 2 ? ` (${worstWords(u)})` : ''}.`,
        claim: unitClaim(team, side, pm.field, direction, u.value, metricLabel(pm.field)),
      });
    }
  }
  return out;
}

// ── selection ─────────────────────────────────────────────────────────────────

function finish(d: Draft): MatchupNote {
  const rarity = d.base > 0 ? C.rarityBonus[d.family] : 0;
  const score = d.base * (d.style ? C.comboMultiplier : 1) + rarity;
  return { ...d, rarity, score, belowCutoff: score < C.cutoff };
}

/** Greedy pick: best first, one note per family per subject, ≤ maxPerSubject per offense, a style note never next to the pairings it replaces. */
function pick(pool: readonly MatchupNote[], limit: number, taken: MatchupNote[] = []): MatchupNote[] {
  const out = [...taken];
  for (const n of pool) {
    if (out.length >= limit) break;
    if (out.some((p) => p.family === n.family && p.subject === n.subject)) continue;
    if (n.subject !== 'game' && out.filter((p) => p.subject === n.subject).length >= C.maxPerSubject) continue;
    if (out.some((p) => p.covers.includes(n.id) || n.covers.includes(p.id))) continue;
    out.push(n);
  }
  return out;
}

const gamesPlayed = (rows: readonly TeamStats[], team: string): number => {
  const g = parseFloat(rows.find((r) => r.team === team)?.g ?? '');
  return Number.isFinite(g) ? g : 0;
};

/** Every offense/defense field the notes read. */
const OFFENSE_FIELDS = [...PAIR_METRICS.map((m) => m.field), 'turnovers', 'takeaways', 'turnover_diff', 'penalties', 'plays_offense', 'rush_att'];
const DEFENSE_FIELDS = PAIR_METRICS.map((m) => m.field);

export function buildTables(league: LeagueRows): Tables {
  return {
    off: rankTable(league.offense, 'offense', OFFENSE_FIELDS),
    def: rankTable(league.defense, 'defense', DEFENSE_FIELDS),
    offL4: league.last4 ? rankTable(league.last4.offense, 'offense', C.momentumFields) : undefined,
    defL4: league.last4 ? rankTable(league.last4.defense, 'defense', C.momentumFields) : undefined,
  };
}

/**
 * Score one game. `away` / `home` are row team names ("Detroit Lions").
 * Pass `tables` from `buildTables` to rank the league once for a whole week.
 */
export function scoreMatchup(
  away: string,
  home: string,
  league: LeagueRows,
  opts: { minGames?: number; tables?: Tables } = {},
): MatchupNotesResult {
  const minGames = opts.minGames ?? LEAN_CONFIG.minGames;
  if (gamesPlayed(league.offense, away) < minGames || gamesPlayed(league.offense, home) < minGames) {
    return { status: 'not-enough-games', away, home, notes: [], candidates: [] };
  }
  const t = opts.tables ?? buildTables(league);

  const drafts: Draft[] = [
    ...PAIR_METRICS.flatMap((pm) => [...pairNotes(away, home, t, pm), ...pairNotes(home, away, t, pm), ...mirrorNote(away, home, t, pm)]),
    ...gameScriptNotes(away, home, t),
    ...teamStyleNotes(away, home, t),
    ...teamStyleNotes(home, away, t),
    ...momentumNotes(away, home, t),
    ...momentumNotes(home, away, t),
    ...teamVsTeamNotes(away, home, t),
  ];
  const byScore = (x: MatchupNote, y: MatchupNote) => y.score - x.score || x.id.localeCompare(y.id);
  const candidates = drafts.filter((d) => d.base > 0).map(finish).sort(byScore);

  const main = pick(candidates, C.trackedPerGame);
  if (main.some((n) => !n.belowCutoff)) return { status: 'notes', away, home, notes: main, candidates };

  // Nothing clears the cutoff → a one-team spotlight may take the slot.
  const spots = [...spotlightNotes(away, t), ...spotlightNotes(home, t)].map(finish).sort(byScore);
  const shownSpots = pick(spots.filter((s) => !s.belowCutoff), C.trackedPerGame);
  const notes = pick(candidates, C.trackedPerGame, shownSpots);
  return {
    status: shownSpots.length ? 'spotlight' : 'even',
    away,
    home,
    notes,
    candidates: [...candidates, ...spots].sort(byScore),
  };
}
