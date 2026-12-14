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
