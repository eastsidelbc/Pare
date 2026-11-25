/**
 * ESPN Core `/events/{id}/competitions/{id}/odds` — which book to read (pure, client-safe).
 * Shared by Home's closing-line fallback (lib/schedule.ts) and Leans market facts
 * (lib/leans/market.ts). Traps (docs/data-catalog.md "Traps"): the books listed change per
 * game; an "… Live Odds" book carries IN-GAME prices (a final shows the end-of-game line);
 * on old finals the first book can carry only a total.
 */

import { parseAmericanOdds, parseSpreadDetails } from './espnScoreboard';
import type { MatchupOdds } from './schedule';

interface EspnPrice {
  american?: string;
}
export interface EspnTeamOdds {
  moneyLine?: number;
  open?: { pointSpread?: EspnPrice; moneyLine?: EspnPrice };
  current?: { pointSpread?: EspnPrice; moneyLine?: EspnPrice };
}
export interface EspnCoreOddsItem {
  provider?: { name?: string };
  details?: string;
  overUnder?: number;
  homeTeamOdds?: EspnTeamOdds;
  awayTeamOdds?: EspnTeamOdds;
  open?: { total?: EspnPrice };
  current?: { total?: EspnPrice };
}
export interface EspnCoreOdds {
  items?: EspnCoreOddsItem[];
}

/** In-game books carry live prices — never a pregame line. */
export const isLiveBook = (o: EspnCoreOddsItem) => /live/i.test(o.provider?.name ?? '');

/** The first pregame book with a spread (`details`); else the first with only a total; else null. */
export function pregameBook(odds: EspnCoreOdds | null | undefined): EspnCoreOddsItem | null {
  const pregame = (odds?.items ?? []).filter((o) => !isLiveBook(o));
  return pregame.find((o) => o.details) ?? pregame.find((o) => typeof o.overUnder === 'number') ?? null;
}

/** One side's moneyline from a Core book: current price, else the plain number, else the opener. */
export function teamMoneyline(t: EspnTeamOdds | undefined): number | null {
  const n = t?.moneyLine;
  return parseAmericanOdds(t?.current?.moneyLine?.american) ?? (typeof n === 'number' && Number.isFinite(n) && n !== 0 ? n : null) ?? parseAmericanOdds(t?.open?.moneyLine?.american);
}

/**
 * A Core book → the same odds shape the scoreboard gives (spread text, total, parsed spread line,
 * moneyline), so a final's closing line works in Leans too. null when the book has no spread.
 */
export function coreBookOdds(book: EspnCoreOddsItem | null | undefined): MatchupOdds | null {
  if (!book?.details) return null;
  const away = teamMoneyline(book.awayTeamOdds);
  const home = teamMoneyline(book.homeTeamOdds);
  return {
    spread: book.details,
    overUnder: book.overUnder ?? null,
    spreadLine: parseSpreadDetails(book.details),
    moneyline: away == null && home == null ? null : { away, home },
  };
}
