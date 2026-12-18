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

- **Device check fixes (2026-12-17):** branch `fix/compare-device-check`. One PG / L4 / TOT switch per comparison
  (under the team names, drives both cards), footer kept, minors fixed (chip width, iPad dot, 11 px text). Dev note:
  [`docs/devnotes/2026-12-17-compare-device-check.md`](../../devnotes/2026-12-17-compare-device-check.md).

## Next steps

1. Kobe's eye check of the PG / L4 / TOT switch centered in both slim (28 px) card headers, in sync, text only on phone,
   iPad quadrants, Home peek, Leans game screen. Dev note: `docs/devnotes/2026-12-17-compare-toggle-slim.md`.
2. Time stats in TOT: **done** 2026-12-17 (M:SS, branch `fix/compare-time-format`, dev note
   [`2026-12-17-compare-time-format.md`](../../devnotes/2026-12-17-compare-time-format.md)).
3. Accepted, not fixed: iPad remove tab 22 wide; WebKit swipe e2e skip.
