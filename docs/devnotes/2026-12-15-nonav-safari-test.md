# Safari bottom-strip test (`?nonav=1`)

Date: 2026-12-15 · Branch: `debug/nonav-test` · Context: native scroll phase 1 ([dev note](2026-12-15-native-scroll-standings.md), plan [`../plans/2026-12-15-native-scroll.md`](../plans/2026-12-15-native-scroll.md))

## Why

After phase 1, Standings scrolls the document and Safari's toolbar shrinks, but Kobe's screenshot (iOS 26 Safari) shows a solid dark strip under Safari's floating toolbar; on apple.com the page runs behind it. Hypothesis (unverified, from memory of iOS 26 Safari): a fixed element anchored to the bottom edge (our nav wrapper, `fixed inset-x-0 bottom-0`) makes Safari keep that area solid so the fixed UI sits above its toolbar.

## What changed (temporary)

- `app/layout.tsx`: inline head script sets `<html data-nonav>` when the URL has `nonav=1` (before paint, so Safari never sees the nav on that load).
- `app/globals.css`: `html[data-nonav] .bottom-nav { display: none }`; `components/BottomNav.tsx` wrapper gets the `bottom-nav` class.
- `e2e/navigation.spec.ts`: one test that the switch hides the nav.

## How to read it

Open `pare.gg/standings?nonav=1` in iOS Safari, scroll down. Strip gone → the nav is the cause. Strip still there → something else.

## Open risks

None for users: without the query nothing changes. Delete all three pieces after the test.

## Result 1 (`?nonav=1`, Kobe, 2026-12-15)

Strip gone: Safari collapses to its small "pare.gg" pill and Standings fills to the bottom edge. **Cause confirmed: the bottom nav.** Community testing (not Apple docs; [1ar.io](https://1ar.io/updates/safari-26-liquid-glass-web/)) says Safari 26 treats a fixed / sticky element that touches the bottom edge (~3–10px) and spans most of the width (~80–90%) as the page's bar; our holder is `fixed inset-x-0 bottom-0`, full width.

## Test 2: `?navfloat=1` (branch `debug/navfloat-test`)

Kobe wants the screen filled with the nav kept where it is. Unknown: can the page tell where Safari's toolbar is?
- `app/globals.css`: `html[data-navfloat]` makes the holder static and pins the pill itself (`bottom: var(--nav-bottom)`, centred), so nothing fixed touches the edge.
- `components/debug/NavFloatReadout.tsx` (rendered by `BottomNav`, shown only with the switch): innerHeight, html clientHeight, visualViewport height / offset, screen height, raw `env(safe-area-inset-bottom)`, screen − innerHeight, pill top / bottom, scrollY; updates on scroll / resize.
- Same inline head script sets `data-navfloat`; one e2e test.

Read it with two screenshots (toolbar big at the top, small after scrolling): strip gone? pill visible above Safari's buttons? Does safe-area bottom or innerHeight change with the toolbar (→ CSS-only lift) or not (→ measured offset or keep the strip)?

## Result 2 (`?navfloat=1`, Kobe, 2026-12-15)

Strip gone and the pill stays visible above Safari's toolbar in both states: toolbar big → innerHeight 695, pill bottom 683; toolbar small → innerHeight 735, pill bottom 723 (12pt gap both times). `position: fixed; bottom` follows Safari's visible area, so no script is needed. `safe-area bottom` stayed 0px. Kobe: "Screen fill and nav bar like that. Smooth." → made permanent: [`2026-12-15-floating-nav-pill.md`](2026-12-15-floating-nav-pill.md). Switches removed.
