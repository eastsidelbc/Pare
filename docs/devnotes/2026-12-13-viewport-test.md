# 2026-12-13 — Temporary screen-fit test page (`/debug/viewport`)

Branch: `debug/viewport-test` (worktree `..\Pare-audit-bottom-gap`, off `origin/main`; the audit report stays on `audit/bottom-gap`).

## Why
Kobe sees a black bar at the bottom of every page in the **home-screen app (PWA)**, but not in Safari on pare.gg. The audit (`docs/plans/leans/reports/05-bottom-gap-audit.md`) found no layout difference in code. Every shell is `height: var(--app-h, 100dvh)`, with `--app-h` = `window.innerHeight` read at launch. The likeliest cause is a short reading at PWA launch, but that's unproven. Kobe asked to test instead of guessing, from his phone (no Mac mini at hand, so no Web Inspector).

## What changed
- `app/debug/viewport/page.tsx`: route, `noindex`.
- `components/debug/ViewportTest.tsx`: 8 fixed full-height bars (A `100dvh`, B `100svh`, C `100lvh`, D `100vh`, E `100%`, F `top:0 + bottom:0`, G `--app-h` as today, H screen height via JS) over a page painted `--gold` while the test is open (restored on leave). A panel shows standalone yes/no, innerWidth/innerHeight, outerHeight, html clientHeight, visualViewport, screen, availHeight, DPR, `--app-h`, safe-area insets, and each bar's measured bottom. It re-measures on resize, on visualViewport resize, 600ms after open, and on a button.
- `app/about/page.tsx`: temporary link "Screen-fit test (temporary)". The Home gear opens About on the web/PWA.
- `e2e/viewport.spec.ts`: renders 8 bars + readings; bar F bottom = innerHeight; About link.

## How to read the result
- A bar touching the bottom edge → that rule fills the screen. The fix = use it in the shells, ideally pure CSS, which lets the `--app-h` script go away.
- Gold under a bar → that rule is short; the page itself goes lower.
- Black under every bar → the strip is outside the page (iOS view), not a CSS height problem.
- `--app-h` < the screen height in the readings → H1 (short launch reading) confirmed.

## Verified
`npm run verify` (see the final message for the summary). The device result is pending Kobe's screenshot.

## Risks / cleanup
- Public but unlinked except from About; `noindex`. No data, no storage, no third parties.
- **Delete** `app/debug/`, `components/debug/`, `e2e/viewport.spec.ts` and the About link once the fix ships (to `_to-delete/` per repo rule).

## Round 2: result 1 + toggles (branch `debug/viewport-toggles`)
- Screenshot 1 (iPhone 14 Pro, home-screen app): `innerHeight` **793**, `screen` **852**, top safe area **59**: the page area is the screen minus the status bar but starts at the top, so the bottom 59pt is never drawn. Bars B/C/D/H (852 tall) were cut at 793, so taller shells alone can't fix it. `--app-h` read "(unset)": the launch script's value doesn't stick, and shells fall back to `100dvh` (793).
- Added 2 toggles on the test page that set `<html>` height (`body` 100%) while it's open: **1** `100lvh`, **2** `calc(100% + env(safe-area-inset-top))`. The winner is the toggle that makes the B/C/D/H letters show at the bottom edge. e2e checks the toggles set and clear the `<html>` height.
- Verified: `npm run check` + `npm run verify -- e2e/viewport.spec.ts` (types, lint, unit, build, the 6 viewport e2e runs).

## Round 3: result 2 + the fix (branch `fix/pwa-full-height`, 2026-12-14)
- Screenshots (bad launch, iPhone 14 Pro PWA): Home stopped 59pt short. Toggle **1** (`html` 100lvh) and toggle **2** (`100% + top inset`) both flipped iOS to `innerHeight` / visualViewport **852**: every bar except B (`100svh`, 793 by definition) reached the bottom edge, including A (`100dvh`) and G (`--app-h` → `100dvh` fallback), which the real shells use.
- Kobe also reports launches alternate good/bad: an iOS launch race, not a per-page difference (that's why the Leans game page once looked fine).
- **Fix:** `@media all and (display-mode: standalone) { html { height: 100lvh } body { height: 100% } }` at the end of `app/globals.css` (unlayered, so it wins). Picked 1 over 2: on a good launch 100lvh = 852 (no change), while 2 would make the root 911 (taller than the screen). Standalone-only: in Safari, 100lvh is taller than the visible area while the toolbar shows.
- Guard: `lib/__tests__/pwaFullHeight.test.ts` (rule present, standalone-only; test browsers can't emulate iOS standalone).
- Test page kept one more round: its "Off" now means the shipped CSS.
- **Not verifiable off-device:** that the rule works when it's in the CSS from launch (the toggles applied it after launch), plus good launches, iPad and landscape. Kobe uses the app; a bad launch → `/debug/viewport` with Off → want `innerHeight 852`. Rollback: `npm run deploy -- --rollback`.
- Open: the `--app-h` launch script's value reads "(unset)" in the PWA. Shells fall back to `100dvh`. Left alone (out of scope); a candidate for removal later.
