# Plan — grade props when the game ends (not on the Tuesday flip)

Date: 2026-12-15 · Status: **built 2026-12-15 (D4 = no label), awaiting UI check + ship** · Folder: `docs/plans/2026-12-15-props-grade-on-final/`
(`PROMPT.md` = resume prompt, `DECISIONS.md` = decision log, `HANDOFF.md` = status).
Follows up "Later → Sunday-night grading" in `docs/plans/2026-12-03-leans-results.md`.

## Problem (audit, 2026-12-15)

- **Before:** a game ends, but the Props record and row chips stay "—" until ESPN moves its current
  week (around Tuesday). A Thursday game waits about 5 days. Game leans (spread, total, ML) already
  grade on the final score.
- **Root cause:** `lib/leans/bundle.ts:60` → `completedWeeks = 1 … week − 1` (`week` = ESPN's current
  week). The week being played never gets its player stats loaded, so `gradeProp`
  (`lib/leans/grade.ts:53`) returns `null` (`!statWeeks.includes(prop.week)`).
- **Evidence (2026-12-15, Tue):** ESPN scoreboard still says week 14 and all 15 games are `post`
  (MNF PIT @ JAX ended). Sleeper `stats/nfl/2026/14` already has lines for 30 teams (433 WR/RB lines).
  The data is there; only our gate holds it back.

## Goal

- **After:** a prop shows Hit / Miss / Push / DNP within about 30–40 min of its game going final.
  The week's Props record fills in game by game (Thu → Sun → Mon).
- Tuesday's flip re-grades the week on the 24h-cached completed lines (Sleeper stat corrections).
  Rarely, a borderline prop changes result.
- Not changed: leans themselves, ranks / FPA / hit rates / role tables, the backtest season record
  (`lib/leans/record.ts`), game-lean grading.

## Design

### 1. Server — `lib/leans/bundle.ts` (+ small helper file)

- In `buildShared()`, also load the **current week's** Sleeper lines with
  `getWeekLines(season, week, false)` (in-progress cache, the same feed the Home box score uses —
  `lib/espnLive.ts:149`).
- Load the week's matchups (`getMatchupsForWeek(week)` from `lib/schedule.ts`, fetch-cached 5 min)
  to see which games are final.
- **Settled games only** (D2): a game counts once its state is `post` **and** it was first seen
  final ≥ `LEAN_CONFIG.data.liveSettleMs` (20 min) ago. Server memory map
  `gameId → firstSeenFinalAt`. A restart only delays (re-seen = wait 20 min again). Put the pure part
  in a testable function, e.g. `settledTeams(matchups, firstSeen, now, settleMs): Set<string>`.
- **Stale-cache guard** (D3): the in-progress Sleeper cache is 30 min, so lines fetched during Q4
  could still be served after the final. For Leans grading, fetch the current-week lines through a
  cache key that includes the sorted settled game ids, so each newly settled game forces a fresh
  fetch. Simplest: a Leans-only `unstable_cache(fetchWeekLines, ['leans-final-lines-v1'])`, called as
  `(season, week, settledKey)`, revalidate 30 min, in `lib/myteam/sleeper/statLines.ts` next to
  the existing ones. **Never nested** in another `unstable_cache` (`bundle.ts` uses
  `createKeyedCache`, memory, so that's fine).
- **No-lines guard:** a settled team with zero Sleeper lines (Sleeper lagging) is left out → its props
  wait instead of every player reading DNP.
- Keep these lines **out of** `teamLog`, `defenseLog`, `fpa`, `players[].games`, `tables`. They feed
  grading only (no partial week in ranks, no look-ahead).
- New bundle field (D1), shipped per request filtered to the asked teams' players:
  ```ts
  /** The current week's graded-early results (games final ≥ 20 min). Optional: old cached copies parse. */
  live?: {
    week: number;
    /** Teams whose game is settled AND Sleeper has lines for them. */
    teams: string[];
    /** Played lines only (same `playedGame` + `toPlayerGame` as players.ts), asked teams' players. */
    games: Record<string /* playerId */, PlayerGame>;
  };
  ```
- Sleeper trouble on this step must **never** fail the bundle: catch → omit `live` (props wait for
  Tuesday like today). Only the completed weeks still fail hard (existing rule).

### 2. Grading — `lib/leans/grade.ts`

- `gradeProp(e, side, statWeeks, live?)`:
  - `prop.week` in `statWeeks` → exactly as today.
  - else if `live && prop.week === live.week && live.teams.includes(player.team)` →
    `live.games[player.id]` ? grade on it : `{ kind: 'dnp', actual: null }`.
  - else `null` (not graded yet).
- Update the doc comments ("flips around Tuesday" → new rule).

### 3. Call sites

- `lib/leans/board.ts:79–80` `buildBoard(..., statWeeks, live?)` → pass through.
- `components/leans/LeansScreen.tsx:84` → `bundle?.live`.
- `components/leans/PropScreen.tsx:69` → `bundle?.live`.
- Board's Out / IR filter (`board.ts:82`) already keeps graded non-DNP rows. Check it still reads right.

### 4. Client refresh

- `useLeansBundle` (`lib/leans/client.ts:128`) fetches once per teams key, and `fetchLeansBundle`
  memoizes (`bundles(...)`). **Check the memo's TTL.** If it never expires, an open tab never sees
  new grades.
- Add a refresh on return after 10 min with the existing `lib/hooks/useRefreshOnReturn.ts` (the same
  pattern Standings / Leaders use). No polling on a resting screen (design-system §9.8).
- Check whether `useWeekGames` matchups get live state updates on /leans. If not, game state on the
  page only matters for game leans (already graded server-side via scores). Prop grading needs only
  the bundle.

### 5. Copy — `components/leans/WeekRecordCard.tsx`

- Props box sub when nothing is graded yet: "after the week's stats are in" → e.g. "after each game
  ends" (check `lib/__tests__/leansCopy.test.ts` rules).
- Update the file header comment (it says props wait ~Tuesday).
- "Provisional" label (D4): **open — Kobe decides at build start.** If yes, that's a small UI change
  → one quick mockup round per the UI rule.

### 6. Config

- `LEAN_CONFIG.data.liveSettleMs = 20 * 60 * 1000` in `lib/leans/config.ts` (every threshold
  lives there).

## Lag after a final (expected)

Settle 20 min + bundle memory cache ≤ 10 min (`cacheTtlMs`) + Sleeper posting (minutes) ≈ **30–35 min**,
worst ~40. Reload, or return to the tab after 10 min, to see it.

## Risks

- **Stat corrections:** early grade uses first-posted stats; Tuesday re-grades on corrected ones. A prop
  sitting on the line can flip (79.5 line, 80 → 79). Rare.
- **Sleeper lag > 20 min after a final** → partial lines graded. Mitigated by settle window + no-lines
  guard, not eliminated. Tuesday fixes it.
- **Team changed mid-week** (trade/cut after kickoff): uses `player.team`. Negligible for one week.
- **Extra load:** one Sleeper week fetch per newly settled game (~15/week) + one per 30 min. Small. No
  new dependency, no cost.
- **Licensing:** same Sleeper data, same server-only path — no change.

## Tests + verification

- Unit (`lib/leans/__tests__/`):
  - `gradeProp`: completed-week path unchanged · live hit / miss / push · live DNP (team settled, no
    player line) · team not settled → null · different week → null · `live` missing → null.
  - `settledTeams`: pre / in / post < 20 min → none · post ≥ 20 min → both teams · first-seen map
    fills once.
  - No-lines team excluded. Bundle omits `live` on Sleeper error (doesn't throw).
  - `buildBoard` counts unchanged with `live` undefined. Graded rows counted in `weekRecord`.
  - `leansCopy.test.ts` still green.
- `npm run verify` all ✓ (no live-data e2e: fixtures can't simulate a just-ended game. Say so in
  the dev note).
- Manual on prod after deploy, on a game day: a finished game's props show chips ~30–40 min after
  the final. `curl.exe -s "https://pare.gg/api/leans/data?teams=PIT,JAX"` → `live.teams` lists them
  once settled.

## Docs at close-out

- `CHANGELOG.md` `[Unreleased]` → `### Changed` bullet (date, branch, `See:` dev note).
- Dev note `docs/devnotes/YYYY-MM-DD-props-grade-on-final.md`.
- `DATA_SOURCES.md` §7 (Leans bundle): current-week Sleeper lines for settled games, grading only.
- `docs/design-system.md` §9.5 if copy / label changes.
- `HANDOFF.md` in this plan's folder → status done.
- Then ship per CLAUDE.md "Claude ships it" (after Kobe checks the UI and says okay).
