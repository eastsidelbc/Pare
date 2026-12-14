# 05 — Bottom gap audit (AUDIT ONLY, no fixes)

## Assumptions (flagged)
- Kobe saw this on iPhone (14 Pro, iOS 18.6.2), likely in the iOS shell app (WKWebView loading pare.gg). Could also be Safari or the home-screen PWA. Check all three paths in code.
- Bug is on `main` (production). If it only reproduces on a feature branch, say which.

## The issue (Kobe's words, cleaned up)
- Leans tab → tap a game → the game's props page fills the screen all the way to the bottom. More content is visible.
- Every other page has a **black bar at the bottom**. They look cut short by comparison.
- Goal: find why they differ. Every page should use the full height like the game page does.

## Rules
- **Audit only. Do NOT change app code.** Kobe approves the fix after reading the report.
- Work on a separate branch without disturbing current work (prompt 03 may be mid-flight on the main working copy):
  - `git -C C:\Users\Soy\Documents\Repos\Pare fetch origin`
  - `git -C C:\Users\Soy\Documents\Repos\Pare worktree add ..\Pare-audit-bottom-gap -b audit/bottom-gap origin/main`
  - Do all reading in `..\Pare-audit-bottom-gap`.
- No browser screenshots or browser driving. Code reading, grep, and cheap checks only.
- No new dependencies. Git commands must never open an editor or pager (`-m`, `--no-edit`, `--no-pager`).

## What to check
1. **Route/layout tree.** Which layout wraps the tab pages (Home, Compare, Leans list, Leaders, Fantasy, etc.) and which wraps the Leans game page. Does the game page sit outside the shared tab layout or render its own full-height container?
2. **Bottom nav spacing.** Find the bottom tab bar. What padding/spacer do pages add for it (e.g. `pb-*`, `env(safe-area-inset-bottom)`, a spacer div)? Is it applied twice, applied where the nav is hidden, or missing on the game page?
3. **Height units.** `100vh` vs `100dvh` / `100svh` / `min-h-screen` / `h-screen` on html, body, main, and page wrappers. iOS `100vh` mismatches are a classic cause of a gap at the bottom.
4. **Background colors.** Is the "black bar" just html/body background showing under a shorter page surface (e.g. body `#000` vs page surface token)? Compare against tokens in `app/globals.css` `:root` and rules in `docs/design-system.md`.
5. **Viewport + safe area.** `viewport-fit=cover` in metadata/viewport export, `theme-color`, any `safe-area-inset-*` usage, standalone/PWA-only CSS.
6. **iOS shell.** In `ios/`: `PareWebView` (`scrollView.contentInsetAdjustmentBehavior`, `isOpaque`, `backgroundColor`), `RootView` (`.ignoresSafeArea`), launch color. Could the bar be the native view's background showing below the web content?
7. **Scroll container.** Do tab pages scroll inside an inner `overflow-y-auto` box with a fixed height, while the game page scrolls the document? That would explain "I can see more" on one page.

## Deliverable
Write `docs/plans/leans/reports/05-bottom-gap-audit.md` with:
- **Repro matrix**: every route → bar yes/no (from code), which layout wraps it, scroll container, bottom padding source.
- **Root cause**: file:line refs, plain-language explanation.
- **Proposed fix**: smallest change, ideally in ONE shared place. Show the diff as a snippet (not applied). List risks (iPad, landscape, PWA, iOS shell, pages with little content).
- **Kobe's check list**: what to look at on iPhone 14 Pro + iPad Pro 11 after the fix.
- **Open questions** for Kobe, if any.

Then:
- `git -C ..\Pare-audit-bottom-gap add docs/plans/leans/reports/05-bottom-gap-audit.md docs/plans/leans/prompts/05-bottom-gap-audit.md`
- `git -C ..\Pare-audit-bottom-gap commit -m "docs(leans): bottom gap audit report"`
- `git -C ..\Pare-audit-bottom-gap push -u origin audit/bottom-gap`
- Do NOT merge. Final message: 3–5 bullets, root cause + proposed fix in one line each.

Note: this prompt file was written into the main working copy. Copy it into the worktree before the `git add` above.
