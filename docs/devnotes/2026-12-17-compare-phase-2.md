# 2026-12-17 · Compare: document scroll, pager kept (compare-audit phase 2)

Branch `feat/compare-phase-2` (off `origin/main` `8980202`) · worktree `..\Pare-audit-bottom-gap`. Plan:
[`docs/plans/2026-12-17-compare-audit.md`](../plans/2026-12-17-compare-audit.md) (Part 1, build plan phase 2,
finding O4). Picks: [`DECISIONS.md`](../plans/2026-12-17-compare-audit/DECISIONS.md) (H1 + S-A + D3; wins over the
plan's S-B + D1). Phase 1: [`2026-12-17-compare-pager.md`](2026-12-17-compare-pager.md).

## Why

Compare was the one fit-screen page (`PageShell mode="fit"`, `100dvh`, the window never scrolled), so iOS Safari
never collapsed its toolbar on it. Kobe approved the move to document scroll (2026-12-16) with the rule: native and
fast on Safari, no extra code to beat the platform.

## What changed

- **`components/compare/SwipePager.tsx`** — the wrapper is `overflow: clip` (not `hidden`: no scroll box a focus
  could scroll sideways) with `min-height: calc(100svh - var(--header-h))`; the track is `items-start`. The page on
  `index` is in flow and alone sets the height; the others are `height: 0` with their content overflowing, cut by the
  wrapper. `pageProps` / `className` props removed (nobody needs them now).
- **`CompareWorkspace.tsx`** — `PageShell` document mode; `CompareTabBar` moved into the header next to the tip
  (phone only, C1 = H1). Error state lost its scroll box. The window capture-phase scroll listener (ambient pause) is
  unchanged.
- **S-A (one window spot):** no spot map, no transform, no `scrollTo` on landing. A swipe shows the next comparison
  at the same scrollY; when it is shorter the browser clamps.
- **iPad (`CompareQuadrants.tsx`)** — pages are no longer scroll boxes (no `data-scroll-pane` / `data-pane-key`, no
  per-page nav reserve); dots stay after the grid, in the flow (D3).
- **Fit scaffolding deleted (O4):** `PageShell` `mode` + `data-shell`, `usePlace` pane spots + `place.ts` `panes`,
  BottomNav's `[data-scroll-pane]` loop, the `html:has([data-shell='fit'])` bounce rule, `MobileCompareLayout`'s
  `full` scroller (all three variants now render the same plain wrapper), `BlankComparePicker`'s scroll box. No whole
  file went away, so nothing in `_to-delete/`.
- Tap Compare on Compare → window top (BottomNav's plain rule 3); tab return → window spot (`usePlace`, like every tab).
- **Footer:** Compare now ends with `SiteFooter` like every `PageShell` page (hidden in the iOS app). Deliberate:
  one shell, no opt-out prop.
- Docs: contract §10 rules 1, 5, 10 + the shell paragraph (`docs/design-system.md`), ADR addendum
  (`docs/adr/2026-12-15-native-navigation.md`), `CLAUDE.md` navigation line (edited in place).
- App code (`app/ components/ lib/`): +114 / −202 lines (−88 net), no new code paths.

## Verified

- `npm run verify` ✓ — typecheck, lint, unit 1158/1158, prod build, Playwright 390 passed / 54 skipped (skips = the phone-only / iPad-only halves, plus the swipe test on WebKit, below).
- e2e: "Compare fits the screen (phase 7)" rewritten as "Compare scrolls the window and keeps the pager"
  (`e2e/navigation.spec.ts`): window scrolls, header (tip + tabs) at y = 0 while scrolled, last card clears the pill,
  html `overscroll-behavior-y` ≠ `none`, a phone swipe while scrolled changes the comparison and keeps (or clamps) the
  window spot, deep link consumed, tab return → window spot, tap Compare → 0, window scroll pauses ambient. Chromium +
  WebKit, phone + iPad. `e2e/compare-pager.spec.ts` unchanged and green.
- The swipe test is skipped on the WebKit projects: Playwright's WebKit build on Windows never moves framer-motion's
  drag with the mouse (pointer events arrive with `buttons: 1`, the track stays put). Probed on the phase-1 code too:
  same result, so it's the harness, not this change. Real Safari swipes = Kobe's device check.
- `lib/navigation/__tests__/place.test.ts` updated for the smaller `PlaceEntry`.
- Not checked on a device (Kobe checks the UI).

## Platform limits accepted (not worked around)

- Safari keeps its toolbar collapsed after a programmatic scroll (tap Compare → top, a tab return) until you scroll up.
- A swipe to a shorter comparison while scrolled deep lands clamped at its end (S-A; the jump is the browser's).
- `overflow: clip` / `svh` need Safari 15.4–16+; older Safari isn't supported for this layout.

## Open risks

- Short pages (blank picker) now scroll a little: the pager is a screen tall, then the footer + nav reserve follow.
- Device check list (plan, "Kobe's device check"), with S-A: a swipe keeps the window spot, not each page's own.
- The PWA standalone `100lvh` root on a cold launch: re-check for a bottom strip (Compare was the last `dvh` page).
