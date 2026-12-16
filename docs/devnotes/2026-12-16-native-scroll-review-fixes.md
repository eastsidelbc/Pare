# Native navigation: final-review fixes + nav pill slide (2026-12-16)

Branch `fix/native-scroll-review` (off `origin/main` 1062bee). Review: `docs/plans/2026-12-15-native-scroll/REVIEW.md`
(committed with this work). Plan: `docs/plans/2026-12-15-native-scroll.md`.

## Why

The final review of phases 1–7 found 4 Strong issues and left 3 calls to Kobe. Kobe also saw on device that the nav
pill's gold outline "bounces up and down" instead of sliding when switching to Home.

## What changed

**Nav pill bounce (Kobe, on device).** Reproduced first: an e2e test samples the outline's top every frame during a
switch from scrolled Standings → Compare and back. Before the fix it moved up to 1296px vertically (it flew in from
off-screen). Cause: framer `layoutId` measures in page coordinates (viewport + window scroll). The nav is fixed, and a
tab switch changes `window.scrollY` (the new tab's spot is restored), so framer read a vertical move. `layoutRoot` on the
nav did **not** fix it (tried, same failure). Fix: `components/ui/ActivePill.tsx` no longer uses `layoutId`. The
leaving pill records its spot inside the control (item `offsetLeft/Top` + any slide in progress, read from inline styles),
and the arriving pill animates x/y/width/height from there (framer `animate`, same spring 420/34). It works the same for
every glass toggle (nav, Standings view, Leaders jump, Fantasy mode, Leans views, My Team window). Callers are unchanged.
The `LayoutGroup` wrappers around those controls are now no-ops (phase 10 cleanup).

**Strong 1, keyboard focus moved the page (Chromium).** Removed the root `scroll-padding-top` (`app/globals.css`). Jump
targets clear the header with their own `scroll-margin-top`: Leaders/Fantasy sections `BELOW_HEADER`
(`components/leaderboards/currentSection.ts`), Home weeks `calc(var(--header-h) + WEEK_STRIP_H)`. `LeaderCard`'s
collapse fix reads `--header-h` and scrolls by the difference.

**Strong 2, Weeks picker moved the page.** `WeekControl` sets the list's own `scrollTop` instead of `scrollIntoView`.

**Strong 3, tapping the tab from a pushed screen lost the root's view.** `tabMemory.root(tab)` keeps the last URL of
each tab's first screen (`lib/navigation/tabs.ts`). BottomNav records the current URL on every tap (capture listener),
because Leans' Games ⇄ Props only replaces the query.

**Strong 4, Prop/Player screens lost open rows on a tab return.** `PropScreen`, `PropChecksView` and `PlayerScreen` use
`useViewState` (keys `leans:prop:<id>:…`, `leans:player:<id>:<game>:window`).

**Kobe's calls.**
1. Compare back chevron removed (Compare is a tab; the nav is the way out).
2. Compare keeps each pane's spot on a tab return: `usePlace` saves `[data-pane-key]` panes' `scrollTop` with the spot
   (`PlaceEntry.panes`). Keys: comparison id (phone pager), `page-N` (iPad 2×2). Compare passes `ready={!isLoading}`.
3. Back follows iOS (each tab has its own stack): `lib/navigation/back.ts` records where each screen was pushed from
   (`arrivals`, fed by BottomNav, history traversals keep the old record). Back = real Back only when that screen is in
   the same tab, else up (the screen's `fallbackHref`, else the tab's first screen in its last view) with `markReturn`
   + `router.replace`. This also fixes the review note about a link-opened URL reached again inside the app. The entry-URL
   check (`recordEntryUrl` / `getEntryUrl`) is gone. Design-system §10 rules 1, 3 and 4 were updated.

## Verified

`npm run verify` green: typecheck, lint, 1097 unit tests, build, Playwright 339 passed / 47 skipped (no live data) /
0 failed (iPhone 393 + iPad 834, Chromium + WebKit). Each new e2e failed before its fix:
- the pill slide (1296px / 496px vertical jump)
- keyboard focus (window moved 560px / 492px, Chromium only)
- Weeks picker (window moved)
- Props → prop → Leans (landed on `/leans`)
- prop open rows (closed after return)
- no chevron
- pane spot (0 after return)
- Back on a reopened game (went to Leaders)

The Standings capsule slide test passed before and after; it's a guard that capsules still slide.

## Open

- Compare deep link with 8 comparisons open still does nothing silently (reviewer gap). Needs a notice; reuse My Team's
  `MAX_COMPARISONS_NOTICE`. Not done here (new UI).
- Kobe sees a one-frame "top, then the spot" flash on tab returns (Fantasy). Known: `usePlace` restores in a passive
  effect after Next's jump to the top (phase 6 note). This goes into the simplification audit, next session.
- Not checked on a real device. Kobe checks the pill slide on the iPhone.
