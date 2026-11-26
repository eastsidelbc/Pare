/**
 * scheduleRefresh — merge a quietly re-fetched schedule week into the one
 * already on screen.
 *
 * WHY: ScheduleProvider loads each week once. A week loaded before ESPN posts
 * its betting lines would stay blank for the whole session (on the installed
 * iPhone app that can be days). The provider now re-fetches stale weeks when
 * the app returns to the foreground / the week scrolls into view, and this
 * pure function decides what the fresh copy is allowed to change.
 *
 * RULES (per game, matched by id):
 *  • Never erase a known line — `fresh.odds ?? old.odds` (same rule as the
 *    live poll merge in ScheduleProvider.patchLiveMatchups).
 *  • Never step a game backwards. /api/schedule can be up to ~5 min behind
 *    ESPN (server fetch cache), while the 5s live poll may already have moved
 *    a game to `in`/`post`. A fresh copy that is behind keeps the on-screen game.
 *  • Games in progress belong to the live poll (fresher than this fetch) —
 *    only a missing line is filled in. EXCEPT when the poll is down
 *    (`trustLivePoll: false`, lib/liveHealth.ts): then this fetch is the only
 *    source, and an in-progress game takes the fresh copy as long as it isn't
 *    older than the screen (score total and game clock never go backwards).
 *  • An empty fresh list is treated as a failed fetch (the API returns `[]` on
 *    ESPN errors) → keep what is on screen.
 *
 * Pure (no React) so it's unit-testable.
 */

import type { GameState, Matchup } from '@/lib/schedule';

const STATE_RANK: Record<GameState, number> = { pre: 0, in: 1, post: 2 };

/** True when two versions of the same game would render identically. */
function sameGame(a: Matchup, b: Matchup): boolean {
  return (
    a.id === b.id &&
    a.state === b.state &&
    a.completed === b.completed &&
    a.statusDetail === b.statusDetail &&
    a.awayScore === b.awayScore &&
    a.homeScore === b.homeScore &&
    a.winner === b.winner &&
    a.awayRecord === b.awayRecord &&
    a.homeRecord === b.homeRecord &&
    a.network === b.network &&
    a.espnEventId === b.espnEventId &&
    a.kickoff.getTime() === b.kickoff.getTime() &&
    (a.odds?.spread ?? null) === (b.odds?.spread ?? null) &&
    (a.odds?.overUnder ?? null) === (b.odds?.overUnder ?? null) &&
    (a.situation?.down ?? null) === (b.situation?.down ?? null) &&
    (a.situation?.possession ?? null) === (b.situation?.possession ?? null) &&
    (a.situation?.spot ?? null) === (b.situation?.spot ?? null) &&
    (a.situation?.redZone ?? null) === (b.situation?.redZone ?? null)
  );
}

const PERIOD: Record<string, number> = { '1st': 1, '2nd': 2, '3rd': 3, '4th': 4, OT: 5 };
const PERIOD_S = 15 * 60;

/**
 * Game-clock seconds elapsed from ESPN's short status ("8:00 - 2nd", "End of 3rd",
 * "Halftime", "12:34 - OT"); null when it can't tell (then only the score decides).
 */
export function gameElapsedSeconds(statusDetail: string): number | null {
  const clock = /^(\d{1,2}):(\d{2}) - (1st|2nd|3rd|4th|OT)\b/.exec(statusDetail);
  if (clock) return PERIOD[clock[3]] * PERIOD_S - (Number(clock[1]) * 60 + Number(clock[2]));
  const end = /^End of (1st|2nd|3rd|4th|OT)\b/.exec(statusDetail);
  if (end) return PERIOD[end[1]] * PERIOD_S;
  if (/^Halftime\b/.test(statusDetail)) return 2 * PERIOD_S;
  return null;
}

/** Both copies `in`: is `fresh` at least as far along as `old`? */
function notOlder(old: Matchup, fresh: Matchup): boolean {
  if ((fresh.awayScore ?? 0) + (fresh.homeScore ?? 0) < (old.awayScore ?? 0) + (old.homeScore ?? 0)) return false;
  const o = gameElapsedSeconds(old.statusDetail);
  const f = gameElapsedSeconds(fresh.statusDetail);
  return o === null || f === null || f >= o;
}

export interface MergeOptions {
  /**
   * The 5s live poll is landing (default). False while it's down
   * (lib/liveHealth.ts): in-progress games then take a not-older fresh copy.
   */
  trustLivePoll?: boolean;
}

function mergeGame(old: Matchup, fresh: Matchup, trustLivePoll: boolean): Matchup {
  const odds = fresh.odds ?? old.odds;
  const bothLive = old.state === 'in' && fresh.state === 'in';
  const behindLivePoll =
    STATE_RANK[fresh.state] < STATE_RANK[old.state] || (bothLive && (trustLivePoll || !notOlder(old, fresh)));
  const merged = behindLivePoll ? { ...old, odds } : { ...fresh, odds };
  // Keep the old object when nothing visible changed (no needless re-render).
  return sameGame(old, merged) ? old : merged;
}

/**
 * Merge a re-fetched week into the current one.
 * @returns the merged list, or `null` when nothing changed (keep the old entry).
 */
export function mergeRefreshedWeek(
  current: Matchup[],
  fresh: Matchup[],
  { trustLivePoll = true }: MergeOptions = {},
): Matchup[] | null {
  if (fresh.length === 0) return null;

  const byId = new Map(current.map((m) => [m.id, m]));
  const merged = fresh.map((f) => {
    const old = byId.get(f.id);
    return old ? mergeGame(old, f, trustLivePoll) : f;
  });

  const changed =
    merged.length !== current.length || merged.some((m, i) => m !== current[i]);
  return changed ? merged : null;
}
