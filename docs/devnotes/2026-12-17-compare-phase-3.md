# 2026-12-17 · Compare: cleanup (compare-audit phase 3)

Branch `feat/compare-phase-3` (off `origin/main` `d38fbfa`) · worktree `..\Pare-audit-bottom-gap`. Plan:
[`docs/plans/2026-12-17-compare-audit.md`](../plans/2026-12-17-compare-audit.md) (Part 2 findings O5–O10, build plan
phase 3). Picks: [`DECISIONS.md`](../plans/2026-12-17-compare-audit/DECISIONS.md) (C5 = all six; O10 reuses the
existing error card, no design round). Earlier phases: [`2026-12-17-compare-pager.md`](2026-12-17-compare-pager.md),
[`2026-12-17-compare-phase-2.md`](2026-12-17-compare-phase-2.md).

## Why

The audit's cleanup list: dead props, touch targets under 44 pt and mouse-only tabs, 10 px tip text, a metric sheet
built per panel while closed, dev logs on every render, and a developer-facing error screen that reloaded the page.

## What changed

- **O5 dead props** — `ComparePane` lost `isMobile`, `isLoadingOffense`, `isLoadingDefense`; the 1024 `useIsMobile()`
  in `CompareWorkspace` went with them. The same dead pair was threaded through `CompareQuadrants` (+ `Quadrant`),
  `MatchupAccordion`, `WeekSection` (`offenseLoading` / `defenseLoading`), `ScheduleScreen` and the
  `ScheduleProvider` stats context: removed end to end. `useNflStats` / `useSharedNflStats` are unchanged (hook
  signatures untouched).
- **O6 targets + keyboard** — `CompareTabBar`: each chip is a pill holding two sibling buttons (the tab
  `button role="tab"` and its ×), never nested. The row is 44 px tall (`h-[44px]`; root font is 15 px, so `h-11` would be 41.25) so `pare-hit44` /
  `pare-hit44-pill` fit inside the horizontal scroller without clipping. × is 36 wide (its 44 pt hit spills 4 px into
  the label's padding and the 4 px gap, never onto the label or the next chip); "+" sits 14 px after the tabs so its
  hit never overlaps the last ×. `role="tablist"` now wraps only the chips ("+" is outside it). iPad
  (`CompareQuadrants`): page dots are 44 × 44 buttons around the small dot (they sit 44 apart now); the remove tab is
  44 tall (was 30).
- **O7** — `CompareTicker` text 11 px (both the marquee and the settled line).
- **O8** — `CompactPanel` mounts its `MetricPickerSheet` on the first open and keeps it (so the close animation
  plays); the `mounted` effect is gone. Closed panels carry no sheet.
- **O9** — `CompareWorkspace` render `console.log` and every `useRanking` `RANKING_DEBUG` log removed (ranking logic
  unchanged; `useRanking` tests + snapshot green).
- **O10** — new `components/ui/ErrorCard.tsx` = the block `app/error.tsx` already drew (gold eyebrow, one sentence,
  44 pt gold "Try again"), now used by both. Compare's stats error shows it with "Couldn't load team stats. Check
  your connection and try again."; Try again = `refreshData()` from the shared stats (no page reload). The emoji
  heading and API names are gone.
- App code (`app/ components/ lib/`): about +140 / −236 lines (≈ −95 net). No scroll code added.
- `CLAUDE.md` errors line edited in place (names `ErrorCard`).

## Verified

- `npm run verify` ✓ — typecheck, lint, unit, prod build, Playwright 396 passed / 58 skipped (skips = the phone-only / iPad-only halves + the WebKit swipe test, as in phase 2).
- New `e2e/compare-cleanup.spec.ts`: phone tab row (tabs are `BUTTON`s; focus + Enter selects; tab, × and "+" answer
  taps 21 px off center in all four directions = 44 pt box, via `elementFromPoint`), tip 11 px, metric sheet opens /
  closes / opens again; iPad dots 44 × 44 and remove tab 44 tall; stats 500 → error card → Try again (route
  restored) → pager back with no reload (a window marker survives).
- Not checked on a device (Kobe checks the UI).

## Platform limits accepted

- None new. (Safari behaviour from phase 2 unchanged.)

## Open risks

- **Look change:** the phone tab row is ~10 px taller (the sticky header grows with it), each chip is a little wider on
  the × side, and the iPad dots are spread 44 apart. Kobe's look check.
- **iPad remove tab is 44 tall but still 22 wide:** it can't widen without covering Team B's logo inside the card or
  crossing the 12 px gap into the neighbour card. Not 44 × 44; flagged, not worked around.
- A × button inside `role="tablist"` (in each chip) is still not a strict ARIA child of a tablist (axe
  `aria-required-children` would note it; axe doesn't run on Compare). Better than before (it was nested inside the
  tab). Arrow-key roving between tabs isn't added: Tab / Enter / Space only.
