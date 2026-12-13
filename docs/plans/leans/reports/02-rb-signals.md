# Round 02 — RB prop signals: does the fantasy tier help?

> CC (Claude Code), 2026-12-13. Prompt `docs/plans/leans/prompts/02-rb-signals.md`. Branch `research/rb-signals`.
> Code: `scripts/leans-rb-signals.ts`, `lib/leans/research/rbSignals.ts` + `rbBacktest.ts` (+ `rbFrozen.ts`).
> Research only — no app code, config or UI touched.

## Frozen before grading

Written by `scripts/leans-rb-signals.ts --tune` from **2024 only** (1835 RB props) and committed before any
2025 / 2026 number was computed. The commit is named at the top of the results below. θ hash `fcda661b2028`.

### Data + grading (unchanged from v2)
- Rows: v2 `buildFeatureRows` — ESPN book **opening** line + opening price, live lineup cap, played that week, ≥ 4 games
  before it; RB markets `rec`, `rush_yd`, `rec_yd`, `rush_rec_yd`. Overs and unders graded separately.
- Strictly past the line wins, on the line pushes; ROI at the book's price (a side the book didn't price isn't bet);
  2026 feed is unpriced → −110 (break-even 52.38%).
- Seasons: **2024 tune** · **2025 "seen"** (graded once in Oct v2 — not unseen) · **2026 weeks 1 → last all-final week = clean hold-out**.
- One-sided p = chance of this many wins if the true hit rate were the bets' average break-even (normal approx.).
  Range = Wilson 95% on the hit rate. "Pass" = p < 0.05 and ROI > 0.

### Part A — each signal alone
x > 0 favors the over. A signal bets **over when x ≥ θ, under when x ≤ −θ**; null = sits out. θ per market × side =
the grid value with the best 2024 ROI among those with ≥ 75 bets (v2's rule); none qualifies → "—" (not graded).
Compared with "always this side" on the props where that signal has a value.

| Signal | x | Grid | rec:RB:over | rec:RB:under | rush_yd:RB:over | rush_yd:RB:under | rec_yd:RB:over | rec_yd:RB:under | rush_rec_yd:RB:over | rush_rec_yd:RB:under |
|---|---|---|---|---|---|---|---|---|---|---|
| l4Hits | overs in his last 4 − 2 | 1 / 2 | 1 | 1 | 1 | 1 | 1 | — | 1 | 1 |
| seasonHit | season over-share − 0.5 | 0.05 / 0.1 / 0.15 / 0.2 | 0.15 | 0.2 | 0.1 | 0.15 | 0.1 | 0.05 | 0.1 | 0.1 |
| medianEdge | (season median − line) ÷ line | 0.05 / 0.1 / 0.15 / 0.2 | 0.15 | 0.05 | 0.2 | 0.15 | 0.05 | 0.15 | 0.1 | 0.05 |
| projEdge | P(over) − 0.5 from team volume × his share × his rate × the defense’s rate factor | 0.05 / 0.08 / 0.1 / 0.15 | 0.08 | 0.15 | 0.05 | 0.1 | 0.08 | — | 0.05 | 0.1 |
| usageTrend | (last-3 share − season share) ÷ season share (team carries / targets / touches) | 0.1 / 0.2 / 0.3 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.2 |
| snapTrend | last-3 snap % − season snap % | 0.05 / 0.1 | 0.05 | 0.05 | 0.05 | 0.05 | — | — | 0.05 | 0.05 |
| impliedTotal | implied team points (open total ÷ 2 − his spread ÷ 2) − his team’s shrunk ppg | 1.5 / 3 / 4.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | — | 1.5 | 3 |
| oppAllow | defense’s season rank in this stat allowed per game to RBs (all RBs), −1 least … +1 most | 0.35 / 0.5 / 0.65 | 0.65 | 0.65 | 0.5 | 0.65 | 0.35 | 0.35 | 0.35 | 0.65 |
| oppEff | same on efficiency allowed (catch %, yds / target, yds / carry, yds / touch) | 0.35 / 0.5 / 0.65 | 0.5 | 0.35 | 0.65 | 0.5 | 0.35 | 0.35 | 0.35 | 0.65 |
| defVsRole | defense’s last ≤ 6 games vs his role (RB1 / RB2): over-share of tonight’s line − 0.5 (needs ≥ 4) | 0.17 / 0.33 | — | 0.17 | — | 0.17 | — | 0.17 | — | 0.33 |
| similarDef | his over-share vs past opponents in tonight’s opponent’s rank bucket − 0.5 (needs ≥ 3) | 0.17 / 0.25 | — | 0.17 | — | — | — | — | — | — |
| passRate | his team’s pass-rate rank scaled (flipped for rush markets) | 0.5 / 0.65 | 0.65 | 0.5 | 0.65 | 0.65 | — | — | 0.5 | 0.5 |
| spreadScript | rush: −spread (favored +); receiving: +spread (getting points +) | 3 / 6 | 3 | 3 | 3 | 6 | 3 | 3 | 3 | 6 |
| fpaTier | the v1 PPR points-allowed-to-RBs rank (season), −1 (#1, allows least) … +1 | 0.35 / 0.65 | 0.35 | 0.35 | 0.65 | 0.35 | 0.35 | 0.35 | 0.35 | 0.65 |
| defVsBackfield | **C1** — opponent’s last 6 games (≥ 3): this stat allowed to ALL RBs combined per game, ranked among defenses (#1 = least) → −1 … +1 | 0.35 / 0.5 / 0.65 | 0.5 | 0.35 | 0.5 | 0.5 | 0.35 | 0.35 | 0.65 | 0.65 |
| backfieldShare | **C2** — his share of his team’s RB volume (rush yds: carries · rec / rec yds: targets · rush + rec: carries + targets), (last 3 − season) ÷ season | 0.1 / 0.2 / 0.3 | 0.2 | 0.1 | 0.1 | 0.1 | — | — | 0.2 | 0.1 |
| expectedPiece | **C1×C2** — C1’s per-game allowance × his share (0.5 × season + 0.5 × last 3), (piece − line) ÷ line | 0.05 / 0.1 / 0.15 / 0.2 | 0.1 | 0.15 | 0.05 | 0.2 | 0.2 | 0.2 | 0.2 | 0.1 |
| rbTargetsAllowed | **C3** — opponent’s season RB targets allowed per game (≥ 2 games), ranked → −1 … +1; receiving markets only (null for rush yds) | 0.35 / 0.5 / 0.65 | 0.5 | 0.65 | — | — | 0.35 | 0.35 | 0.65 | 0.5 |
| sinceRoleChange | **C4** — over-share − 0.5 over his games since his last role change: game i detects a change when mean snap % of games i−2…i differs from games i−5…i−3 by ≥ 15 pts; in the latest run of detections the biggest difference wins (ties → later) and the window starts at its i−2; no change (or < 6 games with snaps) → whole season | 0.05 / 0.1 / 0.15 / 0.2 | 0.05 | 0.2 | 0.1 | 0.2 | 0.1 | 0.05 | 0.1 | 0.2 |

### Part B — the fantasy tier head to head (nothing tuned)
Same props for every rule: last 4, season share, a tier rank, oppAllow and C1 all present. v1 checks at the live
`LEAN_CONFIG.prop` values: last 4 (over ≥ 3 of 4 · under ≤ 1 of 4), season over-share (≥ 60% · ≤ 40%), tier
(Good / Great = ranks 21–32 → over · Tough / Avoid = ranks 1–12 → under). **oppAllow and C1 vote at the same rank cut**:
x ≥ +0.2903 → over, x ≤ −0.2903 → under (= ranks 1–12 / 21–32 of 32).

- **B1** — v1 as-is: last-4 + season share + fpaTier, all agree
- **B2** — v1 without fpaTier (last-4 + season share)
- **B3** — v1 with fpaTier swapped for oppAllow
- **B4** — v1 with fpaTier swapped for C1 defVsBackfield
- **B5** — v1 plus oppAllow (4 checks, all agree)
- **always** — "always this side" on the same props

Plus: Spearman ρ between fpaTier and oppAllow / oppEff / C1 per market; the **disagreement table** = props where the
tier and oppAllow (and the tier and C1) vote opposite ways at that cut — hit % of each side.

### Part C — evidence for the RB1 / RB2 point (descriptive)
roles.ts label going into each week (candidates = who played, the backtest rule; a team's first week has no labels and
is skipped): how often RB1 ↔ RB2 flipped between a player's consecutive played weeks on the same team, how often a label
was gained / lost, how often the RB2 played ≥ 50% of snaps, and how often he out-touched the RB1 (touches = carries + catches).

### Part D — the Corum check
Blake Corum (LAR @ SF), 2026 week 14, receptions line 2.5: every signal's value, the side it points, and whether it
clears its frozen `rec:RB` θ. Tables as of week 14 from weeks 1–13; roles from who played LAR's / SF's last game.

### Lottery tickets
Every graded cell with ≥ 1 decided bet is a test (Part A: signal × unit × 2025 / 2026; Part B: B1–B5 × unit ×
2024 / 2025 / 2026; disagreement: tier side per market × season). Expected false passes = 0.05 × tests.

<!-- results:start -->
_Results pending — `--grade` fills this block._
<!-- results:end -->
