# Plan: Compare audit: document scroll with the pager kept, plus optimization

Date: 2026-12-17 · Worktree `..\Pare-audit-bottom-gap` · Branch `docs/compare-audit` (off `origin/main` `dbf004a`)
Status: **phases 1–3 shipped (picks H1 + S-A + D3 in `DECISIONS.md`, which wins where this plan says S-B / D1); final review next. See [`HANDOFF.md`](2026-12-17-compare-audit/HANDOFF.md).**
Folder: [`2026-12-17-compare-audit/`](2026-12-17-compare-audit/): `DECISIONS.md` (the picks), `PROMPT.md` (resume),
[`mockup-phone.html`](2026-12-17-compare-audit/mockup-phone.html) (iPhone 393), [`mockup-ipad.html`](2026-12-17-compare-audit/mockup-ipad.html) (iPad 834).
Context: contract `docs/design-system.md` §10 · [phase 7 dev note](../devnotes/2026-12-15-native-scroll-phase-7.md) ·
[nav follow-ups](../devnotes/2026-12-16-nav-followups.md) · [native-scroll DECISIONS #3](2026-12-15-native-scroll/DECISIONS.md) (the call this reverses).

## Assumptions (flagged)

- **Approved (Kobe, 2026-12-16):** Compare moves to document scroll. This reverses native-scroll decision #3 ("Compare
  stays fit-screen") and removes contract rule 1's only exception. The ADR gets an addendum in the build phase.
- **Root cause (confirmed with Kobe):** iOS Safari only, not the home-screen app. `PageShell mode="fit"` sizes Compare
  at `100dvh` with `overflow: hidden` (`components/navigation/PageShell.tsx:66-68`), so the window never scrolls. Safari
  only collapses its toolbar on window scroll, so the frame ends at the full toolbar.
- **Hard constraint:** swipe left/right between comparisons on phone, and between pages of four on iPad, stays.
- **Not re-opened:** "Compare keeps each pane's spot" (Kobe, 2026-12-16, nav-simplify DECISIONS). The recommendation
  keeps it; the cheaper option that drops it (S-A) is listed only as a fallback.
- **Not measured:** bundle sizes (no `next build` run here: plan only). The build phase reads the route table first.
  Toolbar heights in the mockups are approximate.

## Part 1: how the window scrolls while the pager swipes

### Target structure (phone, recommended picks)

```
PageShell mode="document"                    ← the window scrolls, like every other tab
├─ <header> sticky top:0, safe-area pad      ← publishes --header-h
│   ├─ CompareTicker (tip)                   ← C1 = H1: tip + tabs both stick (looks like today)
│   └─ CompareTabBar (chips · +)
└─ <main> pb = nav reserve
    └─ SwipePager (one component, phone + iPad)
        wrapper: overflow: clip; min-height: calc(100svh - var(--header-h))
        └─ motion track (drag x, dragDirectionLock, touch-action: pan-y)
            ├─ page 0  height 0, content overflows; translateY(S − spot[0])   ← neighbor, clipped by the wrapper
            ├─ page 1  ACTIVE: in flow, sets the document height
            └─ page 2  height 0, translateY(S − spot[2])
```

### The mechanics, rule by rule

1. **One scroller.** Pages stop being scroll boxes. The active page sits in the normal flow and alone sets the page
   height, so the window scrolls it natively and Safari's toolbar collapses. Momentum, bounce, status-bar tap to top
   come back for free.
2. **Neighbors don't grow the page.** Inactive pages get `height: 0`; their content overflows and is cut at the
   wrapper's edge by `overflow: clip`. Use `clip`, not `hidden`: `hidden` makes a scroll box, and focusing something in
   an off-screen page (`scrollIntoView`, a dropdown input) would scroll it sideways; `clip` can't be scrolled.
   `min-height: calc(100svh − header)` keeps a short page (blank picker, skeleton) from cutting a taller neighbor
   mid-swipe. `svh`, not `dvh`: `dvh` changes while Safari's toolbar animates and would re-lay the page on every
   scroll.
3. **Each page keeps its spot (C2 = S-B).** A session map `comparison id → scrollY`, kept by Compare (plain module
   memory, same life as `places`). While a neighbor shows (drag start), it is shifted by `S − spot[i]`, so it shows its
   own spot, not the active page's. iOS stops momentum on touch-down, so the shift is set once per drag.
4. **Landing.** When the active page changes (drag end, tab tap), in one layout effect before paint: save the old
   page's spot, make the new page the in-flow one, `window.scrollTo(spot[new])` (clamped to the new height), clear its
   shift. Nothing moves on screen. Non-adjacent tab taps keep today's instant jump.
5. **Header + tab bar (C1).** The tab bar moves from `<main>` into the PageShell header. The header is already sticky
   and publishes `--header-h`; nothing else is needed.
6. **Tab return.** `usePlace` restores the window spot for `/compare` (= the active page's spot) before paint, like
   every tab. The other pages' spots are in Compare's map. The `[data-pane-key]` / `panes` code in `usePlace` and
   `place.ts` goes away.
7. **Tap Compare on Compare.** Window to the top (rule 3), same as every tab. The `[data-scroll-pane]` loop in
   `BottomNav` goes away. Other pages keep their spots.
8. **Bounce.** The `html:has([data-shell='fit'])` rule (`app/globals.css:551`) goes: Compare bounces like every page
   (rule 10). The iOS app already has bounce on (2026-12-16). The track's `touch-action: pan-y` keeps sideways drags
   for the pager; Safari's edge swipe is the system's, as today.
9. **Overlays.** `useScrollLock` (body `overflow: hidden`) starts working on Compare: the window is the scroller now.
   Today a pane can scroll behind an open rank menu or team picker, because the lock only stops the window.
10. **Ambient pause.** The window capture-phase scroll listener (`CompareWorkspace.tsx:168`) keeps working unchanged.
    `CompactPanel`'s IntersectionObserver uses the viewport; off-screen neighbors still read "not visible".

### iPad (2×2)

Same `SwipePager`; a page is four quadrants. Each page of four keeps its own spot (S-B). The page dots move into the
sticky header row, right side, 44 × 44 each (C3 = D1). Today they sit under the grid and are 7 px tall. The iPad page
follows the active comparison (`floor(activeIndex / 4)`, finding O2).

### Scorecards

From the mockups (full tables there):

| | Today | H1 both stick | H2 tabs stick, tip scrolls |
|---|---|---|---|
| Safari toolbar collapses | no | **yes** | **yes** |
| Looks like today at rest | — | **identical** | tip moves under the tabs |
| Extra stats when scrolled | — | ~3 rows (toolbar) | ~3 rows + 40 px |
| Same as other tabs | no | **yes** | **yes** |

| | S-B own spot per page | S-A one shared spot |
|---|---|---|
| Matches Kobe's 2026-12-16 call | **yes** | no |
| Seamless swipe | **yes** | jumps when the next page is shorter |
| Code | ~40 lines | **~0** |
| Risk | one transform swap at landing (device check) | **low** |

| iPad dots | D1 header | D2 float over nav | D3 after grid |
|---|---|---|---|
| Always visible | **yes** | **yes** | no |
| Covers stats | **no** | yes | **no** |

**Recommendation: H1 + S-B + D1, built on one shared `SwipePager`.** At rest nothing you see changes. Safari's toolbar
collapses, and the pager, each page's spot and the iPad pages all work the same on phone and iPad.

### Risks (Part 1)

- **Safari and a programmatic scroll at landing:** `scrollTo` doesn't change the toolbar state. Landing on a page saved
  at the top while the toolbar is collapsed leaves it collapsed until you scroll up. This is a platform behavior; it gets
  reported, not worked around (nav-simplify bar for "native").
- **`resize` on toolbar collapse:** iOS Safari fires `resize` when the toolbar shows/hides. The pager's width measure
  and `useIsMobile` bail out on the same value (no re-render), but they run. Measure the width with a ResizeObserver on
  the wrapper instead (width only).
- **Transform swap glitch:** if the landing swap lands one frame late, the new page flickers to the old spot. Same fix
  pattern as nav-simplify phase P (layout effect, before paint); measured with a frame probe like `flash-probe.cjs`.
- **PWA standalone root `100lvh`** and the bottom strip: re-check on a cold launch (Compare was the last page on `dvh`).
- **Floating menus** (`@floating-ui` with `autoUpdate`) already follow window scroll on every other page; Compare's
  rank menu and team picker now ride the window too.
- **e2e:** the "Compare fits the screen (phase 7)" suite (`e2e/navigation.spec.ts:1004-1130`) is rewritten to
  "Compare scrolls the window and keeps the pager": the window scrolls, the header sticks, a swipe lands each page on
  its spot, tap Compare → top, tab return → spot, bounce rule gone.

## Part 2: optimization findings (ranked)

Data fetches are clean: one shared fetch (`NflStatsProvider`, root layout), no refetch on swipe or tab return
(stale-after refresh only), L4 prefetched on idle, the blank picker's "This week" pills reuse the Home schedule
(`WeekMatchupPills.tsx:71`). No fetch findings.

| # | Finding | Evidence | Fix | Gain | Cost / risk |
|---|---|---|---|---|---|
| **O1** | **Two copies of the pager.** Phone and iPad each have their own measure, motion value, spring, drag-end, windowing (~70 lines each). Part 1 would have to build the new scroll model twice. | `CompareWorkspace.tsx:144-230`, `CompareQuadrants.tsx:55-98` | One `components/compare/SwipePager.tsx` (pages, index, onIndexChange, spots). Both layouts render pages into it. | One place for the scroll model; ~-60 lines | Medium; the do-first step, no behavior change |
| **O2** | **iPad page ignores the active comparison.** `page` starts at 0 and never reads `activeId`. A deep link or Home's "Open full" that adds a 5th comparison opens page 1 of 2 while the new one is on page 2: you don't see it. (Read from code; not seen on a device.) | `CompareQuadrants.tsx:55` (no `activeId` anywhere in the file) | Pager index on iPad = `floor(activeIndex / 4)`; page swipe sets active to that page's first comparison. | Bug fix | Low |
| **O3** | **iPad panes re-render on every store change.** `Quadrant` passes new arrow handlers each render, so `memo(ComparePane)` never holds: switching or editing one comparison re-renders all mounted quadrants (up to 8) down to their panels. The phone already avoids this with a stable handler cache. | `CompareQuadrants.tsx:272-285` vs `CompareWorkspace.tsx:236-265` | Move the phone's `getPaneHandlers` cache into a hook (`usePaneHandlers`) used by both. | Fewer renders on iPad (not profiled) | Low |
| **O4** | **Fit-screen scaffolding left after the move.** PageShell fit mode, `usePlace` pane spots, `place.ts` `panes`, BottomNav pane loop, the `html:has` bounce rule, MobileCompareLayout's `full` scroller, BlankComparePicker's and CompareQuadrants' scroll boxes. | `PageShell.tsx:17-21,63-86` · `usePlace.ts:25-33,53-55,74-77` · `place.ts:20` · `BottomNav.tsx:86-87` · `globals.css:551` · `MobileCompareLayout.tsx:172-195` · `BlankComparePicker.tsx:162-163` · `CompareQuadrants.tsx:128-133` | Delete with the move (contract: every phase ends with less scroll code). | ~-50 lines, one shell mode | Part of Part 1 |
| **O5** | **Dead props.** `isMobile`, `isLoadingOffense`, `isLoadingDefense` on `ComparePane` are unused ("retained for call-site compatibility") yet passed by 5 callers. The 1024 `useIsMobile()` in the workspace only feeds `isMobile`. | `ComparePane.tsx:28-51`, `CompareWorkspace.tsx:54`, callers `GameScreen.tsx:104`, `PropScreen.tsx:140`, `MatchupAccordion.tsx:173` | Remove the props and the extra hook. | Clarity, one less resize subscriber | Low (touches 5 call sites) |
| **O6** | **Touch targets under 44 pt + keyboard.** Tab chip × 14 px, "+" 24 px, iPad page dots 7 px, iPad remove tab 22 × 30. Tab chips are `div role="tab"` with no `tabIndex` / key handler. | `CompareTabBar.tsx:73,94,116` · `CompareQuadrants.tsx:180,304` | `.pare-hit44-pill` on ×, +, dots; remove tab to 44 tall; chips → `button`. | Meets definition of done | Low; dots fixed by C3 anyway |
| **O7** | **Tip text 10 px** (11 pt minimum). | `CompareTicker.tsx:41,60` | 11 px. | Standard | Trivial (look check) |
| **O8** | **Metric sheet mounted per panel while closed.** Every panel portals a `MetricPickerSheet` into `<body>` (6 on phone with ±1 windowing, up to 16 on iPad), each with its drag controls. | `CompactPanel.tsx:174-178` | Mount on first open, keep after (exit animation stays). | Fewer mounts per swipe (not profiled) | Low |
| **O9** | **Dev-only logging in hot paths.** A `console.log` on every workspace render and 4–6 logs per `useRanking` compute (2 per row, every row, every pane). Stripped in production; makes `npm run dev` Compare slow and the console useless. | `CompareWorkspace.tsx:267-277`, `lib/useRanking.ts` (`RANKING_DEBUG`) | Remove. | Dev speed only | Trivial |
| **O10** | **Error state is legacy.** Emoji heading, developer copy ("check the API connection"), retry = full reload. | `CompareWorkspace.tsx:289-332` | Reuse the shared error card pattern; retry = refetch. | Polish | Low; needs a look check |
| O11 | L4 context update re-renders every mounted panel once (idle prefetch), even in per-game mode. | `CompactPanel.tsx:62` | Skip unless profiled. | Small, one-time | — |
| O12 | Per-panel `transformAllData` over 32 teams repeats per pane. | `CompactPanel.tsx:88-91` | Skip unless profiled: touches display-mode code (guardrail). | Small | Needs your OK |
| O13 | Bundle: Compare pulls `framer-motion` (drag + bars + menus) and `@floating-ui/react`, both shared app-wide. `LazyMotion` would only pay off app-wide. | imports | Measure in the build phase (route table); no change planned. | Unknown | — |

## Build plan (after the picks)

One phase per session; each ends with `npm run verify` green, a CHANGELOG bullet and a dev note.

1. **Phase 1: one pager, no visible change.** `SwipePager` (O1), shared `usePaneHandlers` (O3), iPad page follows the
   active comparison (O2). Still fit mode. e2e: swipe phone + iPad, deep link to a 5th comparison on iPad.
2. **Phase 2: document scroll.** PageShell document mode, tab bar into the header (C1), page spots (C2), dots into the
   header (C3), delete the fit scaffolding (O4), contract §10 rule 1 + 10 edited (exception gone), ADR addendum,
   CLAUDE.md navigation line. e2e suite rewritten (above). Frame probe for the landing swap.
3. **Phase 3: cleanup.** O5, O6, O7, O8, O9, O10 (each small; O10 needs a look round only if you want a new design).

## Kobe's device check (after phase 2)

iPhone 14 Pro, Safari: scroll Compare → toolbar collapses, the header + tabs stay, the last card clears the pill ·
swipe between three comparisons while scrolled → the next one shows at the same window spot (or its end if it's
shorter; S-A), no flicker · tap a tab chip two pages away · tap Compare → top · go to Leaders and back → same
comparison, same spot · open a rank menu and try to scroll the page behind it (stays) · pull down at the top → bounce
· a short comparison scrolls only the footer (nothing in the iOS app). Same on the home-screen app (cold launch: no
strip at the bottom) and the iOS app. iPad portrait + landscape: dots after the grid (D3), swipe pages (same window
spot), deep link to a 5th comparison opens page 2.

## Open questions

See `DECISIONS.md` (C1–C5).
