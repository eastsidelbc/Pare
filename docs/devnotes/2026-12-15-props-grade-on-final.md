# Props grade when the game ends (not on the Tuesday flip) — 2026-12-15

Branch `fix/props-grade-on-final`. Plan: `docs/plans/2026-12-15-props-grade-on-final.md`
(decisions `DECISIONS.md`, status `HANDOFF.md` in its folder).

## Why

Props for the week being played stayed "—" (row chips + the week's Props record) until ESPN moved its
current week, around Tuesday — a Thursday game waited ~5 days. Root cause: `buildShared()` only loaded
Sleeper lines for `completedWeeks = 1 … week − 1`, so `gradeProp` returned null for the current week.
Sleeper already has the lines minutes after each final. Game leans already graded on the final score.

## What changed

- `lib/leans/liveWeek.ts` (new, pure): `settledGames` / `settledTeams` (post AND ≥ 3h30 past kickoff),
  `settledKey`, `buildLiveWeek` (settled teams with ≥ 1 played line, played lines only → `PlayerGame`),
  `pickLive` (cut to the asked players).
- `lib/leans/bundle.ts`: `loadLive()` runs beside the completed weeks; any error → `live` omitted + one
  `console.warn` (never fails the bundle).
  `getLeansBundle` ships `live` cut to the asked teams' players.
- `lib/myteam/sleeper/statLines.ts`: `getLeansFinalLines(season, week, settledKey)` — Leans-only
  `unstable_cache` (30 min) keyed by the settled game ids (D3: the shared in-progress copy can hold Q4 lines
  after the final). Not nested (the bundle cache is memory, `createKeyedCache`).
- `lib/leans/types.ts`: `LeansBundle.live?: LiveWeek` (optional — old cached copies parse).
- `lib/leans/grade.ts`: `gradeProp(e, side, statWeeks, live?)` — completed weeks first (unchanged), else
  the live week for a settled team (no line = DNP), else null. `board.ts` `buildBoard(..., live?)` passes it;
  `LeansScreen` + `PropScreen` pass `bundle?.live`. Out / IR filter unchanged (it already keeps graded
  non-DNP rows; an Out player with no line in a settled game is still dropped — tested).
- `lib/leans/client.ts` `useLeansBundle`: re-asks when you come back to the tab / app after
  `data.cacheTtlMs` (visibilitychange + bfcache `pageshow`), old bundle stays on screen. No polling (§9.8).
- `lib/leans/config.ts`: `data.liveGradeAfterKickoffMs = 3h30`.
- `WeekRecordCard`: props sub when nothing graded → "after each game ends". design-system §9.5 + DATA_SOURCES §7 updated.

## Decisions taken while building

- **D2 changed (Kobe, 2026-12-15): stateless "final AND 3h30 past kickoff"**, not the planned "first seen
  final ≥ 20 min" memory clock. The memory clock only ran when someone opened Leans and reset on every
  restart / deploy, so the first visitor after a quiet spell (or a deploy) still waited ~20–30 min. Kobe's
  rule: open the app → a final game's props are already graded. Tradeoff: OT / weather-delayed games
  (ending after 3h30) grade right at the final, when Sleeper may still be a few minutes behind the last
  plays; Tuesday re-grades. A normal game (~3h05) grades ~25 min after its final.
- **D4 (Kobe, 2026-12-15): no "provisional" label.** Tuesday re-grades silently; flips are rare.
- **Refresh on return:** the plan named `useRefreshOnReturn`, but that hook calls `router.refresh()`
  (server pages only). Leans fetches client-side, so `useLeansBundle` reuses its `isDataStale` + the same
  visibility / `pageshow` listeners (MyTeamProvider pattern). Same behavior, right mechanism.
- **Plan §4 check:** the client memo *does* expire (10 min); the gap was that the hook only fetched on mount.
- **No-lines guard counts played lines** (`playedGame`), not any row — Sleeper may send empty rows for
  rostered players before stats post; counting those would read every player as DNP.
- `useWeekGames` reads ScheduleProvider (refreshes stale weeks on foreground). Prop grading needs only the bundle.

## Lag after a final

Kickoff + 3h30 (≈ 25 min after a normal final) + ESPN week cache ≤ 5 min + bundle memory ≤ 10 min →
~25–40 min after a normal final, the same for every visitor. Reload, or come back to the tab after 10 min.

## Verified

- Unit: `liveWeek.test.ts` (final + 3h30 rule, past finals count at once, no-lines guard, played only, pickLive),
  `grade.test.ts` (live hit / miss / push / DNP, not settled / other week / no live → null, completed path
  unchanged), `board.test.ts` (live undefined = same counts, graded rows in `weekRecord`, Out + no line dropped),
  `bundle.test.ts` (graded on a fresh server's first request, < 3h30 / live game → none, live cut to asked players and kept out of `players[].games`, Sleeper error →
  bundle built without `live`), `leansResultsRender.test.ts` (new sub copy).
- `npm run verify` ✓ on the merge with latest `main` (typecheck, lint, unit, build, 151 browser tests).
- Shipped 2026-12-15 (release `a7972e4`); prod `/api/leans/data?teams=PIT,JAX` → week 14 `live`, 30 teams.
- Dev on real ESPN / Sleeper (2026-12-15, ESPN still on week 14, all final): first request
  `/api/leans/data?teams=PIT,JAX` → `live.week` 14, 30 teams, 21 PIT/JAX player lines.
- **No live-data e2e:** fixtures can't simulate a just-ended game. Check on prod on a game day:
  `curl.exe -s "https://pare.gg/api/leans/data?teams=<AWAY>,<HOME>"` → `live.teams` lists them ~25–40 min after the final.

## Risks

- Early grade uses first-posted stats; Tuesday re-grades on corrected ones — a prop on the line can flip. Rare.
- Sleeper behind the last plays when a game qualifies (mostly OT / delayed games, graded right at the final) → slightly short lines graded (the guard only catches "none posted"). Tuesday re-grades.
- `player.team` = current team (trade after kickoff → wrong team for that week). Negligible.
- Load: one Sleeper week fetch per newly settled game (~15/week) + one per 30 min. No new dependency or cost.
