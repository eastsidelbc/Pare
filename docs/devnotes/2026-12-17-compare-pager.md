# 2026-12-17 · Compare: one swipe pager for phone + iPad (compare-audit phase 1)

Branch `feat/compare-pager` (off `docs/compare-audit` = `origin/main` + the audit commit) · worktree
`..\Pare-audit-bottom-gap`. Plan: [`docs/plans/2026-12-17-compare-audit.md`](../plans/2026-12-17-compare-audit.md)
(findings O1, O2, O3; build plan phase 1). Picks: [`DECISIONS.md`](../plans/2026-12-17-compare-audit/DECISIONS.md).

## Why

Phase 2 moves Compare to document scroll (so iOS Safari's toolbar collapses). That needs the pager to change, and the
pager existed twice (phone in `CompareWorkspace`, iPad in `CompareQuadrants`). One copy first, so phase 2 builds the
scroll model once. Two findings rode along: the iPad page ignored the active comparison (O2, a bug) and iPad panes got
fresh handlers every render, so `memo(ComparePane)` never held (O3).

## What changed

- **`components/compare/SwipePager.tsx` (new)** — the one pager: controlled `index` / `onIndexChange`, drag + spring,
  windowing around the index the slide last landed on (±1), instant snap for jumps of more than one page, ambient
  pause while the track moves. Per-layout bits are props: `pageKey`, `pageProps` (the `data-pane-key` /
  `data-scroll-pane` hooks `usePlace` reads), `swipeMin` / `swipeRatio` (phone 48 px / 20 %, iPad 60 px / 18 %, as before).
  Exposes `data-swipe-pager` and `data-page-index` for tests.
- **`lib/comparisons/pager.ts` (new)** — pure math: `swipeTarget`, `pageOf`, `pageCountFor`, `firstOnPage`, `QUAD_PAGE`.
- **`lib/comparisons/usePaneHandlers.ts` (new)** — the phone's stable per-id handler cache, moved into a hook; used by
  both layouts.
- **`CompareWorkspace.tsx`** — phone pager → `<SwipePager>`; own measure / motion value / drag-end / windowing / handler
  cache removed. Keeps the window capture-phase scroll listener (ambient pause on pane scroll).
- **`CompareQuadrants.tsx`** — iPad pager → `<SwipePager>`. The page follows the active comparison
  (`pageOf(activeIndex)`, adjusted during render so no frame shows the old page); local page state only covers the
  add-only page (4 open → page 2 is just the "+"). A swipe or dot tap makes that page's first comparison active. Dots
  carry `aria-current="page"`. `Quadrant` takes `handlers` instead of `onUpdate` / `onFill`.

### Small differences from before (deliberate)

- Width and the track's first placement happen in layout effects (before paint): a remount with an active page > 0
  no longer springs in from page 0. Width starts at 0 on server and client alike, so hydration matches (the phone used
  to start at `window.innerWidth`).
- A width change (rotation) re-places the track instantly instead of springing.
- Width is read with a `ResizeObserver` on the pager (was a window `resize` listener; the plan's phase-2 risk note).
- iPad swipes now pause the ambient effects too (only the phone track did).

## Verified

- `npm run verify` ✓ — typecheck, lint, unit 1158/1158, prod build, Playwright 389 passed / 51 skipped (skips = the
  phone-only / iPad-only halves of the projects).
- New unit test `lib/__tests__/comparePager.test.ts` (7) — RED (module missing) → GREEN.
- New e2e `e2e/compare-pager.spec.ts`: phone swipe left/right + tab jump two pages; iPad swipe between pages (active =
  first on page, dot `aria-current`); iPad deep link adding a 5th → page 2. RED proof for O2: with the page-follow
  disabled, the deep-link test failed (page 2 at x = 834, expected 0); restored → green.
- The existing "Compare fits the screen (phase 7)" suite still passes on Chromium + WebKit (spots, tab return, tap
  Compare → top, ambient pause).
- Not checked on a device (Kobe checks the UI). Not profiled: the O3 render saving is from code, not measured.

## Open risks

- On a cold load the store hydrates after the first render, so an iPad user whose active comparison is on page 2 sees
  the track spring from page 1 to 2 once. The phone has the same behavior for an adjacent page. Phase 2 can place the
  track before paint if it shows.
- `usePaneHandlers` keeps one handler set per id for the session (no pruning on close). Tiny; same as before.
