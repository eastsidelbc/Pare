# Leans plan — living doc

> The shared notebook for Leans work between **Kobe**, **Claude (claude.ai — planner / reviewer)** and
> **Claude Code (CC — builder)**. Started 2026-11-24 by Claude (claude.ai).
> Background: `docs/devnotes/2026-10-23-leans-backtest.md`, `…-prop-engine-v2.md`, `…-prop-search-v3.md`,
> lab pre-registration `docs/plans/2026-10-23-leans-lab/preregistration.md`.

## How we work (read first, every time)

1. Claude (claude.ai) writes a prompt → `docs/plans/leans/prompts/NN-<name>.md`.
2. Kobe hands it to CC.
3. CC does the work, writes the full output to `docs/plans/leans/reports/NN-<name>.md`, then **in this file**:
   adds a short **CC report** entry under that round in the Round log (what ran, headline numbers, problems,
   questions for Claude), and updates the Status board.
4. Kobe says "check" → Claude reads this file + the report, adds a **Claude review** entry, writes the next prompt.

Rules for everyone:
- **Append, don't rewrite** someone else's entry. Date every entry (YYYY-MM-DD) and sign it (Claude / CC).
- Only Kobe makes decisions. A decision goes in the Decisions log only after Kobe says so.
- Every report includes a short **"What this means (plain English)"** section for Kobe.
- Open questions go in the Open questions list with who should answer.

## Goal

Make Leans smarter without fooling ourselves:
- **Track A — game leans** (spread / total / moneyline): move past "all 3 must agree". Test a K-of-N checklist and
  a weighted score built from more signals (efficiency, rest, weather, injuries, market moves).
- **Track B — prop leans**: checks that fit each market and position (WR receptions ≠ RB rush yards). Test
  whether tailored checks should only change what's shown or change the lean itself.

Honest expectation: game lines are the sharpest betting market. The realistic win is a lean that fires more than
~4 times a season, doesn't lose money, and explains itself well. Profit isn't promised.

## Decisions log (Kobe only)

| Date | Decision |
|---|---|
| 2026-11-24 | Pick formulas by testing, metrics first: A/B/C variants for game leans and for props, graded on data; display is chosen after the numbers. |
| 2026-11-24 | A new game formula goes live only after it passes the one-time 2025 + 2026 grade **and** forward-tests in the Tuesday lab. |
| 2026-11-24 | Prop position checks: whether they're display-only or change the lean is decided by the A/B/C test. |
| 2026-11-24 | Prop overs: keep showing them with their losing record tagged, for now; overs stay in the tests. |
| 2026-11-24 | All Leans plans, prompts and reports live in `docs/plans/leans/` (this file = the living plan). |
| 2026-12-13 | Prop page = **prop preview** (card on the game screen) + **prop full** (the page it opens). RB first (Corum receptions as the example), then WR / TE / QB with the same logic. |
| 2026-12-13 | Prop preview: drop the fantasy-tier ("Avoid #N") row and the generic "opp allows pass yds" row; 3 prop-specific lines; ranks in words ("2nd-most"), not "#31". |
| 2026-12-13 | RBs: no RB1 / RB2 split in matchup data (backfields rotate) — use all RBs combined. |
| 2026-12-13 | Fantasy tier can stay a signal only if the RB test (Round 02) shows it helps. Lean math unchanged until then. |
| 2026-12-13 | Prop full (RB rec, via the arranger artifact): prop-specific checks up top. (Outline colors superseded by the round-4 row below.) No (i) buttons: tap a row to see what it means, with a one-time hint. Ranks in words: top half "Nth-most", bottom half "Nth-fewest". Show SF season vs last 6. More stats trimmed per market. |
| 2026-12-13 | Week by week keeps today's coding (green dot = hit on the lean's side, hollow ring = miss, team-colored abbr, Blake / SF toggle). SF view: the "RB2 that week" column becomes **top RB that game** (the back with the most catches vs SF), with a dot vs tonight's line. All-RB totals were rejected because they clear the line almost every game. |
| 2026-12-13 | All positions (from `PROP_PROPOSALS.md`): one grey "Data only" chip for one-way + untested props (no outlines / "watch"); WR keeps WR1/2/3 roles; TE = RB rule (all TEs + his share) + one "vs TE1" row; league-average tick on matchup charts; same-player props = separate pages + a "his other props" row; preview card gets a **4th "key" line** per position prop. RB picks: rec = share of team RB targets; rush yds = carries / game trend; rush att = team carries / game; rush + rec = opp last-6 all-RB yds; anytime TD = goal-line carries if the data exists, else team implied points. |
| 2026-12-13 | Add to every position prop (display only until tested): **book % vs Pare %**, **line movement** (opened → now), **alt-line ladder**. Details in `PROP_PROPOSALS.md`. |
| 2026-12-13 | Prop design, RB receptions (mockup round 4 = the spec): V1 stacked cards; one checks card grouped HIM / MATCHUP / WHAT CHANGED; signals in dark boxes. Agrees with the lean = solid green outline (hit-dot green), the only outline. Points against = plain box + small grey "watch" word. Fact = plain. No red, dashes or symbols. SF vs each receiver = filled bar chart above the fantasy fold. iPad = 2 columns. Prop preview = today's card format (dark-box signals, 3 lines), fantasy tier bars removed. Shipped look must match today's card styling (design-system tokens, existing components). |
| 2026-12-14 | Round 04 Part C: QB "allowed" numbers = the **real QB numbers** (season + last 6 from the same source, labeled plainly; "derived" only where no real number exists). QB Spread week column **dropped** (no past spreads). Price-log schedule **not in Round 04** (separate step after ship). **One TD direction rule** for every anytime TD: his last 6 vs his season. |
| 2026-12-15 | Round 06 research (prompt `06-research.md`): RB rush attempts tested on **real book lines** (type 11), not stand-in lines. Anytime TD graded on **accuracy only** (almost no prices); if it passes it may show as data only, never a lean. Price log: health check now, full analysis after Week 18. Track A stays parked. Nothing ships from this round. |
| 2026-12-17 | Game screen props: **Pare Leans** (tested) on top, **Likely to score** (not tested, 60%+ · 4 of last 6 · 8+ games), then **QB / RB / WR / TE / TD tabs**; rows open into the card; the full prop page stays. — Kobe (via Claude) |
| 2026-12-17 | Rows show the record (bigger side) + last 6 dots + ⚠ Mixed; no check counts on rows or the opened card; counts stay on the full page. — Kobe (via Claude) |
| 2026-12-17 | "Averages" row arrow = his typical game (season median) vs the line. — Kobe (via Claude) |
| 2026-12-17 | TD "Scored in" row arrow = season rate vs 50% (replaces 2026-12-14 "last 6 vs season" for that row); TD shows the season % only, no tally. — Kobe (via Claude) |
| 2026-12-17 | Shown lines use today's pregame line, not the opener (research / backtests keep the opener). — Kobe (via Claude) |

## Status board

| # | Step | Owner | Status |
|---|---|---|---|
| 0 | Lab health check (Mac mini pm2 `leans-lab` — is it running?) | CC on the Mac / Kobe | pending — part of prompt 01 if CC runs on the Mac |
| 1 | **Metrics first**: data inventory, coverage, signal correlations, base rates, sample-size math | CC | **prompt ready — `prompts/01-metrics.md`** |
| 2 | Pre-registration: lock variants, signal lists, scorecard, winner rule | Claude → Kobe OK | after 1 |
| 3 | Build the variants + no-look-ahead tests | CC | after 2 |
| 4 | Grade once: tune 2024 → grade 2025 + 2026 | CC | after 3 |
| 5 | Pick winners from the scorecard | Kobe | after 4 |
| 6 | Forward test in the Tuesday lab | lab | after 5 |
| 7 | Mockup rounds: how strength + checks look | Claude | after 5 (can overlap 6) |
| 8 | Build + ship, with its record on screen | CC | after 6 passes + Kobe OK |
| side | Prop overs: record tag in the UI | CC | queued (small, separate prompt) |
| 02 | **RB prop signals**: does the fantasy tier help? + new backfield signals | CC (PC) | **done 2026-12-13 — `reports/02-rb-signals.md`** (branch `research/rb-signals`, local) → Claude review |
| 03 | **RB receptions prop page** (preview + full) + back-scroll fix + pregame implied pts | CC (PC) | **built 2026-12-13 — `reports/03-rb-rec-prop-page.md`** (branch `feat/rb-rec-prop-page`, local). Back-scroll: fixed. Odds check: not in-game odds; the page read the moving pregame line, now the opener. → Kobe checks iPhone + iPad, then verify + ship |
| 04 | **Every position's prop pages** (Part A plumbing + shared look → Part B 4 sub-agents → Part C reviewer) | CC (PC) | **built 2026-12-14 — `reports/04-all-positions.md`** (branch `feat/all-position-props`, local; A `2704950`, B-wr / te / qb / rb, C). 19 markets, `npm run verify` ✓ → Kobe checks iPhone + iPad, then ship |
| 05 | Research after 04: TD + rush-attempts tests, WR / TE / QB signal tests (Round 02 style), tally test, price-log check | CC (PC), 2 sessions | **prompt ready — `prompts/06-research.md`** (numbered 06: `prompts/05` = bottom-gap UI audit). Session 1 = Step 0 + freeze; Session 2 = grade + report |
| side | Ship Round 03 (`f885652`) | CC | **done 2026-12-13**: `npm run verify` passed, deployed, pare.gg health = `f885652` |
| 07 | **Game-screen props cleanup** (A engine fixes + B sections / tabs / rows) | CC (PC) | **built 2026-12-17 — `reports/07-game-props-cleanup.md`** (branch `feat/game-props-cleanup`, local; A `ead94eb` + B). `npm run verify` ✓ → Kobe checks iPhone + iPad, then ship |
| 06 | Research (`prompts/06-research.md`) + the Round 07 open questions below | CC (PC) | **next, after 07 merges** |

## Test design — DRAFT (locked at step 2, after the metrics)

### Data split
- **Tune:** 2024 regular season (weights, thresholds, cut points).
- **Grade (once):** 2025 + 2026 weeks 1 → last all-final week before the grade. Pooled + per season.
- **Forward:** later 2026 weeks in the Tuesday lab.
- Why: trying several formulas and keeping the best one on the same data always "finds" a winner (the best of
  many coin-flippers looks skilled). Tune on one set, grade on another, then prove it on games nobody has seen.

### Track A — game-lean variants
| Id | Name | How it decides |
|---|---|---|
| G-A | Control | today's v1 (`lib/leans/gameLean.ts`): 3 checks, all must agree |
| G-B | Checklist | the expanded signal set, equal votes; leans when ≥ k of the signals with data agree (k tuned on 2024) |
| G-C | Weighted | the expanded signal set, weights learned (ridge logistic, `lib/formulas/logistic.ts`); Strong / Lean / Split cut points tuned on 2024 |

Candidate signals (final list after step 1 coverage + correlation):

| Group | Signal | Spread / ML | Total |
|---|---|---|---|
| Form | last-4 point margin; season point differential (v1's) | ✓ | |
| Efficiency | yards per play (off + def), 3rd-down %, red-zone TD % | ✓ | ✓ |
| Turnovers | turnover margin (mostly luck → "fade the lucky team") | ✓ | |
| Scoring env. | points scored + allowed, last 4 + season | | ✓ |
| Situation | rest days (short week / off bye), home / away, travel | ✓ | |
| Injuries | starting QB change / out | ✓ | ✓ |
| Weather | wind gusts ≥ 15 mph, outdoors only | | ✓ |
| Market | line moved since open; sits on a key number (3 / 7; totals 41 / 44 / 47 / 51) | ✓ | ✓ |

Not used: ESPN's own win model (their prediction, not data). EPA — not in ESPN; nflverse has it free but needs a
licensing check first (parked).

### Track B — prop variants
| Id | Name | How it decides |
|---|---|---|
| P-A | Control | today's v1 (`lib/leans/propLean.ts`): last 4, season %, PPR matchup tier — all agree |
| P-B | Tailored checklist | per-market checks (table below), all must agree |
| P-C | Tailored weighted | the same per-market checks, weights learned per market (far fewer inputs than v2's 14) |

| Market | Tailored checks (all exist in `lib/leans/tables.ts` / `propSignals.ts` / `research/features.ts`) |
|---|---|
| WR / TE receptions | target share (season + last 3), defense's receptions allowed to the position, team pass rate, his last 4 vs the line |
| WR / TE rec yards | target share + air-yards share (aDOT), defense's rec yds + YAC allowed to the position, game total, last 4 |
| RB rush yards | carry share + snap %, defense's rush yds + yds / carry allowed, spread (favorites run more), last 4 |
| RB receptions | target share, defense's RB receptions allowed, underdog script (spread) |
| RB rush + rec | touch share, both allowances, spread |
| QB rush yards | rush attempts / game, defense's QB rush yds allowed |
| Anytime TD | red-zone share, implied team points, defense's TDs allowed to the position (priced one way — info only if too few) |

### Scorecard (every variant × every line type / market)
- Bets (n) and leans per week
- Hit % with its 95% range (Wilson)
- ROI at the real price (2026 is unpriced → −110; real under prices are often worse)
- One-sided p vs break-even (52.38% at −110)
- vs Control on the **same games**
- vs a blanket bet (always favorite / always home / always under / always over)
- Games: did the line move toward our side from open → close (a CLV-style check)
- Weighted variants: calibration (Brier score)
- Overs and unders reported separately

**Winner rule (draft):** ≥ 60 graded bets; ROI above Control's on the same games; above the blanket bet; if two
variants are within noise of each other, the simpler one wins. A grade alone never ships — the lab must pass too.

### Watch-outs
- **No look-ahead:** every input must be known before kickoff — a test must prove it. Known trap: ESPN prop
  `current` moves after kickoff → grade on `open`.
- **Injury history:** Sleeper injury tags are current-only; historical "QB out" must be derived (step 1 checks how).
- **Weather:** ESPN weather is pregame-only; check coverage on finished games.
- **Double-counting:** correlated signals (e.g. last-4 average and last-4 hits) inflate confidence → step 1
  correlation matrix.
- **Small samples:** ~270 games a season. Proving a 3-point edge (55.4% vs 52.4%) takes ~1,700 bets at standard
  confidence — more than all our games combined. The test can show a formula isn't bad and roughly how good it
  is; it can't prove a small edge. Read ranges, not just hit %.
- **Multiple tries:** every extra variant is another lottery ticket. Variants are fixed at step 2 and graded once.

## Open questions
- (CC, round 01) Which candidate signals have enough history in 2024 / 2025 / 2026 to be usable?
- (CC, round 01) Can a historical "starting QB out / changed" flag be built without look-ahead?
- (Kobe, after round 01) Anything to add to the signal list before it's locked?
- (Round 06 → Claude review → Kobe, from Round 07) Lean rule variants: fantasy rating swapped for the stat-specific "allowed" number · 2 of 3 checks instead of all 3 · unders only · a "vs this line" history check.
- (Round 06 → Claude review → Kobe, from Round 07) Does the full-page ▲ / ▼ tally ever become a lean? Does a tested "Pare TD chance" replace the season %?
- (Round 06 → Claude review → Kobe, from Round 07) The typical-game, TD-row and ⚠ mixed rules each live in one pure function (`lib/leans/propChecks/rules.ts`, `previewMixed` in `propPreview.ts`; game-screen groups in `lib/leans/gameProps.ts`) — a research result is a one-place swap.

## Round log

### Round 01 — Metrics first (2026-11-24)
- **Prompt:** `prompts/01-metrics.md` (Claude, 2026-11-24)
- **CC report:** _pending_
- **Claude review:** _pending_

### Round 02 — RB prop signals (2026-12-13)
- **Prompt:** `prompts/02-rb-signals.md` (Claude, 2026-12-13). Trigger: Corum W14 rec UNDER 2.5 — fantasy tier says
  "Avoid", SF's RB-catch numbers say soft. Tests fantasy tier vs stat-specific matchup + all-RB backfield signals.
  2025 was graded once in Oct → "seen"; 2026 = clean hold-out.
- **CC report (2026-12-13, CC):** `reports/02-rb-signals.md`. θ tuned on 2024 only, frozen at `beb741f` before grading; 2026 = weeks 1–13 (−110).
  - **Fantasy tier: no, in all 4 RB markets.** Rushing: it mostly copies `oppAllow` (ρ 0.67–0.89), and swapping it for `oppAllow` (B3) beats v1 on rush-yd unders in all 3 seasons (+24.5 / +25.8 / +7.7% vs +14.4 / −6.9 / +0.2%). Receptions: ρ with RB catches allowed is only 0.06–0.27; alone it loses both sides.
  - **Corum-type disagreements (`rec:RB`, 36–48% of props): tier side 123-130 = coin flip.** Corum himself: 7 signals under, 6 over. SF's last 6 games (C1) are stingy (#11), not generous (#31 on the season); his role grew (snaps 40% → 68%).
  - Best per market (him · matchup · changed) are in the report. Strongest: `oppAllow` rush-yd under (+16.4 / +17.3%), C1×C2 rush-yd under, C1 + C2 on rush+rec under. Nothing beats chance overall: **404 tests, 11 ✓ vs ≈ 20 by luck.** Overs still lose.
  - RB1 / RB2 evidence: the "RB1" plays < 50% of snaps 23–26% of the time; the "RB2" plays ≥ 50% 12–13% of the time.
  - Problems: C4 flags a role change on 46% of 2024 props vs 24–27% later (unexplained, maybe 2024 snap data). 2026 unders at −110 overstate ROI. No RB anytime-TD props to count.
  - **Questions for Claude:** (1) Pre-register B3 (v1 with `oppAllow` in place of the tier) as a P-variant in step 2? (2) Preview "what changed" line for `rec` / `rec_yd`: no signal earned it, so show C2 as a plain fact or drop the line?
- **Claude review (2026-12-13, Claude):** Report is clean: frozen before grading, leak test, honest lottery count, labels 2025 "seen".
  - Agree: the tier fails Kobe's rule for RBs. Nothing is proven (11 ✓ vs ≈ 20 by luck), so no lean change here.
  - (1) Yes: B3 becomes an RB P-variant at step 2 (Kobe to OK). (2) Show C2 as a plain fact with no side arrow; the 3rd line stays "what changed", unclaimed.
  - New finding to carry: SF's season RB-catch allowance (5.5, #31) and its last-6 (3.8, #11) disagree → the page should show both, not just the season number.
  - Possible bug (not verified): the live prop page showed LAR implied points 20.5; the W14 open is 25.5 (LAR −1.5, total 49.5). The page may read in-game odds once a game starts. Check before the redesign.
  - Anytime TD (RB) can't be graded at all (no feed history) → info only.
  - C4: don't use until the 2024 snap-data question is answered.

### Round 04 — Every position's prop pages (2026-12-13)
- **Prompt:** `prompts/04-all-positions.md` (Claude, 2026-12-13). Kobe said he's done giving input. Feed check 2026-12-13 (PIT @ JAX):
  types 8–16 posted, plus **32 "2+ TDs"** and **33 "3+ TDs"** (one-way) and milestone alt-line markets 194–207 (not in this build).
- **CC report (2026-12-14, CC):** Parts A, B (4 sub-agents), C done; `reports/04-all-positions.md` (files, A4 answers, fixtures, diffs, checklist).
  - 19 markets (RB 6 · WR 3 · TE 3 · QB 7), each on a real W14 fixture; every one renders card + page in tests. Lean math untouched.
  - Shared look: corner badges ✓ / ⚠ (lean) or ▲ / ▼ + "Data points" tally (no lean / Data only), last-6 bars + line, Market card.
  - Kobe 2026-12-14 applied: real QB "allowed" numbers (GB pass yds 212, not 195 net / derived), no Spread column, price log unscheduled, one TD rule (last 6 vs season; WR changed).
  - Core: ties read "tied fewest"; extra defense columns (RB car · RB yds, TE yds · TE YAC); "WR2 that game"; B-qb / B-wr helpers moved to core.
  - Wide week tables (6–8 columns) go dense to fit 393px; a new e2e opens one prop page per market on a live game (no sideways scroll, no spilling cells).
  - Anytime-TD v1 leans left the board (Data only). Red-zone TD % reads "—" until box scores refresh (~24h). 2026 feed unpriced → Book % hidden.
  - Outside Leans: `lib/espnBoxscore.ts` + `lib/myteam/{defenseProfile,gameLog}.ts` (red-zone TDs, Part A).
  - `npm run verify` ✓ (1,031 unit · 125 Playwright, 47 skipped); fixed 2 axe name/label misses on the prop page (header link, Market ⓘ).
  - Open for Kobe: QB week-table allowed columns, dense headers, price-log schedule, privacy date (report "Open questions").
- **Claude review:** _pending_

### Round 03 — RB receptions prop page (2026-12-13)
- **Prompt:** `prompts/03-rb-rec-prop-page.md` (Claude, 2026-12-13). Build of the round-4 mockup for `rec:RB` (display only,
  lean math unchanged), tier bars off every prop card, Back keeps the scroll spot, prop page uses the pregame line.
- **CC report (2026-12-13, CC):** built all 5 phases; `reports/03-rb-rec-prop-page.md` (files, fixture, mockup diffs, what to check).
  - Real Corum W14 data = the spec exactly: 3 agree / 5 watch / 2 fact, same rows and numbers (fixture `__tests__/fixtures/corum-w14.json`).
  - Data gap fixed: the bundle trimmed `allowWeeks` to 2 teams, so C1's rank ("11th-fewest") and C2 couldn't fill live. Now RB weeks ship for all 32 defenses (+~6 KB gzip).
  - Odds: no in-game odds reach the page (ESPN sends none live). The 20.5 = the pregame line after it moved (open LAR −1.5 / 49.5 → SF −4.5 / 46.5). The research used the opener, so the prop page now reads it (25.5).
  - Back keeps the list / game scroll + carousel + "Show all" (sessionStorage, restored only on Back). Tier bars off every card.
  - Flags: privacy page updated (hint flag + session scroll spots); Step 0 found unrelated uncommitted files outside Leans (left alone).
  - `npm run verify` not run (no browser driving); due before shipping.
- **Claude review (2026-12-13, Claude):** Strong build. Real data matches the spec row for row, and every mockup difference is explained.
  - Good calls: bundle RB weeks for all 32 (the rank was wrong otherwise), privacy page updated, the opener used for implied points
    (matches the research), and the top-RB name only shown when it's certain.
  - Step 0 should have stopped for the unrelated uncommitted files. They were left alone, so no harm done; Kobe to confirm they're his
    (`CLAUDE.md`, `.claude/settings.json`, `IMG_1316.jpeg`, `_to-delete/*`, `docs/plans/my-team-p5-handoff.md`).
  - Odds finding is useful: the LAR @ SF line moved 4.5 pts before kickoff. Showing only the opener hides that move. Folds into the
    approved "line movement" feature (opened X → now Y), not a fix here.
  - Pre-existing 9px labels (`LABEL9`: card "LINE", week-table headers) are under the 11px rule. Flag for a later cleanup, not this round.
  - Next: Kobe checks on iPhone + iPad (dev server was down when Claude looked) → OK → `npm run verify` → ship.
  - Live check (2026-12-13, Claude, dev server up, 375px): Corum page renders as the fixture (3 green / 5 watch / 2 fact, split,
    both charts, top-RB toggle, folds, footer). Nit: the legend wraps on a phone and leaves "fact" alone on line 2. Fix later, not a blocker.

### Round 06 — Prop research after Round 04 (2026-12-15)
- **Prompt:** `prompts/06-research.md` (Claude Code as planner, 2026-12-15; Kobe OK'd). Two sessions: (1) Step 0 data check +
  freeze on the tune season + leak tests, (2) grade once + report. Parts: A WR / TE rec + rec yds · B QB (rush yds tier swap,
  passing markets) · C RB rush attempts on real lines · D anytime-TD calibration · E tally as a rule · F price-log health check.
  Hold-outs differ by market (new types 8–11, 16: 2025 + 2026 both clean). Planner's check: the 2026 price log stores lines,
  no prices (`over` / `under` null).
- **CC report:** _pending_
- **Claude review:** _pending_

### Round 07 — Game-screen props cleanup (2026-12-17)
- **Prompt:** `prompts/07-game-props-cleanup.md` (Claude, 2026-12-17; Kobe OK'd every item). Display only; lean math unchanged.
- **CC report (2026-12-17, CC):** Parts A + B done; `reports/07-game-props-cleanup.md`.
  - A: shown lines read today's pregame line (SF @ LAC: SF −10.5, implied 30.5 / 20.0; was the opener LAC −2.5); typical-game
    (median) arrow; TD row = season vs 50%; two-window rows → ⚠ mixed (new grey state, never counted); tally in counts.
  - B: game screen = Pare Leans → Likely to score · not tested → QB / RB / WR / TE / TD tabs (sticky); one `PropRow` (record ·
    last-6 dots · ⚠ Mixed) opens in place (bars, 4 checks, Other lines, Full prop page); Back keeps tab + open rows + spot.
  - Pure pieces: `lib/leans/gameProps.ts`, `propPreview.ts`, `propChecks/rules.ts` — all tested on the SF @ LAC fixture.
  - Fixture counts QB 12 · RB 13 · WR 14 · TE 8 · TD 22 (prompt's 10 / 4 / 23 came from the Dec 16–17 board; fixture = openers).
  - "not a sure thing" → "can still miss" (banned phrase). Hero team-color contrast flagged (pre-existing, not fixed).
  - `npm run verify` ✓ (full tier). Screenshots: `after/07/`.
- **Claude review:** _pending_
