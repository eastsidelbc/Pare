# 2026-11-26 — Bottom nav at the iOS 26 tab-bar position

Branch: `ui/nav-ios26-position` (cut from `main`, independent of `fix/live-double-gzip`).

## Why

The floating nav pill sat at `safe-area + 12px` from the bottom edge — 46pt on an iPhone 14 Pro, a
104pt total footprint. The iOS 26 native floating tab bar sits **21pt** from the edge, *inside* the
home-indicator zone rather than stacked on top of it (83pt footprint). Ours looked like it was
floating too high, and every scroll area reserved ~25pt more than needed.

## What changed

- `app/globals.css` — new tokens replace `--nav-h`:
  - `--nav-bottom: max(12px, min(21px, env(safe-area-inset-bottom)))` — 21 on Face ID iPhones, the
    inset when smaller (iPad ≈ 20), 12 floor with no home bar (browsers, Playwright).
  - `--nav-reserve: calc(var(--nav-pill-h) + var(--nav-bottom) + 8px)` — the nav's whole footprint,
    safe area already included.
- `components/BottomNav.tsx` — wrapper `paddingBottom: var(--nav-bottom)`.
- 13 call sites that cleared the nav (scroll areas, toasts, `PinnedPanel`) switched from
  `calc(var(--nav-h) + env(safe-area-inset-bottom) + Npx)` to `calc(var(--nav-reserve) + Npx)`:
  `app/about`, `app/leaderboards`, `app/privacy`, `compare/BlankComparePicker`,
  `compare/CompareQuadrants`, `favorites/FavoritesOverlays`, `favorites/YourTeamsScreen`,
  `leans/LeansShell`, `mobile/MobileCompareLayout`, `myteam/MyTeamScreen`, `myteam/MyTeamShell`,
  `myteam/PinnedPanel`, `schedule/ScheduleScreen`, `standings/StandingsScreen`.
- Bottom sheets that cover the nav are unchanged (they keep their own safe-area padding).
- `docs/design-system.md` — nav sizing / position rule updated (never add the safe-area inset on top
  of `--nav-reserve`).
- `e2e/myteam.spec.ts` — the nav check asserts `--nav-pill-h` = 58px and measures the gap under the
  pill (12px in Playwright, which has no safe-area inset).

## Verification

- `npx tsc --noEmit` ✓, `npm run lint` ✓.
- `npx playwright test e2e/myteam.spec.ts -g "nav"` — 6/6 (iPhone 393 + iPad 834; `/`, `/compare`,
  `/myteam`) against the :4000 dev server.
- `git grep -- --nav-h` in `app components lib utils e2e` → no references left.
- Full `npm run verify` not run yet — run it before merging.

## Open risks

- The 21pt value is only exercised on a real device (Playwright has no safe-area inset): Kobe to
  check on the iPhone in Safari, the installed PWA and the iOS app shell.
- Any new scroll area must use `--nav-reserve`; reintroducing `env(safe-area-inset-bottom)` on top
  would double-count the inset.
