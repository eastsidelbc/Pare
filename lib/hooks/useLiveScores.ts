/**
 * useLiveScores — live score/clock/state for the schedule.
 *
 * SOURCE:
 *   Polls our own `/api/live/scoreboard?week=N` (the browser never calls ESPN).
 *   The server fetches ESPN at most once per TTL for everyone (single-flight
 *   memory cache, one shared copy per 10s while live — lib/espnLive.ts) and
 *   returns the whole week's games already mapped; this hook only revives
 *   `kickoff` to a Date. If ESPN fails, the server answers with its last good
 *   copy (`stale: true`).
 *
 * POLICY:
 *   • Poll while at least one loaded game is live, OR is about to kick off /
 *     should have kicked off but ESPN still says "pre" (see lib/liveWindow.ts).
 *     That way a page opened BEFORE kickoff goes live on its own — no reload.
 *   • Re-check that window every 60s (cheap, no network) so polling switches
 *     on by itself as kickoff approaches, and off once every game is final.
 *   • Interval = LIVE_POLL_MS (5s). With the server's 10s copy, a score on
 *     screen is at most 15 seconds behind ESPN (~7.5s on average). ESPN's own
 *     feed is cached for 1s, so the waits that matter are ours.
 *   • Requests never overlap: a tick while one is still in flight is skipped
 *     (the 5s poll is shorter than the 8s timeout), so an older answer can
 *     never land after a newer one.
 *   • Skip ticks while the tab is hidden; fire one immediately on refocus.
 *   • 8s timeout; a failed poll keeps last-known data on screen, but it is
 *     COUNTED (lib/liveHealth.ts): LIVE_UNHEALTHY_AFTER failures in a row →
 *     `liveHealthy: false` + one console.warn; the next success → true. The
 *     caller then falls back to re-fetching the week (ScheduleProvider). Until
 *     2026-11-26 failures were silently swallowed, which hid a week-long outage.
 *
 * The merge (by matchup id, change-detected) lives in ScheduleProvider's
 * `patchLiveMatchups`; this hook just fetches, revives, and hands it the games.
 * A stale answer is still patched: it is never older than what this client last
 * got from us, and the merge ignores unchanged games.
 */

'use client';

import { useEffect, useRef, useState } from 'react';
import { LIVE_HEALTHY, recordLivePoll, wentDown, type LiveHealth } from '@/lib/liveHealth';
import { reviveMatchups, type LiveScoreboardResponse } from '@/lib/liveClient';
import { LIVE_POLL_MS, shouldPollLive } from '@/lib/liveWindow';
import type { Matchup } from '@/lib/schedule';

/** How often to re-evaluate the kickoff window (local check, no network). */
const WINDOW_CHECK_MS = 60_000;
const FETCH_TIMEOUT_MS = 8_000;

/**
 * @param pollWeek  The week to poll (the current NFL week — where live games are).
 * @param matchups  Currently loaded matchups; used only to gate polling.
 * @param patch     Merges the freshly-polled games into app state (by id).
 * @returns `liveHealthy` — false while the poll keeps failing (always true when not polling).
 */
export function useLiveScores(
  pollWeek: number,
  matchups: Matchup[],
  patch: (live: Matchup[]) => void,
): { liveHealthy: boolean } {
  // `shouldPoll` is state (not derived per render) because it also depends on
  // the CLOCK: a "pre" game enters the window as kickoff approaches with no
  // data change at all. setState with an unchanged boolean is a no-op, so the
  // 60s re-check doesn't re-render the screen unless the answer flips.
  const [shouldPoll, setShouldPoll] = useState(() => shouldPollLive(matchups, Date.now()));

  // Re-evaluate immediately whenever the loaded games change (e.g. a poll
  // flips the last game to "post" → stop), then every 60s for the clock.
  useEffect(() => {
    const check = () => setShouldPoll(shouldPollLive(matchups, Date.now()));
    check();
    const id = setInterval(check, WINDOW_CHECK_MS);
    return () => clearInterval(id);
  }, [matchups]);

  // Keep `patch` in a ref so the effect only restarts on week / poll flips.
  const patchRef = useRef(patch);
  patchRef.current = patch;

  // Consecutive-failure count in a ref (every tick), the boolean in state (re-renders only on a flip).
  const healthRef = useRef<LiveHealth>(LIVE_HEALTHY);
  const [liveHealthy, setLiveHealthy] = useState(true);

  useEffect(() => {
    if (!shouldPoll) {
      healthRef.current = LIVE_HEALTHY;
      setLiveHealthy(true);
      return;
    }

    let cancelled = false;
    let inFlight = false;

    const record = (ok: boolean) => {
      if (cancelled) return;
      const next = recordLivePoll(healthRef.current, ok);
      if (wentDown(healthRef.current, next)) {
        console.warn(`[live] /api/live/scoreboard failed ${next.failures}× in a row — falling back to the week refresh`);
      }
      healthRef.current = next;
      setLiveHealthy(next.healthy);
    };

    const tick = async () => {
      if (inFlight) return; // 5s poll vs 8s timeout: never stack requests
      if (typeof document !== 'undefined' && document.hidden) return;
      inFlight = true;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const url = `/api/live/scoreboard?week=${pollWeek}`;
        const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = (await res.json()) as LiveScoreboardResponse;
        if (cancelled) return;
        patchRef.current(reviveMatchups(body.matchups));
        record(true);
      } catch {
        // Keep last-known data on screen; count it (≥3 in a row → caller falls back).
        record(false);
      } finally {
        clearTimeout(timer);
        inFlight = false;
      }
    };

    void tick();
    const id = setInterval(tick, LIVE_POLL_MS);

    const onVisible = () => {
      if (typeof document !== 'undefined' && !document.hidden) void tick();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [pollWeek, shouldPoll]);

  return { liveHealthy };
}
