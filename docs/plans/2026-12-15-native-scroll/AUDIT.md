# Audit: navigation, scroll and loading (native-app behavior)

Date: 2026-12-15 · Branch `plan/native-scroll` · Base `2a4e0ea` (= `origin/main` on this date) · Read-only audit, no code changed.
Plan that acts on it: [`../2026-12-15-native-scroll.md`](../2026-12-15-native-scroll.md).

**Question:** why do Pare's pages feel unlike a native app (Safari toolbar never collapses, tabs lose their spot, some screens reload or strand you), and is there one global rule set that fixes it?

**Short answer:** each page has its own scroll box, its own "keep my place" logic, its own data cache and its own back behavior. They were added one fix at a time and now disagree. There is no single navigation rule. The fix is one written contract plus a few shared pieces, then each page is moved onto them.

Severity: **Blocker** = breaks a feature, App Store risk, or the plan fails without it · **Strong** = visible misbehavior · **Note** = cleanup / consistency.

---

## A. Scroll model

**A1 · Blocker · The document never scrolls.** `app/globals.css:230` (`overscroll-behavior-y: none` on html/body) and `:235` (`body { overflow: hidden }`). Every page is a fixed-height box with an inner `<main class="flex-1 min-h-0 overflow-y-auto">`. iOS Safari collapses its toolbar only when the document scrolls, so it never collapses. On-device readings: `docs/devnotes/2026-12-13-viewport-test.md`.

**A2 · Strong · 15 files size themselves off `--app-h`** (set by the inline script `app/layout.tsx:114–125` from `window.innerHeight`):
- Page shells: `app/about/page.tsx:18`, `app/leaderboards/page.tsx:67`, `app/privacy/page.tsx:32`, `components/compare/CompareWorkspace.tsx:306`, `components/favorites/YourTeamsScreen.tsx:84`, `components/leans/LeansShell.tsx:45`, `components/myteam/MyTeamShell.tsx:21`, `components/schedule/ScheduleScreen.tsx:321`, `components/standings/StandingsScreen.tsx:86`
- Error pages (min-height): `app/error.tsx:12`, `app/not-found.tsx:8`
- Overlays: `components/favorites/FavoritesSheet.tsx:31`, `components/favorites/FirstLaunch.tsx:41`, `components/myteam/LeagueSwitcher.tsx:65`
- Inner list: `components/myteam/PinnedPanel.tsx:66`
- Also `100dvh`: `app/compare/page.tsx:17` (Suspense fallback), `app/global-error.tsx:14`.

**A3 · Strong · Seven copies of the same page shell.** About, Privacy, Leaders, Standings, Your Teams, Home, plus `LeansShell` and `MyTeamShell` all hand-write header + `<main>` scroll region + footer. Any scroll rule has to be changed in 9 places. No shared `PageShell`.

**A4 · Blocker · Compare scrolls in many boxes, on every width.** Phone pager panes `components/mobile/MobileCompareLayout.tsx:188` and `CompareWorkspace.tsx:378`; iPad 2×2 panes `components/compare/CompareQuadrants.tsx:130` (each quadrant scrolls on its own); blank picker `components/compare/BlankComparePicker.tsx:162`. Compare is a fit-screen page by design, so it is the one exception, phone **and** iPad.

**A5 · Strong · Scroll code bound to `<main>`** (must point at the window after the switch):
- Home `components/schedule/ScheduleScreen.tsx`: restore `:146`, jump to week `:155` / `:214` (`scrollIntoView` block start), load-more anchor `:168` / `:189`, `onScroll` `:235–304` (week strip hide, active week, prepend/append weeks), handler bound at `:399`.
- Leaders `components/leaderboards/JumpNav.tsx:51` (finds the scroller with `closest('main')`, scroll/wheel/touch listeners `:78–80`); `LeaderCard.tsx:64` + `scrollPaneTop` `:123` (walks up to the first `overflow: auto` parent).
- Leans `components/leans/useKeepPlace.ts:71–96` (listens on `<main>`, restores `main.scrollTop`), `LeansScreen.tsx:57` (`mainRef.scrollTo` on view switch).
- Standings `StandingsScreen.tsx:82` (`mainRef.scrollTo` on view switch).
- Compare `CompareWorkspace.tsx:152` (ambient pause listens for scroll on the workspace, capture).
- Fine as is: IntersectionObservers in `components/mobile/CompactPanel.tsx:137` and `components/ui/StormCrackle.tsx:276` already use the viewport (no `root`).
- Fine as is: horizontal scrollers `WeekStrip.tsx`, `FilterRow.tsx` (own `scrollLeft`).

**A6 · Strong · Sticky elements pinned to the scroll box.** `components/myteam/FilterRow.tsx:74` (`sticky top-0`), `components/myteam/PinnedPanel.tsx:35` (`sticky top-14`). Under document scroll they stick to the screen top, behind the page header. Needs one `--header-h` value.

**A7 · Strong · Jump targets will land under a sticky header.** Home jump to week (`scrollIntoView({ block: 'start' })`), Leaders `LeaderCard.tsx:64`. Fix once with `html { scroll-padding-top: var(--header-h) }`.

**A8 · Note · Bounce is disabled in three places that disagree with "native".** CSS `overscroll-behavior-y: none` (`globals.css:230`), standalone `overscroll-behavior: contain` (`globals.css:289`), iOS app `webView.scrollView.bounces = false` + `alwaysBounce* = false` (`ios/Pare/WebView.swift:37–39`).

**A9 · Note · The PWA full-height fix is tied to the locked shell.** `globals.css:583–586` (`html { height: 100lvh } body { height: 100% }`, standalone only, 2e2a45b). Probably still harmless under document scroll (body overflow is visible, so the overflow goes to the viewport) but must be retested on cold launches before keeping or removing.

## B. Navigation (tabs, pushed screens, Back)

**B1 · Blocker (App Store) · No swipe-back in the iOS app.** `ios/Pare/WebView.swift:41` `allowsBackForwardNavigationGestures = false`. Combined with B2, a user in the iOS app can only leave Standings / About / Privacy through the bottom nav. Every iOS user expects an edge swipe back. Leans' code comment ("the iOS swipe fires popstate", `useKeepPlace.ts:13`) is true in Safari, not in the app.

**B2 · Strong · Pushed screens have no back button, or a fake one.**
- Standings (`StandingsScreen.tsx:88–104`, opened from Home `ScheduleScreen.tsx:346` and the footer): no back button and no active tab in the nav (not in `ITEMS`, `BottomNav.tsx:43`). You are stranded unless the browser has a Back button (Safari does; the PWA and the iOS app don't).
- About / Privacy (`app/about/page.tsx`, `app/privacy/page.tsx`): no back button.
- Your Teams (`YourTeamsScreen.tsx:90`): "Back to Home" is a `<Link href="/">`, a **new** history entry, not a back. Back after it returns to Your Teams (a loop).
- Leans pushed screens do it right: `LeansTitleBar` (`LeansShell.tsx:63–70`) goes back if you came from inside the app, else to the parent (`lib/leans/url.ts:29`). This is the pattern to make global.

**B3 · Strong · Tab taps follow no rule.** `BottomNav.tsx:84` is a plain `<Link>` per tab:
- Tapping the tab you are on does nothing (native: pop to the tab's first screen, then scroll to top).
- Leaving Leans from a game screen and tapping Leans again opens the Leans list, not the game you were on (native: each tab remembers its last screen).

**B4 · Strong · Scroll spot on return differs per page** (the "sometimes it doesn't stay" report):

| Page | Tab switch away and back | Back (history) |
|---|---|---|
| Home | kept (`ScheduleProvider.scrollTopRef`, layout-level) | kept |
| Leans list / game | **top**, on purpose (`useKeepPlace.ts:9–10`) | kept (sessionStorage, after data) |
| Leaders | top | top (inner box; browser can't restore it) |
| Standings | top | top |
| My Team | top | top |
| Compare | n/a (fit-screen; panes reset) | n/a |

**B5 · Strong · View state is lost on tab switch.** Local `useState` that resets when you leave: Standings division/conference (`StandingsScreen.tsx:75`), Leaders fantasy mode (`FantasyBoards.tsx:34`), My Team position filter (`MyTeamScreen.tsx:59`). Leans keeps its view and side in the URL (`LeansScreen.tsx:55,63`, `router.replace`), which survives. Home's open game lives in `ScheduleProvider` (survives). Compare's tabs live in localStorage (survive).

**B6 · Note · Next jumps to the top on every push.** `node_modules/next/dist/client/components/layout-router.js:212` sets `htmlElement.scrollTop = 0` (Next 15.5.29). Harmless today (the document never scrolls); after the switch, every tab that keeps its spot must restore **after** this runs. Next 15.5 sets no `history.scrollRestoration`, so the browser restores on Back, but only if the content is already there (B4/C3).

## C. Data and loading

**C1 · Strong · Six different "keep the data" mechanisms, five timers.**
- Layout contexts (survive every navigation): `ScheduleProvider` (week cache, 5 min `WEEK_STALE_AFTER_MS`), `NflStatsProvider` (10 min), `Last4StatsProvider` (10 min + idle prefetch).
- Module-level memo: Leans `lib/leans/client.ts:20–33` (10 min `cacheTtlMs`), My Team `lastSession` (`MyTeamProvider.tsx`, 10 min).
- Route provider: `MyTeamProvider` is mounted in `app/myteam/layout.tsx`, so it unmounts on every tab switch (data survives only through the module copy).
- Server components refreshed by `useRefreshOnReturn` (`lib/hooks/useRefreshOnReturn.ts`): Leaders 10 min, Standings 60 s.

Each works; together there is no one place that says "a tab's data is kept for X and refreshed when Y".

**C2 · Strong · Tab taps can look frozen.** No `loading.tsx` anywhere and no `staleTimes` in `next.config`. Standings is `force-dynamic` (`app/standings/page.tsx:15`), so each tap waits for the server (with ESPN) before anything changes on screen. Leaders is ISR (static, prefetchable).

**C3 · Strong · Back restores only if the content is already rendered.** Leans and Home render their lists after client data arrives, so the browser's own restore fires too early. Keeping a "restore after ready" step (today `useKeepPlace`, `ScheduleScreen.tsx:146`) is required, not optional. The plan's "possibly remove most of `useKeepPlace`" is wrong.

**C4 · Note · No warm-up of other tabs.** Only L4 is prefetched on idle (`Last4StatsProvider.tsx:59`). Next `<Link>` prefetch covers route code and static pages only.

## C (continued). Home smoothness (Kobe's report, 2026-12-15: "cards animate in again… when scrolling down really fast it's dark and has to load")

**C5 · Strong · Home cards replay their entrance on every return.** `components/schedule/MatchupAccordion.tsx:102–103` (`initial={{ opacity: 0, y: 8 }}` → `animate`) runs on every mount. The data is kept (`ScheduleProvider`), but the screen is rebuilt when you come back, so every card fades up again and it reads as a reload. Breaks design-system §9.8 ("play on change, then settle"). Fix: animate a card only the first time it appears in the session, never on a return.

**C6 · Strong · Fast scroll outruns week loading.** The next week is fetched only when you are within `EDGE_PX = 700` px of the bottom (`components/schedule/ScheduleScreen.tsx:50`, `:300`), one week at a time, after you get there. A fast flick reaches the end before `/api/schedule` answers, so you see an empty dark area or skeletons. Fix: keep neighbor weeks ready ahead of you (fetch the next and previous weeks in the background once the current one is shown; schedule data is small), and start earlier than 700 px.

## D. Overlays and sheets

**D1 · Blocker (once the document scrolls) · No shared scroll lock.** No dialog library; four hand-built fixed overlays: `components/ui/BottomSheet.tsx`, `components/favorites/FirstLaunch.tsx`, `components/mobile/CompactTeamSelector.tsx`, `components/mobile/CompactRankingDropdown.tsx`. Today the page behind can't scroll because nothing scrolls the document. After the switch it will, which is the hardest case on iOS. One `useScrollLock` hook, used by all four.

**D2 · Note · Sheet heights use `--app-h`** (A2). They should size from `dvh` (the visible height) once the script is gone.

## E. Rules and docs that conflict

**E1 · Blocker (process) · The rule is written in two places.** `CLAUDE.md:27` ("only the content region scrolls. No full-page scroll, no pull-to-refresh bounce") and `docs/design-system.md:450` ("only content scrolls"). Possibly the vault brain doc too (outside the repo). All need the same change, recorded in an ADR.

**E2 · Note · There is no written navigation rule** (tabs, pushed screens, back, scroll spot, loading). Each page invented its own (B2–B5).

## F. Dead or stale code found on the way

- `globals.css`: `@utility momentum-scroll` (`:40`), `.pwa-enhanced` (off-token `rgba` shadow) and `.web-only` in the standalone block (`:283–330`): no users in `app/` or `components/`.
- `public/manifest.json:7–8`: `#0f172a` colors, off-token.
- `/debug/viewport` test page (`app/debug/`, `components/debug/`, `e2e/viewport.spec.ts`, About link): remove after the device checks.
- `app/sandbox/myteam/page.tsx`: check whether it is still needed (not in nav).

## What is already right (keep)

- `BottomNav` is `position: fixed`, rendered once in the root layout (`app/layout.tsx`), never re-mounts.
- Leans: URL holds the view (`router.replace`, `scroll: false`); smart back button (`titleBarBack`); one client data cache shared by list → game → prop.
- Home: week cache + scroll spot in a layout provider; open game kept.
- Compare: tabs persisted (`lib/comparisons/persist.ts`), duplicates switch tabs.
- Freshness rules (`CLAUDE.md` table) stay as they are; this work changes **when screens show kept data**, not how fresh the server data is.
