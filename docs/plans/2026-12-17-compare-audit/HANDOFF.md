# Handoff: Compare audit

Plan: [`../2026-12-17-compare-audit.md`](../2026-12-17-compare-audit.md) · Picks: [`DECISIONS.md`](DECISIONS.md) ·
Resume prompts: [`PROMPT.md`](PROMPT.md).

## Status (2026-12-17)

- **Audit + plan:** done (commit `442de10`, branch `docs/compare-audit`).
- **Phase 1 (one pager, O1 + O2 + O3): shipped 2026-12-17** — `3c2ad33` on pare.gg. Dev note:
  [`docs/devnotes/2026-12-17-compare-pager.md`](../../devnotes/2026-12-17-compare-pager.md).
- **Picks done** (`DECISIONS.md`): H1 + S-A + D3, C5 all. Native first, no min-maxing.
- **Phase 2 (document scroll, H1 + S-A + D3, O4): shipped 2026-12-17** — branch `feat/compare-phase-2` merged to
  `main`. Compare is on `PageShell` like every tab; tip + tabs in the sticky header; one window spot for every page;
  fit scaffolding gone. Dev note: [`docs/devnotes/2026-12-17-compare-phase-2.md`](../../devnotes/2026-12-17-compare-phase-2.md).
- **Phase 3 (cleanup, O5–O10): shipped 2026-12-17** — branch `feat/compare-phase-3` merged to `main`. Dead props +
  logs out, 44 pt tab row / iPad dots / 44-tall remove tab, keyboard tabs, 11 px tip, metric sheet on first open,
  shared `ErrorCard` with retry = refetch. Dev note:
  [`docs/devnotes/2026-12-17-compare-phase-3.md`](../../devnotes/2026-12-17-compare-phase-3.md).
- **Final review: next** (brief in [`PROMPT.md`](PROMPT.md)).

## Next steps

1. Final review agent over phases 1–3.
2. After the batch: Kobe's device check (plan, "Kobe's device check"; with S-A a swipe keeps the window spot rather
   than each page's own).
