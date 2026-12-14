# Prompt 02 — RB prop signals: does the fantasy tier help? (research only)

> Written by Claude (claude.ai) 2026-12-13 for Claude Code. Round 02 of `docs/plans/leans/LEANS_PLAN.md`.
> Runs on Kobe's PC. Independent of Round 01 (props only, reuses the Oct v2 data) — can run first.

## Why (the case that started it)
Week 14, Blake Corum (LAR @ SF), receptions UNDER 2.5. v1's lean = 3 checks all agree: under in 3 of last 4,
10 of 12 under this season, and **matchup tier "Avoid #5"** — the PPR points SF allows to RBs (`fpaTier`, mostly
rushing). But SF allows **5.5 RB receptions / game (rank #31 → 2nd-most)** and an **89% RB catch rate (#32 →
most)**. The fantasy tier says "tough", the stat-specific numbers say "soft". Kobe wants to know which one is real.

## The question (Kobe-approved)
**For RB props: does the fantasy tier (`fpaTier`) predict the over/under? Does it add anything beyond the
stat-specific matchup (`oppAllow` / `oppEff`)? And which RB signals actually predict hits?**

## Scope
- Markets: `rec:RB`, `rush_yd:RB`, `rec_yd:RB`, `rush_rec_yd:RB`. Overs and unders reported **separately**.
- Anytime TD (RB): coverage counts only, no grade (priced one way).
- Seasons: **tune 2024** · **2025** (already graded once in Oct v2 — NOT unseen, label it "seen") · **2026 weeks 1 →
  last all-final week = the clean hold-out** (unpriced → −110). Always show 2025 and 2026 side by side, never only pooled.

## Read first
1. `docs/plans/leans/LEANS_PLAN.md` (whole file, esp. "How we work" + Test design + Watch-outs).
2. `docs/devnotes/2026-10-23-prop-engine-v2.md` + `docs/devnotes/2026-10-23-prop-engine-v2/report-2025.md` +
   `docs/plans/2026-10-23-prop-engine-v2/preregistration.md` — what was graded, how, and the data traps.
3. Code to REUSE (don't duplicate): `scripts/leansBacktestData.ts` (cached loaders), `lib/leans/backtestV2.ts`
   (`buildFeatureRows`, `GRIDS`, `TESTED_MARKETS`), `lib/leans/backtest.ts` (grading, `hitPct`, `roi`),
   `lib/leans/propSignals.ts` (the 14 signals + `matchupFacts`), `lib/leans/tables.ts`, `lib/leans/roles.ts`,
   `lib/leans/propLean.ts` (v1), `lib/formulas/*`.

## Hard rules
- **Research only.** New files only in `scripts/` and `lib/leans/research/` (+ their tests). Don't touch app code,
  API routes, UI, `LEAN_CONFIG`, `PROP_V2_*`, hooks, `lib/leans/research/finalists.ts`.
- **No look-ahead.** Every value = data before that game's kickoff. Grade on the **opening** line (ESPN prop
  `current` moves after kickoff). Any signal you can't prove safe → mark "unsafe", don't grade it.
- **Freeze before grading.** Tune every threshold on 2024 only. Write all definitions + frozen thresholds into the
  report's "Frozen before grading" section and **commit it before computing any 2025 / 2026 result**. Put that commit
  hash in the report.
- **Count your lottery tickets.** Report how many tests you ran and how many would pass by luck at α = 0.05.
- Reuse caches (`.cache/leans-backtest/`); fetch only what's missing; be gentle with ESPN. Don't commit `.cache/`.
- Cheap checks only: typecheck, lint, unit tests, counts. **No browser screenshots / driving a browser.**
- Branch: `research/rb-signals` off `main`. Local commits only — no push, no merge.

## Part A — every signal on its own (each RB market × side)
For each of the 14 v2 signals + the new ones in Part C: θ from `GRIDS`, tuned on 2024, then frozen.
Per signal × market × side, per season: coverage %, bets n, hit %, Wilson 95% range, ROI at the real price
(2026: −110), one-sided p vs break-even, and the same numbers for **"always this side" on the same props**.

## Part B — the fantasy tier, head to head (the main question)
Same props for every row (only props where all compared signals have a value). Per market × side × season:

| Id | Rule |
|---|---|
| B1 | v1 as-is: last-4 + season share + `fpaTier`, all agree |
| B2 | v1 **without** `fpaTier` (last-4 + season share) |
| B3 | v1 with `fpaTier` **swapped for** `oppAllow` (stat-specific allowance) |
| B4 | v1 with `fpaTier` swapped for C1 `defVsBackfield` |
| B5 | v1 **plus** `oppAllow` (4 checks, all agree) |
| — | "always this side" on the same props |

Plus:
- Spearman ρ between `fpaTier` and `oppAllow` (and `oppEff`) per market — is the fantasy tier just repeating them?
- **Disagreement table:** props where `fpaTier` and `oppAllow` point opposite ways (the Corum case). How often, and
  which side won (hit % + range for each).

## Part C — new RB signals (build in `lib/leans/research/`, unit-test each, prove no look-ahead)
Kobe: NFL backfields rotate, so RB1 / RB2 labels are unreliable — use **all RBs combined**.
- **C1 `defVsBackfield`** — the opponent's last 6 games: this stat allowed to **all RBs combined** per game, vs the
  league (rank). Replaces the RB1 / RB2 role split for RBs.
- **C2 `backfieldShare`** — his share of his team's **RB** touches (rush props) / **RB** targets (receiving props),
  season vs last 3. Report it alone and combined with C1 (his expected piece = C1 × C2).
- **C3 `rbTargetsAllowed`** — opponent's RB **targets** allowed per game (volume, not just catches), rank.
- **C4 `sinceRoleChange`** — his over/under share vs the line using only games since his snap share last moved a lot
  (pre-register the rule, e.g. 3-game avg snap % changed ≥ 15 pts), instead of the full season.
- **Evidence for the RB1/RB2 point:** how often an RB's `roles.ts` label changed week to week in 2024–2026, and how
  often the "RB2" played ≥ 50% of snaps.

## Part D — the Corum check
Run Corum's Week 14 receptions prop (line 2.5) through every signal (14 + C1–C4): value, which side it points,
and whether it has data. One small table.

## Deliverables
1. `scripts/leans-rb-signals.ts` + pure helpers in `lib/leans/research/` + unit tests (each C signal, the
   since-role-change rule, one no-look-ahead test on a sample week).
2. Report → `docs/plans/leans/reports/02-rb-signals.md`: Frozen-before-grading section (+ commit hash), Parts A–D,
   test count + expected false passes, then **Recommendations**:
   - keep `fpaTier` as an RB signal: yes / no / not enough data — per market, with the numbers that decide it
   - per RB market, the 3 signals with the best evidence (these feed the prop **preview**: 1 line about him, 1 about
     the matchup, 1 about what changed)
   - anything unsafe or too thin to trust
   - then **What this means (plain English)** for Kobe: ≤ 10 lines, one analogy.
3. `docs/plans/leans/LEANS_PLAN.md` (append only): under "Round 02", replace `_pending_` after **CC report** with
   ≤ 12 lines (headline numbers, problems, questions for Claude), dated + signed "CC"; update the Status board row.
4. Dev note `docs/devnotes/2026-12-13-rb-signals.md`.

## Done when
- `npm run typecheck`, `npm run lint`, new tests pass (+ existing unit suite once).
- Report has every table above or an explicit "couldn't — because …".
- `git diff --stat main` touches only `scripts/`, `lib/leans/research/`, tests, `docs/plans/leans/`, `docs/devnotes/`.
