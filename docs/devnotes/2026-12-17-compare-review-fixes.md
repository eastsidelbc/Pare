# 2026-12-17 · Compare: review fixes (compare-audit, after phase 3)

Branch `fix/compare-review` (off `origin/main` `9f0a1f2`) · worktree `..\Pare-audit-bottom-gap`. Plan:
[`docs/plans/2026-12-17-compare-audit.md`](../plans/2026-12-17-compare-audit.md) · Picks:
[`DECISIONS.md`](../plans/2026-12-17-compare-audit/DECISIONS.md) · Earlier phases:
[`2026-12-17-compare-pager.md`](2026-12-17-compare-pager.md), [`2026-12-17-compare-phase-2.md`](2026-12-17-compare-phase-2.md),
[`2026-12-17-compare-phase-3.md`](2026-12-17-compare-phase-3.md).

## Why

The final review over phases 1–3 found six Important items: empty scroll on short pages, a tablist that axe rejects,
clipped neighbor pages that still take focus, PG / L4 / TOT toggles without a 44 pt zone, text under 11 px, and
`--muted` text under 4.5:1. Each claim was checked in code first; all six held.

## What changed

1. **Empty scroll on short pages** — `SwipePager`'s minimum height ignored `<main>`'s bottom padding
   (`--nav-reserve` + 16), so a short comparison scrolled that much empty space (~100–145 px), also in the iOS app.
   Min height is now `calc(100svh - var(--header-h) - var(--nav-reserve) - 16px)`: the web scrolls only the footer,
   the app (footer hidden) scrolls nothing. Footer kept (one shell for every page): recorded in `DECISIONS.md` as the
   agent's call, Kobe to confirm.
2. **No tablist** — `CompareTabBar`: `role="group" aria-label="Comparisons"`, plain buttons, `aria-current="true"` on
   the active chip (the iPad dots' pattern). The chips control no tabpanel, and the × buttons inside the tablist broke
   `aria-required-children`. Tab / Enter / Space unchanged.
3. **Inert neighbors** — `SwipePager`: `inert` on every page except `index`. Off-screen pages take no focus, taps or
   VoiceOver. The drag lives on the track and starts on the page on screen, so swiping is unchanged.
4. **PG / L4 / TOT zones** — `pare-hit44-pill` on each toggle. The header row is now `relative z-[1]` so the zone's
   bottom spill sits over the first metric row's top padding instead of under it (the row is `relative` and later in
   the DOM, so it was covering the spill; same for the STATS button's `pare-hit44`).
5. **11 px minimum** — metric name (9 → 11, only the `fontSize` on that line of `CompactComparisonRow.tsx`), STATS +
   toggles (10 → 11), iPad "ADD COMPARISON" (10 → 11), metric sheet category headings (10 → 11) and the sheet's stat
   descriptions (10.5 → 11; same rule, same file).
6. **Contrast** — computed from `app/globals.css`: `--muted` `#6b7280` on `--bg-deep` `#0a0d14` = **4.02:1** (sheet
   heading on `--card-deep-mid` `#0f121a` = 3.87:1); `--subtext` `#94a3b8` = 7.58:1 / 7.30:1. Inactive tab label,
   inactive toggles and sheet headings now use `--subtext` (tokens only).

Docs fixed in place: plan "Kobe's device check" (S-A one window spot, D3 dots after the grid, short-page check), ADR
native-navigation (pointers to the Addendum on the Compare-exception lines), design-system §10 (`SwipePager` uses
`svh` on purpose).

## Verified

- `npm run verify` ✓ — typecheck, lint, unit, prod build, Playwright 401 passed / 63 skipped (skips = phone-only / iPad-only halves + the WebKit swipe test).
- New e2e in `e2e/compare-cleanup.spec.ts`: no `tablist` / `tab` roles, `aria-current` follows Enter and Space,
  inactive label = `--subtext`; neighbors `inert` (phone chips, iPad dots); toggles 11 px, `::after` 44 × 44 and a tap
  20 px below center still lands on them; every offense stat (TOT) fits its row at 393 with 11 px names (no overlap,
  no overflow); a one-stat page scrolls only the footer, and nothing with `data-app="ios"`; sheet heading 11 px
  `--subtext`; iPad "ADD COMPARISON" 11 px.
- Updated selectors (tablist → group) in `compare-pager.spec.ts` + `navigation.spec.ts`.
- `compare-pager.spec.ts` swipe helper now starts the drag on a spot with no control under it. The shorter pager moved
  its old fixed start point (pager middle) onto a rank badge; framer-motion's track carries the badge with the mouse,
  so mouse up landed on it, clicked it and opened its menu (4 of 10 runs; 0 of 10 with the old min height, 40 of 40
  with the new helper). A finger's pan never clicks: harness artifact, not an app bug (Compare's phone layout is
  touch-first). Turning `inert` off didn't change the flake rate (checked), so `inert` isn't involved. The same test
  also waits for the landed page's new neighbor to mount (a `startTransition` after the slide) before swiping back:
  in one loaded full run a drag that started during that commit was dropped. Not reproduced in isolation (148
  runs); if it's real, a finger re-swiping within ~0.3 s of landing could need a second swipe — unverified, existed
  before this change (the pager code here is untouched).
- Not checked on a device (Kobe checks the UI).

## Platform limits accepted

- The toggles' 44 pt zone is cut at the top by the card's rounded clip (`overflow: hidden`, the header is the card's
  first row): about 36 pt tall in practice. Making it a full 44 would mean a taller header row (a look change).
- PG / L4 / TOT sit ~33 px apart, so neighboring zones overlap and split at the middle (each ~33 wide, 44 at the
  outer ends). A full 44 × 44 each needs `min-width: 44px` (the toggles spread out): Kobe's call.

## Open risks

- Look: metric names are 22 % bigger; the longest ("Penalty First Downs") fits at 393 in the e2e, but Kobe's eye
  check on iPhone and iPad quadrants is the final word. Toggles + tab labels are a step brighter (`--subtext`).
- The toggles' bottom spill covers the top ~4 px of the first row's right-side rank badge.
- Time stats (Possession) show a raw number in TOT (`388.0333…`) and overflow their row; separate fix in progress in
  the main folder (`formatMetricValue` for time). The fit e2e leaves time stats out until then.
- Still under 11 px on Compare, not in this review's list: blank picker label (8.5), week matchup pills (8.5–9.5),
  team selector (8.5). Follow-up.
- Minor items left for Kobe (not fixed by design): iPad remove tab 22 wide; "New" chip min width; iPad inactive dot
  contrast; WebKit swipe e2e skip.
