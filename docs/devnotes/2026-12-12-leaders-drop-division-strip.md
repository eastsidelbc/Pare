# 2026-12-12 — Leaders: drop the division strip

Branch `ui/leaders-drop-division-strip`.

## Why
Kobe: the compact division standings at the top of Leaders duplicate what Home already gives
(header Standings pill → `/standings`, added in `e1ec096`). Leaders should open on the leaders.

## What changed
- `app/leaderboards/page.tsx` — no `DivisionStrip`, no `getStandingsCached()` call; doc comments updated.
- `components/leaderboards/DivisionStrip.tsx` + `lib/__tests__/divisionStrip.test.ts` → staged in
  `_to-delete/2026-12-12-leaders-division-strip/` (Kobe deletes).
- Docs: `docs/design-system.md` §9.3 page order / strip row, `CLAUDE.md` freshness table.

## Side effect: ISR window
The strip's `getStandingsCached()` (60s `unstable_cache`) was the shortest timer on the page, which
pulled `/leaderboards` to a 60s ISR window (dev note `2026-10-23-leaders-standings-strip.md`). Without
it the page is back to its declared `revalidate = 300`. Board data is cached 30 min anyway, so the
visible lag barely moves (worst case still ≤~40 min).

## Left in place (flag)
`getStandingsCached()` in `lib/standings.ts` now has no caller. Not removed — data layer, out of scope.
Remove it (plus the `standings-strip-v1` cache) in a later cleanup if nothing else wants it.

## Verified
`npm run verify` — see the session summary. Visual check: Kobe.
