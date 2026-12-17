# Nav simplify phase P: tab returns land on the spot before paint, Back left to the browser

Date: 2026-12-16 · Branch `feat/nav-simplify-rest` · Plan: [`../plans/2026-12-16-nav-simplify.md`](../plans/2026-12-16-nav-simplify.md) (phase P, D1 = keep the spot)

## Why

After phase K every tab return still showed the top of the page for 1 frame (Fantasy: 2) before jumping to your spot.
Cause 1 in the plan: a bottom-nav Link scrolled to the top before paint (Next's `handlePotentialScroll`), and
`usePlace` restored in a passive effect, after paint. Fantasy's second frame: `MyTeamProvider` (route-scoped, so it
unmounts on leave) booted in an effect, so `ready` came one render late.

## What changed

- `components/BottomNav.tsx`: the tab links get `scroll={false}`. Return taps (`switch` / `root`) no longer jump to the
  top; `top` taps were already `preventDefault`. A first visit to a tab is a `switch` too: `usePlace` puts it at the top.
- `components/navigation/BackButton.tsx`: the up path is `router.replace(up, { scroll: false })` (it already
  `markReturn`s, so it lands on the spot like a tab tap).
- `lib/navigation/usePlace.ts` + `place.ts` (221 → 125 lines):
  - Restore in `useLayoutEffect`. Ready on the first render (kept data) → the spot is set in the mount's layout pass,
    before paint. Not ready yet → the layout pass goes to the top (so `scroll={false}` never shows the old tab's
    offset) and the spot comes back once `ready` (the old behavior, now the rare case).
  - Spots live in a memory `Map` (`places`), not sessionStorage. Tab memory is memory-only anyway; after a reload the
    browser handles Back. No debounce timer (a `Map` write is cheap).
  - The `popstate` window restore is gone: Back / forward / the iOS swipe is the browser's own restore. A 5-line
    `popstate` **mark** stays (kind `'history'`): it only brings back what the browser can't see, the Leans carousel's
    `scrollLeft` and Compare's pane spots (`data-pane-key`). The existing e2e "Back from a game lands on the list at
    its spot, carousel spot too" needs it. The window is never touched on that path.
  - `markReturn` / `consumeReturn` kept (`consumeReturn` now returns `'tab' | 'history' | null`).
  - A tap records the spot too (capture `click`, as before). Without it a page scrolled before hydration (a fast
    scroll, a test) had no spot when you tapped away: found by the WebKit e2e.
  - `extra` / `onRestore` removed: Leans' "Show all lines" is `useViewState('leans:game:<id>:all')`, like the game
    screen's line card and team compare. Change: it now stays open for the session on any visit to that game, not only
    on a return.
- `components/myteam/MyTeamProvider.tsx` (initial state only, the fix the K dev note proposed, widened): a module
  flag `mountedBefore` is set by the first mount. A later mount (a client navigation, never the server or hydration
  render) reads the saved prefs and `LastSession` in its `useState` initializers: `ready` with the kept roster, `entry`
  with no username, `boot` with a username but no kept roster (then the same lookup as before). The probe row is "no
  username", where `lastSession` is never set, so seeding only on `lastSession` would not have fixed it. The mount
  effect is unchanged: same lookups, refresh timer, cache and signatures.
- `lib/leans/placeMemory.ts`: `KeyValueStore` + `localStore()` moved here from `place.ts` (only the Leans tip flags
  use them; `browserStore('local')` → `localStore()`).
- `app/privacy/page.tsx`: the `pare:place:v1:` sessionStorage sentence is replaced (spots are memory only, nothing
  saved); effective date December 16, 2026. `docs/design-system.md` §10 rule 5 + the Leans storage row updated.
  **Not edited (coordinator / Kobe):** the Privacy row in `CLAUDE.md` still lists sessionStorage `pare:place:v1:<url>`.
- Old code: `_to-delete/2026-12-16-place-storage/` (old `place.ts`, `usePlace.ts`, `place.test.ts`).

## Verification

- `npm run verify`: typecheck ✓ · lint ✓ · unit ✓ (1097 tests) · build ✓ · Playwright 359 passed / 47 skipped ·
  VERIFY PASSED.
- New e2e `e2e/navigation.spec.ts` "Tab returns land on the spot before paint (nav-simplify P)": samples
  `window.scrollY` every frame (the probe's method, ±40px) on Leaders via Home, Leans via Leaders, Home via Leaders,
  Fantasy via Home (no username), and Leans list → game → browser Back (data kept: no carousel skeleton). Runs on
  Chromium and WebKit (the config's `*-webkit` projects, local + verify; CI is Chromium only). Against pare.gg
  (old code) the 4 tab-return tests fail on both engines (1–2 wrong frames) and Back passes, so they catch the flash.
- `flash-probe.cjs` (iPhone 14 Pro size; Chromium at 4× CPU slowdown). "Frames" = frames not on the spot after the tap.

| Return | Before, pare.gg `52cf457` (Chromium / WebKit) | After, local prod build (Chromium / WebKit) | After, pare.gg `3a40545` (Chromium / WebKit) |
|---|---|---|---|
| Leaders (via Home) | 1 / 1 | **0 / 0** | **0 / 0** |
| Leans (via Leaders) | 1 / 1 | **0 / 0** | **0 / 0** |
| Home (via Leaders) | 1 / 1 | **0 / 0** | **0 / 0** |
| Fantasy (via Home, no username) | 2 / 2 | **0 / 0** | **0 / 0** |
| Leans list, browser Back | 0 / 0 | 0 / 0 (no `popstate` window restore) | 0 / 0 |

- Existing tab-memory / tab-tap / Back / pushed-screen / pane e2e pass unchanged.
- Seen while testing, not from this change: "Leaders … a jump lands the section below the sticky header" fails often
  on WebKit against a local prod build (6 of 8 runs on the build **without** this change, 8 of 8 pass on pare.gg). It
  passed in the verify run above. Worth a look in the cleanup phase.

## Open risks

- Back now depends on the page being full height at `popstate`. Leans + Standings are covered by e2e; a screen whose
  data isn't kept (first visit, then Back after a reload) may land short. Fallback if Kobe sees it on device: restore
  the window on the `'history'` mark too (a few lines in `usePlace`).
- A tab return to a screen that isn't `ready` on its first render shows the top until its data lands (then the spot).
  Fantasy with a real username and no kept roster (first visit) is that case; not probed (Kobe's login).
- Probe = Playwright on Windows, not a real iPhone; Safari's toolbar changes `innerHeight` during a restore. Kobe's
  device check is final (all 5 tabs, Fantasy with his login, Back from a Leans game / prop).
