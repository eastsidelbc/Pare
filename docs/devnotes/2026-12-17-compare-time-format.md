# 2026-12-17 — Compare: time of possession as M:SS

Branch `fix/compare-time-format`. Follow-up named in [`2026-12-17-compare-review-fixes.md`](2026-12-17-compare-review-fixes.md)
and the Compare audit [`HANDOFF.md`](../plans/2026-12-17-compare-audit/HANDOFF.md).

## Why

`time_of_possession` is decimal minutes (`lib/espnStats.ts`, `lib/last4.ts`). The Compare row printed it raw for
`format: 'time'`, so TOT showed `388.0333…` and overflowed its row. `formatMetricValue` could also print `27:60`
(it rounded the seconds part on its own).

## What changed

- `components/mobile/CompactComparisonRow.tsx`: time values go through `formatMetricValue(raw, 'time')`.
- `lib/metricsConfig.ts`: `formatMetricValue` time rounds to whole seconds first, then splits M:SS (braced case).
  Also fixes the ranking dropdown, which already used it.
- TOT stays M:SS (`450:12` season minutes), not H:MM:SS — same unit fans read per game.

Started in the main folder (uncommitted diff), finished and shipped from the worktree.

## Verification

- `lib/__tests__/formatMetricValue.test.ts`: 27.625 → 27:38, 27.999 → 28:00, 388.0333 → 388:02, padding.
- `npm run verify -- e2e/compare-cleanup.spec.ts`: the 393 fit test now includes time stats (was skipping them) and
  checks the Possession row reads M:SS on both sides in TOT.

## Risks

- None known. The main folder still holds the same two-file diff uncommitted; it matches `main` now and can be
  discarded (`git checkout -- components/mobile/CompactComparisonRow.tsx lib/metricsConfig.ts`).
