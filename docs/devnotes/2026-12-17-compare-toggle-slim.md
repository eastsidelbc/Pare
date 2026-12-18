# 2026-12-17 — Compare: slim PG | L4 | TOT switch

Branch `ui/compare-toggle-slim`. Follows [`2026-12-17-compare-toggle-in-cards.md`](2026-12-17-compare-toggle-in-cards.md)
(switch centered in both headers, in sync). Decision: [`DECISIONS.md`](../plans/2026-12-17-compare-audit/DECISIONS.md)
(last entry).

## Why

Kobe: the 44 px headers with the gold pill were too big. He wants the original look (the slim per-card toggle from
before today) but centered, no pill, the active choice just bolder.

## What changed

- `components/compare/DisplayModeToggle.tsx`: plain text `PG | L4 | TOT` (separators back), 11 px, active
  `--gold-bright` + weight 900, inactive `--subtext` 700. Each button is 28 tall × ≥ 44 wide; its tap zone is an
  `::after` from the header's top, 44 tall, so it reaches 16 px down over the first metric row's stat name — the
  centre cell, which has nothing to tap (the rank badges sit at the sides). Full 44 × 44, no taller header, no
  overlap between choices, nothing clipped by the card's rounded top.
- `components/mobile/CompactPanelHeader.tsx`: always 28 px.
- Sync unchanged: both copies still read the comparison's one mode.

## Verification

Full `npm run verify` (401 passed). `e2e/compare-cleanup.spec.ts`: header 28 tall, each button ≥ 44 wide, zone 44
tall, a tap at 4 / 14 / 40 px below the header's top lands on the button; centered; TOT on one card → both copies +
both cards change; PG on the other → both back.

## Risks

- Choices sit 44 apart, so `PG | L4 | TOT` is a little wider than the original (which overlapped its tap zones).
- The zone covers the top of the first row's stat name: a tap there switches the view. Nothing else lives there.
