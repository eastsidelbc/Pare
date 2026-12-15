/**
 * Grade the week being played, game by game (plan docs/plans/2026-12-15-props-grade-on-final.md) — pure.
 *
 * A game counts once ESPN says `post` AND its kickoff was ≥ `data.liveGradeAfterKickoffMs` ago
 * (3h30: Sleeper's stats are complete by then). Stateless — the same answer for every visitor, after
 * any restart. Its teams' Sleeper lines become `bundle.live`: grading
 * only — never in ranks, FPA, hit rates or role tables (no partial week, no look-ahead).
 */

import type { Matchup } from '@/lib/schedule';
import type { PlayerGameLine } from '@/lib/myteam/types';
import { playedGame, toPlayerGame } from './players';
import type { LiveWeek, PlayerGame } from './types';

type GameState = Pick<Matchup, 'id' | 'state' | 'kickoff' | 'away' | 'home'>;

/** Games that are final AND kicked off at least `afterKickoffMs` ago. */
export function settledGames(matchups: readonly GameState[], now: number, afterKickoffMs: number): GameState[] {
  return matchups.filter((m) => m.state === 'post' && now - m.kickoff.getTime() >= afterKickoffMs);
}

/** The settled games' teams (abbreviations). */
export function settledTeams(matchups: readonly GameState[], now: number, afterKickoffMs: number): Set<string> {
  return new Set(settledGames(matchups, now, afterKickoffMs).flatMap((m) => [m.away.abbr, m.home.abbr]));
}

/** Cache key part: the settled game ids, sorted ("" = none). A newly settled game = a new key = a fresh fetch. */
export function settledKey(games: ReadonlyArray<Pick<Matchup, 'id'>>): string {
  return games.map((g) => g.id).sort().join(',');
}

/**
 * `bundle.live` from the current week's lines: only settled teams that Sleeper already has played
 * lines for (a lagging feed must not read every player as DNP), only their played lines.
 */
export function buildLiveWeek(week: number, lines: readonly PlayerGameLine[], settled: ReadonlySet<string>): LiveWeek {
  const games: Record<string, PlayerGame> = {};
  const teams = new Set<string>();
  for (const l of lines) {
    if (l.week !== week || !settled.has(l.team) || !playedGame(l)) continue;
    teams.add(l.team);
    games[l.playerId] = toPlayerGame(l);
  }
  return { week, teams: [...teams].sort(), games };
}

/** The live week cut to these players (per request: only the asked teams' players ship). */
export function pickLive(live: LiveWeek, playerIds: ReadonlySet<string>): LiveWeek {
  return { ...live, games: Object.fromEntries(Object.entries(live.games).filter(([id]) => playerIds.has(id))) };
}
