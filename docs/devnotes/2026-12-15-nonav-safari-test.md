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
