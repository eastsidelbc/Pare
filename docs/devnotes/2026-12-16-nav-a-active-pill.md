# Nav simplify phase A: ActivePill = one always-mounted pill with a CSS transition

Date: 2026-12-16 · Branch `feat/nav-simplify-rest` · Plan: [`../plans/2026-12-16-nav-simplify.md`](../plans/2026-12-16-nav-simplify.md) (phase A, "Every path" table row `ActivePill`)

## Why

The gold outline on every glass toggle was unmounted from the old item and mounted on the new one on each switch.
To still slide, the old one saved its spot in a module `Map` (`lastSpot`) on unmount, and the new one read it back if
it was less than `HANDOFF_MS` (100 ms) old, then ran a framer-motion spring. A timing window, a global map, and
framer for one moving box. Six `LayoutGroup` wrappers were left over from the earlier `layoutId` version and did
nothing.

## What changed

- `components/ui/ActivePill.tsx`: rewritten. One pill per control, rendered as the control's first child and never
  unmounted. It finds the item marked `data-pill-on`, sets its own `transform` / `width` / `height` from the item's box
  inside the control (rect deltas minus the control's border; never page coordinates), and the CSS transition slides
  it. No framer, no handoff, no timing window.
  - First placement and resizes jump without the slide (inline `transition: none` for one style flush).
  - `ResizeObserver` on the control re-places it (rotation, font load, a link added to the Leaders capsule). It only
    acts on a real size change: its first call lands a frame after mount and used to cut a slide started by a tap made
    right after hydration (seen as a 1-in-8 WebKit flake of the Standings slide test).
  - Client only: the server HTML has no pill (nothing to measure there). A layout effect flips it on, so it's placed
    in the hydration commit, before paint and before a tap made during hydration replays. A server-rendered hidden
    pill sat at the control's corner until hydration and the existing slide test caught it (top 2px off).
- `app/globals.css`: `.pare-pill` = the same look the inline style had (1.5px `--gold-bright` border, 8% fill, 0 0 12px
  35% glow) + `transition: transform/width/height .34s cubic-bezier(.2,.8,.2,1)` (same curve as `.pare-slide`) +
  `will-change: transform`. Reduced motion: `transition: none` in the existing `@media` block (the global
  reduced-motion rule also covers it).
- Controls: `BottomNav`, `StandingsScreen` view toggle, `JumpNav`, `FantasyBoards`, `leans/ViewToggle`,
  `myteam/WindowToggle`. Each: `<ActivePill active={…} />` first, `data-pill-on` on the active item, `relative` on the
  capsule (the nav is already `fixed`). The 5 `LayoutGroup` wrappers + imports are gone (the plan counted 6; the
  sixth was ViewToggle's per-use `LayoutGroup id`).
- `leans/ViewToggle`: its `id` prop only fed the `LayoutGroup` / `layoutId`, so it's removed with its 4 call sites
  (`ChecksWeeks`, `GameLog`, `LeansHeader`, `PropHistory`).
- `docs/design-system.md` §9 rule 7 and the per-screen rows: `layoutId` wording replaced by the new recipe.
- Old file staged in `_to-delete/2026-12-16-active-pill-handoff/ActivePill.tsx`. BottomNav's `scroll={false}` (phase P)
  and the nav glass (tint + blur) are untouched.

Line counts: `ActivePill.tsx` 106 → 86 (code without comments/blank lines 71 → 55), plus 11 lines of CSS (the look moved
out of an inline style). The controls lost their `LayoutGroup` wrappers (−11 lines net across the ten control files incl. the 4 ViewToggle
call sites; most of the diff is re-indented JSX). The plan's ~45 was for code only; the client-only wrapper and the resize guard added ~10.

Look: identical at rest. One small difference: pressing an item (`active:opacity-70`) no longer dims the outline,
since the outline isn't inside the item any more; only the label dims.

## Verification

- `npm run verify`: typecheck ✓ · lint ✓ · unit ✓ (1100 tests) · build ✓ · Playwright 375 passed / 47 skipped ·
  VERIFY PASSED.
- Existing slide tests unchanged and green on Chromium + WebKit: Standings capsule slides sideways while the window
  scrolls to the top; nav outline slides sideways only across tab switches that change the window scroll. Stress run
  against a local prod build: `-g "outline|ActivePill" --repeat-each 8` on all four projects = 160/160.
- New e2e (`e2e/navigation.spec.ts`, "ActivePill (one pill per control)", Chromium + WebKit):
  first paint (every visible frame of the nav and Standings outlines is on the active item, no slide-in from the
  corner) · the control growing re-places the outline on its item · reduced motion puts it on the new item within two
  frames.
- `flash-probe.cjs` (iPhone 14 Pro size, Chromium at 4× CPU slowdown). Wrong-spot frames:

| Return | Before (phase P/N, local prod build) Chromium / WebKit | After, local prod build Chromium / WebKit |
|---|---|---|
| Leaders (via Home) | 0 / 0 | **0 / 0** |
| Leans (via Leaders) | 0 / 0 | **0 / 0** |
| Home (via Leaders) | 0 / 0 | **0 / 0** |
| Fantasy (via Home, no username) | 0 / 0 | **0 / 0** |
| Leans list, browser Back | 0 / 0 | **0 / 0** |

## Open risks

- Before hydration there is no outline (the active label is still gold-bright 700). Old code drew it from the server
  HTML. On a slow phone's cold load that's the first ~100–300 ms. Kobe's device check decides if it shows.
- The slide is a CSS ease (.34s) instead of framer's spring (420/34, barely any overshoot): should feel the same;
  check on device.
- A size change under 1px (sub-pixel font metrics) doesn't re-place the pill (the resize guard compares whole
  pixels), so it could sit up to 1px off until the next switch.
- A scaled ancestor (CSS `scale`) would mis-size the pill (rect deltas). None today.
