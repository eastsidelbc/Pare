# Leans: instant Games ⇄ Props, both views kept — 2026-12-15

Branch `ui/leans-instant-toggle`. Kobe: after the record-card fix, going back from Props to Games still
redrew the page; he wants it to work like a native tab switch, as smooth as possible.

## Root cause (measured on dev, iPhone 14 Pro size)

1. **A server round trip per tap.** `onView` / `onSide` used `router.replace('/leans?view=props')` — a Next
   navigation, so each tap fetched the page's RSC payload (`/leans?view=props&_rsc=…`, 2 requests on
   Games → Props → Games, ~230 ms each on dev) and only switched when it came back.
2. **The other view was thrown away.** `LeansListView` rendered one view or the other: back to Games
   rebuilt the carousel + every game card (carousel spot lost). No data re-fetched — rebuild only.
3. **Scroll reset to the top** on every switch (deliberate in the old `onView`).

## What changed

- `components/leans/LeansScreen.tsx`: view + side live in local state (switch on the tap) and the URL is
  written with `window.history.replaceState` — Next 15.5 patches it (`app-router.js`: copies its internal
  history state, syncs `useSearchParams` in a transition, no request). The URL still drives load / Back /
  shared links (state follows it when it changes from outside). Each view's scroll spot is kept for the
  visit (`spots` ref, restored in a layout effect — first visit = top). The Over / Under filter is kept
  while on Games and comes back with Props.
- `components/leans/LeansListView.tsx`: a view is built the first time it's opened, then kept; the
  other is `display: none` (`Pane`, `data-leans-pane="shown" | "kept"`) — out of layout and the a11y tree.
- `useKeepPlace` unchanged: it already saves per live URL, so Back from a game / prop still restores.

## Verified

- Measured after: 0 requests on Games → Props → Games; back on Games the same carousel + game card nodes
  are still there (14 cards at once).
- e2e `e2e/leans.spec.ts` "Games ⇄ Props is instant and keeps both views": no `_rsc` request, a marked
  game card survives the round trip, first Props visit starts at its top, Games returns to its own spot.
- `npm run verify` ✓.

## Notes / risks

- Memory: both views' DOM stay alive once opened (~15 game cards + the board) — small.
- Overlaps the native-scroll plan's Leans step (`docs/plans/2026-12-15-native-scroll.md` step 5, rule 6
  "view state kept per screen"): that session should start from this. When Leans moves to window scroll,
  `spots` reads `window.scrollY` instead of `main.scrollTop`.
- Rest of the site: Leans was the only screen switching views through `router.replace`. Page-to-page
  navigation rebuilds the page (normal); keeping each tab's place is that plan's job.
