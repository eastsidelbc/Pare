# Prompt 01 — Leans signals v2: metrics first (research only)

> Written by Claude (claude.ai) 2026-11-24 for Claude Code. Round 01 of `docs/plans/leans/LEANS_PLAN.md`.

## Your role
You're the builder. This round is **measurement only**: find out what data we really have and how big our samples
are, so Claude + Kobe can lock the test design (step 2) on facts. You do **not** test any formula this round.

## Read first
1. `docs/plans/leans/LEANS_PLAN.md` — the whole thing, especially "How we work" and "Test design — DRAFT".
2. `docs/devnotes/2026-10-23-leans-backtest.md`, `docs/devnotes/2026-10-23-prop-engine-v2.md`,
   `docs/devnotes/2026-10-23-prop-search-v3.md` — what was already tried and the data traps found.
3. Code you'll reuse (don't duplicate): `scripts/leansBacktestData.ts` (cached loaders), `lib/leans/backtest.ts`
   (main-line picking, grading), `lib/leans/gameLean.ts`, `lib/leans/market.ts` (line moves, key numbers,
   weather), `lib/espnBoxscore.ts` (per-game team box), `lib/leans/tables.ts` + `propSignals.ts` +
   `research/features.ts` (prop usage / allowance), `lib/formulas/*`.

## Hard rules
- **Research only.** New files go only in `scripts/` and `lib/leans/research/`. Don't touch app code, API
  routes, UI, `LEAN_CONFIG`, `PROP_V2_*`, hooks, or `lib/leans/research/finalists.ts`.
- **Don't grade any variant.** No hit % or ROI for G-A/B/C or P-A/B/C, and no "would this signal have won".
  Market base rates (below) are fine. This keeps the step-4 grade clean.
- **No look-ahead.** Every signal value for a game must come from data available before that game's kickoff.
  If you can't prove that for a signal, say so and mark it "unsafe".
- Cache fetches under `.cache/leans-metrics/` (gitignored like `.cache/leans-backtest/`). Be gentle with ESPN:
  reuse existing caches first, then fetch only what's missing.
- Cheap checks only: typecheck, lint, unit tests, curl / jq, counts. **No browser screenshots or driving a browser.**
- If you're on the Mac mini and touch pm2: read-only, by name only (`pm2 describe leans-lab`). Never
  restart / delete / start / resurrect anything.

## Step 0 — Lab health (only if you're running on the Mac mini; otherwise write "skipped — not on the Mac")
Run and paste the output in the report:
```bash
pm2 describe leans-lab --no-color | head -n 30
pm2 logs leans-lab --lines 40 --nostream
tail -n 15 ~/Pare/.cache/leans-lab/2026/lab.log
head -n 25 ~/Pare/.cache/leans-lab/2026/scoreboard.md
ls ~/Pare/node_modules/.bin/vite-node
```
Say plainly: did it run today (Tuesday 06:00)? Which Node does it use? Through which week is it graded?

## Step 1 — Game data inventory (2024, 2025, 2026 weeks 1 → last all-final week)
Per season, a table: regular-season games; games with an **opening** and a **closing** spread / total /
moneyline (and price); games with a full team box score for both teams; games with weather in ESPN
`gameInfo` (and how many of those are outdoors); games with kickoff date/time (for rest days).

## Step 2 — Candidate game signals: coverage + spread of values
For every candidate in the plan's Track A table, build it **as of before kickoff** and report per season:
% of games where it has a value, min / median / max, and whether it's safe (no look-ahead) with one line on why.
Definitions to use (state any change you make):
- last-4 point margin; season point differential per game (both = v1's, `teamForm`)
- yards per play, offense and defense (if ESPN box has plays; if not, say so and propose the closest safe stat)
- 3rd-down %, red-zone TD % (offense + defense), season and last 4
- turnover margin per game, season
- points scored + allowed per game, last 4 + season
- rest days since the team's last game; flags: short week (≤ 5 days), off a bye (≥ 13 days)
- home / away; travel: time zones crossed (use a small stadium → time-zone table; report if you need one)
- starting QB change: QB with the most pass attempts in this team's previous game ≠ the one in its game before
  that — or propose a better **safe** definition. Report how often it fires.
- wind: max(gust, sustained) mph when outdoors; % of games ≥ 15 mph
- market: spread / total move from open → close; on a key number (`nearKeyNumber`)

## Step 3 — Correlation check (no outcomes)
A correlation matrix (Spearman) of the game signals on 2024 + 2025 pooled. List every pair with |ρ| ≥ 0.6. Those
are double-counting risks.

## Step 4 — Market base rates (outcomes are fine here — these are market facts, not our formulas)
Per season: favorite cover %, home cover %, overs %, pushes on spread and total, favorite moneyline win %. Use the
closing line. (Cross-check with the Oct backtest numbers; explain any difference.)

## Step 5 — Props: tailored-check coverage
For each market in the plan's Track B table, per season (2024, 2025, 2026 so far): number of gradeable props (same
filters as v2: lineup cap, played, ≥ 4 prior games, a priced main line — 2026 unpriced at −110), and % with a
value for each tailored check. Same Spearman list of pairs with |ρ| ≥ 0.6 among each market's checks.

## Step 6 — Sample-size math
- How many bets it takes to tell 53%, 54%, 55%, 57% apart from 52.38% (one-sided α = 0.05, power 0.8). Show the
  formula you used.
- Next to it: how many bets each line type and each prop market can **possibly** have in the grade set
  (2025 + 2026) if a variant bet every eligible game / prop.

## Deliverables
1. `scripts/leans-metrics.ts` (+ any pure helpers in `lib/leans/research/`) with unit tests for anything
   non-trivial (rest days, QB-change flag, wind pick, no-look-ahead for one sample game).
2. The full report → `docs/plans/leans/reports/01-metrics.md`: Steps 0–6, then **Recommendations** (which signals
   to keep / drop / merge and why, and anything unsafe), then **What this means (plain English)** for Kobe
   (≤ 10 lines, one analogy).
3. In `docs/plans/leans/LEANS_PLAN.md` (append only): under "Round 01", replace `_pending_` after **CC report**
   with ≤ 12 lines (headline numbers, problems, questions for Claude), dated + signed "CC"; set Status board
   rows 0 and 1; add any new Open questions.
4. Your normal dev note: `docs/devnotes/2026-11-24-leans-metrics.md`. Branch: `research/leans-metrics`. Don't commit
   `.cache/`.

## Done when
- `npm run typecheck`, `npm run lint` and the new tests pass (run the existing unit suite once too).
- The report has every table above, or an explicit "couldn't — because …" for each missing one.
- No app behavior changed (`git diff --stat` touches only `scripts/`, `lib/leans/research/`, tests,
  `docs/plans/leans/`, `docs/devnotes/`).
