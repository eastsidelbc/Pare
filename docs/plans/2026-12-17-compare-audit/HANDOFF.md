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
- **Final review: done.** Six Important items fixed and shipped 2026-12-17 (branch `fix/compare-review`): no empty
  scroll on short pages (footer kept: agent's call, Kobe to confirm in `DECISIONS.md`), no tablist (buttons +
  `aria-current`), inert neighbor pages, 44 pt PG / L4 / TOT zones, 11 px minimum, `--subtext` for small dim text.
  Dev note: [`docs/devnotes/2026-12-17-compare-review-fixes.md`](../../devnotes/2026-12-17-compare-review-fixes.md).

## Next steps

1. Kobe's device check (plan, "Kobe's device check": S-A one window spot, D3 dots after the grid, a short comparison
   scrolls only the footer / nothing in the app). Also look at the 11 px metric names on iPhone + iPad quadrants.
2. Confirm the footer on Compare (`DECISIONS.md`, last entry).
3. Minors for Kobe (not fixed on purpose): iPad remove tab is 44 tall but 22 wide · "New" chip min width · iPad
   inactive dot contrast · WebKit swipe e2e skip (Playwright WebKit doesn't drive framer drag).
4. Kobe's calls from the review fixes: PG / L4 / TOT full 44 × 44 each needs `min-width: 44px` (they spread out) and
   a taller header row (the card's clip cuts the top ~8 px); other sub-11 px text on Compare (blank picker, week
   matchup pills, team selector); time stats show raw in TOT (fix in progress in the main folder).
