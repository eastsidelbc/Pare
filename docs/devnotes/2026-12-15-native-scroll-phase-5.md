# Native scroll phase 5: Leans on document scroll

Date: 2026-12-15 · Branch: `feat/native-scroll-phase-5` · Plan: [`../plans/2026-12-15-native-scroll.md`](../plans/2026-12-15-native-scroll.md) (phase 5) · Contract: `docs/design-system.md` §10 · Audit: [`../plans/2026-12-15-native-scroll/AUDIT.md`](../plans/2026-12-15-native-scroll/AUDIT.md) (A1, A3, A4 Leans, B4, C3) · Builds on: [`2026-12-15-leans-instant-toggle.md`](2026-12-15-leans-instant-toggle.md)

## Why

Every Leans screen (list, game, prop, player) still scrolled its own `<main>` box inside a fixed `--app-h` shell (`LeansShell`): Safari's toolbar never shrank, and Leans kept its spot with its own copy of the spot keeper (`useKeepPlace`, listening on `<main>`). The plan moves Leans onto the shared pieces: `PageShell` + `usePlace`, the tab remembering the screen you were on, the carousel spot kept.

## What changed

- **`components/leans/LeansShell.tsx`**: now a thin column on `PageShell` (document scroll, sticky header, footer, nav reserve, `usePlace`). It keeps only the Leans column width (`wide` 1040 / `twoColumn` 840 / 600) and passes `ready` + `place` through; the list (`wide`) gets the header hairline. The locked shell, inner scroll `<main>` (`touch-action`, `overscroll-behavior: contain`) and `mainRef` are gone. `LeansTitleBar` is now just the row (PageShell supplies the `<header>`, background and safe-area pad).
- **`components/navigation/PageShell.tsx`**: new optional `place` prop, passed to `usePlace(ready, place)` (extra state kept with the spot).
- **`components/leans/useKeepPlace.ts`** → `_to-delete/2026-12-15-leans-keep-place/` (replaced by `usePlace`).
- **`LeansScreen`**: `ready` = both views' data in (as before); the per-view spot (`spots` ref, from the instant-toggle work) reads / writes `window.scrollY` instead of `main.scrollTop`. `history.replaceState` view switches unchanged; `usePlace` saves each view under its own URL (`/leans`, `/leans?view=props…`), so Back / a tab return lands on that view's spot.
- **`GameScreen`**: "Show all lines" rides with the spot via `place` (`extra` / `onRestore`, as before). **`PropScreen` / `PlayerScreen`**: `ready` once their data is in (they had no spot keeping before; now Back to them restores too).
- **`LeansHeader`, `LeansLoading`**: inner rows only (no own `<header>`); the loading fallback passes `ready={false}`.
- **View state that changes the page's height** (`useViewState`, rule 6): a game card's open "N props" list (`leans:game-props:<id>`), the game screen's open line card and team compare (`leans:game:<id>:line|stats`).
- **Tests:** `e2e/navigation.spec.ts` "Leans on document scroll (phase 5)"; `e2e/leans.spec.ts` instant-toggle guard now reads `window.scrollY`.
- **Docs:** `docs/design-system.md` §9.5 (Header row, Storage row: the stale `pare:leans-place:v1` / `useKeepPlace` line now names the shared `pare:place:v1:` key). `/privacy` and the `CLAUDE.md` privacy row already named `pare:place:v1:` (phase 2): no change.

Net: one more hand-written shell and one page-local spot keeper gone (2 of the 9 shells left: Home `ScheduleScreen`, `CompareWorkspace`). Data hooks, `lib/leans/*` and caches unchanged.

## Verified

- Full `npm run verify` (2026-12-15): typecheck, lint, unit (1082), build ✓; browser tests 263 passed, 47 skipped (live-data skips), 0 failed; all 20 phase-5 runs passed (5 tests × Chromium + WebKit, phone + iPad). The new unit case (`place.test.ts`: Games / Props spots per view URL) was added after that run and passes on its own (1083).
- A first run failed the instant-toggle guard (Games spot 600 → 221): Playwright's `click()` "scrolled into view" the Props button sitting in the sticky header (inside the root's `scroll-padding-top`), moving the window before the tap. A finger doesn't do that; the test now taps at the button's box (`page.mouse.click`).
- New e2e (Chromium + WebKit, phone + iPad, live data; skips when ESPN gives too little): the list scrolls the window, header at top, list clears the nav, Leans lit · Back from a game → the list at its spot and the carousel's scrollLeft · Props view → Compare → Leans → `/leans?view=props`, same spot · a game screen → Compare → Leans → the same game at its spot; tap Leans there → the list; tap again → top · a prop screen scrolls the window with a sticky Back header, Back → the Props board.
- Guard kept green: "Games ⇄ Props is instant and keeps both views" (no `_rsc` request, same nodes, each view's own spot), plus the axe checks on both views.

## Decisions (Claude's call, flagged)

- **Open "N props" lists, open line card and team compare are kept for the session** (memory, `useViewState`), not just the spot. Same call as Leaders' open cards (phase 3) and My Team's open rows (phase 4): they change the page's height, so without them the restored spot lands on other cards. A reload resets them.
- **`LeansShell` kept as a thin column** over `PageShell` instead of inlining the width wrapper in five screens.
- **Per-view spots stay a small ref in `LeansScreen`** (this visit only), not a new shared API: `usePlace` already keeps each view's URL for Back / tab return; the ref only covers toggling inside one visit.

## Open risks

- The prop page's folds (player vs defense, team compare, "More stats", "How Pare makes a lean") are not kept: Back to a prop page from a game it links to lands on the spot with the folds closed.
- The `/leans` Suspense fallback (`LeansLoading`) also mounts `usePlace`. It only renders in the server HTML (Next never suspends `useSearchParams` on a client navigation), so it can't eat a return mark; the e2e Back / tab-return tests cover it.
- Keyboard focus on a sticky-header control may scroll the window the same way (shared `scroll-padding-top`, all moved pages): check in the final review.
- Device check (Kobe): Safari toolbar collapses on the Leans list and a game / prop page · status-bar tap to top · Games ⇄ Props still instant, each view's spot kept · Back from a game / prop → list spot + carousel spot · iOS app + PWA + iPad portrait / landscape · the WeekControl popover and prop-row sheets over a scrolled page.
