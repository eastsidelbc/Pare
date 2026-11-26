# 2026-11-26: A broken live feed can't hide anymore (audit Phase 2)

Branch `fix/live-failure-visible`, stacked on `fix/live-double-gzip` (Phase 1; merge that first). Plan:
[docs/plans/2026-11-26-live-audit.md](../plans/2026-11-26-live-audit.md) §4 Phase 2. Kobe picked the error row's
look in-session: "Box score unavailable · Retry".

## Why

The double gzip (Phase 1, [2026-11-26-live-double-gzip.md](2026-11-26-live-double-gzip.md)) broke every live poll and
every box score for about a week, and nothing on screen said so:

- `useLiveScores` swallowed every error, so live cards froze at whatever the page loaded with.
- `mergeGame` in `lib/scheduleRefresh.ts` always kept the on-screen copy of an in-progress game ("the live poll is
  fresher"). The week refresh couldn't rescue it, and the score only moved once the game went `post`.
- `PostGameBox` returned `null` on error, so the box score and Game details just weren't there.

Goal: a future backend break degrades to "a few minutes behind, and you can see that" instead of "frozen, silent".

## What changed

- `lib/liveHealth.ts` (new, pure):
  - `recordLivePoll` counts consecutive failed polls. `LIVE_UNHEALTHY_AFTER` = 3 (≈15s at the 5s poll) → unhealthy;
    the next success → healthy again.
  - `wentDown` makes the warning fire once per outage.
  - `startLiveFallback(refresh)` runs a refresh now, then every `LIVE_FALLBACK_REFRESH_MS` = 60s, skipping hidden ticks.
- `lib/hooks/useLiveScores.ts`: counts every failed tick (HTTP error, bad JSON, 8s timeout). It doesn't count ticks
  cancelled on unmount. Logs one `console.warn` when the poll goes down. Now **returns `{ liveHealthy }`** (was
  `void`; the only caller is ScheduleProvider). When not polling, it resets to healthy.
- `lib/scheduleRefresh.ts`: `mergeRefreshedWeek(current, fresh, { trustLivePoll })` (default `true` = old behavior).
  With `false`, an in-progress game takes the fresh copy if it's **not older**: the score total isn't lower, and the
  game clock (`gameElapsedSeconds` reads ESPN's "8:00 - 2nd" / "End of 3rd" / "Halftime" / "12:34 - OT") isn't
  earlier. The `/api/schedule` copy can be up to 5 min old (server fetch cache), so the guard stops it from rolling
  back a newer screen. `sameGame` now also compares `situation`, so a newer down & distance re-renders.
- `components/schedule/ScheduleProvider.tsx`:
  - New `refreshWeek(w)`, the single-week re-fetch that used to be inlined in `refreshStaleWeeks`. `refreshStaleWeeks`
    now loops it with the same 5-min staleness rule, unchanged.
  - The merge passes `trustLivePoll: liveHealthyRef.current`.
  - While `!liveHealthy`, `startLiveFallback(() => refreshWeek(currentNflWeek))`.
  - `differsLive` now compares `situation.redZone` (audit H7 gap).
- `lib/hooks/useGameSummary.ts`: adds `retry()` to the result (re-runs the fetch). Only successes are cached, so
  reopening a card also retries.
- `components/schedule/PostGameBox.tsx`: on error, `UnavailableRow`. The line is 11px `--subtext`, "Box score
  unavailable · Retry". Retry is a gold text button with `minHeight: 44` (touch target). Tokens only.
- CLAUDE.md freshness row updated (poll down → 60s week refresh, ≤~5 min). Audit plan has status lines for Phases 1
  and 2.

## Verification

- vitest `lib/__tests__/liveHealth.test.ts` (10, fake timers):
  - Counter and threshold; one warning per outage.
  - Fallback cadence (now, +60s, stop) and hidden-tick skipping.
  - **Fixture replay, CHI@DET with the poll dead:** 3 failed polls → fallback starts → the server copy goes Final →
    the card shows Final 39–35 within one 60s refresh.
  - A live clock and down & distance move while the poll is down.
  - A healthy poll still leaves in/in alone.
- vitest `lib/__tests__/scheduleRefresh.test.ts` (+19):
  - in/in honors `trustLivePoll` both ways.
  - Never steps back (older clock, lower score).
  - Unknown clock text → the score decides.
  - A down & distance change alone counts.
  - `gameElapsedSeconds` on 8 formats + 5 nulls.
- e2e `e2e/home.spec.ts` "Home — finished game box score" (mocked `/api/live/summary` from
  `e2e/fixtures/live-summary-final.json`, a real GB@LAR final; opens a Final card from the pre-loaded week N−1):
  - 200 → the headline and a working "Game details" fold.
  - 500 → "Box score unavailable" plus Retry. Retry is ≥ 44px tall, and no Game details shows.
  - Retry with 200 → headline and Game details appear, and the error row is gone.
- `npm run verify` → **VERIFY PASSED**:
  - typecheck ✓, lint ✓, unit tests ✓ (674/674, was 645; +29).
  - Production build (`.next-verify`) ✓.
  - Playwright on :3100 ✓: 113 passed / 47 skipped (iPad skips the server-only checks). The 2 new Home tests pass on
    iPhone 393 and iPad 834.
  - Port freed, folder deleted.

## Open risks

- The fallback only covers the **current NFL week** (the only week the live poll covers too), and only while it's
  loaded in the window.
- While the poll is down, a live game can be up to ~5 min behind: `/api/schedule`'s server fetch cache
  (`LIVE_REVALIDATE_SECONDS`) bounds it, not the 60s client refresh.
- The outage is visible to developers (console) and on finished games (the error row), but a live card has no
  "updates paused" badge. That was a deliberate scope cut: it's a UI change Kobe didn't ask for.
- Audit Phase 3 (game-day live smoke script) is not built.
