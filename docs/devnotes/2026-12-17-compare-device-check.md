# 2026-12-17 — Compare device check: one PG / L4 / TOT switch + minors

Branch `fix/compare-device-check`. Plan: [`docs/plans/2026-12-17-compare-audit.md`](../plans/2026-12-17-compare-audit.md)
(decisions in [`DECISIONS.md`](../plans/2026-12-17-compare-audit/DECISIONS.md), last entries). Follows
[`2026-12-17-compare-review-fixes.md`](2026-12-17-compare-review-fixes.md).

## Why

Kobe's answers to the review's open calls:

- **Footer on Compare:** keep (one shell for every page).
- **PG / L4 / TOT 44 × 44:** instead of widening two toggles, have **one** switch for the whole comparison —
  most people change Offense and Defense together. Spot picked from three ASCII mockups: a row under the team names.
- **Minors:** "do what's recommended" → every one that is a done-definition standard (44 pt, 11 px, 3:1).

## What changed

- `components/compare/DisplayModeToggle.tsx` (new): `PG | L4 | TOT`, three 44-tall, ≥ 52-wide buttons in their own row,
  11 px, active = gold text + soft gold pill. `role="group"` + `aria-pressed` (same semantics as before).
- `components/mobile/MobileCompareLayout.tsx`: owns the mode (`useDisplayMode('per-game')`, hook unchanged), renders
  the toggle under the hero (and above the skeleton while loading), passes `mode` to both panels. One switch per
  comparison everywhere this layout runs: phone pager, iPad quadrants, Home peek, Leans game + prop screens.
- `components/mobile/CompactPanel.tsx`: takes `mode` as a prop; transforms with `transformTeamDataByMode` /
  `transformAllTeamDataByMode` directly (the same functions the hook wrapped — no math change).
- `components/mobile/CompactPanelHeader.tsx`: label + STATS only.
- Minors: `CompareTabBar` chip label `min-w-[44px]` ("New") · `CompareQuadrants` inactive dot `--border` → `--muted`
  (≈ 4:1 on `--bg-deep`) · 8.5–9.5 px → 11 px in `BlankComparePicker` (city), `CompactTeamSelector` (city, now
  `--subtext`), `WeekMatchupPills` (WEEK label, status line, VS now `--subtext`). The `·` between pill scores stays 9 px
  (decorative, `aria-hidden`).

## Not changed (accepted)

- **iPad remove tab stays 22 wide:** widening covers Team B's name (its tap opens the team picker) or crosses the 12 px
  gap into the next card. Same call as phase 3.
- **WebKit swipe e2e skip:** Playwright WebKit can't drive framer drag; Kobe's device check covers it.

## Verification

`npm run verify` (types, lint, vitest, prod build, Playwright iPhone 393 + iPad 834). `e2e/compare-cleanup.spec.ts`:
one switch per comparison, 11 px, ≥ 44 × 44 box, center hit lands on it, one tap changes a value in **both** the first
Offense row and the last Defense row; "New" chip ≥ 44 wide; iPad inactive dot = `--muted`.

## Risks

- Look: each comparison is ~52 px taller (44 row + gap); iPad quadrants grow the same. The document scrolls, so no
  clipping, but it's Kobe's eye check.
- Mode is per comparison and not saved: a swipe to another comparison shows its own mode; a reload resets to PG
  (same as before).
- The 11 px city labels in the team selector / blank picker are wider; long cities truncate (`truncate`), as before.
