# Prompt 06 — Prop research after Round 04 (research only, two sessions)

> Written by Claude Code (planner role) 2026-12-15, OK'd by Kobe ("go"). Round 06 of `docs/plans/leans/LEANS_PLAN.md`
> (status-board row "05 Research after 04" — numbered 06 because `prompts/05-bottom-gap-audit.md` is a UI audit).
> Runs on Kobe's PC. **Two sessions:** Session 1 = data check + freeze. Session 2 = grade once + report. `/clear` between.
> **Sub-agents (Kobe, 2026-12-15):** none in Session 1 — one agent, because the parts share loaders + research code and the
> 2024 tune must be one consistent pass. Session 2: Kobe decides after seeing Session 1's output (option: 3 parallel graders —
> A + E · B + C · D — merged into one report by the main agent).

## Why
Round 04 put a prop page on 19 markets. Most show "Data only" or a v1 lean whose checks were never tested for that
position. The pages now show a "Data points ▲ / ▼" tally with "not tested". This round tests the rows we show, so
we know which ones carry information, whether the tally should ever become a lean, and whether a "Pare TD chance"
is accurate. Round 02 did this for RB receptions / rush yds / rec yds / rush + rec; this does everything else.

## The questions
1. **WR / TE receptions + rec yds:** which check rows predict the over / under? Does v1 get better if the fantasy
   tier is swapped for the defense's numbers vs that position (RB B3 found yes for RB rush yds)?
2. **QB props:** same for rush yds, pass yds, attempts, completions, pass TDs, INTs. QB rush yds: tier vs
   "QB rush yds allowed" (Round 04 open question 6).
3. **RB rush attempts:** which rows predict — on **real book lines** (type 11 exists 2024–26; this replaces the
   stand-in-line "sandbox" in `PROP_PROPOSALS.md`).
4. **Anytime TD (RB / WR / TE / QB):** is a simple "Pare TD chance" accurate (calibrated)? Does the one TD direction
   rule (last 6 vs season) beat season alone?
5. **Tally:** does "Data points net (▲ − ▼) ≥ k" beat v1 and beat "always under" on the same props?
6. **Price log:** is it collecting what we think? (Health check only.)

## Kobe's decisions for this round (2026-12-15)
- Rush attempts = real-line test, not the stand-in sandbox.
- TD = graded on accuracy (calibration) only — there are almost no prices, so no profit claim. If it passes, it may
  show on screen as **data only**, never a lean.
- Price log: health check now; full analysis after Week 18 (later round).
- Track A (game leans, Round 01) stays parked.
- Nothing ships from this round. Passes become candidates for step 2 pre-registration + the Tuesday lab
  (Decisions log 2026-11-24).

## Known facts going in (from Round 04 A4 + the planner's check, 2026-12-15)
- Feed types: 8 pass_yd · 9 pass_cmp · 10 pass_td · 11 rush_att · 12 rush_yd · 13 rec_yd · 14 rec · 15 pass_int ·
  16 pass_att · 20 rush_rec_yd · 31 anytime_td · 32 / 33 = 2+ / 3+ TDs (`lib/leans/propLines.ts` `PROP_TYPES`).
- **2024:** 271 games; 8, 9, 10, 11, 16 in ~251–259 games; **no 15, 32, 33**. **2025:** 193 games; 8–16 incl. 15
  (1,591 items); no 32 / 33. **2026 (wk 1–13 at the time):** 8–16 + 32 + 33, **all unpriced** (0 of 132,896).
- Anytime TD prices: 2025 type 31 priced on **294** of 14,377 items; 2024: 7; 2026: 0.
- **Price log has no prices:** the local `.cache/leans-price-log/2026/w15.jsonl` (54 rows) has `over` / `under` =
  `null` on every row, open and current. Lines only. (Mac copy not checked.)
- No end-zone targets, no inside-10 / inside-5 carries. Red-zone only: Sleeper `rec_rz_tgt`, `rush_rz_att`.
- "WR1" isn't that game's top WR target-getter in ~34% of games (all 3 seasons); TE1 16–20%. Labels = season-to-date
  rank → **use share signals, not WR1 / 2 / 3 labels**, except where a row is literally about the label (then report
  it as-is).
- Round 02: C4 `sinceRoleChange` flagged 46% of 2024 props vs 24–27% later — 2024 snap data unexplained. **Snap-based
  signals: tune 2025 is NOT allowed; grade them on 2025 + 2026 only, labelled "no clean tune"**, or drop them. Say which.

## Hold-outs (per market — this is different from Round 02)
| Markets | Tune | Grade | Label |
|---|---|---|---|
| `rec`, `rec_yd` (WR / TE) | 2024 | 2025 + 2026 | 2025 **"seen"** (graded in Oct v2), 2026 clean |
| `rush_att` (RB), all QB passing (8, 9, 10, 15, 16) | 2024 | 2025 + 2026 | **both clean** (never graded) |
| `rush_yd:QB` | 2024 | 2025 + 2026 | 2025 "seen" (type 12 was in v2) — check v2's position filter in Step 0 and label honestly |
| `pass_int` | **no 2024 data** | — | tune on 2025, grade 2026 only, label "short history" — or skip if n is too thin |
| `anytime_td` | 2024 | 2025 + 2026 | outcomes only (see Part D) |

Always show seasons side by side, never only pooled. 2026 = weeks 1 → last all-final week (find it in Step 0).

## Read first
1. `docs/plans/leans/LEANS_PLAN.md` (whole file: How we work, Test design, Watch-outs, Round 02 entries).
2. `docs/plans/leans/prompts/02-rb-signals.md` + `docs/plans/leans/reports/02-rb-signals.md` — **copy this method**.
3. `docs/plans/leans/reports/04-all-positions.md` (A4 answers, "Decided and flagged", Part B per position).
4. `docs/plans/leans/PROP_PROPOSALS.md` — the per-position check rows (what each row claims and which way it points).
5. Code to REUSE (don't duplicate): `scripts/leansBacktestData.ts`, `lib/leans/backtestV2.ts` (`buildFeatureRows`,
   `GRIDS`), `lib/leans/backtest.ts`, `lib/leans/propSignals.ts`, `lib/leans/tables.ts`, `lib/leans/propLean.ts` (v1),
   `lib/leans/propChecks/{core,mode,rb,wr,te,qb,index}.ts` (the rows on screen + tally), `lib/leans/research/{features,
   rbSignals,rbBacktest,rbFrozen}.ts`, `lib/formulas/*` (`impliedProb`, logistic).

## Hard rules
- **Research only.** New files only in `scripts/` and `lib/leans/research/` (+ tests). Don't touch app code, API
  routes, UI, `LEAN_CONFIG`, `PROP_V2_*`, hooks, `BACKTEST_PROP_TYPES`, `lib/leans/research/finalists.ts`,
  `rbFrozen.ts`. If testing a row needs an app-code change, stop and write it up instead.
- **No look-ahead.** Every value = data before kickoff. Grade on the **opening** line (`current` moves after
  kickoff). A signal you can't prove safe → "unsafe", not graded.
- **Freeze before grading.** All θ / k / model weights tuned on the tune season only, written into the report's
  "Frozen before grading" section, **committed before any grade-season number is computed**. Commit hash in the report.
- **Count lottery tickets.** Total tests run, expected false passes at α = 0.05, and a Benjamini–Hochberg q-value
  column next to p (report only; it doesn't change the pass rule).
- **Pass rule (same as Round 02):** one-sided p < 0.05 and ROI > 0 on a grade season, shown with Wilson 95% ranges,
  plus "same sign in the tune season" as a separate column.
- **Prices:** ROI at the book's real price where it exists; 2026 unpriced → −110, and say it flatters juiced sides.
  **Pass TDs and INTs: ROI only where real prices exist (2025); for 2026 report hit % + range only.**
- Overs and unders always separately. Compare every rule with "always this side" **on the same props**.
- Reuse caches (`.cache/leans-backtest/`); fetch only what's missing; gentle with ESPN / Sleeper. Never commit `.cache/`.
- Cheap checks only: typecheck, lint, unit tests, counts. **No browser driving / screenshots.**
- Branch `research/06-prop-signals` off `main`. Local commits only — no push, no merge, no deploy.

---

## SESSION 1 — data check + freeze (no grade-season numbers)

### Step 0 — data check (stop and report if thin)
1. Count props per market × position × side × season (opening line present, player played, ≥ 4 prior games).
   Markets: `rec:WR`, `rec_yd:WR`, `rec:TE`, `rec_yd:TE`, `rush_att:RB`, `rush_yd:QB`, `pass_yd`, `pass_att`,
   `pass_cmp`, `pass_td`, `pass_int`, `anytime_td` × RB / WR / TE / QB.
2. Price coverage per type × season (priced over / priced under / unpriced).
3. 2026's last all-final week (that's the grade cut-off; write it down, don't move it later).
4. Sleeper history coverage for the inputs: red-zone carries / targets, snaps, targets, carries, QB pass lines,
   TDs by position allowed (`allowWeeks[def][pos].rushTd / recTd`).
5. **Tally replay check:** can `propChecks(e, bundle, odds)` run on a past week using only data known before that
   week (point-in-time bundle via `tables.ts` hydrate / per-week build)? Prove it with one leak test on a sample week.
   - Yes → Part E replays the real code (tests exactly what Kobe sees).
   - No → rebuild the tally ideas in `lib/leans/research/` and list every row that differs from the app.
6. **Stop rule:** a market × side with < 75 tune-season props or < 60 grade-season props → "too thin", not graded
   (counts still shown).

### Freeze (tune season only)
For Parts A–E below: build the signals, tune θ / k / weights on the tune season, write the frozen section, commit.
Then stop. Session 1 ends with a short note in the report: what's frozen, the commit hash, what's too thin / unsafe.

---

## The parts (definitions frozen in Session 1, graded in Session 2)

### Part A — WR / TE receptions + rec yds (`rec:WR`, `rec_yd:WR`, `rec:TE`, `rec_yd:TE`)
- **A1 each row alone:** every directional check row in `propChecks/wr.ts` + `te.ts` for these markets, one signal
  per **tally idea** (rows sharing an idea = one signal). Plus Round 02's portable ones: `medianEdge`, `projEdge`,
  `usageTrend` (target share season → last 3), `impliedTotal`, `spreadScript`, `oppAllow`, `oppEff` (vs that
  position, all players of that position combined).
- **A2 v1 head to head** (same props): v1 as-is · v1 without the tier · **v1 with the tier swapped for `oppAllow`
  for that position** · "always this side".
- Spearman ρ between the fantasy tier and `oppAllow` per market (is the tier just repeating it?).

### Part B — QB (`rush_yd:QB`, `pass_yd`, `pass_att`, `pass_cmp`, `pass_td`, `pass_int`)
- **B1 each row alone:** every directional row in `propChecks/qb.ts` per market (real QB "allowed" numbers = Sleeper
  QB lines summed by defense faced, as shipped in Round 04), + `medianEdge`, `impliedTotal`, `spreadScript`.
- **B2 QB rush yds head to head:** v1 as-is (tier) · v1 with the tier swapped for "QB rush yds allowed" · always side.
- Skip QB completions aDOT (Sleeper `rec_air_yd` meaning unchecked).

### Part C — RB rush attempts (`rush_att:RB`)
- Rows from `propChecks/rb.ts` for rush attempts: carries last 4 / season, carry share season → last 3, team carries
  / game, RB carries allowed (season + last 6, one idea), spread. + `medianEdge`, `projEdge` (team carries × his
  share vs the line).

### Part D — anytime TD calibration (RB / WR / TE / QB)
- Population: **every likely prop player**, not only props with a line — define it before tuning (e.g. top 2 RB /
  top 3 WR / top 2 TE by season-to-date touches or targets, the QB with most pass attempts last game), ≥ 4 prior games.
- Outcome: scored ≥ 1 TD (rush or receiving; QB = rush TD only, passing TDs don't count — match the market's rule,
  check it in Step 0).
- **"Pare TD chance"** = ridge logistic (`lib/formulas/logistic.ts`), per position, ≤ 6 pre-registered inputs:
  his season TD rate (shrunk to the position average), his last-6 TD rate, red-zone share (carries / targets),
  team implied points (opening line), defense's TDs allowed to his position per game (season + last 6 = one input).
- Grade on 2025 + 2026: Brier score + log loss vs two baselines (position base rate · his shrunk season rate),
  calibration table by 10 bins, Wilson ranges per bin.
- **TD direction rule:** last 6 vs season (the shipped rule) — does it beat season alone? Same metrics.
- Book check: only the 294 priced 2025 type-31 items → Pare chance vs book implied % (vig removed if both sides
  priced) vs what happened. Say plainly it's a small sample.
- No ROI and no "edge" claim anywhere in Part D.

### Part E — the tally as a rule
- Per market × side (all markets above + the RB ones from Round 02 for comparison): bet the side when net
  (▲ − ▼) ≥ k, k ∈ {1, 2, 3} tuned on the tune season. Facts never count; one vote per idea (as shipped).
- Compare on the same props with v1 and "always this side". Report how often the tally disagrees with v1, and who
  wins those.

### Part F — price log health check (no analysis)
- Count rows per week in the local log (and the Mac log if Kobe pastes counts — don't SSH for this round).
- How many lines moved open → current, by market. Confirm prices are null. Write a 3-line "what a later analysis
  could and can't do without prices".

---

## SESSION 2 — grade once + report
- Run every frozen rule once on the grade seasons. **Don't re-tune after seeing a grade number.** If a bug is found,
  fix it, note it in the report ("found after grading: …"), and re-run everything, not just the broken part.
- Report → `docs/plans/leans/reports/06-research.md`:
  1. Frozen before grading (+ commit hash) — written in Session 1.
  2. Step 0 counts + what's too thin / unsafe.
  3. Parts A–F tables (per market × side × season: coverage, n, hit %, Wilson range, ROI at price / −110, p, q,
     same sign in tune, always-side baseline).
  4. Test count + expected false passes vs actual passes.
  5. **Recommendations:** per market, the 3 rows with the best evidence (feed the prop preview: him · matchup ·
     what changed); tier swap yes / no / not enough data per market; TD chance show / don't show; tally → lean
     candidate yes / no; what goes to step 2 pre-registration as a P-variant.
  6. **What this means (plain English)** for Kobe: ≤ 10 lines, one analogy.
- `docs/plans/leans/LEANS_PLAN.md` (append only): under "Round 06", replace `_pending_` after **CC report** with ≤ 12
  lines (headline numbers, problems, questions for Claude), dated + signed "CC"; update the Status board row.
- Dev note `docs/devnotes/YYYY-MM-DD-prop-research-06.md` + `CHANGELOG.md` `[Unreleased]` bullet (research only,
  link the dev note).

## Done when
- Session 1: Step 0 table, frozen section committed (hash recorded), leak tests pass, typecheck + lint + new tests ✓.
- Session 2: report has every table above or an explicit "couldn't — because …"; full unit suite ✓ once.
- `git diff --stat main` touches only `scripts/`, `lib/leans/research/`, tests, `docs/plans/leans/`, `docs/devnotes/`,
  `CHANGELOG.md`.
