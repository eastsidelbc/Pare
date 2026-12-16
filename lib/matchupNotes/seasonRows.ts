/**
 * Point-in-time league tables for the Matchup Notes study — pure. Rebuilds every team's
 * season offense / defense rows from the box-score game log using ONLY games in weeks
 * ≤ `throughWeek` (no peeking at the game being graded). Same arithmetic as Compare's L4
 * rows (lib/last4.ts helpers), plus red-zone TD % from the box score.
 *
 * Not available from box scores (so absent here, and notes built on them can't fire):
 * passer rating (box score yards are NET of sacks), explosive plays (no source).
 */

import type { TeamGameLine } from '@/lib/espnBoxscore';
import { baseRow, buildLast4Rows, defined, sharedB3, sum, totals } from '@/lib/last4';
import type { TeamStats } from '@/lib/types';

/** Red-zone TD % — only when every line knows its red-zone TDs and there was at least one trip. */
function redZonePct(lines: readonly TeamGameLine[]): Record<string, string> {
  if (lines.some((l) => l.redZoneTd === undefined)) return {};
  const att = sum(lines, (l) => l.redZoneAtt);
  if (att <= 0) return {};
  return { red_zone_td_pct: String((sum(lines, (l) => l.redZoneTd ?? 0) / att) * 100) };
}

export function buildSeasonRows(
  allLines: readonly TeamGameLine[],
  teams: ReadonlyArray<{ abbr: string; name: string }>,
  throughWeek: number,
): { offense: TeamStats[]; defense: TeamStats[] } {
  const lines = allLines.filter((l) => l.week <= throughWeek);
  const byEventTeam = new Map(lines.map((l) => [`${l.eventId}|${l.team}`, l]));
  const offense: TeamStats[] = [];
  const defense: TeamStats[] = [];
  for (const { abbr, name } of teams) {
    const own = lines.filter((l) => l.team === abbr);
    if (!own.length) continue;
    const opp = own.flatMap((l) => byEventTeam.get(`${l.eventId}|${l.opponent}`) ?? []);
    const takeaways = sum(opp, (l) => l.turnovers);
    const giveaways = sum(own, (l) => l.turnovers);
    offense.push({
      ...baseRow(name, totals(own)),
      ...defined(sharedB3(own)),
      ...redZonePct(own),
      turnovers: String(giveaways),
      takeaways: String(takeaways),
      turnover_diff: String(takeaways - giveaways),
      penalties: String(sum(own, (l) => l.penalties)),
      plays_offense: String(sum(own, (l) => l.plays)),
      rush_att: String(sum(own, (l) => l.rushAtt)),
    });
    if (opp.length) defense.push({ ...baseRow(name, totals(opp)), ...defined(sharedB3(opp)), ...redZonePct(opp) });
  }
  return { offense, defense };
}

/** Compare's L4 rows as they stood after `throughWeek` (each team's last 4 games played by then). */
export function buildLast4RowsThrough(
  allLines: readonly TeamGameLine[],
  teams: ReadonlyArray<{ abbr: string; name: string }>,
  throughWeek: number,
): { offense: TeamStats[]; defense: TeamStats[] } {
  return buildLast4Rows(
    allLines.filter((l) => l.week <= throughWeek),
    teams,
  );
}
