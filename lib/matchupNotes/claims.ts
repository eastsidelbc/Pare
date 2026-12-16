/**
 * Grading Matchup Notes claims against a finished game — pure. Plus the CONTROL: the same
 * kind of claim applied to every team-game of the week, so a note's hit rate can be compared
 * with what that claim scores by default (luck baseline).
 */

import type { TeamGameLine } from '@/lib/espnBoxscore';
import { teamNameToAbbr } from '@/lib/teams';
import type { TeamStats } from '@/lib/types';
import { transformAllTeamDataByMode } from '@/utils/teamDataTransform';
import type { Claim } from './notes';

export type Outcome = 'hit' | 'miss' | 'no-result';

const ratio = (a: number, b: number): number | undefined => (b > 0 ? a / b : undefined);
const pct = (a: number, b: number): number | undefined => (b > 0 ? (a / b) * 100 : undefined);

/** One team's value for a stat in one game (offense line). undefined = no denominator / no source. */
export function gameValue(l: TeamGameLine, field: string): number | undefined {
  switch (field) {
    case 'points': return l.points;
    case 'total_yards': return l.totalYards;
    case 'pass_yds': return l.passYds;
    case 'rush_yds': return l.rushYds;
    case 'first_down': return l.firstDowns;
    case 'pass_fd': return l.passFd;
    case 'rush_fd': return l.rushFd;
    case 'pass_td': return l.passTd;
    case 'rush_td': return l.rushTd;
    case 'yds_per_play_offense': return ratio(l.totalYards, l.plays);
    case 'pass_net_yds_per_att': return ratio(l.passYds, l.passAtt + l.sacks);
    case 'rush_yds_per_att': return ratio(l.rushYds, l.rushAtt);
    case 'third_down_pct': return pct(l.td3Conv, l.td3Att);
    case 'fourth_down_pct': return pct(l.td4Conv, l.td4Att);
    case 'pass_cmp_pct': return pct(l.passCmp, l.passAtt);
    case 'red_zone_td_pct': return l.redZoneTd === undefined ? undefined : pct(l.redZoneTd, l.redZoneAtt);
    case 'time_of_possession': return l.topSec > 0 ? l.topSec / 60 : undefined;
    case 'plays_offense': return l.plays;
    case 'rush_att': return l.rushAtt;
    case 'turnovers': return l.turnovers;
    case 'penalties': return l.penalties;
    default: return undefined; // passer rating, explosive plays: no box-score source
  }
}

export interface Graded {
  outcome: Outcome;
  /** What happened (the number compared with the baseline, or the two teams' counts). */
  actual: string;
}

const cmp = (v: number | undefined, baseline: number, direction: 'above' | 'below'): Outcome => {
  if (v === undefined) return 'no-result';
  if (Math.abs(v - baseline) < 1e-9) return 'no-result';
  return (direction === 'above' ? v > baseline : v < baseline) ? 'hit' : 'miss';
};
const r2 = (n: number) => String(Math.round(n * 100) / 100);

/** Grade a claim on one game's two offense lines (lines carry team abbreviations). */
export function evaluateClaim(claim: Claim, game: readonly TeamGameLine[]): Graded {
  const line = (teamName: string) => game.find((l) => l.team === teamNameToAbbr(teamName));
  switch (claim.kind) {
    case 'unit-vs-own-avg': {
      const own = line(claim.team);
      const l = claim.side === 'offense' ? own : game.find((g) => g !== own);
      const v = l ? gameValue(l, claim.field) : undefined;
      return { outcome: own ? cmp(v, claim.baseline, claim.direction) : 'no-result', actual: v === undefined ? '—' : r2(v) };
    }
    case 'game-total-vs-sum': {
      const vs = claim.teams.map((t) => {
        const l = line(t);
        return l ? gameValue(l, claim.field) : undefined;
      });
      const v = vs.some((x) => x === undefined) ? undefined : (vs[0] ?? 0) + (vs[1] ?? 0);
      return { outcome: cmp(v, claim.baseline, claim.direction), actual: v === undefined ? '—' : r2(v) };
    }
    case 'turnover-battle':
    case 'penalty-battle': {
      const a = line(claim.team);
      const b = line(claim.opponent);
      if (!a || !b) return { outcome: 'no-result', actual: '—' };
      const pick = (l: TeamGameLine) => (claim.kind === 'turnover-battle' ? l.turnovers : l.penalties);
      const [mine, theirs] = [pick(a), pick(b)];
      const outcome: Outcome = mine === theirs ? 'no-result' : mine < theirs ? 'hit' : 'miss';
      return { outcome, actual: `${mine} vs ${theirs} ${claim.kind === 'turnover-battle' ? 'giveaways' : 'penalties'}` };
    }
  }
}

// ── control (luck baseline) ───────────────────────────────────────────────────

export interface PreGame {
  offense: readonly TeamStats[];
  defense: readonly TeamStats[];
}

export interface WeekGame {
  away: string;
  home: string;
  lines: readonly TeamGameLine[];
}

/** Per-game pre-game value for one team's unit (same transform the scorer ranks on). */
export function preGameLookup(pre: PreGame): (team: string, side: 'offense' | 'defense', field: string) => number | undefined {
  const off = new Map(transformAllTeamDataByMode([...pre.offense], 'per-game').map((r) => [r.team, r]));
  const def = new Map(transformAllTeamDataByMode([...pre.defense], 'per-game').map((r) => [r.team, r]));
  return (team, side, field) => {
    const raw = (side === 'offense' ? off : def).get(team)?.[field];
    const n = parseFloat(String(raw ?? ''));
    return Number.isFinite(n) ? n : undefined;
  };
}

/**
 * The same kind of claim for every eligible team-game of the week (the control set).
 * Example: "Lions points below their own average" → "<team> points below their own
 * average" for all 2 × games team-games.
 */
export function controlClaims(template: Claim, week: readonly WeekGame[], pre: PreGame): Array<{ claim: Claim; game: WeekGame }> {
  const get = preGameLookup(pre);
  const out: Array<{ claim: Claim; game: WeekGame }> = [];
  for (const game of week) {
    const pair: Array<[string, string]> = [
      [game.away, game.home],
      [game.home, game.away],
    ];
    switch (template.kind) {
      case 'unit-vs-own-avg':
        for (const [team] of pair) {
          const baseline = get(team, template.side, template.field);
          if (baseline !== undefined) out.push({ claim: { ...template, team, baseline }, game });
        }
        break;
      case 'game-total-vs-sum':
        if (template.baselineRule === 'offenses') {
          const a = get(game.away, 'offense', template.field);
          const b = get(game.home, 'offense', template.field);
          if (a !== undefined && b !== undefined) out.push({ claim: { ...template, teams: [game.away, game.home], baseline: a + b }, game });
        } else {
          for (const [team] of pair) {
            const s = get(team, 'offense', template.field);
            const d = get(team, 'defense', template.field);
            if (s !== undefined && d !== undefined) out.push({ claim: { ...template, teams: [game.away, game.home], baselineTeam: team, baseline: s + d }, game });
          }
        }
        break;
      case 'turnover-battle': {
        const a = get(game.away, 'offense', 'turnover_diff');
        const b = get(game.home, 'offense', 'turnover_diff');
        if (a !== undefined && b !== undefined && a !== b) {
          const [team, opponent] = a > b ? [game.away, game.home] : [game.home, game.away];
          out.push({ claim: { ...template, team, opponent }, game });
        }
        break;
      }
      case 'penalty-battle': {
        const a = get(game.away, 'offense', 'penalties');
        const b = get(game.home, 'offense', 'penalties');
        if (a !== undefined && b !== undefined && a !== b) {
          const [team, opponent] = a < b ? [game.away, game.home] : [game.home, game.away];
          out.push({ claim: { ...template, team, opponent }, game });
        }
        break;
      }
    }
  }
  return out;
}

/** Hits / graded for a set of claims (no-results left out of both). */
export function baseRate(set: ReadonlyArray<{ claim: Claim; game: WeekGame }>): { hits: number; n: number; rate: number } {
  let hits = 0;
  let n = 0;
  for (const { claim, game } of set) {
    const { outcome } = evaluateClaim(claim, game.lines);
    if (outcome === 'no-result') continue;
    n += 1;
    if (outcome === 'hit') hits += 1;
  }
  return { hits, n, rate: n ? hits / n : NaN };
}

/** Wilson 95% interval for k hits out of n (plain: "the true rate is probably between lo and hi"). */
export function wilson(k: number, n: number, z = 1.96): { lo: number; hi: number } {
  if (n === 0) return { lo: 0, hi: 1 };
  const p = k / n;
  const den = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / den;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  return { lo: Math.max(0, mid - half), hi: Math.min(1, mid + half) };
}
