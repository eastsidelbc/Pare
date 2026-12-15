# Native scroll phase 1: Standings spike

Date: 2026-12-15 · Branch: `feat/native-scroll-standings` · Plan: [`../plans/2026-12-15-native-scroll.md`](../plans/2026-12-15-native-scroll.md) (phase 1) · Contract: `docs/design-system.md` §10 · ADR: [`../adr/2026-12-15-native-navigation.md`](../adr/2026-12-15-native-navigation.md)

## Why

The document never scrolled (every page scrolled its own `<main>` box), so iOS Safari never shrank its toolbar and pushed screens like Standings had no way back in the PWA / iOS app (AUDIT A1, B2). Standings is the go / no-go spike for the whole plan: least scroll code, and it tests the back button.

## What changed

- **`components/navigation/PageShell.tsx`** (new): the shared shell. Sticky header with the safe-area pad, content grows, ends `calc(var(--nav-reserve) + 16px)` above the fixed nav, `SiteFooter` inside. Publishes the header height as `--header-h` on `<html>` (ResizeObserver). Document mode only; Compare's fit mode joins in phase 7.
- **`app/globals.css`** (end of file): rollout gate `html:has(.doc-scroll)`: body stops clipping (`overflow-y: visible`, so the window scrolls), bounce back on, `scroll-padding-top: var(--header-h)`, `--bg-deep` behind the bounce. Standalone (PWA): `overscroll-behavior-y: contain` (bounce, no pull-to-refresh). CSS only, no flash. Removed in cleanup (phase 10).
- **`components/navigation/BackButton.tsx`** + **`lib/navigation/back.ts`** (new): `backAction` (was Leans' `titleBarBack`) + one entry URL per page load, recorded by `BottomNav` (root layout). Came from inside Pare → `router.back()`; opened from a link → `fallbackHref`.
- **`components/standings/StandingsScreen.tsx`**: on `PageShell`, Back in the header, view switch `window.scrollTo`. Locked shell, `mainRef`, `--app-h` height gone.
- **`components/leans/LeansShell.tsx`**: `LeansTitleBar` uses `BackButton`; its own entry-URL copy removed. Same behavior: the entry is now the first URL of the visit (any page) instead of the first Leans URL; both give "real Back" for anything reached inside Pare.
- **`playwright.config.ts`**: `iphone-393-webkit` + `ipad-834-webkit` projects, `e2e/navigation.spec.ts` only, local / verify only (CI installs Chromium alone; adding WebKit there needs a workflow edit + PAT with `workflow` scope).
- **`e2e/navigation.spec.ts`** (new): window scrolls (not `<main>`), header stays at top, `--header-h` set, last section clears the nav, view switch → top, Back (from Home and from a direct link).
- Tests moved: `titleBarBack` cases → `lib/navigation/__tests__/back.test.ts`.

## Verified

- `npm run verify` (2026-12-15): typecheck, lint, unit, build ✓; browser tests 141 passed on the first full run with 6 navigation-spec failures (first-launch picker blocked the Home click; WebKit read `--header-h` before hydration). Spec fixed; `npm run verify -- e2e/navigation.spec.ts` → 16 / 16 on Chromium + WebKit, phone + iPad.
- Device (Kobe): Safari toolbar collapses · status-bar tap to top · PWA fills on 10 cold launches · iOS app · iPad portrait + landscape · Back. **Go / no-go for the plan.**

## Open risks

- The PWA `html { height: 100lvh }` block (2e2a45b) still applies; body overflow now goes to the viewport, so it should be harmless, but cold launches must be rechecked (AUDIT A9).
- iOS app: bounce is still off natively (`WebView.swift`) and no swipe back until phase 9; Back button covers the stranding.
- Bottom nav doesn't light Home on Standings yet (route → tab map is phase 2).
- Standings' view still resets when you leave (phase 2, `usePlace`).
