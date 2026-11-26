/**
 * liveHealth — is the schedule's 5s live poll actually landing? (pure, client-safe)
 *
 * Why: from 2026-11-18 to 11-26 every poll failed (double gzip, see
 * docs/devnotes/2026-11-26-live-double-gzip.md) and nobody could tell — the hook
 * swallowed every error, so live cards froze at page load. Now:
 *   • `recordLivePoll` counts consecutive failures; LIVE_UNHEALTHY_AFTER in a row
 *     → unhealthy, the next success → healthy again.
 *   • While unhealthy, Home re-fetches the current week every
 *     LIVE_FALLBACK_REFRESH_MS through /api/schedule (`startLiveFallback`), and the
 *     merge stops trusting the dead poll for games in progress
 *     (`mergeRefreshedWeek(..., { trustLivePoll: false })`, lib/scheduleRefresh.ts).
 * Pure + timer-injectable so it is unit-testable without React.
 */

/** Failed polls in a row before the live feed counts as down (3 × 5s ≈ 15s). */
export const LIVE_UNHEALTHY_AFTER = 3;
/** While the live feed is down, re-fetch the current week this often. */
export const LIVE_FALLBACK_REFRESH_MS = 60_000;

export interface LiveHealth {
  /** Consecutive failed polls (0 after any success). */
  failures: number;
  healthy: boolean;
}

export const LIVE_HEALTHY: LiveHealth = { failures: 0, healthy: true };

/** Next health after one poll. Same object back when nothing changed (no needless re-render). */
export function recordLivePoll(prev: LiveHealth, ok: boolean): LiveHealth {
  if (ok) return prev.failures === 0 ? prev : LIVE_HEALTHY;
  const failures = prev.failures + 1;
  return { failures, healthy: failures < LIVE_UNHEALTHY_AFTER };
}

/** True exactly when this poll flipped healthy → unhealthy (log once per outage, not every 5s). */
export function wentDown(prev: LiveHealth, next: LiveHealth): boolean {
  return prev.healthy && !next.healthy;
}

interface FallbackOptions {
  intervalMs?: number;
  /** Skip a tick while this returns true (hidden tab). */
  hidden?: () => boolean;
}

/**
 * Call `refresh` now, then every `intervalMs` (skipping hidden ticks) until the
 * returned stop function runs. The caller starts it when the poll goes unhealthy
 * and stops it when the poll recovers or polling ends.
 */
export function startLiveFallback(
  refresh: () => void,
  { intervalMs = LIVE_FALLBACK_REFRESH_MS, hidden = () => false }: FallbackOptions = {},
): () => void {
  if (!hidden()) refresh();
  const id = setInterval(() => {
    if (!hidden()) refresh();
  }, intervalMs);
  return () => clearInterval(id);
}
