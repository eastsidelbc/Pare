/**
 * Auto props (Wave B2) — pure. Turns the book's lines for a game into the prop shape the
 * engine and views already use (`SavedProp`), for the bundle's prop-eligible players.
 * The side shown follows the lean (an UNDER lean reads "u85.5 · Under in 3 of last 4");
 * with no lean it reads as the over.
 */

import type { Matchup } from '@/lib/schedule';
import { evaluateProp, type EvaluatedProp } from './evaluate';
import { leanModeOf } from './propChecks/mode';
import { lineFor, MARKET_ONLY_STATS, propIdOf, statFitsPosition, type GamePropLine } from './propLines';
import type { LeansBundle, SavedProp } from './types';

/** Lines → props for one game. Players outside the bundle (backups, traded away) are left out. */
export function buildGameProps(matchup: Matchup, lines: readonly GamePropLine[] | undefined, bundle: Pick<LeansBundle, 'players'> | null): SavedProp[] {
  if (!lines || !bundle) return [];
  const started = matchup.state !== 'pre';
  const out: SavedProp[] = [];
  for (const l of lines) {
    const player = bundle.players.find((p) => p.id === l.playerId);
    if (!player) continue;
    // Round 04: 2+ / 3+ TDs only feed the anytime-TD Market card; carries are RBs only, passing QBs only.
    if (MARKET_ONLY_STATS.has(l.stat) || !statFitsPosition(l.stat, player.position)) continue;
    // His team THAT week when he played it (traded since → still in his old team's game), else today's.
    const team = player.games.find((g) => g.week === matchup.week)?.team ?? player.team;
    const home = team === matchup.home.abbr;
    if (!home && team !== matchup.away.abbr) continue;
    const offer = lineFor(l, started);
    if (!offer) continue;
    out.push({
      id: propIdOf(matchup.id, player.id, l.stat),
      gameId: matchup.id,
      week: matchup.week,
      playerId: player.id,
      playerName: player.name,
      position: player.position,
      team,
      opp: home ? matchup.away.abbr : matchup.home.abbr,
      home,
      stat: l.stat,
      side: 'over',
      line: offer.target,
      createdAt: l.updatedAt ?? '',
    });
  }
  return out;
}

/**
 * "Data only" markets (Round 04: TDs, RB rush attempts, QB passing) never show a lean: the v1
 * result is kept for its hit history, its verdict reads 'none'. The lean math itself is unchanged.
 */
export function dataOnly(e: EvaluatedProp): EvaluatedProp {
  if (!e.lean || e.lean.verdict === 'not-enough' || e.lean.verdict === 'none') return e;
  return { ...e, lean: { ...e.lean, verdict: 'none', summary: 'Data only: Pare shows the numbers here, never a lean.', short: 'Data only' } };
}

/** Evaluate, then flip the shown side to UNDER when that's the lean ("Data only" markets stay as the over). */
export function evaluateAutoProp(prop: SavedProp, bundle: LeansBundle | null): EvaluatedProp {
  const e = evaluateProp(prop, bundle);
  if (leanModeOf(prop.stat, prop.position) === 'data') return dataOnly(e);
  return e.lean?.verdict === 'under' ? evaluateProp({ ...prop, side: 'under' }, bundle) : e;
}

const RANK: Readonly<Record<string, number>> = { over: 0, under: 0, none: 1, 'not-enough': 2 };

/** Leans first, then no lean, then not enough games; by name within each. */
export function sortProps(list: readonly EvaluatedProp[]): EvaluatedProp[] {
  return [...list].sort(
    (a, b) => (RANK[a.lean?.verdict ?? 'not-enough'] ?? 2) - (RANK[b.lean?.verdict ?? 'not-enough'] ?? 2) || a.prop.playerName.localeCompare(b.prop.playerName) || a.prop.stat.localeCompare(b.prop.stat),
  );
}

export const isLean = (e: EvaluatedProp) => e.lean?.verdict === 'over' || e.lean?.verdict === 'under';
