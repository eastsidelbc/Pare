# 2026-12-13: Leans round 02, RB prop signals (research only)

Branch `research/rb-signals` (local, not pushed or merged). Prompt: `docs/plans/leans/prompts/02-rb-signals.md`.
Report: `docs/plans/leans/reports/02-rb-signals.md`. Plan entry: `docs/plans/leans/LEANS_PLAN.md`, Round 02.

## Why
Corum, week 14: the receptions UNDER 2.5 lean rested on the fantasy tier ("Avoid #5"). But SF's RB-catch numbers
(5.5 per game, #31; 89% catch rate, #32) said the matchup was soft. Kobe asked whether the tier predicts RB props, and
whether it adds anything beyond the stat-specific matchup. He also wanted new signals built on all RBs combined,
because backfields rotate and RB1 / RB2 labels are unreliable.

## What changed (key files)
- `lib/leans/research/rbSignals.ts`: pure signals plus helpers.
  - C1 `defVsBackfield`: last-6 allowance to all RBs combined, ranked.
  - C2 `backfieldShare`: share of the team's RB volume, last 3 vs season.
  - C1×C2 `expectedPiece`.
  - C3 `rbTargetsAllowed`.
  - C4 `sinceRoleChange`: snap-jump rule, pre-registered.
  - Helpers: Wilson, Spearman, and `roleChurn` (RB1 / RB2 evidence).
- `lib/leans/research/rbBacktest.ts`:
  - Part A: tune each signal on 2024, then grade.
  - Part B: v1 vs v1 without the tier, with the tier swapped for `oppAllow` / C1, and with `oppAllow` added.
  - Disagreement table and ρ.
  - Reuses v2's `buildFeatureRows` and grading.
- `lib/leans/research/rbFrozen.ts`: θ per signal × market × side, written by `--tune` from 2024 only.
- `scripts/leans-rb-signals.ts`:
  - `--fetch 2026`: finds the last all-final week (13) and fills the cache.
  - `--tune`: 2024 only, writes θ and the report's Frozen section.
  - `--grade 13`: refuses if the frozen file or report has uncommitted changes, then writes Parts A–D.
- `lib/leans/__tests__/rbSignals.test.ts`: 19 tests.
  - Each C signal.
  - The C4 rule: step, run peak, latest change, under-6-games.
  - No look-ahead on sample week 7: identical with or without wild later weeks.
  - Part B rebuild + disagreement.
  - Wilson, Spearman, role churn.
- 2026 cache filled for weeks 7–13 (335 calls, 4 at a time, gitignored `.cache/`).

App code, config, UI and hooks were not touched. `finalists.ts` and `PROP_V2_*` are unchanged.

## Decisions made while building (my calls, all fixed before grading)
- C2 volume follows the stat: carries for rush yds, targets for rec / rec yds, carries + targets for rush + rec.
  The prompt said "touches" for rush props, so this is a narrower reading for rush yds.
- C3 counts only for receiving markets.
- Part B swaps use the tier's own rank cut (ranks 1–12 / 21–32 → |x| ≥ 4.5 / 15.5), so nothing in Part B was tuned.
- C4's first draft ("latest detection") lagged a sharp role step by one week. I changed it, before the tune, to "peak
  of the latest detection run". A test covers this.
- Team RB volume for C2 comes from `tables.allowWeeks[opp].RB`. That is the same no-look-ahead table the v2 signals use.

## Verified
- Freeze commit `beb741f` came before the grade; the report names it.
- Sanity checks:
  - Part B's rebuilt v1 matches the engine's verdict on every row (0 mismatches, 3 seasons).
  - Corum's computed facts match the prompt: 5.5 RB rec / game #31, 89.2% #32, Avoid #5, 2 of 12 over.
  - Both seasonHit `rec:RB` 2026 cells reading 72 · 43-29 were checked by hand. They are a real coincidence (no overlap).
- `npm run typecheck` clean · `npm run lint` clean · `npm run test:run` 92 files / 745 tests pass (19 new).

## Headline
- The fantasy tier doesn't help RB props. For rushing it repeats `oppAllow` (ρ 0.67–0.89), and `oppAllow` does better.
- For receptions the tier barely tracks catches allowed (ρ 0.06–0.27). When it disagrees with `oppAllow`, it is a coin
  flip (123-130).
- Nothing is proven overall: 404 tests, 11 ✓, about 20 expected by luck.

## Open risks
- 2026 is unpriced and graded at −110, so real under prices make 2026 under ROI optimistic.
- 2025 is "seen".
- C4 detects role changes on 46% of 2024 props but 24–27% in 2025 / 2026. Unexplained; check the 2024 Sleeper snap
  data before using it.
- Prop joins for 2026 used a players map cached in October: 4,789 by name, 165 unmatched.
- `npm run verify` was not run: research-only code with no route or UI change.
