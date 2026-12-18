# 2026-12-17 — Compare: PG / L4 / TOT centered in both card headers, in sync

Branch `ui/compare-toggle-in-offense`. Replaces the separate row from
[`2026-12-17-compare-device-check.md`](2026-12-17-compare-device-check.md). Decision log:
[`DECISIONS.md`](../plans/2026-12-17-compare-audit/DECISIONS.md) (last entry).

## Why

Kobe, after seeing the row under the team names: put the switch back inside the cards, "near the stats, but
centered", in the Offense **and** Defense headers, and keep the two in sync.

## What changed

- `components/mobile/CompactPanelHeader.tsx`: three-column grid (`minmax(0,1fr) auto minmax(0,1fr)`) → label left,
  `center` slot truly centered, STATS right. With a `center` the header is 44 px tall (was 28) so each choice keeps a
  full 44 × 44 zone with no spill; `data-panel-header` hook for tests.
- `components/mobile/MobileCompareLayout.tsx`: still owns the one mode (`useDisplayMode`); renders a
  `<DisplayModeToggle>` for each panel (`modeToggle` prop), both bound to that mode → always in sync. The separate
  row is gone (also from the loading skeleton).
- `components/mobile/CompactPanel.tsx`: `modeToggle` prop, passed to the header.
- `components/compare/DisplayModeToggle.tsx`: `label` prop ("Offense stat view" / "Defense stat view") so the two
  groups have distinct screen-reader names; min width 44.

## Verification

Full `npm run verify` (401 passed). `e2e/compare-cleanup.spec.ts`: two copies per comparison, every button 11 px +
≥ 44 × 44 + center hit lands on it; each group sits in its own card's header, centered (≤ 8 px), header 44 tall;
TOT from the Defense copy → both copies pressed + both cards' first rows change; PG from the Offense copy → both back.

## Risks

- Look: each header is 16 px taller (32 px per comparison vs the old 28 px headers; 20 px less than the row it
  replaces). Kobe's eye check on phone, iPad quadrants, Home peek and Leans screens.
- Screen readers hear the same three buttons twice (once per card, under distinct group names). Accepted: it's the
  layout Kobe asked for, and both copies say what they do.
