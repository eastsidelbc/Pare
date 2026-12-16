# Native scroll phase 7: Compare on PageShell's fit mode

Date: 2026-12-15 · Branch: `feat/native-scroll-phase-7` · Plan: [`../plans/2026-12-15-native-scroll.md`](../plans/2026-12-15-native-scroll.md) (phase 7) · Contract: `docs/design-system.md` §10 (rule 1's Compare exception, rule 3) · Audit: [`../plans/2026-12-15-native-scroll/AUDIT.md`](../plans/2026-12-15-native-scroll/AUDIT.md) (A2, A3, A4, A5 Compare) · Decision: `DECISIONS.md` #3 (Compare stays fit-screen on phone and iPad)

## Why

Compare was the last page with its own hand-written shell: a fixed height from `--app-h` (the launch script's `window.innerHeight`), its own safe-area title row, a separate error page, and the ambient-effects pause bound to the phone pager's box only. Plan phase 7: `PageShell` fit mode sized from `dvh`, tab memory, ambient pause on the window.

## What changed

- **`components/navigation/PageShell.tsx`**: `mode: 'document' | 'fit'`. Fit = the page is the visible screen (`h-dvh`, `overflow: hidden`), the header is a plain flex row (not sticky, still publishes `--header-h`), `<main>` is a flex column for the panes, no `SiteFooter`, no nav reserve (each pane keeps its own so cards run behind the pill). No `.doc-scroll`, so the window stays locked by the rollout CSS.
- **`components/compare/CompareWorkspace.tsx`** → `PageShell mode="fit"`. Gone: `height: var(--app-h, 100dvh)`, the hand-written safe-area title wrapper, the error state's own `min-h-screen` page (it now sits in the same shell under the title row, in a scroll pane). The phone pager cell is no longer a second `overflow-y-auto` box (it never scrolled: the pane inside fills it and scrolls). Old file: `_to-delete/2026-12-15-compare-shell/`.
- **Ambient pause on the window:** one `window` scroll listener in the capture phase (sees every element's scroll) replaces the listener on the phone pager box. Side effect: iPad 2×2 pane scrolls now pause the #1-bar / Power Surge loops too (before, nothing paused them on iPad).
- **Tab memory (rule 3):** a deep link `/compare?away=…&home=…` is consumed once: the matchup is opened / switched to, then `router.replace('/compare')` + `tabMemory.remember('/compare')`. Before, the tab remembered the query and every return re-activated the link's matchup over the one you had switched to.
- **Tap Compare on Compare (rule 3 "top"):** `BottomNav` also scrolls every `[data-scroll-pane]` to the top. Marked panes: `MobileCompareLayout` (phone), `BlankComparePicker`, the iPad page cell in `CompareQuadrants`.
- `app/compare/page.tsx` Suspense fallback: `100dvh` in `--bg-deep` (was `min-height` in `--bg`, a different shade from the page it stands in for).
- Docs: `design-system.md` §10 rule 1 (fit mode + `data-scroll-pane`) and the "every page is on PageShell" note; `CLAUDE.md` navigation-contract line.

Net: no hand-written page shells left; `--app-h` is now used only by `FavoritesSheet`, `FirstLaunch` and the debug page (phase 10 removes the script).

## Verified

- Full `npm run verify` (2026-12-15): typecheck, lint, unit (1090), build ✓; browser tests 303 passed, 47 skipped (live-data skips), 0 failed (Chromium + WebKit, phone + iPad).
- New e2e `e2e/navigation.spec.ts` "Compare fits the screen (phase 7)" (16 runs, none skipped): the window never scrolls (`scrollHeight ≤ innerHeight`, `scrollTo` stays 0), header at the top, the pane runs to the screen's bottom edge and scrolls inside, Compare lit · a deep link opens its matchup, the URL becomes `/compare`, and the tab returns to the comparison switched to on phone (iPad: to the link's, nothing switched) · tap Compare → pane at the top · a pane scroll sets `data-fx="paused"` and it clears after.
- Unit: `lib/navigation/__tests__/tabs.test.ts` (a consumed deep link leaves `/compare` as the tab's last screen).

## Decisions (Claude's call, flagged)

- **The deep link's query is dropped from the address bar after it's opened.** Needed for rule 3 (the tab's last screen = the comparison you were on). The query never tracked the active comparison anyway (switching tabs left it stale). A reload of `/compare` shows the same matchup (it's in the store).
- **The Compare header's back chevron is unchanged** (a `<Link href="/">`, 36×36, "Back to schedule"). Compare is a tab root, and rule 4 covers pushed screens only, so the plan doesn't say what it should be. Open question for Kobe (below).

## Open risks / questions

- **Back chevron on Compare (Kobe to decide):** it is a new history entry to Home's first screen at the top, not a Back, so it loses Home's spot (the Home tab keeps it), and it is below the 44pt target. Options: (a) shared `BackButton` (real Back when you came from inside Pare, else Home; 44×44, the title row grows 4px); (b) remove it (tab roots have no back button in iOS; Home is in the nav). Recommendation: (b), or (a) if Kobe uses it.
- **Pane spots on a tab return:** Compare's panes start at the top when you come back from another tab (same as before; `usePlace` keeps the window, which never scrolls here). Rule 5 doesn't cover fit pages; a native tab would keep the pane's spot. Ask before adding.
- **`100dvh` vs `--app-h` on device:** the launch script existed because standalone iOS once reported `100dvh` taller than the usable area; the PWA `100lvh` fix (2e2a45b) since made `dvh` shells fill, and every other page already moved off `--app-h`. Check the PWA cold launch on Compare: the last card should clear the pill, no strip at the bottom.
- iPad pager swipe (2×2 pages) still doesn't pause the ambient loops (only scroll does); unchanged from before.
- Device check (Kobe): Compare on iPhone Safari, PWA (cold launch), iOS app, iPad portrait + landscape: header under the status bar, cards scroll behind the pill and the last card clears it, swipe between comparisons, tap Compare → top, leave and return → same comparison.
