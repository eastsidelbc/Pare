# Plan: native page scroll (screen fill + navigation overhaul + cleanup)

Date: 2026-12-15 · Branch: `plan/native-scroll` (worktree `..\Pare-audit-bottom-gap`) · Status: **plan only, not approved to build**
Folder: [`2026-12-15-native-scroll/`](2026-12-15-native-scroll/) — `PROMPT.md` (resume prompt), `DECISIONS.md`, `HANDOFF.md`
Background: audit [`leans/reports/05-bottom-gap-audit.md`](leans/reports/05-bottom-gap-audit.md) (branch `audit/bottom-gap`, not merged), dev note [`../devnotes/2026-12-13-viewport-test.md`](../devnotes/2026-12-13-viewport-test.md)

## Goal

Pare should behave like a native page. On pare.gg in Safari the bottom toolbar should shrink when you scroll and the content should fill the screen, the way it does on other sites. The home-screen app (PWA) and the iOS shell should still fill the screen. The approach takes code away (the locked app shell and its viewport workarounds) rather than adding more.

## Root cause (confirmed with on-device readings, 2026-12-14)

- **The document never scrolls.** `body { overflow: hidden }` is in `app/globals.css` (~L234), with `overscroll-behavior-y: none` just above it. Every page is a fixed-height box (`height: var(--app-h, 100dvh)`) with an inner `<main class="flex-1 min-h-0 overflow-y-auto">`.
- **iOS Safari collapses its toolbar only when the document scrolls.** Pare's inner box scrolls, the document doesn't, so the toolbar stays full size.
- **Safari readings** (iPhone 14 Pro, from the test page `/debug/viewport`):
  - `innerHeight` was 695 and `screen` was 852. The toolbar zone is about 98pt.
  - Bars sized `100lvh`, `100vh` and the screen height were clipped at 695.
  - **So CSS height alone can't fill the screen.** Only document scroll can.
- **The "black bar" in Safari** is the area behind Safari's floating toolbar.

## Why this is the native fix

Native document scroll gives us these for free:

- The Safari toolbar collapses.
- Tapping the status bar scrolls to the top. This is believed to work only with document scroll; **verify on device**.
- The browser and Next restore the scroll position on Back.
- The edges bounce like a normal page.

It also removes several workarounds:

- `body { overflow: hidden }` and the `overscroll-behavior` locks.
- The `--app-h` inline script in `app/layout.tsx` (~L112–125). It works in Safari but stays unset in the PWA.
- The fixed-height page shells.
- Possibly the PWA `html { height: 100lvh }` fix at the end of `globals.css`. It exists only because the shell is locked; **retest before removing it**.
- Possibly most of `useKeepPlace` / `placeMemory`, if native restoration is good enough.

## Scope: files tied to the inner scroll box

**Files that use `var(--app-h`** (page shells):

- **App pages:** `app/about/page.tsx`, `app/error.tsx`, `app/leaderboards/page.tsx`, `app/not-found.tsx`, `app/privacy/page.tsx`
- **Page screens:** `components/compare/CompareWorkspace.tsx`, `components/leans/LeansShell.tsx`, `components/myteam/MyTeamShell.tsx`, `components/schedule/ScheduleScreen.tsx`, `components/standings/StandingsScreen.tsx`
- **Favorites:** `components/favorites/FavoritesSheet.tsx`, `FirstLaunch.tsx`, `YourTeamsScreen.tsx`
- **My Team:** `components/myteam/LeagueSwitcher.tsx`, `PinnedPanel.tsx`
- **Not in scope:** `components/debug/ViewportTest.tsx` (test page, goes to `_to-delete`)

Overlays and sheets might keep a viewport height on purpose; decide per file.

**Code that scrolls the inner box today** (refs, `onScroll`, `scrollIntoView`, IntersectionObserver roots, restore):

- **Compare:** `components/compare/CompareWorkspace.tsx`
- **Leaders:** `components/leaderboards/JumpNav.tsx`, `LeaderCard.tsx`
- **Leans:** `components/leans/GameScreen.tsx`, `LeansScreen.tsx`, `LeansShell.tsx`, `useKeepPlace.ts`, `lib/leans/placeMemory.ts`
- **My Team:** `components/myteam/MyTeamShell.tsx`
- **Home:** `components/schedule/ScheduleProvider.tsx` (saved scroll spot), `ScheduleScreen.tsx` (week strip collapse, jump to week)
- **Standings:** `components/standings/StandingsScreen.tsx`

**Chrome:**

- `components/BottomNav.tsx` is already `position: fixed`, so it stays.
- Page headers become `position: sticky; top: 0` with a `safe-area-inset-top` pad.
- Content keeps `padding-bottom: calc(var(--nav-reserve) + 16px)`.

**Exception: the Compare swipe pager** (`MobileCompareLayout`) is a horizontal pager. It fits the screen and keeps its own panes. Make it work without `--app-h` (for example `100dvh` minus the header), or leave it as the one locked page. Decide in the spike.

## Approach (phased; each phase = its own branch, verify, Kobe checks on device)

0. **Plan + approval** (this doc). Kobe signs off on the rule change. Record it as an architecture decision record: `docs/adr/2026-12-xx-native-document-scroll.md`. Then update the CLAUDE.md app-shell line. That edit counts as asked for once Kobe approves.
1. **Spike on Standings** (simplest page). The global part is safe for the other pages because `body` scroll only matters when a page overflows the document:
   - Drop the body lock behind a page-level class (e.g. `html.doc-scroll`) so the other pages are unaffected.
   - Turn the Standings shell into normal flow with a sticky header.
   - Check on device: Safari toolbar collapses · status-bar tap to top · PWA fills on a cold launch (10 launches) · iOS shell (`~/Pare-ios`) · iPad portrait + landscape · Back keeps the scroll spot.
2. **Rollout, one page per step:** About/Privacy/errors → Leaders (jump nav, restore) → My Team → Leans (place memory) → Home (week strip collapse, jump to week, `ScheduleProvider` scroll spot; Home ↔ Compare keeps its spot) → Compare (pager decision).
3. **Cleanup** once every page uses document scroll:
   - Remove `body { overflow: hidden }`, the `html.doc-scroll` gate and the `--app-h` script.
   - Remove the PWA `100lvh` block if the device retest shows it isn't needed.
   - Remove the dead `useKeepPlace` / `placeMemory` parts.
   - Remove the test page: `app/debug/`, `components/debug/`, `e2e/viewport.spec.ts`, the About link, and the `lib/__tests__/pwaFullHeight.test.ts` (if that block goes).
   - Everything removed goes to `_to-delete/<date>-<what>/`.
   - Fix the stale PWA standalone utilities in `globals.css` (~L278–325). They hold `overscroll-behavior: contain` and the off-token `rgba` shadow.
   - Side note: the `manifest.json` colors `#0f172a` are off-token.

## Risks

- **Pull-to-refresh and bounce come back in Safari.** That's normal browser behavior. Standalone PWAs have no pull-to-refresh.
- **Sticky header with the Safari toolbar and safe areas:** watch for a gap or jump at the top. In the PWA there's a slight blur at the top today (black-translucent status bar). It's unrelated but worth checking again.
- **Scroll restoration across tab switches:** the App Router restores on Back/Forward. Switching tabs from the bottom nav is a new navigation, so the scroll spot needs a rule (keep today's behavior per page).
- **IntersectionObserver `root`:** anything observing the inner box must switch to the viewport (`root: null`).
- **Fixed overlays and sheets:** need their own scroll lock while open (body scroll now matters).
- **`next`/`react` aren't changing:** no extra bump gate, but run the full `npm run verify` each phase.

## Verification (each phase)

- **Automated:** `npm run verify` green. Add or adjust Playwright checks:
  - The document is scrollable on the migrated page (`scrollHeight > innerHeight`, `window.scrollY` moves).
  - The header stays visible after scrolling.
  - The nav doesn't cover the last row.
- **Device (Kobe):** iPhone Safari, the PWA (cold launches), the iOS shell, iPad portrait and landscape.
- **Docs:** CHANGELOG bullet + dev note for each phase. HANDOFF.md updated.
