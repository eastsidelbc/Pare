# Plan: native navigation (document scroll + one navigation contract + cleanup)

Date: 2026-12-15 · Branch: `plan/native-scroll` (worktree `..\Pare-audit-bottom-gap`) · Status: **plan only, not approved to build**
Folder: [`2026-12-15-native-scroll/`](2026-12-15-native-scroll/): **`AUDIT.md` (findings, read first)**, `DECISIONS.md`, `HANDOFF.md`, `PROMPT.md`
Background: audit [`leans/reports/05-bottom-gap-audit.md`](leans/reports/05-bottom-gap-audit.md) (branch `audit/bottom-gap`, not merged), dev note [`../devnotes/2026-12-13-viewport-test.md`](../devnotes/2026-12-13-viewport-test.md)

## Goal

Pare should move like a native tab app, on pare.gg, the home-screen app (PWA) and the iOS app (App Store later):

- Safari's toolbar shrinks when you scroll and the content fills the screen.
- Every tab keeps your spot, your filters and its data while the app is open. Coming back is instant.
- Every pushed screen has a back button and (in the iOS app) a swipe back.
- One written rule set decides all of this. Pages use shared pieces instead of their own logic.

Removing code is the default: the locked shell, the `--app-h` script, per-page scroll memory and duplicate shells go. Nothing loads everything at launch; no extra splash (decided 2026-12-15, `DECISIONS.md`).

## Root cause (summary; details and file:line in `AUDIT.md`)

- **Scroll:** the document never scrolls (`globals.css:230,235`); each page scrolls its own `<main>` box, so Safari never collapses its toolbar (A1). The fixed-height shells are copied 9 times (A3).
- **Navigation:** no rule for tab taps, pushed screens or Back. Standings / About / Privacy have no back button and the iOS app has swipe-back off, so you can get stranded (B1, B2). Each page keeps (or loses) its spot and filters its own way (B4, B5).
- **Data:** six "keep the data" mechanisms with five timers; no loading screens, so some tab taps look frozen (C1, C2).

## The navigation contract (the global rule set)

**Principle (Kobe, 2026-12-15): "a scrolling site with nav bars to navigate", natural, no redundant code, no conflicting behaviors. It must feel smooth and native everywhere it runs:** the iOS app (App Store), iOS Safari, the home-screen app, and other browsers (Chrome on Android, desktop browsers).

- **Use the platform's own scrolling, don't rebuild it.** The page scrolls itself, so Back, momentum, bounce, status-bar tap to top and the Safari toolbar all behave the way that device expects. The iOS app is a WebKit view, the same engine as iOS Safari, so smooth in Safari ≈ smooth in the app. The app adds the native touches the browser can't: swipe back and bounce (phase 9).
- **Pare adds code only where the platform can't:** data that renders after load, remembering each tab.
- **Every phase should end with less scroll/nav code than it started with;** a page-local fix is a red flag.

This becomes a new section in `docs/design-system.md` (the single source) and is referenced from `CLAUDE.md`. Every page follows it; exceptions are listed in it.

1. **One scroller: the document.** Pages grow to their content and the window scrolls. Headers are `position: sticky; top: 0` with the safe-area pad. The bottom nav stays `position: fixed`. Content ends with `padding-bottom: calc(var(--nav-reserve) + 16px)`. **Exception:** Compare (phone pager and iPad 2×2) stays a fit-screen page sized from `dvh`. Horizontal carousels keep their own `scrollLeft`.
2. **Every route belongs to one tab.** Route → tab map in one file. Pushed screens light up their tab: Leans game / prop / player → Leans; Standings, Your Teams, About, Privacy → Home.
3. **Tab tap:**
   - Another tab → that tab's **last screen**, at its **last spot**.
   - The tab you're on, on a pushed screen → the tab's first screen.
   - The tab you're on, already on its first screen → scroll to top (instant under reduced motion).
4. **Pushed screens** always have a back button in the header. Back = real history back when you came from inside Pare, else the tab's first screen (today's Leans `titleBarBack`, made global). The iOS app allows edge swipe back.
5. **Scroll spot** is kept per screen URL for the session (this tab only): restored on Back and on tab return, **after the screen's data has rendered**, and after Next's own jump to top. A fresh visit (a link to a new screen) starts at the top.
6. **View state** (toggles, filters, sub-tabs) is kept per screen for the session. Shareable state goes in the URL (Leans view and side already do); the rest in memory.
7. **Data:** once a screen's data loads it is kept in app memory for the session and shown instantly on return, then refreshed in the background when older than the freshness table in `CLAUDE.md`. One shared hook owns "kept + stale + refresh on return/foreground". After the first screen paints, other tabs warm up when the phone is idle. Never load everything up front.
8. **Loading:** a tap always changes the screen at once: the tab's skeleton (`loading.tsx` or in-screen) on a first visit, kept data after that. No blank or frozen taps.
9. **Overlays and sheets** lock the page behind them with one shared hook while open, and close with their own control or a swipe down.
10. **Edges:** native bounce on. Safari's pull-to-refresh is allowed (it's the browser's). The PWA has none.

## Shared pieces (built once, used by every page)

| Piece | Replaces | Notes |
|---|---|---|
| `PageShell` (`mode: 'document' \| 'fit'`) | 9 copied shells (A3), `--app-h` heights (A2) | Sticky header slot, content, `SiteFooter`, nav reserve. Sets `--header-h`. |
| Route → tab map + tab memory (last URL per tab) | nothing today (B3) | Used by `BottomNav` for rule 3. |
| `usePlace(ready)` | `useKeepPlace` + `placeMemory` (Leans), `ScheduleProvider.scrollTopRef` (Home), nothing on other tabs | Window scroll + carousel `scrollLeft` + extra state, per URL, sessionStorage; restore after `ready` and after Next's top jump. Logic moves from `lib/leans/placeMemory.ts` to `lib/navigation/`. |
| `BackButton` | `LeansTitleBar` back logic, the `<Link href="/">` in Your Teams | `titleBarBack` moves to `lib/navigation/`. |
| `useScrollLock` | nothing (D1) | Used by `BottomSheet`, `FirstLaunch`, `CompactTeamSelector`, `CompactRankingDropdown`. |
| `useKeptData` (or one cache helper) | the per-feature caches and timers (C1) | Phase 8. Data-layer change, own ADR section. |
| CSS: `html { scroll-padding-top: var(--header-h) }`, `html:has(.doc-scroll) body { overflow: visible }` | `body { overflow: hidden }` during rollout | The `:has()` gate is CSS-only: no flash, no JS. Removed in cleanup. |

## Phases (each = own branch off `main` → `npm run verify` → ship → Kobe checks on device → CHANGELOG + dev note)

0. **Rules + ADR (docs only).** `docs/adr/2026-12-15-native-navigation.md`; the contract as a new `docs/design-system.md` section; edit `CLAUDE.md:27` and `design-system.md:450` in place; vault brain doc only if Kobe says so. Merge to `main` (docs only: pull on the Mac, no deploy).
1. **Spike: Standings on document scroll.** `PageShell` (document mode), the `:has()` gate, `--header-h` + `scroll-padding-top`, sticky header, `BackButton` (Standings is a pushed screen), view toggle `window.scrollTo`. Device check: Safari toolbar collapses · status-bar tap to top · PWA fills on 10 cold launches · iOS app · iPad portrait + landscape · back button. **Go / no-go for the whole plan.**
   - **1b. Home quick wins** (Claude's recommendation; they don't need document scroll, so they ship right after the spike, own branch): cards animate in only the first time they appear, never on a return (AUDIT C5); neighbor weeks load ahead in the background so a fast scroll never reaches an empty area (AUDIT C6).
2. **Navigation foundations + pushed screens.** Route → tab map, tab memory + tab-tap rules in `BottomNav`, `usePlace`, `useScrollLock` in the 4 overlays. Move About, Privacy, Your Teams, error pages to `PageShell` + `BackButton`. Standings keeps its view and spot. **Nav glass (Kobe, 2026-12-15):** the bottom pill gets its own token `--nav-pill-bg` ≈ `rgba(3,4,8,0.75)` + `backdrop-filter: blur(12px)` (+ `-webkit-`), so the page shows through like Safari's glass buttons; header capsules keep `--nav-bg`. Check inactive labels (`--glass-off`) still read ≥ 4.5:1 over bright rows (raise the tint if not) and that scrolling under the pill stays smooth on iPhone (blur was removed in perf Pass 4). Update the design-system Nav row and the `--glass-off` contrast note.
3. **Leaders.** Document scroll; `JumpNav` on the window; `LeaderCard` jump via `scroll-padding`; fantasy mode kept; spot kept.
4. **My Team.** Document scroll; sticky filter row and pinned panel offset by `--header-h`; position filter kept; `LeagueSwitcher` / `PinnedPanel` heights from `dvh`.
5. **Leans.** List + game / prop / player on `PageShell` + `usePlace` (replaces `useKeepPlace`); tab remembers the screen you were on; carousel spot kept.
6. **Home** (riskiest: week prepend / append with scroll correction, week strip hide, jump to week, toolbar resize events). `ScheduleProvider.scrollTopRef` → `usePlace`; Home ↔ Compare keeps the spot.
7. **Compare.** `PageShell` fit mode sized from `dvh` (no `--app-h`); tab memory; ambient pause listens on the window.
8. **Data and loading.** `loading.tsx` per tab; Next client router cache (`staleTimes`, read `node_modules/next/dist/docs` first: it may be experimental in 15.5); one kept-data helper; `MyTeamProvider` moves to the root layout; idle warm-up of Standings and Leaders. ADR section + Kobe's OK (data layer).
9. **iOS app** (Mac, `~/Pare-ios`, Xcode): `allowsBackForwardNavigationGestures = true`, bounce on. Can run any time after phase 2.
10. **Cleanup.** Remove the `:has()` gate, `body { overflow: hidden }`, the `--app-h` script, the PWA `100lvh` block (only if the device retest says so), dead `useKeepPlace` / `placeMemory`, dead CSS and the test page (`AUDIT.md` §F). Everything removed goes to `_to-delete/<date>-<what>/`.

## Risks

- **Home is the hard one.** Scroll correction while weeks load above you, plus Safari firing resize while its toolbar shrinks. Done last before Compare; can stay on the inner box behind the gate if it fights back.
- **Scroll lock on iOS Safari** is fiddly (the page can still move behind a sheet). One hook, tested on device in phase 2.
- **Next's jump to top** (`layout-router.js:212`) can race the restore. `usePlace` restores after it; covered by e2e.
- **Sticky header + Safari toolbar + safe areas:** watch for a gap or a jump at the top. The PWA top blur (black-translucent status bar) is a separate issue.
- **Compare stays fit-screen,** so in Safari it keeps the area behind the toolbar (the "black bar"). Accepted for now; revisit after the rollout.
- **Memory:** keeping each tab's data is small at Pare's size. Leans already does it.
- **No `next` / `react` bump.** Full `npm run verify` each phase anyway.

## Verification (each phase)

- **Automated:** `npm run verify` green. New `e2e/navigation.spec.ts` grows each phase, on iPhone 393 and iPad 834:
  - the page scrolls the document (`scrollHeight > innerHeight`, `window.scrollY` moves); the header stays visible; the nav doesn't cover the last row;
  - scroll, switch tab, come back → same `scrollY`; tap the active tab → top;
  - pushed screen → back button → previous screen at its spot;
  - sheet open → the window doesn't scroll.
  - Unit tests: route → tab map, tab memory, `titleBarBack`, `usePlace` restore rules.
- **Engines:** Playwright runs **Chromium only** today (`playwright.config.ts:31`), at iPhone/iPad sizes; that is not Safari's engine. Approved 2026-12-15: a WebKit project for `e2e/navigation.spec.ts`, added in phase 1 (WebKit already downloaded on the Windows box; no new npm dependency). Playwright's WebKit is close to Safari, not identical, so the device check stays the final word.
- **Device (Kobe):** iPhone Safari, PWA cold launches, iOS app, iPad portrait + landscape; one pass in Chrome (Android phone if available, else desktop Chrome with a phone-sized window).
- **Smooth:** no layout jump on return, no replayed animations, no empty area on fast scroll, 60fps scroll on iPhone (Safari Web Inspector timeline if something feels heavy).
- **Docs:** CHANGELOG bullet + dev note per phase; `HANDOFF.md` updated.

## Later (Kobe wants to try after this plan)

- **Shrinking nav pill:** Pare's bottom nav shrinks on scroll down and returns on scroll up, like the iOS 26 tab bar in Swift apps. Needs document scroll first (this plan), then a mockup round.

## Out of scope

- Server data freshness (the freshness table stays as it is).
- Native (SwiftUI) screens; the iOS app stays a web wrapper.
- The PWA status-bar style (`black-translucent`), unless Kobe asks.
