# Nav simplify phase K: kept Leans data shows on the first render

Date: 2026-12-16 · Branch `feat/nav-k-kept-data` · Plan: [`../plans/2026-12-16-nav-simplify.md`](../plans/2026-12-16-nav-simplify.md) (phase K, D3 = yes)

## Why

Returning to the Leans tab showed the top of the page for 4–5 frames (up to ~700 ms) before jumping back to your spot,
with no network at all. The data was in memory (`lib/leans/client.ts` memo), but the memo only held **promises**, so
`useWeekPropLines`, `useLeansBundle` and `useGameMarketLoad` started as `null` and filled in from an effect a few
renders later. `ready` flipped late, so `usePlace` restored late.

## What changed

- `lib/leans/client.ts`: the memo also keeps the **last resolved value per key** (`{ at, value }`, any age; failures are
  never kept). Exported `peekLeansBundle` / `peekGameMarket` / `peekWeekPropLines` / `peekWeekMatchups`.
- The three hooks seed their `useState` from the kept copy, so the first render is `ready`. The effect still runs
  the same fetch: within the 10-min TTL it gets the same promise (no request), past it it re-asks in the background
  while the old copy stays on screen. A same-value result doesn't set state again (no extra render).
- `useLeansBundle`'s `loadedAt` now starts at the kept copy's load time (not "now"), so the stale-on-return re-ask
  still fires 10 min after the data actually loaded.
- `components/leans/useWeekGames.ts`: the `/api/schedule` fallback (a week Home's store hasn't loaded) seeds the same way.
- Freshness table unchanged: same fetches, same TTLs, same timers. No hook signature change, no fetch-layer change.
- Hydration-safe: the kept maps are empty on the server and on the first page load, so only client navigations
  (tab return, Back) start from them.
- `flash-probe.cjs` got a file-level `no-require-imports` disable (same as `ecosystem.config.cjs`): it failed lint, so
  `npm run verify` and CI would have gone red.

## Sweep: other client hooks (`useState(null)` next to a module cache)

| Hook / provider | Kept copy read on first render? |
|---|---|
| `useGameSummary` | yes already (`cache.get(eventId)` in the initializer) |
| `NflStatsProvider`, `Last4StatsProvider`, `ScheduleProvider` | mounted in `app/layout.tsx`, never unmount: nothing to seed |
| `useMyTeamLive` | not a gate for `ready` |
| **`MyTeamProvider`** | **no.** Mounted in `app/myteam/layout.tsx`, so it unmounts on leave; `phase` starts `'boot'` and reads `localStorage` + `LastSession` in an effect. This is the probe's 2 Fantasy frames (no username). Not changed here: the plan dropped moving it to the root, and K's list was the Leans hooks. Possible small fix if Kobe wants it: seed `phase` / prefs / bundle in the initializers **only when `lastSession` is set** (it's only set after a mount, so never on the hydration render). |

## Verification

- `lib/leans/__tests__/clientKept.test.ts`: kept after load (with time), null market kept ≠ never loaded, copy
  outlives the TTL and a re-ask replaces it, a failed load isn't kept.
- Shipped: merge `8be079e`, CI green, deployed (health `8be079e`, live JSON checks ✓).
- `npm run verify`: typecheck ✓ · lint ✓ · unit ✓ · build ✓ · Playwright 339 passed / 47 skipped.
- `flash-probe.cjs` (iPhone 14 Pro size; Chromium at 4× CPU slowdown). "Frames" = frames not on the spot after the tap.

| Return | Before, pare.gg `c9741aa` (Chromium / WebKit) | After, local prod build (Chromium / WebKit) | After, pare.gg `8be079e` (Chromium / WebKit) |
|---|---|---|---|
| Leaders (via Home) | 1 / 1 | 1 / 1 | 1 / 1 |
| **Leans (via Leaders)** | **5 frames, +698 ms / 4 frames, +353 ms** | **1 frame, +19 ms / 1 frame, +61 ms** | **1 frame, +18 ms / 1 frame, +61 ms** |
| Home (via Leaders) | 1 / 1 | 1 / 1 | 1 / 1 |
| Fantasy (via Home, no username) | 2 / 2 | 2 / 2 | 2 / 2 |
| Leans list, browser Back | 0 / 0 | 0 / 0 | 0 / 0 |

The 1 frame left on every tab return is cause 1 (Next scrolls to the top before paint, `usePlace` restores after) →
phase P.

## Open risks

- A kept copy older than 10 min shows first, then refreshes in place (same as staying on the tab). Props graded in
  between appear a moment later.
- Probe = Playwright on Windows, not a real iPhone. Kobe's device check is final (Leans tab return, Back from a game /
  prop).
