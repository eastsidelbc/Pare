# Native scroll phase 3: Leaders on document scroll

Date: 2026-12-15 · Branch: `feat/native-scroll-phase-3` · Plan: [`../plans/2026-12-15-native-scroll.md`](../plans/2026-12-15-native-scroll.md) (phase 3) · Contract: `docs/design-system.md` §10 · Audit: [`../plans/2026-12-15-native-scroll/AUDIT.md`](../plans/2026-12-15-native-scroll/AUDIT.md) (A1, A3, A5 Leaders, A7, B4, B5)

## Why

Leaders still scrolled its own `<main>` box in a fixed-height shell: Safari's toolbar never shrank, the spot was lost on every tab switch (the browser can't restore an inner box), and the fantasy TOT / PPG mode reset (AUDIT B4, B5). `JumpNav` and `LeaderCard` each found "their" scroll box by walking the DOM (AUDIT A5), and jumps would land under a sticky header (A7). Leaders is also the first **tab root** on document scroll, so it's the first page where "tap the tab you're on → top" works.

## What changed

- **`app/leaderboards/page.tsx`**: on `PageShell` (bordered) + `PageTitle label="Leaders"` with the jump capsule on the right. The locked shell (`--app-h` height, `overflow-hidden`), the inner scroll `<main>` (`overflow-y-auto`, `touch-action`, `overscroll-behavior: contain`) and the page's own `SiteFooter` are gone (PageShell supplies them). Spot kept by PageShell's `usePlace` (server-rendered data → ready at once).
- **`components/navigation/PageTitle.tsx`**: `gutter="tight"` (12px sides) so Leaders keeps its 12px gutter (§9.3) on the shared title row.
- **`components/leaderboards/JumpNav.tsx`**: listens on the window (scroll + wheel / touch / key unlock) instead of `closest('main')`; "current section" is measured from the sticky header's bottom (the `<header>` around the capsule). The rule moved to a pure `currentSection.ts` (unit-tested). Anchors land below the header through the shared `scroll-padding-top: var(--header-h)`.
- **`components/leaderboards/LeaderCard.tsx`**: `scrollPaneTop` (walked up to the first `overflow: auto` parent) removed; on collapse the card scrolls back only if its top is under the header (read from the root's `scroll-padding-top`), and `scrollIntoView({ block: 'nearest' })` lands it just below. Open / closed state via `useViewState('leaders:open:<section>:<key>')`.
- **`components/leaderboards/FantasyBoards.tsx`**: mode via `useViewState('leaders:fantasy', 'total')` (contract rule 6).
- **Docs:** `docs/design-system.md` §9.3 (header on PageShell, jumps, kept mode / open cards).

Net: no page-local scroll code left on Leaders (two DOM walks to find a scroller and the shell gone); the page uses `PageShell`, `PageTitle`, `useViewState` only.

## Verified

- `npm run verify -- e2e/navigation.spec.ts` (2026-12-15): typecheck, lint, unit, build ✓; 88 / 88 navigation tests on Chromium + WebKit, phone + iPad. Full `npm run verify`: typecheck, lint, unit, build ✓; browser tests 223 passed, 47 skipped (live-data skips), 0 failed.
- New e2e (`e2e/navigation.spec.ts`, "Leaders on document scroll (phase 3)"): the window scrolls, header at top, last section clears the nav, Leaders lit; a DEF jump lands below the header and lights DEF, scrolling back lights the first section; Compare → Leaders keeps the spot, PPG and an open card; tap Leaders on Leaders → top; closing a long card that slid under the header brings it back below. Skips only when ESPN gave no boards.
- Unit: `components/leaderboards/__tests__/currentSection.test.ts`.

## Decisions (Claude's call, flagged)

- **Open "All 25" cards are kept for the session too**, not just the fantasy mode and spot. Without it a return lands on a shorter page, so the saved spot points at different rows. Same rule 6 (view state in memory); a reload resets it.
- **`PageTitle` got a `gutter` option** instead of Leaders keeping its own header markup, so the H1 Inline row has one source and Leaders keeps its 12px gutter.

## Open risks

- Jump links still add `#lb-…` history entries (as before): Back after a few jumps walks through them before leaving Leaders. The spot keeper ignores the hash (`currentUrl` = path + query).
- Device check (Kobe): Safari toolbar collapses on Leaders · status-bar tap to top · jump capsule lights the right section while scrolling with the toolbar shrinking · iOS app + PWA + iPad portrait / landscape · glass pill smooth over the dense rows.
