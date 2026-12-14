/**
 * Prop price log (Round 04 A5) — pure. Turns one snapshot of a game's book lines into JSONL rows
 * for `.cache/leans-price-log/<season>/w<week>.jsonl` (scripts/leans-price-log.ts):
 *
 *   - one row per player × stat (the main line, both sides' prices where the book has them;
 *     one-way 31 / 32 / 33 = the "yes" price only),
 *   - the opening line always, the current pregame line only BEFORE kickoff (in-game moves are
 *     never logged: `current` is null once `startedAt` ≤ the snapshot time),
 *   - idempotent: a row is written only when its open / current differ from the last row logged
 *     for the same game · player · stat, so re-running a snapshot adds nothing.
 *
 * Later tests (prompt 05) read the file to measure line moves and the book's own %.
 */

import type { BookLine, PropOffer } from './propLines';
import type { PropStat } from './types';

export interface PriceLogRow {
  season: number;
  week: number;
  eventId: string;
  away: string;
  home: string;
  /** Kickoff, ISO. */
  kickoff: string;
  /** When the snapshot was taken, ISO. */
  at: string;
  /** ESPN athlete id (raw; map to Sleeper later). */
  espnId: string;
  stat: PropStat;
  open: PropOffer | null;
  /** null after kickoff (never read in-game). */
  current: PropOffer | null;
  /** The book's own last-update stamp for the line. */
  updatedAt: string | null;
}

export interface PriceLogGame {
  season: number;
  week: number;
  eventId: string;
  away: string;
  home: string;
  kickoff: Date;
}

export const priceLogKey = (r: Pick<PriceLogRow, 'eventId' | 'espnId' | 'stat'>) => `${r.eventId}|${r.espnId}|${r.stat}`;
const sig = (r: Pick<PriceLogRow, 'open' | 'current'>) => JSON.stringify([r.open, r.current]);

/** The last row per key from an existing log (rows in file order). Bad lines are skipped. */
export function lastRows(jsonl: string): Map<string, PriceLogRow> {
  const out = new Map<string, PriceLogRow>();
  for (const line of jsonl.split('\n')) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line) as PriceLogRow;
      if (r && typeof r.eventId === 'string' && typeof r.espnId === 'string' && typeof r.stat === 'string') out.set(priceLogKey(r), r);
    } catch {
      // a torn line from an interrupted run — ignore it
    }
  }
  return out;
}

/**
 * The rows to append for one game's snapshot. `last` = `lastRows` of the file so far (updated in
 * place, so several games in one run stay consistent). `started` defaults to "kickoff time has
 * passed"; the script also passes true when the scoreboard says the game is no longer pregame.
 */
export function snapshotRows(
  game: PriceLogGame,
  lines: readonly BookLine[],
  at: Date,
  last: Map<string, PriceLogRow>,
  started: boolean = at.getTime() >= game.kickoff.getTime(),
): PriceLogRow[] {
  const out: PriceLogRow[] = [];
  for (const l of lines) {
    const row: PriceLogRow = {
      season: game.season,
      week: game.week,
      eventId: game.eventId,
      away: game.away,
      home: game.home,
      kickoff: game.kickoff.toISOString(),
      at: at.toISOString(),
      espnId: l.espnId,
      stat: l.stat,
      open: l.open,
      current: started ? null : l.current,
      updatedAt: l.updatedAt,
    };
    const key = priceLogKey(row);
    const prev = last.get(key);
    // After kickoff only a changed opener is news; `current: null` vs a logged pregame current is not.
    const changed = !prev || (started ? JSON.stringify(prev.open) !== JSON.stringify(row.open) : sig(prev) !== sig(row));
    if (!changed) continue;
    out.push(row);
    last.set(key, row);
  }
  return out;
}
