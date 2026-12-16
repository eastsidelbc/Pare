# Final review: native navigation phases 1–7 (2026-12-15)

Reviewed by a fresh agent on main `1062bee`. Nothing was changed during the review. `npm run verify` passed:
1090 unit tests; Playwright 303 passed, 47 skipped (no live data), 0 failed.

## Blockers
None.

## Strong
1. **Keyboard focus moves the page (Chromium).** `html:has(.doc-scroll){scroll-padding-top}` (`app/globals.css:599`).
   Tabbing onto a sticky-header control scrolls the window up about 395px on each Tab. WebKit doesn't move.
   Fix: drop the root padding and put `scroll-margin-top: var(--header-h)` on the jump targets.
2. **Opening the Home Weeks picker moves the page.** `components/schedule/WeekControl.tsx:64` calls
   `scrollIntoView({block:'center'})`, which also scrolls the window (~100px). Fix: set the listbox's own `scrollTop`.
3. **Tapping the current tab from a pushed screen loses the tab's URL view.** `components/BottomNav.tsx:358` uses
   `TAB_ROOTS[tab]`. Example: Leans Props → a prop → tap Leans lands on Games. Fix: restore the root's last URL.
4. **Prop and Player screens don't keep state that changes their height.** They use plain `useState`
   (`components/leans/PropScreen.tsx:72-76`, `PropChecksView.tsx:139-141`, `PlayerScreen.tsx:29`), so a tab
   return restores the spot onto different rows. Fix: move them to `useViewState`, as GameScreen already does.
5. **Back on a screen reopened by tab memory leaves the tab.** Example: Home → tap Leans (reopens the remembered
   game) → Back goes to Home, not the Leans list (`lib/navigation/back.ts:176`). This follows contract rule 4 as
   written but doesn't behave like iOS. **Needs Kobe's decision.**

## Reported by Kobe on device (after the review)
- **The nav pill's gold outline jumps up and down instead of sliding when you switch to Home.**
  Suspected cause (from reading the code, not yet reproduced): the `ActivePill` `layoutId` slide measures positions
  in page coordinates, which include the window's scroll. The nav is `position: fixed` (`components/BottomNav.tsx:89`).
  A tab switch that changes `window.scrollY` (Home's spot is restored in phase 6) makes framer-motion think the
  pill moved vertically. Proposed fix: `motion.nav` + `layoutRoot`. First write a Playwright test that records
  the pill's vertical position during a switch from a scrolled tab; it must fail before the fix. Also check the
  header capsules (sticky).

## Kobe decides
- Compare back chevron (`components/compare/CompareWorkspace.tsx:279`): remove it (phase-7 agent and reviewer
  recommend this) or swap in `BackButton`. It's a plain link, so it resets Home's spot to the top. It's also 36px.
- Compare: keep the card scroll spot on a tab return? The plan doesn't cover it.
- Contract rule 4 (Strong 5).
- Phase 6 call (tapping the current tab from a pushed screen goes to the tab's first screen at its spot): the
  reviewer agrees. Phase 7 call (a `/compare?away=&home=` link's query is removed after it opens): the reviewer
  agrees. One gap: with 8 comparisons already open, `addComparison` returns null (`CompareWorkspace.tsx:111-117`)
  and the link silently does nothing. It needs a message.

## Notes
- `back.ts:177`: if the app was opened on a link to a pushed screen, reaching that URL later from inside the app
  makes Back push the tab root with no `markReturn`, so Home starts at the top.
- `lib/navigation/tabs.ts:56`: a 404 or `/debug/viewport` becomes Home's "last screen".
- `app/debug/viewport` has no PageShell and no Back.
- `JumpNav.tsx:96`: plain `#hash` links add history entries, and the popstate can leave a stale return mark
  (`place.ts:233`).
- The WeekControl list stays open while the strip hides on scroll.
- Undersized targets: Home Standings pill and Weeks button 36px (h-9), Compare chevron 36px.

## Phase 10 (cleanup)
- Staged: `_to-delete/2026-12-15-{compare-shell, home-inner-scroll, leans-keep-place, myteam-shell, nav-standings-item}`.
  `_to-delete/2026-12-15-navfloat-readout/` is untracked.
- Dead: `components/PWAInstallPrompt.tsx` (never mounted); `@utility momentum-scroll`, `safe-area-padding`
  (`globals.css:33,40`).
- The `--app-h` launch script (`app/layout.tsx:119`) is used only by `FavoritesSheet.tsx:31`, `FirstLaunch.tsx:44`
  and debug.
- `globals.css:230-238`: the locked body and its "document must NEVER scroll" comment, plus the `:has()` gate
  (596-610).
- Rename `lib/leans/placeMemory.ts` (it now holds only the tip flags).

## Stale docs
- `docs/plans/2026-12-15-native-scroll.md:3` still says "plan only, not approved".
- `CLAUDE.md:27` and design-system §10 rule 7 (`:656`) say tabs keep "data for the session"; that's phase 8 and not
  built yet.
- `docs/design-system.md:567` gives the 36px Standings pill as the spec.
