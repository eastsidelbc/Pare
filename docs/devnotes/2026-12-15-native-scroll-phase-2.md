# Native scroll phase 2: navigation foundations, pushed screens, glass nav pill

Date: 2026-12-15 · Branch: `feat/native-scroll-phase-2` · Plan: [`../plans/2026-12-15-native-scroll.md`](../plans/2026-12-15-native-scroll.md) (phase 2) · Contract: `docs/design-system.md` §10 · Audit: [`../plans/2026-12-15-native-scroll/AUDIT.md`](../plans/2026-12-15-native-scroll/AUDIT.md) (B2–B5, D1)

## Why

Phase 1 proved document scroll on Standings. Before the big pages move (Leaders, My Team, Leans, Home), the contract needs its shared pieces: one route → tab map, tab memory and tab-tap rules, a spot keeper for document-scroll pages, view state that survives leaving a screen, one scroll lock for overlays, and Back on every pushed screen (AUDIT B2: About / Privacy had none, Your Teams' "back" was a new history entry that looped). Kobe also wanted to see more of the page through the nav pill (DECISIONS 2026-12-15 "Nav glass").

## What changed

- **`lib/navigation/tabs.ts`** (new): route → tab map (Standings, Your Teams, About, Privacy, unknown → Home; `/leans/*` → Leans), `tabTapAction` (switch / root / top) and the session tab memory (last URL per tab, in memory).
- **`components/BottomNav.tsx`**: lit tab from the map (Home lights on Standings, About, …); another tab → its last screen (the link's `href` is that screen) marked as a return so it lands at its last spot; the tab you're on → its first screen, or scroll to top when already there (instant under reduced motion). `STANDINGS` swap-back export removed (Standings is Home's, rule 2; staged in `_to-delete/2026-12-15-nav-standings-item/`). **Glass:** `--nav-pill-bg` 75% tint + `--nav-pill-blur` 12px; inactive labels `--nav-pill-off` (`#8a91a0`) via a scoped `--glass-off` override.
- **`lib/navigation/place.ts` + `usePlace.ts`** (new): scroll spot per URL in sessionStorage (`pare:place:v1:<url>`), restored only on a return (popstate or a tab return via `markReturn`), after `ready` and after Next's jump to top; only the screen's own scrolls are saved (a leaving page's clamp / Next's jump are ignored by pathname). Storage helpers moved here from `lib/leans/placeMemory.ts` (now tip flags only); Leans' `useKeepPlace` uses the shared helpers and return mark, so a Leans tab return also lands at its spot (Leans moves onto `usePlace` in phase 5).
- **`PageShell`** calls `usePlace(ready)`: every moved page keeps its spot. **`PageTitle`** (new): the H1 Inline row with optional Back, shared by Standings, About, Privacy, error, 404.
- **`lib/navigation/viewState.ts`** (new): `useViewState(key, initial)`, in-memory per session. Standings' Division / Conf / Playoffs / Splits view uses it.
- **`lib/navigation/scrollLock.ts`** (new): `useScrollLock(open)`, ref-counted `overflow: hidden` on `<body>` (the window keeps its spot, sticky headers stay put; desktop scrollbar width padded back). Used by `BottomSheet`, `FirstLaunch`, `CompactTeamSelector`, `CompactRankingDropdown` (the last two drop their own copies).
- **`BackButton`**: `fallbackHref` optional, default = the tab's first screen from the map.
- **About, Privacy, Your Teams, `error.tsx`, `not-found.tsx`** → `PageShell` + Back (locked shells and `--app-h` heights gone from these five). Your Teams' `<Link href="/">` loop is gone; it now also ends with the site footer like every PageShell page.
- **`/privacy`**: session-storage line now names `pare:place:v1:` (every screen, Back and the bottom tabs); effective date December 15, 2026. `CLAUDE.md` privacy fact updated.
- **Docs:** `docs/design-system.md` §9 Nav (glass, `--nav-pill-off` contrast), Nav row, §10 shared-pieces list; `CLAUDE.md` routes line.

Net: the two page shells, two inline body locks and the Leans popstate listener are gone; one map, one spot keeper, one lock.

## Verified

- `npm run verify` (2026-12-15): typecheck, lint, unit (1076), build ✓; browser tests 199 passed, 47 skipped (live-data skips), 0 failed. A first full run hit `EADDRINUSE :3100` (the previous verify's server was still shutting down) and was discarded. `e2e/navigation.spec.ts` grows to cover: About / Privacy / Your Teams / 404 scroll the window with a sticky header, Back and Home lit; Back on a shared link → Home; Back → previous screen at its spot; pushed screen lights its tab (Standings → Home, Leans prop → Leans); Compare and back via the Home tab → Standings, same view, same spot; tap Home on Standings → `/`; a fresh visit starts at the top; the pill is 75% + blur(12px); the first-launch picker locks the body and unlocks on Skip. Chromium + WebKit, phone + iPad.
- Unit: `lib/navigation/__tests__/` tabs (map, tap rules, memory), place (storage, return mark), scrollLock (stacking, scrollbar pad), viewState.
- Contrast (computed, WCAG): `--glass-off` over the 75% tint on a blurred 75% gold-bright row 3.3:1 (fails); `--nav-pill-off` 4.5:1 there, 6.5:1 on a dark row.

## Decisions (Kobe approved, 2026-12-15)

- **Inactive nav labels got a lighter grey instead of a thicker tint (Kobe's call).** The plan said "raise the tint if not ≥ 4.5:1". Keeping `--glass-off` would need ≥ 94% tint (today's look, no visible glass) to pass over bright rows; a pill-only `--nav-pill-off` keeps Kobe's 75% glass and passes AA. Inactive tabs read slightly brighter than before. Kobe kept it.
- **Leans restores its spot on a tab return too (Kobe's call).** `useKeepPlace` reads the shared return mark, so tapping Leans from another tab lands on the Leans screen you left, at its spot (was the top on purpose before). Kobe kept it; Leans moves fully onto `usePlace` in phase 5.
- **View state lives in memory** (rule 6 "the rest in memory"); a reload resets it, like the tab memory.
- **Scroll to top on the current tab's first screen** works on document-scroll pages only; Leaders, My Team, Leans, Home get it when they move (phases 3–6).

## Open risks

- **Scroll lock on iOS Safari** (plan risk): `overflow: hidden` on body is reported to stop touch scrolling on recent iOS; older iOS ignored it. Today only the first-launch picker opens over a document-scroll page in practice (none of the moved pages has a sheet yet), so check it on device when Leaders / My Team move.
- **Blur cost** while scrolling under the pill (perf Pass 4 had removed it): check 60fps scroll on iPhone (Standings, About).
- Tab return relies on our restore, not the browser's.
- Tab memory and view state reset on reload / cold launch (session only, by design).
