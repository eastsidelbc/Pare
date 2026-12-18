# Handoff: Compare audit

Plan: [`../2026-12-17-compare-audit.md`](../2026-12-17-compare-audit.md) · Picks: [`DECISIONS.md`](DECISIONS.md) ·
Resume prompts: [`PROMPT.md`](PROMPT.md).

## Status (2026-12-17)

- **Audit + plan:** done (commit `442de10`, branch `docs/compare-audit`).
- **Phase 1 (one pager, O1 + O2 + O3): built, `npm run verify` green, not merged.** Branch `feat/compare-pager` in
  worktree `..\Pare-audit-bottom-gap` (off `docs/compare-audit`, so the plan ships with it). Dev note:
  [`docs/devnotes/2026-12-17-compare-pager.md`](../../devnotes/2026-12-17-compare-pager.md).
- **Phase 2 (document scroll): not started.** Needs C1, C2, C3 in `DECISIONS.md` (still empty; the plan recommends
  H1 + S-B + D1).
- **Phase 3 (cleanup): not started.** Needs C5.

## Next steps

1. Kobe: check phase 1 on iPad (deep link or Home "Open full" as the 5th comparison → page 2; swipe between pages) and
   phone (swipe, tab taps). Nothing else should look different. Then "okay" → Claude merges + deploys.
2. Kobe: answer C1–C3 (and C5) in `DECISIONS.md`.
3. Phase 2 in a fresh session (prompt in `PROMPT.md`).
