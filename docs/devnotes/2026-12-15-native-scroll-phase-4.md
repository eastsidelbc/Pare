# Native scroll phase 4: My Team on document scroll

Date: 2026-12-15 · Branch: `feat/native-scroll-phase-4` · Plan: [`../plans/2026-12-15-native-scroll.md`](../plans/2026-12-15-native-scroll.md) (phase 4) · Contract: `docs/design-system.md` §10 · Audit: [`../plans/2026-12-15-native-scroll/AUDIT.md`](../plans/2026-12-15-native-scroll/AUDIT.md) (A1, A2, A3, A6, B4, B5)

## Why

My Team (the Fantasy tab) still scrolled its own `<main>` box inside a fixed `--app-h` shell (`MyTeamShell`): Safari's toolbar never shrank, the spot was lost on every tab switch, and the position filter, open rows and pins reset (AUDIT B4, B5). Its sticky filter row and the iPad PINNED panel were pinned to that inner box (`top-0`, `top-14`), so under document scroll they would have slid behind the page header (A6). The PINNED list and the league sheet were sized from `--app-h` (A2).

## What changed

- **`components/myteam/MyTeamApp.tsx`**: on `PageShell` (bordered) + `PageTitle label="Fantasy"` with the league capsule on the right. `ready` = the provider is past `boot` / `loading`, so a return restores the spot once the roster (or the onboarding card) has rendered.
- **`components/myteam/MyTeamShell.tsx`** → `_to-delete/2026-12-15-myteam-shell/` (the locked shell, inner scroll `<main>` with `touch-action` / `overscroll-behavior`, own footer and header markup). The dev sandbox (`MyTeamSandbox.tsx`) uses `PageShell` + `PageTitle` too.
- **`components/myteam/FilterRow.tsx`**: sticks at `top: var(--header-h)` (just under the sticky header).
- **`components/myteam/PinnedPanel.tsx`**: sticks at `--header-h` + 56px (under the filter row); the card list's cap is `100dvh − --header-h − --nav-reserve − 120px` (was `--app-h − 52px − …`).
- **`components/myteam/LeagueSwitcher.tsx`**: sheet max height `80dvh` (was `--app-h × 0.8`).
- **`components/myteam/MyTeamScreen.tsx`**: position filter, open rows, pins and open pinned cards via `useViewState('myteam:…')` (contract rule 6). The "different league → start fresh" rule now also works across a tab switch (the shown league is kept with the rest). New `viewKey` prop so the sandbox's two rosters don't share state.
- **Tests:** `e2e/fixtures/myteam.ts` (the `/api/myteam/*` mocks, moved out of `myteam.spec.ts` so both specs share them); `e2e/navigation.spec.ts` "My Team on document scroll (phase 4)"; unit additions in `lib/navigation/__tests__/tabs.test.ts` + `viewState.test.ts`.
- **Docs:** `docs/design-system.md` §9.4 (Header, Filter row, iPad rows).

Net: My Team has no page-local scroll code left; the shell copy is gone (3 of the 9 hand-written shells left: Home `ScheduleScreen`, `LeansShell`, `CompareWorkspace`). Data fetching, caches, `MyTeamProvider` and storage are unchanged (`MyTeamProvider` moving to the root layout is phase 8).

## Verified

- `npm run verify -- e2e/navigation.spec.ts e2e/myteam.spec.ts` (2026-12-15): typecheck, lint, unit, build ✓; 148 passed, 10 skipped (sandbox-only / device-only), 0 failed, Chromium + WebKit at phone and iPad sizes. Full `npm run verify`: typecheck, lint, unit (1082), build ✓; browser tests 243 passed, 47 skipped (live-data skips), 0 failed.
- New e2e: the window scrolls, header at top, the roster clears the nav, Fantasy lit; the filter row sits right under the header after scrolling, and on iPad the PINNED panel sits right under the row; Compare → Fantasy keeps the spot, the WR filter and an open row; tap Fantasy on Fantasy → top; the league sheet locks the page and stays ≤ 80% of the screen.

## Decisions (Claude's call, flagged)

- **Open rows and pins are kept too**, not just the position filter (the plan names only the filter). Open rows change the page's height, so without them the saved spot lands on different rows (same call as Leaders' open cards in phase 3). Pins are kept so the iPad panel doesn't empty on a tab switch. Memory only; a reload resets them.
- **The FANTASY label now uses the shared `PageTitle`** (9.5px / .26em, same as Home, Standings, Leaders), down from My Team's own 11px / .22em. One H1 Inline recipe for every tab; note it's under the 11px text floor, as it already is on the other tabs.

## Open risks

- The PINNED list's cap reads `100dvh`, which changes when Safari's toolbar shrinks; the list may grow a little at the end of a scroll (by design, plan phase 4). Check it doesn't jump on iPad.
- Device check (Kobe): Safari toolbar collapses on Fantasy · status-bar tap to top · the pills row sticks under the header with no gap or overlap (iPhone Safari, PWA, iOS app) · iPad portrait + landscape: PINNED panel stays under the pills row and its list scrolls to the last card above the nav · on-screen keyboard during onboarding keeps Continue visible.
