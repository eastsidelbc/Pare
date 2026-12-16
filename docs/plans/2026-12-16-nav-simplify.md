# Plan: navigation simplification (kept data first, then delete)

Date: 2026-12-16 · Worktree `..\Pare-audit-bottom-gap` · Status: **approved 2026-12-16 (D1 keep spot, D2 tap row, D3 yes); build phase by phase. K shipped 2026-12-16 ([dev note](../devnotes/2026-12-16-nav-k-kept-data.md)); P built 2026-12-16 ([dev note](../devnotes/2026-12-16-nav-p-spot-before-paint.md)); N built 2026-12-16 ([dev note](../devnotes/2026-12-16-nav-n-compare-full.md)); A built 2026-12-16 ([dev note](../devnotes/2026-12-16-nav-a-active-pill.md)); H built 2026-12-16 ([dev note](../devnotes/2026-12-16-nav-h-home-tap-row.md), look B picked in [`DECISIONS.md`](2026-12-16-nav-simplify/DECISIONS.md)); 9 confirmed: nothing built, app swipe back / bounce still off = open call ([dev note](../devnotes/2026-12-16-nav-9-ios.md)); 10 built ([dev note](../devnotes/2026-12-16-nav-10-cleanup.md)); all phases built, ready to ship**
Folder: [`2026-12-16-nav-simplify/`](2026-12-16-nav-simplify/): `DECISIONS.md` (Kobe's calls), `PROMPT.md` (resume), `flash-probe.cjs` (the measurement)
Replaces phases 8–10 of [`2026-12-15-native-scroll.md`](2026-12-15-native-scroll.md). Context: [`../devnotes/2026-12-16-native-scroll-review-fixes.md`](../devnotes/2026-12-16-native-scroll-review-fixes.md)

## Goal (Kobe, 2026-12-16)

"As natural as possible, least code." The browser and Next do the work wherever they can. Pare keeps only what the
platform can't do. If keeping your spot fights the browser, drop it.
Not Sleeper-app level (Kobe, 2026-12-16): in iOS Safari, the best that stays natural. A leftover platform limit gets
reported as one (dev note + final message), not worked around.

## The flash, measured

`flash-probe.cjs` on pare.gg (`c9741aa`), iPhone 14 Pro size, read-only. Steps: scroll a tab, tap another tab, tap
back, sample `window.scrollY` every frame.

| Return | Chromium (4× CPU slowdown) | WebKit | Network on return |
|---|---|---|---|
| Leaders (via Home) | 1 frame at the top, spot at +24 ms | 1 frame, +40 ms | none |
| Home (via Leaders) | 1 frame, +22 ms | 1 frame, +60 ms | none |
| Fantasy (via Home, no username) | 2 frames, +17 ms | 2 frames, +77 ms | none |
| **Leans (via Leaders)** | **5 frames, +725 ms** | **4 frames, +351 ms** | none |
| Leans list, **browser Back** from a game | **0 frames** (lands on the spot) | **0 frames** | — |

Two causes, both in our code:

1. **Order.** A Link push runs Next's scroll-to-top before paint (`layout-router.js` `handlePotentialScroll`, from
   `componentDidMount`: `htmlElement.scrollTop = 0`). `usePlace` restores in a passive `useEffect`, after paint. So
   at least one frame always shows the top. Every tab return has this.
2. **Kept data that starts empty.** Leans keeps its data in memory (`lib/leans/client.ts` module `Map`), but
   `useWeekPropLines`, `useLeansBundle` and `useGameMarketLoad` start as `useState(null)` and fill in from an effect.
   With no network at all, `ready` still flips several renders late. That's the long Leans flash. Fantasy with a real
   username wasn't measured (it's Kobe's personal Sleeper login). `MyTeamProvider`'s `LastSession` seeds at once, so
   the gap should be small. Check it on device.

Browser Back has no flash. On `popstate` Next doesn't scroll (the restore reducer leaves `focusAndScrollRef` off), and
`history.scrollRestoration` stays `auto`, so the browser puts the spot back. **Native already does Back. We only need to
handle tab returns.**

## What the platform does (and what it doesn't)

- **Browser:** restores the spot on Back/forward (`scrollRestoration: auto`), but only for the window and only if the
  page is just as tall at that moment. It never restores on a forward navigation, and a bottom-nav tap is one. It never
  restores inner scrollers (carousel, Compare panes).
- **Next 15.5 (ours):** a Link/`router.push` scrolls to the top unless it gets `scroll={false}` / `{ scroll: false }`.
  That flag is official API and the clean way to own a return. The router cache keeps static pages 300 s
  (`staleTimes.static`) and dynamic pages 0 s, which is why Leaders returns with no network and Standings
  (`force-dynamic`) fetches again on every visit. Pages unmount on leave, so their React state is lost.
- **Next 16 (`cacheComponents`):** keeps up to 3 visited routes alive in React `<Activity>` (hidden, state and inner
  scroll kept) ([docs](https://nextjs.org/docs/app/guides/preserving-ui-state)). That would delete most of
  `useViewState` and the pane spots. But it needs a `next` + `react` bump (a stop-and-ask item), and 3 routes < 5 tabs.
  **Later, own plan.**
- **Safari:** no scroll anchoring (`overflow-anchor`). WebKit bug 171099 has been open since 2017
  ([caniuse](https://caniuse.com/css-overflow-anchor)). So Home's prepend math can't be handed to the browser.
- **Instagram web.** Not verified this session; this is general knowledge only. It's a single-page app. Loaded posts
  stay in a client store, so switching tabs doesn't fetch again. Back keeps your place. Tapping the tab you're on goes
  to the top. That matches our contract. The lesson is **data in memory first, then the spot is cheap**.

## Every scroll / nav / keep path, and its fate

| Path | Lines | Platform equivalent | Fate |
|---|---|---|---|
| `usePlace` + `place.ts` (spot per URL) | 221 | Back: browser. Tab return: none. | **Shrink to ~90.** Restore before paint with `scroll={false}`. Leave Back to the browser (no `popstate` restore). Keep spots in memory, not sessionStorage (tab memory is memory-only anyway; after a reload the browser handles Back). Move `extra` / `onRestore` (Leans "Show all lines") to `useViewState`. Keep carousel `scrollLeft` + Compare panes (Kobe's call 2026-12-16). |
| `markReturn` / `consumeReturn` | ~20 | none | Keep. It is how "tab return" differs from "fresh visit". The `popstate` listener goes. |
| Tab memory (`tabs.ts`, BottomNav capture listener) | 79 + 10 | none (native tab bars only) | Keep. |
| `arrivals` + `BackButton` (iOS per-tab stacks) | 55 + 41 | `history.back()` | Keep (Kobe's call 3, 2026-12-16). `router.replace(up)` gains `{ scroll: false }`. |
| `useViewState` (16 call sites) | 42 | none in Next 15 (Activity in Next 16) | Keep. Also takes over Leans' `showAll` from `usePlace`. |
| `ActivePill` handoff (`lastSpot`, `HANDOFF_MS`, framer `animate`) + 6 `LayoutGroup` no-ops | 106 + 12 | CSS `transition: transform` | **Rewrite smaller (~45):** one pill per control, always mounted, moved to the active item's `offsetLeft/Width` with a CSS transition. No unmount handoff, no timing window, no framer. Reduced motion via `@media`. Remove the 6 `LayoutGroup` wrappers. |
| Home prepend anchor (arm → settle → anchor → skeleton re-anchor) | ~70 of `ScheduleScreen` | `overflow-anchor` (not in Safari) | **D2 = tap row (approved).** a "Week N−1" row at the top that loads the week on tap. Content goes above the row, and your eyes are already there, so nothing needs anchoring. Deletes arm/settle/anchor/skeleton re-anchor. |
| Home week strip hide, edge append, jump-to-week | rest of `ScheduleScreen` | none | Keep (append below never moves you). |
| Compare pane spots (`data-pane-key`) | ~20 | none (inner scrollers) | Keep (Kobe's call). |
| Leans carousel `scrollLeft` | ~5 | none | Keep. |
| Next scroll-to-top on push | — | Next | Keep for fresh visits. Off (`scroll={false}`) only for return taps. |

Net: about **−200 lines** of scroll/nav code (−270 with D2 = tap row), and the flash goes away instead of being covered up.

## Phases (each: own branch off `main` → `npm run verify` → ship → Kobe checks on device → CHANGELOG + dev note)

**K. Kept data shows on the first render** (old phase 8, re-scoped; data hooks only, no fetch-layer change, no hook
signature change. Kobe's OK because it touches data hooks).
- Each client data hook reads its in-memory copy in its `useState` initializer, so a return renders full data at once.
  Leans: `useWeekPropLines`, `useLeansBundle`, `useGameMarketLoad` (`useWeekGames` already reads the schedule store first; check its fetch fallback). Then sweep every client hook
  (`grep useState(null` next to a module cache) and list any other one in the dev note.
- Stale copies still refresh in the background on the existing timers (freshness table unchanged).
- **Dropped from old phase 8:** the shared `useKeptData` helper (a rewrite of caches that already work), moving
  `MyTeamProvider` to the root (`LastSession` already makes returns instant), idle warm-up (Link prefetch already warms
  static tabs in prod), `staleTimes` (Standings stays `force-dynamic` = instant standings, Kobe's freshness rule).
  `loading.tsx` only for Standings, and only if a device tap feels frozen (measure first).
- Done when: probe shows the Leans return ≤ 1 frame (the cause-1 frame is left for phase P).

**P. Spot before paint, Back to the browser** (`usePlace` shrink).
- BottomNav: return taps (`switch` / `root`) get `scroll={false}`. BackButton's up gets `router.replace(up, { scroll: false })`.
- `usePlace`: restore in `useLayoutEffect` when `ready` on the first render (before paint). If it's not ready yet, go
  to the top in the layout effect and restore once ready (today's behavior, now the rare case). Delete the `popstate`
  listener and storage (memory `Map`). Move `showAll` to `useViewState`.
- New e2e from the probe: on every tab return, every frame is on the spot (0 wrong frames), Chromium + WebKit. Also
  Back with data kept lands on the spot.
- Done when: probe shows 0 wrong frames on all rows, and Back still passes with the `popstate` restore gone.

**N. Compare "8 tabs full" notice** (small, independent; can ship any time).
- Today two paths fail silently at 8 comparisons. The Compare deep link (`CompareWorkspace` effect,
  `addComparison` → `null`) shows whatever was active. Home's "Open full" (`MatchupAccordion`) pushes `/compare` the
  same way.
- Move `MAX_COMPARISONS_NOTICE` from `components/myteam/notice.ts` to `lib/comparisons/` (one source). Compare shows
  the same toast My Team uses ("Compare is full (8 tabs) — close one first", 2.2 s, `role="status"`). Home's path
  passes it through (`/compare?full=1`, consumed like the deep link) or keeps the user on Home with the toast. Pick the
  simpler one in the build; recommended: stay on Home + toast (no navigation that does nothing).
- e2e: 8 open → deep link → toast, no 9th tab; 8 open → Open full → toast.

**A. ActivePill rewrite** (above). e2e: the existing slide tests (nav no vertical move, Standings capsule slides) must
still pass unchanged.

**H. Home prepend → tap row** (D2 approved). Mockup round first (iPhone + iPad), since it's visible UI.

**9. iOS app:** unchanged (swipe back = history back = the browser's own restore).

**10. Cleanup:** as before (the `:has()` gate, `body { overflow: hidden }`, the `--app-h` script, dead CSS, the
`/debug/viewport` test page) + anything P/A/H left unused. Everything removed goes to `_to-delete/<date>-<what>/`.

Order: **K → P → N → A → H → 9 → 10.** K first because P's pre-paint restore only helps when data is already there.

## Risks

- **Leaving Back to the browser** depends on the page being full height when `popstate` lands. K makes that true for
  kept data. A screen whose data isn't kept (first visit then Back after a reload) may land short. The e2e covers
  Leans + Leaders. If it fails, keep a 10-line `popstate` restore as a fallback.
- **`scroll={false}` with data not ready** would show the new tab at the old tab's offset for a frame. P avoids that by
  going to the top in the layout effect when not ready.
- **Safari's toolbar** changes `innerHeight` during restore. Device check on iPhone Safari + the iOS app.
- Probe numbers come from Playwright Chromium/WebKit on Windows, not a real iPhone. Kobe's device check is final.

## Verification

- `npm run verify` each phase. `node docs/plans/2026-12-16-nav-simplify/flash-probe.cjs chromium|webkit` against
  pare.gg after each deploy: before/after numbers go in the dev note.
- Kobe on device: tab returns (all 5 tabs, Fantasy with his login), Back from Leans game/prop, Compare at 8 tabs, pill
  slide.

## Out of scope

Next 16 / React `<Activity>` (own plan, a `next`/`react` bump). Shrinking nav pill (later list). Server freshness.
