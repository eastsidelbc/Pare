# Prop pages, every position: proposals for review

> Drafted 2026-12-13 by 5 planning agents (Claude), merged + reviewed by Claude. **Proposals only: nothing here is
> decided until Kobe says so.** Template = the approved RB receptions design (`mockups/2026-12-13-rb-rec-r4-SPEC.html`
> + the 2026-12-13 rows in `LEANS_PLAN.md`). Example numbers inside the drafts are **made up** to show wording.

## Contents
**RB**: 1. Receptions (done) · 2. Rush yds · 3. Rush attempts · 4. Rush + rec yds · 5. Rec yds · 6. Anytime TD
**WR**: 7. Receptions · 8. Rec yds · 9. Anytime TD
**TE**: 10. Receptions · 11. Rec yds · 12. Anytime TD
**QB**: 13. Pass yds · 14. Pass TDs · 15. Completions · 16. Pass attempts · 17. INTs · 18. Rush yds · 19. Anytime TD

## Claude review (read first)
**Overall:** good drafts. They stick to the template (3 preview lines, HIM / MATCHUP / WHAT CHANGED, dark rows,
ranks in words), label unverified things, and cite sources. Fixes I made: Pare **does** store final scores (Result
column is possible) and **does** have current injury tags (Sleeper; no history). Marked *Claude-checked*.

**Decisions Kobe needs to make across all positions (one answer each, applies everywhere):**
1. **Untested / one-way props state.** Drafts use 3 different wordings ("No lean", "Data only", "No lean: not tested
   yet"). Pick ONE. My pick: a grey **"Data only"** chip in place of the lean pill, plain dots (scored / didn't or vs
   line), no record line, every row a fact. Applies to: all anytime TDs, RB rush attempts, all QB passing props until
   tested.
2. **Role split outside RBs.** WR draft keeps WR1/WR2/WR3 rows (as facts until checked); TE draft uses all TEs combined
   + his share (your RB rule) plus one "vs TE1" row. My pick: **TE = RB rule** (TE2s rotate like RBs); **WR = keep roles,
   but run Round 02's label check first** (WR1/WR2 matter more than RB1/RB2, but labels can be wrong).
3. **League-average tick on charts.** RB rushing + TE add one. Small, useful context, but it's new. Yes or no for all.
4. **Same-player props: separate pages or a toggle?** (e.g. rush yds + rush attempts; QB pass yds + attempts +
   completions). Separate pages = simplest, matches the props board. Toggle = fewer pages. My pick: separate pages,
   linked with a small "his other props" row.

**Shared plumbing (one job, before any position builds):**
- Read new prop types: **11 carries, 8 pass yds, 9 completions, 10 pass TDs, 15 INTs, 16 pass attempts.** Skip 17 / 19 /
  21 (longest plays) for now.
- Copy QB passing stats per game from Sleeper (pass yds, att, cmp, TD, INT; sacks if present). Not verified yet.
- Check whether 2024 / 2025 old lines exist for the new types (decides lean vs data only).
- Small computed numbers: targets per snap (TE route stand-in), red-zone share (team red-zone totals exist).
- Verify "TDs allowed by position" exists; several TD rows depend on it.
- QB draft's trick: add up receptions / rec yds / targets allowed across positions to approximate what a defense
  allows passers. Clever and cheap; label it "derived".

**Build order suggestion:** RB rush yds + RB rush + rec + RB rec yds + WR + TE (data exists, testable) → QB rush yds →
then the plumbing-heavy QB passing props → all TD props as data only.

**Things I'd push back on in the drafts (we'll go through them):**
- Too many rows on most props: 11–13 checks (RB rush + rec and RB rec yds have 13; WR / TE receptions + rec yds 12). The
  approved receptions page has 10. Trim each prop to ≤ 10 when we go through it.
- Several "over when favored / trailing" game-script rows: keep ONE game-script row per prop (spread + implied points
  merged), or the card gets noisy.

## Approved add-ons for EVERY position prop (Kobe, 2026-12-13)
1. **Book % vs Pare %:** turn the book's price into an implied % (`lib/formulas/odds` `impliedProb`) and show it next to his hit rate
   on the lean's side, e.g. "Book 54% · his rate 75%". Anytime TD: "Book 38% · scored in 50%" (the "yes" price). Untested and one-way
   props show it too (it's data, not a lean). Prices: the main line's own price; 2026 feed unpriced lines → hide the book %.
2. **Line movement:** "Opened 2.5 → now 3.5" for the prop line, and the game line where it feeds a row (e.g. implied points: "opened
   25.5 → now 21.0"). The feed has `open` + `current` (stop reading `current` at kickoff). Later testable as a check (moved toward
   our side = keep the lean).
3. **Alt-line ladder:** his hit % at the line and the nearest half-points either side, e.g. "1.5: 10 of 12 · 2.5: 2 of 12 · 3.5: 0
   of 12" (from his game log, no new data). On prop full, near the hit dots.
All three are display only until tested. Where they sit on the page: decide in the next mockup round.

## Gallery round: preview comments (Kobe, 2026-12-13)
**Decided:**
- Row markers, preview **and** full: **green ✓** on the right = agrees with the lean; **grey ⚠** (hazard triangle, with a screen-reader
  label) = watch; plain = fact. No outlines, no "watch" word.
- Line 1 on every card: **"averages X, last 4 · Y season"** (season added everywhere).
- **Data-only + no-lean props: direction markers per row**, grey "▲ over" / "▼ under" (TD: ▲ toward scoring / ▼ against); facts unmarked.
- **Tally** where the lean pill would be: "Data points: X ▲ · Y ▼" + "not tested". Guardrails: one vote per idea (no duplicate rows),
  facts never count, neutral grey, never "leans over" wording, "not tested" until a test passes (then it becomes a real lean). The
  tally = the checklist method, so it is testable later.
- Lines: RB rec yds is read today (no arrow only because no lean); rush attempts + QB passing come with Part A plumbing.
  Anytime TD in our feed is "yes" only (= over 0.5).
**Also decided (Kobe OK'd Claude's proposals, 2026-12-13):** line shows **"O/U X"** when there's no lean (TD / INT: "O/U 0.5");
**game-log bars + the line replace the hit dots on every prop** (one bar per game, dashed line at the prop line; green = hit on the
lean's side, or went over when there's no lean); median moves from card line 1 to prop full (More stats) on rec yds props.

## Gallery round: full-page comments (Kobe, 2026-12-13)
- **Badges in the top-right corner of each row box, everywhere (option A):** green ✓ / grey ⚠ on lean props, grey ▲ / ▼ on data-only and
  no-lean props. Keeps the label + value full width; card and page use the same marks.
- **Market card explainer:** gold strip (book says / his rate / line move / ladder), ✕ to close, tap "MARKET ⓘ" to reopen.
- Gallery updated to round 2 with all of the above (`mockups/2026-12-13-prop-gallery-all-positions.html`).
**Reminder for Kobe (after the full-page review):** check the feed for 2+ TD markets (over 1.5 / 2.5 TDs).

---

## 1. RB receptions (done: the template)
See `mockups/2026-12-13-rb-rec-r4-SPEC.html`, `LEANS_PLAN.md` decisions (2026-12-13) and `prompts/03-rb-rec-prop-page.md`.

---

## RB rushing

Two props, same page skeleton as RB receptions. All example numbers below are **made up for layout** (example: Blake Corum, LAR @ SF, Week 14), not real Pare data.
Shared rule for both: **no RB1 / RB2 split**. Matchup rows use **all RBs combined**; his part is shown as a share.

### RB rush yds

> **DECIDED (Kobe, 2026-12-13), overrides the draft below where they differ.**
> - Preview: (1) avg rush yds, last 4 · (2) SF RB rush yds allowed / game, rank · last 6 · (3) **game script** ("LAR favored by
>   X → more runs"; spread + implied points in one line) · (4) key: **carries / game, season → last 4**.
> - Checks (9): HIM rush yds last-4 avg · median · carries / game. MATCHUP SF RB rush yds allowed season · last 6 · SF yds per
>   carry allowed to RBs · game script (one merged row). WHAT CHANGED share of team carries · share of team RB carries (fact).
>   Cut: snap share, separate spread row.
> - Charts: SF vs all RBs rush yds (season vs last 6, league tick) · team backfield carry split. + book % / line move / alt ladder.
> - Week by week: his = W · Opp · Rush yds (dot) · Car · YPC · Car share · Result. SF = W · Faced · RB car · RB rush yds allowed ·
>   **lead back that game = most carries** (his rush yds, dot vs line).
> - More stats: team rush rate, YPC trend, yds after contact, broken tackles, rushing 1st downs, QB share of carries.
> - Lean: testable now; formal test later swaps the fantasy tier for RB rush yds allowed.

1. **How common**
   - The most-posted RB prop: 514 / 406 / 441 props (2024 / 2025 / 2026 wk1–13). Pare already reads it (ESPN type 12).

2. **What's commonly shown**
   - Opponent run defense, game script (a team expected to lead gets more carries), O-line and front-seven injuries, and weather ([SportsBettingDime](https://www.sportsbettingdime.com/nfl/props/rushing-yards/)).
   - "Project carries first". Rush yds = carries × yards per carry. Spread and total stand in for script. Run defense efficiency (yards per carry allowed, explosive runs), adjusted for schedule ([NFLWeekBet](https://nflweekbet.com/articles/nfl-running-back-props-rushing/)).
   - Hit rates vs the line, run defense grades, and rushing yards over expected (blocking-adjusted) ([PFF](https://pff.com/news/nfl-week-2-what-rushing-over-expected-tells-us-about-rb-prop-bets)). Pare has no grades or blocking data.

3. **Preview: 3 lines** (example lean: OVER 54.5)
   - Him: "Blake averages **68** rush yds, last 4". Usually **agrees** (it is one of the 3 lean checks).
   - Matchup: "SF allows **104** RB rush yds / game, 9th-most · **121** last 6". Agrees when it is on the lean's side, otherwise a fact (mixed).
   - What changed: "Carry share **41% → 63%**, last 3". Agrees or **watch**.
   - Swap option for line 3 when the share hasn't moved: "LAR favored by **6.5**: leads mean more runs" (fact/agrees).

4. **Checks**

| Group | Row label | What it means | High points | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Rush yds, last-4 avg | What he has run for in his last 4 games. | over | yes | lean check (overs lose overall) |
| HIM | Median rush yds this season | A normal game for him. One long run can't inflate it the way it inflates the average. | over | yes | signal exists |
| HIM | Carries / game, season → last 4 | How much work he gets. Yards follow carries. | over | yes | fact |
| MATCHUP | SF RB rush yds allowed / game, season (rank) | All RBs combined, so a committee backfield still counts. | over | yes | Round 02: unders +16% / +17% (not proven) |
| MATCHUP | SF RB rush yds allowed, last 6 (rank) | How the run defense looks lately. | over | yes (by-week table) | research-only (all-RB last 6) |
| MATCHUP | SF yards per carry allowed to RBs | How far each run goes against this defense. | over | yes (signal exists) | none |
| MATCHUP | LAR implied points (pregame) vs their average | More expected points means more drives and plays. | over | yes | Round 02: best-looking (not proven) |
| MATCHUP | Spread: LAR favored / underdog by X | Teams that lead run to burn the clock, and teams that trail throw. **The opposite of receptions.** | over when favored | yes (spread-script signal) | none |
| WHAT CHANGED | Share of team carries, season → last 3 | Is his slice of the run game growing? Team carries include QB runs. | over | yes (usage trend) | none |
| WHAT CHANGED | Snap share, season → last 3 | More snaps usually means more carries. | over | yes | none |
| WHAT CHANGED | Share of team RB carries | His part of the backfield, QB runs left out. | fact | yes (research-only) | Round 02: backfield share helps rush + rec |

   - Recommend testing later (no lean change now): a "**his RB carry share × SF RB rush yds allowed**" row. Round 02's best-looking rush-yds pick.

5. **Charts + week by week**
   - Chart 1: "SF vs all RBs: rush yds / game, season vs last 6", with a league-average tick.
   - Chart 2 (replaces "each receiver role", since WR and TE roles don't matter here): "LAR backfield carries, season vs last 3". One filled bar per RB showing his share. This makes a committee visible.
   - His weeks: W · Opp · Rush yds (dot) · Car · YPC · Car share · Snap. Optional Result column (final score: Pare has it, from its team score log. *Claude-checked*). It would show the script that actually happened.
   - Defense weeks: W · Faced · RB car · RB rush yds allowed · YPC · **lead back that game** (the RB with the **most carries**, not the most yards), his rush yds (dot vs line).
     - Picking "most yards" would always pick the best game and make overs look better. The lead back is closest to who gets a posted line.
     - Built from the last-6 RB1/RB2 rows (larger carries count wins), so it only covers 6 weeks.

6. **More stats fold**
   - In: team rush rate (1 − pass rate), his YPC season vs last 4, rush yds after contact, broken tackles, rushing 1st downs, QB share of team carries (a running QB eats carries).
   - Moved: red-zone carries go to TD props. Receiving rows go to receptions and rec yds. Longest rush goes to its own prop (type 21, not read).
   - Not available: weather, O-line and defensive front injuries, run-defense grades, yards over expected.

7. **Lean**
   - **Testable now.** Type 12 is read, and About 1,360 RB rush-yds props were posted 2024–2026, and Round 02 covered this market.
   - The fantasy tier already "copies rush yds allowed to RBs, which is better" (Round 02).
   - Suggested test, not a change: swap the tier check for RB rush yds allowed. Pre-register unders separately, since overs lose.
   - Lines are big numbers (about 40–90, general knowledge, **not verified**), so there's no tiny-line problem. One long run can flip a result: lean on the median, not the average.

8. **Open questions for Kobe**
   - Card line 3: carry share (like receptions' snaps), or the spread when the share is flat?
   - Defense-week column: is "lead back = most carries that game" OK?
   - Spread and implied points as two rows, or merged into one "game script" row?

### RB rush attempts (carries)

> **DECIDED (Kobe, 2026-12-13).**
> - "Data only" chip until tested (all stats, dots and rows shown; no pill, no outlines, no "watch"). Plumb type 11. **Sandbox
>   test** on old seasons with stand-in lines (his median) to find which checks carry information; real lines collect weekly
>   for a proper test later.
> - Preview: (1) avg carries, last 4 · (2) RB carries vs SF / game, rank · last 6 · (3) **carry share**, season → last 3 ·
>   (4) key: **team carries / game** (3 × 4 = his expected carries).
> - Checks (8): HIM carries last-4 avg · median. MATCHUP RB carries vs SF season · last 6 · game script (merged) · team carries /
>   game. WHAT CHANGED share of team carries · share of team RB carries (fact). Cut: snap share, carry hit % row.
> - Charts: SF vs all RBs carries faced (season vs last 6, tick) · backfield carry split. + add-ons.
> - Week by week: his = W · Opp · Car (dot) · Team car · Car share · Result. SF = W · Faced · RB car · lead back's carries (dot).
> - More stats: team rush rate, QB share of carries, SF YPC allowed, his YPC.

1. **How common**
   - Pare has no posting counts. Type 11 has been seen once (KC @ CIN W14). How often it's posted for RBs in general is **not verified**.
   - BetQL lists a "Total Rushing Attempts" market for lead backs, e.g. Bijan Robinson, Bucky Irving and James Cook in W14 ([BetQL](https://betql.co/nfl/player-props/rushing-attempts)).

2. **What's commonly shown**
   - Workload: snap share, recent carries, backfield depth, injuries, coaching tendencies, and game script. Leading teams run more, while a team chasing points throws more. Judge it separately from yards ([BetQL](https://betql.co/nfl/player-props/rushing-attempts)).
   - Described as "a volume bet on RB carry share, driven by game script and offensive philosophy" ([FantasyTeamAdvice](https://fantasyteamadvice.com/nfl/props/rush-attempts), search snippet only).
   - A heavy underdog's back may see his attempts cut as his team gives up on the run ([NFLWeekBet](https://nflweekbet.com/articles/nfl-running-back-props-rushing/)).

3. **Preview: 3 lines** (example lean: none, data only)
   - Him: "Blake averages **14.3** carries, last 4". Fact (no lean yet).
   - Matchup: "Teams run **26.0** RB carries / game vs SF, 5th-most · **27.5** last 6". Fact.
   - What changed: "Carry share **41% → 63%**, last 3". Fact.
   - Once a lean exists, the states work like rush yds.

4. **Checks**

| Group | Row label | What it means | High points | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Carries, last-4 avg | How many times he has carried it lately. | over | yes (carries per game) | none |
| HIM | Median carries this season | His normal workload. | over | yes | none |
| HIM | Carry hit % vs line this season | How often he beat this number. | over | needs plumbing (line, type 11) | none |
| MATCHUP | RB carries vs SF / game, season (rank) | Teams that lead vs SF run more, so this partly measures script. | over | yes (carries allowed) | none |
| MATCHUP | RB carries vs SF, last 6 (rank) | Same, recent. | over | yes | none |
| MATCHUP | LAR implied points vs their average | More expected points means more plays. | over | yes | none for carries |
| MATCHUP | Spread: LAR favored / underdog by X | A team that leads keeps running. The likely strongest driver for carries (general knowledge). | over when favored | yes | none |
| MATCHUP | LAR team carries / game, season → last 4 | How run-heavy his offense is. | over | yes (team volume) | fact |
| WHAT CHANGED | Share of team carries, season → last 3 | Same as rush yds. | over | yes | none |
| WHAT CHANGED | Snap share, season → last 3 | Same as rush yds. | over | yes | none |
| WHAT CHANGED | Share of team RB carries | His part of the backfield. | fact | yes (research-only) | none |

   - Yards per carry allowed is left off the checks (it's about distance, not volume) and moves to More stats.
   - Possible test row: **his RB carry share × RB carries vs SF**.

5. **Charts + week by week**
   - Chart 1: "SF vs all RBs: carries faced / game, season vs last 6" (league tick).
   - Chart 2: the same backfield carry-split chart as rush yds.
   - His weeks: W · Opp · Car (dot) · Team car · Car share · Snap · Result (Pare has final scores).
   - Defense weeks: W · Faced · RB car allowed · lead back's carries (dot vs line), same "most carries" rule.

6. **More stats fold**
   - In: team rush rate, QB share of team carries, YPC allowed by SF, his YPC.
   - Moved: rush yds rows go to the rush yds prop, and red-zone carries to TD props.

7. **Lean**
   - **Data only for now.** Type 11 isn't read, Pare has no graded history, and whether 2024 / 2025 have type 11 is **not verified**.
   - Show "No lean: not tested yet" until it's plumbed and backtested.
   - Carries are whole numbers with half-point lines (e.g. 14.5), so there are no pushes. They swing less than yards, so last-4 and season hit % may be steadier (**not verified**).
   - Filter type 11 to RBs (QBs get carry lines too). A teammate injury can move carries a lot, Pare has **current** injury tags (Sleeper) but no injury history (*Claude-checked*).

8. **Open questions for Kobe**
   - OK to ship carries as "data only, no lean" until a backtest exists?
   - Should it be its own page, or a toggle on the rush yds page (most rows are shared)?
   - Worth plumbing type 11 now, given only one game seen so far?

---

## RB combo + other

Props: **RB rush + rec yds** (ESPN type 20), **RB rec yds** (type 13), **RB anytime TD** (type 31). All three are read by Pare today.
Example game for all three: Blake Corum, LAR @ SF, Week 14 (same as the approved receptions page). **All numbers in the
example sentences are made up to show wording only.** No RB1 / RB2 split anywhere: all RBs combined + his share.

### RB rush + rec yds

> **DECIDED (Kobe, 2026-12-13).**
> - Preview: (1) avg total yds, last 4 · (2) SF RB scrimmage yds allowed / game, rank, **season only** · (3) **touch share**,
>   season → last 3 · (4) key: **SF last-6 all-RB scrimmage yds**.
> - Checks (9): HIM total yds last-4 avg · season hit % vs line · touches / game. MATCHUP SF all-RB scrimmage yds season · last 6 ·
>   yds per touch allowed · game script (mixed). WHAT CHANGED touch share · share of team RB work (fact).
> - Charts: SF vs all RBs scrimmage yds (season vs last 6, tick) · backfield touch split. + add-ons.
> - Week by week: his = W · Opp · Total (dot) · Rush · Rec · Touches · Share · Result. SF = W · Faced · RB scrimmage yds allowed ·
>   **lead back = most touches** (total, dot vs line).
> - Lean: testable now (Round 02 hints: season hit %, all-RB last 6, RB share — unders, not proven).

1. **How common** — RB lines per season (2024 / 2025 / 2026 wk 1–13): **569 / 304 / 352**. Second only to rush yds.
2. **What's commonly shown**
   - Pitched as a hedge on bad game script: when a team trails the RB loses carries but can still catch passes, and
     a long screen counts toward it ([Sportsbetting Dime](https://www.sportsbettingdime.com/nfl/props/rushing-plus-receiving-yards/)).
   - Same source: best fits are backs who are part of the passing game; look for defenses that struggle to cover RBs;
     and a lean on one half (rush or rec line set too high) can inflate the combined line.
   - Rushing side: share of team carries, run defense, favored teams run more / trailing teams stop running
     ([NFL Analytic](https://nflanalytic.com/betting-player-props.html)).
3. **Preview: 3 lines**
   - Him: "Blake averages **71** rush + rec yds, last 4" → usually **agrees** or **watch** (it is one of the 3 lean checks).
   - Matchup: "SF allows **118** RB rush + rec yds / game, 4th-most · **96** last 6" → **fact** (season and last 6 often split).
   - What changed: "Touches **11 → 17** / game, last 3" → **agrees** / **watch** depending on direction.
4. **Checks**

| Group | Row label | What it means | High points | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Rush + rec yds, last-4 avg | His recent combined yards next to the line. | Over | yes | One of v1's 3 checks |
| HIM | Median this season | His "normal" game, not pulled up by one big day. | Over | yes (signal exists) | — |
| HIM | Touches / game, season → last 4 | Carries + catches; volume is most of this prop. | Over | yes (carries, receptions) | — |
| HIM | Rush yds vs rec yds split (fact) | How much of his total comes on the ground vs through the air. | Fact | yes | — |
| MATCHUP | SF RB rush + rec yds allowed, season (rank) | What SF gives up to all backs combined. | Over | yes (sum of 2 columns) | — |
| MATCHUP | SF RB rush + rec yds allowed, last 6 (rank) | Same, recent form of the defense. | Over | yes | Round 02 best-looking (not proven) |
| MATCHUP | SF yds per touch allowed to RBs | How efficient backs are against SF per touch. | Over | yes (signal exists) | — |
| MATCHUP | SF rush yds allowed to RBs (rank) | The ground half of the matchup on its own. | Over | yes | Unders +16% / +17% on the **rush yds** market only |
| MATCHUP | LAR implied points (pregame) vs average | More expected points = more plays and drives. | Over | yes | — |
| MATCHUP | Game script: spread (fact) | Leading helps the rush half, chasing helps the rec half: mixed. | Fact | yes | — |
| WHAT CHANGED | Share of team RB work, season → last 3 | His slice of all backfield carries + targets. | Over | yes (research signal) | Round 02 best-looking (not proven) |
| WHAT CHANGED | Snap share, season → last 3 | How much he is on the field. | Over | yes | — |
| WHAT CHANGED | Share of team carries / targets (fact) | Split view of the share row above. | Fact | yes | — |

   - Season hit % vs the line is in **Why** (lean check), not repeated here. Round 02 rated it best-looking for this market.
5. **Charts + week by week**
   - "SF vs all RBs: rush yds and rec yds allowed / game, season vs last 6" (2 filled bars per period, league avg tick).
   - "Where Blake's yards come from: rush vs rec / game, season vs last 4".
   - His weeks: W · Opp · Rush + Rec (dot) · Rush · Rec · Touches · RB share · Snap.
   - Defense weeks: W · Faced · RB rush yds allowed · RB rec yds allowed · "top RB that game" (dot vs line).
     "Top RB" only exists for SF's last 6 opponents (not verified further back).
6. **More stats fold** — In: rush yds after contact, broken tackles, YAC, 1st downs (rush + rec), team pass rate.
   Moved: aDOT / air yards → rec yds page; red-zone looks → TD page.
7. **Lean** — **Testable now** (hundreds of old lines per season). v1 checks apply as-is; fantasy tier failed every RB
   market in Round 02, and no RB unit passed the Oct 2026 gate. Overs lose across markets: tag over leans.
8. **Open questions for Kobe**
   - Preview matchup line: one combined allowance number, or split "rush X · rec Y"?
   - Show the rush vs rec split chart, or is the week table enough?

### RB rec yds

> **DECIDED (Kobe, 2026-12-13): light version, build last among RB.** Copy the RB receptions page and swap catches → rec yds in
> the same rows; key line 4 = **yards after catch / catch**. Same 2 charts in yards. SF week view: top RB = most catches (his rec
> yds, dot vs line). Normal lean rules (expect "No lean" most weeks; Round 02 found nothing consistent). No new design work.

1. **How common** — RB lines per season: **265 / 304 / 362**. The only RB market that has grown each year.
2. **What's commonly shown**
   - For RB receiving props: share of team targets, routes run, linebacker coverage, and trailing game script
     ("more checkdowns to the RB") ([NFL Analytic](https://nflanalytic.com/betting-player-props.html)).
   - Pickers often cite a back's YAC skill for these overs (e.g. [Matt Russell's Week 14 props](https://mrussauthentic.substack.com/p/nfl-week-14-betting-the-player-prop-a0f)).
   - Routes run and LB coverage: **not available** in Pare.
3. **Preview: 3 lines** (same shape as receptions)
   - Him: "Blake averages **12.5** rec yds, last 4" → **agrees** / **watch**.
   - Matchup: "SF allows **41** RB rec yds / game, 3rd-most · **33** last 6" → **fact** when season and last 6 split.
   - What changed: "Targets **1.8 → 3.7** / game, last 3" → **watch** if it runs against the lean.
4. **Checks**

| Group | Row label | What it means | High points | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Rec yds, last-4 avg | His recent receiving yards next to the line. | Over | yes | One of v1's 3 checks |
| HIM | Median this season | His normal game; one long screen can pull the average up. | Over | yes | — |
| HIM | Targets / game, season → last 4 (fact) | How often the ball comes his way. | Fact | yes | — |
| HIM | YAC per catch (fact) | Most RB receiving yards come after the catch. | Fact | yes | Moved here from receptions |
| MATCHUP | SF RB rec yds allowed, season (rank) | What SF gives up to all backs through the air. | Over | yes | — |
| MATCHUP | SF RB rec yds allowed, last 6 (rank) | Same, recent form. | Over | yes | — |
| MATCHUP | SF yds per target allowed to RBs | How much each RB target gains vs SF. | Over | yes (signal exists) | — |
| MATCHUP | SF YAC allowed to RBs / catch | Does SF tackle backs right after the catch. | Over | yes (YAC in table) | — |
| MATCHUP | SF RB targets allowed (rank) | How often teams throw to backs vs SF. | Over | yes (research signal) | — |
| MATCHUP | Game script: spread | Chasing usually means more checkdowns. | Over when LAR is the underdog | yes (signal exists) | Not proven |
| WHAT CHANGED | Share of team targets, season → last 3 | His slice of all LAR targets. | Over | yes | — |
| WHAT CHANGED | Snap share, season → last 3 | How much he is on the field. | Over | yes | — |
| WHAT CHANGED | Share of team RB targets (fact) | Is he the passing-down back. | Fact | yes | — |

   - LAR implied points can go in MATCHUP too (as on receptions); left out here to keep the card short.
5. **Charts + week by week**
   - "SF vs all RBs: rec yds allowed / game, season vs last 6".
   - "SF vs each receiver role: rec yds / game" (WR1, WR2, WR3, TE1, RBs all), same as receptions.
   - His weeks: W · Opp · Rec yds (dot) · Rec · Tgt · Share · Snap · YAC.
   - Defense weeks: W · Faced · RB rec yds allowed · RB targets · "top RB that game" (dot vs line).
6. **More stats fold** — In: aDOT, air yards, receiving 1st downs, catch rate · drops, team pass rate. Longest
   reception (type 19) is in the feed but not read yet. Moved: red-zone looks → TD page.
7. **Lean** — **Testable now**. Round 02: **nothing consistent** for RB rec yds. WR rec yds under passed the Oct 2026
   gate; RB rec yds did not. Lines are small (often teens to 20s, general knowledge, not verified) and one long catch
   swings a game, so show median next to average. 0-catch games count as 0 yds and should show in dots.
8. **Open questions for Kobe**
   - Keep YAC as a HIM row, or only in More stats?
   - Spread row: show as fact only until tested?

### RB anytime TD

> **DECIDED (Kobe, 2026-12-13).**
> - Top of card / page: **"Data only · Book X% · Scored in Y%"** in place of the lean pill (book % from the "yes" price).
> - Preview: (1) scored in N of last 6 (%) · season · (2) SF RB TDs allowed / game, rank · last 6 · (3) red-zone carry share trend ·
>   (4) key: goal-line carries if the data exists, else team implied points.
> - Checks (9, all facts): HIM TDs last 6 · season TD rate · red-zone touches / game. MATCHUP SF RB TDs allowed season · last 6 ·
>   SF red-zone TD % allowed · implied points. WHAT CHANGED red-zone carry share · red-zone target share. Dots = scored / didn't.
> - Week by week: his = W · Opp · TD (dot) · Car · RZ car · RZ tgt · Result. SF = W · Faced · RB TDs allowed · who scored.
> - Testing: (a) **sandbox on history**: every RB game 2024–26, pregame checks vs scored yes / no (no old prices exist) → which rows
>   predict + a "Pare TD chance"; same test for WR / TE TDs. (b) **Log the book's TD % weekly** from now on → later compare book %
>   vs Pare chance vs what happened.
> - CC to verify: TDs allowed by position, red-zone TD % allowed, inside-10 / inside-5 carries, "yes" price stored.

1. **How common** — No posting counts in the brief. Books usually post it for nearly every starting skill player
   (general knowledge, not verified). Pare reads type 31; it is priced **"yes" only**.
2. **What's commonly shown**
   - Start with the team: total + spread → touchdowns the team should score; then his share of them
     ([PropsEdge](https://www.propsedge.io/blog/nfl-anytime-touchdown-props)).
   - His share comes from red-zone carries and targets, inside-the-10 work, and how often the team gets to the red
     zone; prefer usage to past TDs, which repeat poorly week to week (same source).
   - Red-zone target share, goal-line carries, team red-zone trips; check his TD rate over 10+ games and compare to the
     price's implied chance ([NFL Analytic](https://nflanalytic.com/betting-player-props.html)).
   - Inside-the-10 / goal-line carries: **not available** in Pare (only red zone, inside the 20).
3. **Preview: 3 lines** (no lean → all **fact**)
   - Him: "Blake gets **38%** of LAR red-zone carries, last 4".
   - Matchup: "SF allows **3.1** RB red-zone looks / game, 6th-most" (carries + targets).
   - What changed: "Red-zone touches **1.2 → 2.7** / game, last 3".
   - Record line instead of a lean pill: "Scored in 2 of last 4 · 5 of 12 this season".
4. **Checks** (every row is a fact until a lean exists)

| Group | Row label | What it means | High points | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Games with a TD, last 4 · season | How often he has scored at all. | Toward yes | yes (rush TD, rec TD) | Repeats poorly (PropsEdge) |
| HIM | Red-zone carries / game, season → last 4 | Carries inside the 20, where most TDs happen. | Toward yes | yes | — |
| HIM | Red-zone targets / game, season → last 4 | Catches near the end zone also count. | Toward yes | yes | — |
| MATCHUP | LAR implied points (pregame) vs average | More expected points = more TD chances for everyone. | Toward yes | yes | — |
| MATCHUP | SF RB red-zone carries allowed (rank) | How often backs get carries close to SF's end zone. | Toward yes | yes | — |
| MATCHUP | SF RB red-zone targets allowed (rank) | Same, for passes to backs. | Toward yes | yes | — |
| MATCHUP | SF TDs allowed to RBs (rank) | How often backs actually score vs SF. | Toward yes | **not verified**: not in allowance tables; maybe summable from player game stats (needs plumbing) | — |
| WHAT CHANGED | Share of team red-zone carries, season → last 3 | Is he the back they give the ball to near the end zone. | Toward yes | yes (his + team RZ carries) | — |
| WHAT CHANGED | Share of team red-zone targets, season → last 3 | Same, for passes. | Toward yes | yes | — |
| WHAT CHANGED | Snap share, season → last 3 | How much he is on the field. | Toward yes | yes | — |

5. **Charts + week by week**
   - "SF vs all RBs: red-zone carries + targets allowed / game, season vs last 6".
   - "Blake's share of LAR red-zone carries / targets: season vs last 3".
   - Hit dots = scored / didn't (value = TDs, week). Neutral fill, not green, since there is no side to "hit".
   - His weeks: W · Opp · TD (dot) · Rush TD · Rec TD · RZ car · RZ tgt · RZ share · Snap.
   - Defense weeks: W · Faced · RB RZ carries allowed · RB RZ targets allowed · RB TDs allowed (not verified) ·
     "top RB scored?" (last 6 only, from player game stats).
6. **More stats fold** — In: touches / game, team red-zone plays / game (team RZ carries + targets), LAR points / game.
   Moved: yardage detail → rush + rec / rec yds pages. Long TDs from outside the 20: not available.
7. **Lean** — **Data only.** One-way pricing means no over / under to grade, and Round 02 found **no gradable RB
   history**. The v1 checks (last 4 vs line, season hit % vs line) don't fit a "yes"-only prop. Suggest a "Data only"
   chip in place of the lean pill. To test later (not proven): implied team TDs × his red-zone share vs the price's
   implied chance (PropsEdge's method). That needs stored prices, starting now.
8. **Open questions for Kobe**
   - Show the price as "implied chance %"? Need to check that Pare stores the "yes" price for type 31 (not verified).
   - Start logging TD prices weekly so a test is possible next season?
   - Hide "SF TDs allowed to RBs" until it's plumbed and checked, or show it tagged "not verified"?

---

## WR

Group notes (apply to all 3 WR props)
- **Role split (WR1 / WR2 / WR3): keep it for WRs, but tagged until checked.** Kobe banned the split only for RBs.
  WR roles are usually steadier than RB1/RB2 (general knowledge, not verified in Pare data), but WR2/WR3 swap with
  injuries, and WR3s often play part-time. How Pare assigns the WR1/2/3 label each game is **not verified**.
  Proposal: run the same check Round 02 ran on RB1 ("how often does the WR1 play < 50% of snaps / not lead WR
  targets") before any lean uses it. Until then, role rows are **facts**, never "agrees".
- **Slot vs outside is NOT in Pare's data.** No alignment, no shadow corner, no zone/man. Outside sources rate these
  highly ([TheSpread](https://www.thespread.com/nfl-articles/betting-wide-receiver-props-a-guide-to-sharper-picks/),
  [OddsShopper](https://www.oddsshopper.com/articles/betting-101/nfl-receiving-yards-props)). Don't fake it; say in
  "How Pare makes a lean" that alignment and coverage aren't used.
- **Route participation is not in Pare's data** either (Sleeper gives snaps, not routes; not verified). Snap share
  stands in for it.
- **Oct 2026 hint:** WR receptions UNDER and WR rec yds UNDER were 2 of the 3 units that passed the 2025 gate (~10
  would pass by luck). Display stays the same; the "How Pare makes a lean" fold can say "Unders have done better on
  this prop in past checks (a hint, not proof)". Overs lose across every market so far.
- Example numbers below (Puka Nacua, LAR @ SF, W14) are **made up for layout**, not real stats.

### WR receptions

> **DECIDED (Kobe, 2026-12-13).** Cards stay 4 lines everywhere (no 5th line); combine stats into one line when two matter.
> - Preview: (1) avg rec, last 4 · (2) **SF vs his role**: "SF allows X rec / game to WR1s, last 6 · rank" · (3) target share,
>   season → last 3 · (4) key, combined: **"X targets / game · SF lets Y% get caught"** (volume × catch rate).
> - Checks (10): HIM rec last-4 avg · median · targets / game trend · his catch rate. MATCHUP SF vs his role last 6 (+ over the
>   line in X of 6) · SF WR catches allowed season · SF catch rate allowed to WRs · game script (merged). WHAT CHANGED target share
>   trend · snap share trend. Moved: SF all-WR last 6 → chart; team pass rate → More stats.
> - Charts: SF vs all WRs (season vs last 6, tick) · SF vs each receiver role (his role highlighted). + add-ons.
> - Week by week: his = W · Opp · Rec (dot) · Tgt · Share · Snap · aDOT. SF = W · Faced · WR rec allowed · his-role WR that game (dot).
> - More stats: drops, team pass rate, team targets / game, red-zone targets.
> - Lean: testable. "Unders did better here" hint lives inside the How Pare makes a lean fold only.
> - CC: WR role-label check (non-blocking) + role numbers for all 32 defenses so ranks are right.

1. **How common** — No WR posting counts yet (RB receptions: 487 / 313 / 357). Books post receptions for most
   starting WRs every game (general knowledge, not verified). Pare reads it today (type 14).
2. **What's commonly shown** — target share, snap / route participation, implied team total, game script, opponent
   pass defense, zone vs man, slot vs outside, shadow corners
   ([OddsShopper](https://www.oddsshopper.com/articles/betting-101/nfl-receiving-yards-props),
   [TheSpread](https://www.thespread.com/nfl-articles/betting-wide-receiver-props-a-guide-to-sharper-picks/)).
   Catch rate allowed (general knowledge).
3. **Preview: 3 lines**
   - Him: "Puka averages **5.3** rec, last 4" — usually **agrees** or **watch** (same as RB).
   - Matchup: "SF allows **13.1** WR rec / game, 6th-fewest · **14.4** last 6" — usually **fact** (mixed), agrees
     only when season + last 6 point the same way.
   - What changed: "Target share **24% → 31%**, last 3" — **watch** when it points against the lean.
4. **Checks**

| Group | Row label | What it means | High = | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Receptions, last-4 avg | His catches per game over his last 4. | over | yes | lean check 1 |
| HIM | Median this season | His typical game; one big game can't skew it. | over | yes | median vs line signal |
| HIM | Targets / game, season → last 4 | How many looks he gets; catches follow targets. | over | yes | fact |
| HIM | His catch rate | Share of his targets he catches. | over | yes (rec ÷ tgt) | none |
| MATCHUP | SF WR catches allowed, season (rank) | How many WR catches SF gives up per game. | over | yes | allowance rank signal |
| MATCHUP | SF WR catches allowed, last 6 (rank) | Same, recent form only. | over | yes | none yet |
| MATCHUP | SF catch rate allowed to WRs | Share of WR targets SF lets get caught. | over | yes (rec ÷ tgt allowed) | efficiency signal |
| MATCHUP | SF vs his role (WR1/2/3), last 6 | What SF gave the same-role WR each game. | over | yes (label method not verified) | untested; fact only |
| MATCHUP | LAR implied points vs their avg | Expected scoring; more points = more passes. | over | yes | implied total signal |
| WHAT CHANGED | Share of team targets, season → last 3 | Is he getting more or less of the passing game? | over | yes | usage trend signal |
| WHAT CHANGED | Snap share, season → last 3 | On the field more or less lately. | over | yes | snap trend signal |
| WHAT CHANGED | Team pass rate | How often LAR throws vs runs. | over | yes | team pass rate signal |

5. **Charts + week by week**
   - Charts: "SF vs all WRs: season vs last 6" (rec / game); "SF vs each receiver role" (WR1, WR2, WR3, TE1, RBs
     all), his role's bar outlined. Same as RB page.
   - His weeks: W · Opp · Rec (dot) · Tgt · Share · Snap · aDOT.
   - Defense weeks: W · Faced · WR rec allowed · his-role WR that game (dot vs line).
6. **More stats fold** — in: drops, red-zone targets (small), team targets / game. Moved: aDOT / air yards / YAC /
   1st downs → rec yds page; red-zone looks → TD page.
7. **Lean** — **testable now** (type 14 read; WR was in the Oct 2026 2025 grade). Lines are small (often 2.5–6.5;
   not verified), so one catch flips a game. The under hint is the strongest WR result so far.
8. **Open questions for Kobe**
   - Are WR1/WR2/WR3 labels reliable enough to show, or check them first like RB1 (and fall back to "all WRs + his
     share" if they fail)?
   - Preview matchup line: catches allowed to **all WRs** (like RB) or to **his role**?
   - Show the "unders did better here" hint on the page, or keep it inside the How fold?

### WR rec yds

> **DECIDED (Kobe, 2026-12-13).**
> - Preview: (1) "averages X yds, last 4 · median Y" · (2) SF vs his role: "X yds / game to WR1s, last 6 · rank" · (3) air-yards share,
>   season → last 3 · (4) key, combined: **"X targets / game · SF allows Y yds per target"**.
> - Checks (10): HIM rec yds last-4 avg · median · aDOT · YAC / catch. MATCHUP SF vs his role last 6 (+ over X of 6) · SF WR rec yds
>   allowed season · SF yds per WR target · game script (merged). WHAT CHANGED target share trend · air-yards share trend.
>   Moved to More stats: snap share, SF deep-vs-YAC profile.
> - Charts: SF vs all WRs rec yds (season vs last 6, tick) · SF vs each receiver role in yds (his role highlighted). + add-ons
>   (alt-line ladder especially useful here).
> - Week by week: his = W · Opp · Yds (dot) · Tgt · Rec · Air yds · aDOT · YAC. SF = W · Faced · WR yds allowed · his-role WR (dot).
> - More stats: 1st downs / target, catch rate, drops, team pass rate, snap share, SF deep-vs-YAC.
> - Lean: testable (Oct hint: WR rec yds under, not proof). How fold says plainly: no slot / outside or coverage data.

1. **How common** — No WR counts yet (RB rec yds: 265 / 304 / 362). Posted for most starting WRs (general
   knowledge, not verified). Pare reads it today (type 13).
2. **What's commonly shown** — target share, aDOT ("high aDOT is the ceiling, low aDOT is the floor"), air-yards
   share, YAC, implied team total, opponent pass defense, coverage scheme, wind, shadow corners
   ([OddsShopper](https://www.oddsshopper.com/articles/betting-101/nfl-receiving-yards-props)); a low-aDOT slot WR
   may struggle to clear a yardage line
   ([TheSpread](https://www.thespread.com/nfl-articles/betting-wide-receiver-props-a-guide-to-sharper-picks/)).
3. **Preview: 3 lines**
   - Him: "Puka averages **68** yds, last 4 · median **61**" — agrees / watch.
   - Matchup: "SF allows **7.4** yds per WR target, 3rd-fewest · **8.1** last 6" — fact or agrees.
   - What changed: "Air-yards share **22% → 30%**, last 3" — watch when against the lean.
4. **Checks**

| Group | Row label | What it means | High = | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Rec yds, last-4 avg | His yards per game, last 4. | over | yes | lean check 1 |
| HIM | Median this season | Typical game; yardage is lumpy, so median beats average here (general knowledge). | over | yes | median vs line signal |
| HIM | aDOT (avg depth of target) | How far downfield his targets travel. | over (bigger swings) | yes (air yds ÷ tgt) | none |
| HIM | YAC per catch | Yards he adds after the catch. | over | yes | none |
| MATCHUP | SF WR rec yds allowed, season (rank) | WR yards SF gives up per game. | over | yes | allowance rank signal |
| MATCHUP | SF WR rec yds allowed, last 6 (rank) | Same, recent form. | over | yes | none yet |
| MATCHUP | SF yds per WR target allowed | Yards SF gives per WR target. | over | yes | efficiency signal |
| MATCHUP | SF air yards vs YAC allowed to WRs | Does SF give up deep balls or yards after the catch? | over | yes | none |
| MATCHUP | LAR implied points vs their avg | More expected points, more passing yards. | over | yes | implied total signal |
| WHAT CHANGED | Share of team targets, season → last 3 | More or less of the passing game lately. | over | yes | usage trend signal |
| WHAT CHANGED | Share of team air yards, season → last 3 | More or less of the downfield work. | over | yes raw data; share not computed yet | none |
| WHAT CHANGED | Snap share, season → last 3 | On the field more or less. | over | yes | snap trend signal |

5. **Charts + week by week**
   - Charts: "SF vs all WRs: yds / game, season vs last 6"; "SF vs each receiver role" (yds / game).
   - His weeks: W · Opp · Yds (dot) · Tgt · Rec · Air yds · aDOT · YAC.
   - Defense weeks: W · Faced · WR yds allowed · his-role WR that game (dot vs line).
6. **More stats fold** — in: receiving 1st downs, catch rate, drops, team pass rate, spread script. Longest
   reception: separate market (type 19), not read yet. Red-zone looks → TD page.
7. **Lean** — **testable now** (type 13). Rec yds under passed the Oct 2026 gate (hint). RB rec yds showed
   "nothing consistent", so don't assume RB findings carry over. One long catch can wreck an under (general knowledge).
8. **Open questions for Kobe**
   - Preview "him" line: average + median together, or median only?
   - Air-yards share: in HIM (who he is) or WHAT CHANGED (trend)? Proposed: WHAT CHANGED.
   - OK to state plainly on the page that slot/outside and coverage aren't in Pare's data?

### WR anytime TD

> **DECIDED (Kobe, 2026-12-13).** Same setup as RB anytime TD, receiving rows.
> - Top: "Data only · Book X% · Scored in Y%".
> - Preview: (1) scored in N of last 6 (%) · season · (2) SF WR TDs allowed / game, rank · last 6 · (3) red-zone target share trend ·
>   (4) key: **"X red-zone targets / game · Y end-zone targets"** (end-zone targets if the data exists).
> - Checks (9, all facts): HIM TDs last 6 · season TD rate · red-zone targets / game. MATCHUP SF WR TDs allowed season · last 6 ·
>   SF red-zone TD % allowed · implied points. WHAT CHANGED red-zone target share · team target share. Dots = scored / didn't.
> - Week by week: his = W · Opp · TD (dot) · Tgt · RZ tgt · Result. SF = W · Faced · WR TDs allowed · who scored.
> - Testing: TD sandbox on history (with RB / TE) + weekly book-price logging.
> - CC to verify: WR TDs allowed, red-zone TD % allowed, end-zone targets, "yes" price stored.

1. **How common** — Posted for nearly every skill player each game (general knowledge, not verified). Pare reads it
   (type 31), **priced "yes" only**.
2. **What's commonly shown** — red-zone and end-zone targets, QB red-zone tendencies, game script
   ([TheSpread](https://www.thespread.com/nfl-articles/betting-wide-receiver-props-a-guide-to-sharper-picks/)).
   PFF found receivers scored on ~19% of red-zone targets and ~37% of end-zone targets (2017 data,
   [PFF](https://www.pff.com/news/fantasy-football-the-increased-fantasy-value-of-red-zone-end-zone-targets)).
   Pare has red-zone targets, **not end-zone targets**.
3. **Preview: 3 lines** (all **facts**: no lean side exists)
   - Him: "Puka scored in **2** of last 6 · **5** of 12 this season".
   - Matchup: "SF allows **2.1** WR red-zone targets / game, 9th-fewest · **2.6** last 6".
   - What changed: "Red-zone targets **0.8 → 1.7** / game, last 3".
4. **Checks**

| Group | Row label | What it means | High = | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Games with a TD, last 6 / season | How often he finds the end zone. | yes side | yes | none (no gradable history) |
| HIM | Red-zone targets / game | Looks inside the 20, where TDs happen. | yes side | yes | none |
| HIM | Targets / game | Overall volume. | yes side | yes | none |
| MATCHUP | SF WR red-zone targets allowed, season + last 6 | How often SF lets WRs get looks near the goal line. | yes side | yes | none |
| MATCHUP | SF rec TDs allowed to WRs | TDs SF gives to WRs. | yes side | **not verified** (TDs by position) | none |
| MATCHUP | LAR implied points vs their avg | More expected points, more TD chances. | yes side | yes | implied total signal |
| WHAT CHANGED | Share of team red-zone targets, season → last 3 | More or less of the goal-line throws. | yes side | yes (raw; share not computed) | none |
| WHAT CHANGED | Snap share, season → last 3 | On the field more or less. | yes side | yes | snap trend signal |

5. **Charts + week by week**
   - Charts: "SF vs all WRs: red-zone targets / game, season vs last 6"; role chart only if TDs-allowed data exists.
   - His weeks: W · Opp · TD (dot = scored) · RZ tgt · Tgt · Snap.
   - Defense weeks: W · Faced · WR RZ targets allowed · WR TDs allowed (if verified).
6. **More stats fold** — in: team red-zone targets / game, team points / game. Yardage stats stay on rec yds page.
7. **Lean** — **data only.** One-way "yes" pricing means no over/under grading; pill always "No lean". Like RB TD,
   no gradable history is expected (not verified for WRs). A future lean would need stored prices to compare his
   TD rate vs the book's implied chance; whether Pare keeps the price is **not verified**.
8. **Open questions for Kobe**
   - Plumb "TDs allowed by position" so the matchup line can be about TDs, not just red-zone targets?
   - Show the book's implied chance (from the "yes" price) next to his TD rate, if Pare can read the price?
   - Keep the TD full page shorter (no checks-split callout, since nothing can "agree")?

---

## TE

Shared notes for all three TE props (read once, applies below):
- **Blocking vs routes.** TEs block on many snaps, so snap share over-states how often he is a receiver. Routes run
  (the real "is he running a pattern" number) is **not in Pare's data**; snaps are. So on TE pages, **target share is
  the headline usage line, not snaps**. Snaps stay as a check, labelled "includes blocking snaps".
- **Route stand-in (proposal):** targets per snap = targets ÷ offensive snaps. Both numbers exist per game; the ratio
  is not computed yet (small plumbing). Honest label: "rough stand-in for routes", not the same thing.
- **TE1 vs TE2.** Pare's defense tables are **all TEs combined** (season + by week). The last-6 role table has
  **TE1 only** (no TE2). Proposal: follow Kobe's RB rule as the main number (all TEs combined + his share of team TE
  targets), and add one "vs TE1, last 6" row. Whether the "TE1" label is often wrong (like RB1 ~25% of the time) is
  **(not verified)** for TEs.
- Wording mirrors the approved RB receptions page (the WR draft wasn't available to me; WR and TE pages should end up
  using the same phrases). Numbers in examples below are **made up** to show format; `{Name}`, `{OPP}`, `{TEAM}` are
  placeholders.

### TE receptions

> **DECIDED (Kobe, 2026-12-13).**
> - Preview: (1) avg rec, last 4 · (2) SF TE catches allowed / game (all TEs), rank · last 6 · (3) **target share**, season → last 3
>   (not snaps: blocking) · (4) key, combined: **"X% of team TE targets · Y targets / game"**.
> - Checks (10): HIM rec last-4 avg · median · targets / game. MATCHUP SF TE catches allowed season · last 6 · SF vs TE1 last 6 · SF
>   catch rate allowed to TEs. WHAT CHANGED target share · targets per snap (labeled "rough stand-in for routes") · share of team TE
>   targets (fact). Moved to More stats: snap share ("includes blocking"), game script.
> - Charts: SF vs all TEs (season vs last 6, tick) · SF vs each receiver role (TE1 highlighted). + add-ons.
> - Week by week: his = W · Opp · Rec (dot) · Tgt · Share · Snap · Tgt / snap · aDOT. SF = W · Faced · TE catches allowed · top TE that game
>   (most catches, dot vs line).
> - More stats: team pass rate, catch rate · drops, snap share, game script, TE2 name + targets.
> - Lean: testable (Oct hint: TE rec under, not proof).
> - Routes run: no free live per-player source (nflverse participation = after season, primary receiver's route only; FTN charting
>   = play-level flags). Paid sources (PFF / FTN API) later, when Pare picks a licensed provider before monetizing.
1. **How common** — TE posting counts aren't in Pare's notes (not given). The Oct 2026 v2 backtest graded TE
   receptions on 2025 lines, so books posted enough to test. Lines usually sit low: one source says receptions lines
   run [from 1.5 for a backup TE up to 7.5+ for a team's top target](https://statz.ai/nfl/betting/receptions-props-ppr-lines) (all positions); TE1s mostly 2.5–4.5 (general knowledge, not verified).
2. **What's commonly shown** — receptions per game, targets per route run, route participation, catch rate
   ([4for4](https://www.4for4.com/2026/preseason/most-predictable-tight-end-stats), [Sharp Football](https://www.sharpfootballanalysis.com/fantasy/te-stats-that-matter-fantasy-football/));
   defense vs TE per game: targets, catches, yards, TDs, fantasy points ([PFR](https://www.pro-football-reference.com/years/2026/fantasy-points-against-TE.htm), [kofsports](https://www.kofsports.com/nfl-defense-vs-te)).
   Route-based stats are the industry favourite; Pare can't show them.
3. **Preview: 3 lines**
   - Him: "{Name} averages **3.0** rec, last 4" → usually **agrees** (it's lean check 1).
   - Matchup: "{OPP} allows **5.4** TE rec / game, 7th-most · **4.1** last 6" → usually **fact** (mixed) or agrees.
   - What changed: "Share of team targets **14% → 19%**, last 3" → **watch** when it points against the lean.
     (RB uses snaps here; for TE, target share instead, because of blocking snaps.)
4. **Checks**

| Group | Row label | What it means | Points (when high) | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Receptions, last-4 avg | His average catches in his last 4 games, next to the line. | over | yes | lean check 1 |
| HIM | Median this season | His middle game this season; one big game can't drag it up. | over | yes | none for TE |
| HIM | Targets / game, season → last 4 | How many balls come his way; catches follow targets. | fact | yes | — |
| MATCHUP | {OPP} TE catches allowed, season (rank) | Catches per game this D gives up to all TEs combined. | over | yes | none for TE |
| MATCHUP | {OPP} TE catches allowed, last 6 (rank) | Same, recent 6 games only, to catch a D that changed. | over | yes (from by-week table) | RB version looked useful (not proven) |
| MATCHUP | {OPP} vs TE1, last 6 | Catches by the main TE in each of its last 6 games. | over | yes (role table) | — |
| MATCHUP | {OPP} catch rate allowed to TEs | Share of TE targets this D lets be caught. | over | yes | — |
| MATCHUP | {TEAM} implied points vs average | Book's pregame points for his team vs their norm; more points, more plays. | over | yes | — |
| WHAT CHANGED | Share of team targets, season → last 3 | Is he getting a bigger or smaller slice of passes lately. | over | yes | — |
| WHAT CHANGED | Snap share, season → last 3 | How often he's on the field; **includes blocking snaps**. | over (weak for TE) | yes | — |
| WHAT CHANGED | Targets per snap, season → last 3 | Rough stand-in for routes: how often a snap turns into a target. | over | needs plumbing (simple divide) | — |
| WHAT CHANGED | Share of team TE targets | His slice of all TE targets; shows if a TE2 is eating into it. | fact | needs plumbing (RB version is research-only) | — |

   Not shown: routes run / route participation / targets per route run (**not available**).
5. **Charts + week by week**
   - "{OPP} vs all TEs: season vs last 6" (catches / game, league-average tick). "{OPP} vs each receiver role"
     (WR1, WR2, WR3, TE1, RBs all) catches / game, TE1 bar highlighted. Same charts as RB, different highlight.
   - His weeks: W · Opp · Rec (dot) · Tgt · Share · Snap · Tgt/snap · aDOT.
   - Defense weeks: W · Faced · TE rec allowed · top TE that game (dot vs line).
6. **More stats fold** — In: team pass rate, his catch rate · drops, TE2 name + his targets/game. Moved: aDOT / air
   yards / YAC / 1st downs → rec yds page; red-zone looks → anytime TD page.
7. **Lean** — Testable now (2025 lines were graded). **Hint:** TE receptions **under** was one of only 3 units to pass
   the Oct 2026 gate, but ~10 would pass by luck, so it's a hint, not proof. Lean math unchanged. Tiny lines (1.5,
   2.5): one catch flips the result, so "last 4" is noisy. Fantasy tier was wrong for RB receptions; for TE it's
   untested (not verified). Signals worth testing later: all-TE allowance last 6, target-share trend, targets/snap.
8. **Open questions for Kobe**
   - TE2: keep the RB rule (all TEs combined + his share) as main, with one "vs TE1, last 6" row?
   - Preview line 3 = target share instead of snaps for TEs: OK to break from the RB card here?
   - Worth the small plumbing for "targets per snap" as a routes stand-in, or skip it?

### TE rec yds

> **DECIDED (Kobe, 2026-12-13).** Mirrors WR rec yds.
> - Preview: (1) "averages X yds, last 4 · median Y" · (2) SF TE yds allowed / game (all TEs), rank · last 6 · (3) target share,
>   season → last 3 · (4) key, combined: "X targets / game · SF allows Y yds per target".
> - Checks (10): HIM rec yds last-4 avg · median · yds per target. MATCHUP SF TE yds allowed season · last 6 · SF yds per target
>   allowed to TEs · SF YAC allowed to TEs. WHAT CHANGED target share · aDOT trend · air-yards share trend. Moved: snap share,
>   implied points → More stats.
> - Charts: SF vs all TEs in yds (season vs last 6, tick) · SF vs each receiver role in yds (TE1 highlighted). + add-ons.
> - Week by week: his = W · Opp · Yds (dot) · Rec · Tgt · aDOT · YAC · Snap. SF = W · Faced · TE yds allowed · TE YAC allowed · top TE
>   (most catches, dot vs line).
> - Lean: testable, expect "No lean" often (didn't pass the Oct gate).
1. **How common** — TE counts not given. 2025 TE rec yds lines were graded in the Oct 2026 backtest (it did not pass
   the gate; only WR rec yds under did). Typical TE lines ~20–60 yds (general knowledge, not verified).
2. **What's commonly shown** — yards per route run, yards per target, yards per catch, YAC per catch, aDOT
   ([Sharp Football](https://www.sharpfootballanalysis.com/fantasy/te-stats-that-matter-fantasy-football/), [SumerSports](https://sumersports.com/players/tight-end/), [4for4](https://www.4for4.com/2026/preseason/most-predictable-tight-end-stats));
   one fantasy study found [yards per game "stands above all"](https://www.fantasylife.com/articles/fantasy/what-matters-for-tight-ends-in-fantasy-football-2026-ypg) for TEs; defense vs TE yards / game ([PFR](https://www.pro-football-reference.com/years/2026/fantasy-points-against-TE.htm)).
3. **Preview: 3 lines**
   - Him: "{Name} averages **38** yds, last 4" → usually **agrees**.
   - Matchup: "{OPP} allows **62** TE yds / game, 5th-most · **48** last 6" → **fact** (mixed) or agrees.
   - What changed: "Share of team targets **14% → 19%**, last 3" → **watch** when against the lean. (Same line as
     receptions so the two TE pages match.)
4. **Checks**

| Group | Row label | What it means | Points (when high) | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Rec yds, last-4 avg | His average yards in his last 4 games, next to the line. | over | yes | lean check 1 |
| HIM | Median this season | His middle game; one long catch can't inflate it (matters more for yards). | over | yes | — |
| HIM | Yards per target, season → last 4 | How much each look is worth to him. | fact | yes (derived) | — |
| MATCHUP | {OPP} TE yds allowed, season (rank) | Yards per game this D gives up to all TEs. | over | yes | none for TE |
| MATCHUP | {OPP} TE yds allowed, last 6 (rank) | Same, recent 6 games only. | over | yes (by-week table) | — |
| MATCHUP | {OPP} yds per target allowed to TEs | How far TE targets go against this D. | over | yes | — |
| MATCHUP | {OPP} YAC allowed to TEs / catch | Yards after the catch TEs get here; tackling vs TEs. | over | yes (YAC ÷ rec) | — |
| MATCHUP | {TEAM} implied points vs average | More expected points, more pass plays. | over | yes | — |
| WHAT CHANGED | Share of team targets, season → last 3 | Bigger or smaller slice of passes lately. | over | yes | — |
| WHAT CHANGED | aDOT, season → last 3 | How far downfield his targets are, on average. | over | yes (air yds ÷ tgt) | — |
| WHAT CHANGED | Share of team air yards, season → last 3 | His slice of all the team's downfield throws. | over | needs plumbing (both numbers exist) | — |
| WHAT CHANGED | Snap share, season → last 3 | On-field rate; **includes blocking snaps**. | over (weak) | yes | — |

   Game script ("receiving likes chasing") is computed, but I'd keep it in "How Pare makes a lean", not a row.
5. **Charts + week by week**
   - "{OPP} vs all TEs: season vs last 6" (yds / game). "{OPP} vs each receiver role" yds / game, TE1 highlighted.
   - His weeks: W · Opp · Yds (dot) · Rec · Tgt · aDOT · YAC · Snap.
   - Defense weeks: W · Faced · TE yds allowed · TE YAC allowed · top TE that game (dot vs line).
6. **More stats fold** — In: aDOT, air yards, YAC, receiving 1st downs, catch rate, team pass rate. Moved: drops →
   receptions page; red-zone looks → anytime TD page. "Longest reception" is a feed prop (type 19) Pare doesn't read
   yet; per-game longest catch isn't in Sleeper stats (not available).
7. **Lean** — Testable now (2025 graded). No TE hint: TE rec yds didn't pass the gate, and RB rec yds showed
   "nothing consistent", so expect noise. Yardage is lumpy (one 40-yd catch decides it), which is why median sits
   in HIM. Lean math unchanged.
8. **Open questions for Kobe**
   - Preview line 3: target share (matches receptions) or aDOT change (more yards-specific)?
   - Keep the YAC-allowed row, or fold it into More stats to cut the matchup group to 4?

### TE anytime TD

> **DECIDED (Kobe, 2026-12-13).** Same as RB / WR anytime TD.
> - Top: "Data only · Book X% · Scored in Y%". **Dots in a neutral color on every TD prop (RB / WR / TE / QB)**: green means
>   "agrees with the lean", and TD props have none.
> - Preview: (1) scored in N of last 6 · season · (2) SF TE TDs allowed / game · last 6 · (3) red-zone target share trend · (4) key,
>   combined: "X red-zone targets / game · Y% of team TE red-zone targets".
> - Checks (9, all facts): HIM TD rate (season + last 6) · red-zone targets / game · share of team red-zone targets. MATCHUP SF TE TDs
>   allowed · SF TE red-zone targets allowed (season + last 6) · implied points. WHAT CHANGED red-zone target share · share of TE
>   red-zone targets.
> - Testing: TD sandbox on history + weekly book-price logging.
1. **How common** — Pare reads type 31 today. TE counts not given. RB anytime TD had **no gradable history at all**;
   TE is likely the same (not verified). Books post it for most starting TEs (general knowledge, not verified).
2. **What's commonly shown** — red-zone targets and share of team red-zone looks, inside-10 / goal-to-go looks,
   red-zone TD rate, opponent red-zone TD % allowed, and the price turned into a % chance
   ([Covers](https://www.covers.com/nfl/anytime-td-scorer-grades-props-week-12), [The Lines](https://www.thelines.com/nfl/player-props/nfl-week-7-touchdown-props-10-red-zone-opportunities-value-picks-analysis/), [PropsBot](https://propsbot.ai/anytime-touchdown-scorer-props/)).
   Inside-10 / goal-to-go splits: **not available** in Pare (only red-zone totals).
3. **Preview: 3 lines** (header shows "Anytime TD · YES", no line arrow; every line is a **fact**, no lean)
   - Him: "{Name}: **5** red-zone targets, **18%** of team's this season" → fact.
   - Matchup: "{OPP} allows **1.6** TE red-zone targets / game, 4th-most · **2.0** last 6" → fact.
   - What changed: "Red-zone target share **12% → 25%**, last 3" → fact.
   - Pill: "No lean" + record "Scored in **2** of last 6 · **4** of 12 this season". Dots: filled = scored, hollow =
     didn't, in a **neutral** colour (green means "agrees with lean", and there is none).
4. **Checks** (all facts; the "checks split" callout is hidden)

| Group | Row label | What it means | Points (when high) | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Games with a TD, season · last 6 | How often he has found the end zone. | yes-side | yes (rec + rush TD) | none |
| HIM | Red-zone targets / game, season → last 4 | Looks inside the 20, where most TDs come from. | yes-side | yes | — |
| HIM | Share of team red-zone targets | His slice of the team's red-zone throws. | yes-side | needs plumbing (his ÷ team, both exist) | — |
| MATCHUP | {OPP} TE red-zone targets allowed, season (rank) | How often TEs get looks near the goal line vs this D. | yes-side | yes | — |
| MATCHUP | {OPP} TE red-zone targets allowed, last 6 (rank) | Same, recent 6 games. | yes-side | yes (by-week table) | — |
| MATCHUP | {OPP} TE TDs allowed, season | TDs this D has given up to TEs. | yes-side | not verified / needs plumbing | — |
| MATCHUP | TE1s who scored vs {OPP}, last 6 | Of the 6 main TEs it faced, how many scored. | yes-side | likely yes via role table (not verified) | — |
| MATCHUP | {TEAM} implied points vs average | More expected points, more red-zone trips. | yes-side | yes | — |
| WHAT CHANGED | Red-zone target share, season → last 3 | Is he becoming (or losing) the red-zone option. | yes-side | needs plumbing | — |
| WHAT CHANGED | Snap share, season → last 3 | On-field rate; goal-line blocking TEs play a lot but rarely score. | weak | yes | — |
| WHAT CHANGED | Share of team TE red-zone targets | Whether a TE2 steals the goal-line looks. | fact | needs plumbing | — |

5. **Charts + week by week**
   - "{OPP} vs all TEs: season vs last 6" (red-zone targets / game). "{OPP} vs each receiver role" red-zone targets
     / game, if the role table carries them (not verified); else drop the second chart.
   - His weeks: W · Opp · TD (dot) · RZ tgt · Tgt · Rec · Snap.
   - Defense weeks: W · Faced · TE RZ tgt allowed · top TE that game (dot = scored).
6. **More stats fold** — In: team red-zone targets + carries / game (trips stand-in), team points / game, his
   red-zone carries (rare for TEs). Moved: catch rate / drops → receptions; aDOT / YAC → rec yds. Fantasy tier fold:
   keep tagged, as on other pages.
7. **Lean** — **Data only.** Priced one way ("yes" only), so there is no over/under to grade and the v1 three checks
   don't fit. TDs are rare, so 12 games is a tiny sample. Possible later test: his scoring rate vs the price's
   implied % (calibration, not a lean) — needs stored old prices (not verified). Never phrase a high-% row as a tip.
8. **Open questions for Kobe**
   - Pill wording for one-way props: "No lean" (as now) or a separate "Data only"?
   - Show the price as a % chance on the page (useful context, but edges toward a betting tip)?
   - Neutral (non-green) dots on TD pages: OK?

---

## QB

**Big caveat, read first.** Pare can't show most of this group yet.
- **Passing props are not read.** ESPN types **8 pass yds, 9 completions, 10 pass TDs, 15 INTs, 16 pass attempts** are in
  the feed (seen on one game, KC @ CIN W14), but Pare ignores them. Other games may post fewer (not verified).
- **QB passing stats are not stored.** Pare has no per-game pass yds / attempts / completions / pass TDs / INTs. Sleeper's
  weekly lines very likely have them, but copying them over is **plumbing that hasn't been checked (not verified)**.
- So **every passing row's data below is "needs plumbing"** unless it uses team-level or defense tables Pare already has.
- **What works today:** QB **rush yds** (type 12) is read now. QB **anytime TD** (type 31) is read too, but one-way ("yes" only).
- **No QB-specific evidence exists.** All backtests so far are RB, or all positions with nothing QB-specific. Overs lose
  across every market. Nothing below has been shown to predict hits.
- Example sentences use **made-up numbers** and placeholder names ([QB], [OPP], [TEAM]) to show the wording only.

**Build order (recommendation):**
1. **QB rush yds**: no plumbing, same data shapes as RB rush yds. It fits the template today.
2. **QB pass yds**: the main QB prop (general knowledge). Once plumbed, attempts and completions reuse almost the
   same page.
3. **Pass attempts + completions**: volume props. Pare already has team pass attempts per week, the closest stand-in.
4. **Pass TDs**: discrete 1.5 line, red-zone driven. Show it as data first.
5. **INTs + anytime TD**: data only, no lean (see below).

**Shared plumbing ask, one job for the whole group:** (a) read prop types 8, 9, 10, 15, 16. (b) Copy Sleeper pass yds,
attempts, completions, pass TDs, INTs per game, plus sacks taken if Sleeper has it (not verified). (c) Check whether
2024 / 2025 lines exist for these types, for backtesting (not verified). (d) Later, a defense "vs QBs" passing table:
pass yds, attempts, completions, TDs, INTs allowed to QBs, season + by week.

**A trick that avoids most of (d):** the defense tables already store receptions, rec yds, targets and red-zone targets
allowed to each position, by week. Summed across WR + TE + RB (+QB), they approximate:
- completions allowed
- passing yds allowed (gross)
- attempts faced (targets leave out throwaways, spikes and sacks)
- red-zone throws faced

That gives last-6 numbers with no new data. Mark these **"derived, check vs real totals"**.

---

### QB pass yds

> **DECIDED (Kobe, 2026-12-13).** Needs Part A plumbing first (read types 8/9/10/15/16 + copy QB passing stats); "Data only" until
> tested (sandbox + real lines). QB build order: rush yds → pass yds → attempts + completions → pass TDs → INTs + anytime TD.
> - Preview: (1) "averages X pass yds, last 4 · median Y" · (2) SF pass yds allowed / game, rank · last 6 (last 6 **derived** from
>   receiving yds allowed, labeled) · (3) team pass attempts, season → last 3 · (4) key: **game script** ("LAR +6.5 underdog,
>   expected 20.5 pts → likely throwing late").
> - Checks (10): HIM pass yds last-4 avg · median · yds / attempt trend. MATCHUP SF pass yds allowed season · last 6 (derived) · SF
>   yds / attempt allowed · game script (merged; over when underdog). WHAT CHANGED team pass attempts trend · team pass rate trend ·
>   his snap share last 3.
> - Charts: SF pass yds allowed (season vs last 6, tick) · SF vs each receiver role in rec yds (where the yards go). + add-ons.
> - Week by week: his = W · Opp · Pass yds (dot) · Att · Cmp · Y/A · Spread. SF = W · Faced · Pass yds allowed · QB that game (dot).
> - More stats: team pass rate, SF catch rate allowed. How fold: "no pressure, sacks or weather data in Pare".

1. **How common:** No Pare counts (the type isn't read). Sites list a passing-yards line for basically every starter each
   week (general knowledge; e.g. [Legal Sports Report passing props](https://www.legalsportsreport.com/nfl/odds/qb-passing-props/)).
2. **What's commonly shown:** [OddsShopper](https://www.oddsshopper.com/articles/betting-101/nfl-passing-yards-props) calls
   the line a volume estimate. It names these inputs:
   - implied team total
   - opponent pass defense (EPA / dropback)
   - **pressure**, which it calls "the most underrated input"
   - wind over 15 mph
   - game script: "trailing teams pass; leading teams run"

   [PFF's weekly QB prop pieces](https://pff.com/news/nfl-week-3-what-data-reveals-for-qb-prop-bets) lean on projections and
   attempts. Pare has implied points, spread and team pass defense. It has **no pressure, sacks or weather**.
3. **Preview: 3 lines**
   - Him: "[QB] averages **241** pass yds, last 4" (agrees / watch)
   - Matchup: "[OPP] allows **238** pass yds / game, 9th-most · **261** last 6" (fact when season and last 6 split)
   - What changed: "[TEAM] pass attempts **31 → 38** / game, last 3" (agrees with Over / watch with Under)
4. **Checks**

| Group | Row label | What it means | High → | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Pass yds, last-4 avg | His recent passing yards vs the line. | Over | needs plumbing | v1 check (all-market) |
| HIM | Median this season | His typical game, so one huge game doesn't skew it. | Over | needs plumbing | none |
| HIM | Yds per attempt, season → last 4 | How far each throw goes on average. | Over | needs plumbing | none |
| MATCHUP | [OPP] pass yds allowed / game, season (rank in words) | How many passing yards this defense gives up. | Over | yes (team-level) | none QB-specific |
| MATCHUP | [OPP] pass yds allowed, last 6 (rank) | Same, recent games only. | Over | derived (sum of rec yds allowed by week); check | none |
| MATCHUP | [OPP] yds per target allowed (all receivers) | How efficient passing is against them. | Over | yes (opponent efficiency signal; summed) | none |
| MATCHUP | [TEAM] implied points vs their average | Vegas expects more or less scoring than usual. | Over | yes | RB rush yds: looked useful (not proven) |
| MATCHUP | Spread: [TEAM] +/− X | Underdogs tend to throw more late (game script). | Over when underdog | yes (spread script signal) | not tested for QBs |
| WHAT CHANGED | Team pass attempts / game, season → last 3 | Is the offense throwing more or less lately? | Over | yes (team volume) | none |
| WHAT CHANGED | Team pass rate, season → last 3 | Share of plays that are passes. | Over | yes (team-level; last-3 split not verified) | none |
| WHAT CHANGED | His snap share, last 3 | Catches games he left early, or a benching. | Over | yes (snaps + team snaps) | none |

   - Not available: pressure / sacks allowed, weather / wind, top receiver injuries (none of these are in Pare's data).
5. **Charts + week by week**
   - Charts: "[OPP] pass yds allowed: season vs last 6" (+ league avg). "[OPP] vs each receiver role: rec yds / game"
     (WR1, WR2, WR3, TE1, RBs all), from data Pare already has. It shows where the yards go.
   - His weeks: W · Opp · Pass yds (dot) · Att · Cmp · Yds/att · Snap% · Spread (pregame).
   - Defense weeks: W · Faced (QB) · Pass yds allowed · Att faced · "QB that game" (dot vs line). The QB column needs plumbing.
6. **More stats fold**
   - In: team pass rate; [OPP] catch rate allowed (all receivers).
   - Moved elsewhere: pass TDs and red-zone throws go to the Pass TDs page; INTs go to the INTs page.
7. **Lean:** **Data only until plumbing.** Without his passing stats, the last-4 and season-hit checks can't run. Old lines
   for backtesting are not verified. Once plumbed, the v1 lean can run as-is. Its fantasy-tier check (points allowed to
   QBs) is mostly passing points, so it's at least about the right thing (not tested). Overs lose overall, so expect
   Over leans to grade worse.
8. **Open questions for Kobe**
   - Use the team pass yds allowed number (season, from the existing table) or the derived "sum of rec yds allowed"
     (gives last 6)? Or show both?
   - Add a "no pressure / weather data" note in the How Pare makes a lean fold?

---

### QB pass TDs

> **DECIDED (Kobe, 2026-12-13).** "Data only" until plumbing + test. Counts, not averages (line is ~always 1.5; price carries the signal).
> - Preview: (1) "threw 2+ TDs in N of last 4 · M of season" · (2) SF pass TDs allowed / game, rank · last 6 (verify; fallback SF red-zone
>   targets allowed, derived) · (3) team red-zone pass share trend · (4) key: **team implied points**.
> - Checks (9): HIM 2+ TD games last 4 + season · 0-TD games. MATCHUP SF pass TDs allowed · SF red-zone targets allowed · implied points.
>   WHAT CHANGED team red-zone pass share · team red-zone trips · snap share. Dots = his TD count per game vs 1.5.

1. **How common:** Not counted in Pare. [OddsShopper](https://www.oddsshopper.com/articles/betting-101/nfl-passing-touchdown-props)
   found all 17 QBs on one Week 3 board at **1.5**. One QB was posted at 0.5 / 1.0 / 1.5 depending on the source.
2. **What's commonly shown:** Same source:
   - Lines can't move half a TD, so the book's opinion shows up in the **price**.
   - Over 1.5 hit ~46% of the time. Starters threw 0 TDs in ~1 of 5 starts. The outcomes look close to random (Poisson).
   - **Red zone** is the main driver: ~71% of 2025 pass TDs came inside the 20, and teams' red-zone pass rates ranged
     from ~40% to ~69%.
   - Small samples drift back toward 1.5.
3. **Preview: 3 lines**
   - Him: "[QB] threw **2+ TDs in 1 of last 4**" (agrees with Under / watch). Show a count, not an average.
   - Matchup: "[OPP] allows **1.9** pass TDs / game, 6th-most" (needs TD data, see table). Fallback: "[TEAM] implied
     **27.5** pts vs **22.1** avg".
   - What changed: "[TEAM] red-zone pass share **45% → 60%**, last 3" (agrees with Over / watch).
4. **Checks**

| Group | Row label | What it means | High → | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | 2+ TD games, last 4 | How often he cleared 1.5 lately. | Over | needs plumbing | v1 check (all-market) |
| HIM | 2+ TD games, this season (x of y) | Same, whole season. | Over | needs plumbing | none |
| HIM | 0-TD games this season | How often he blanked. | Under | needs plumbing | none |
| MATCHUP | [OPP] pass TDs allowed / game (rank) | TDs this defense gives up through the air. | Over | not verified (TDs allowed by position not verified; may sit in team defense data, check) | none |
| MATCHUP | [OPP] red-zone targets allowed / game | How often teams throw near the goal line against them. | Over | derived (sum of red-zone targets allowed) | none |
| MATCHUP | [TEAM] implied points vs average | More expected points means more TD chances. | Over | yes | none QB-specific |
| WHAT CHANGED | Team red-zone pass share, season → last 3 | Do they throw or run near the goal line? | Over | derived (RZ targets ÷ RZ targets + RZ carries) | OddsShopper says it's the key factor (not tested in Pare) |
| WHAT CHANGED | Team red-zone trips / looks per game | More scoring chances overall. | Over | derived (RZ targets + carries); not verified | none |
| WHAT CHANGED | His snap share, last 3 | Catches partial games. | Over | yes | none |

5. **Charts + week by week**
   - Charts: "[OPP] red-zone targets allowed: season vs last 6". "[OPP] vs each receiver role: rec TDs / game" only if
     TDs allowed by position turn out to exist (not verified).
   - His weeks: W · Opp · Pass TD (dot) · Att · RZ team targets · RZ team carries · Implied pts.
   - Defense weeks: W · Faced · Pass TDs allowed (needs plumbing) · RZ targets allowed · "QB that game" (dot vs line).
6. **More stats fold**
   - In: his rush TDs (context only), team points per game.
   - Moved elsewhere: yards go to the Pass yds page.
7. **Lean:** **Data only until plumbing.** Special cases:
   - **Discrete line:** "last-4 avg vs 1.5" misleads (1, 1, 1, 3 averages 1.5 but cleared only once), so the hit count
     has to be the main number.
   - At 1.5 the line barely moves between QBs, so the price carries the signal. Pare doesn't show price (not verified).
   - No old lines verified.
8. **Open questions for Kobe**
   - Should hit dots show 0 / 1 / 2 / 3+ TDs, or only hit/miss?
   - If a QB is posted at 0.5, use the same page, or a different wording ("any pass TD")?

---

### QB completions

> **DECIDED (Kobe, 2026-12-13).** "Data only" until plumbing + test; no team stand-ins posing as his stats.
> - Preview: (1) avg completions, last 4 · (2) SF completions allowed / game, rank · last 6 (derived) · (3) team pass attempts, season →
>   last 3 · (4) key, combined: "his completion % X · SF lets Y% get caught" (attempts × completion %).
> - Checks (10): HIM completions last-4 avg · median · completion % trend. MATCHUP SF completions allowed season · last 6 · SF catch rate
>   allowed · game script. WHAT CHANGED team pass attempts trend · short-area target share (RB + TE, fact) · his snap share.
> - Charts: SF completions allowed (season vs last 6, tick) · SF vs each receiver role in catches. + add-ons.
> - Week by week: his = W · Opp · Cmp (dot) · Att · Cmp% · Spread. SF = W · Faced · Completions allowed · QB that game (dot).

1. **How common:** Not counted in Pare. In the feed for KC @ CIN W14. Commonly posted for starters (general knowledge, not
   verified for every game).
2. **What's commonly shown:** Attempts, completion %, opponent completion % allowed and game script (general knowledge).
   [Establish The Run](https://establishtherun.com/miller-how-to-beat-weekly-quarterback-props/) lists attempts,
   completions, yards, TDs and INTs as separate weekly QB markets (its analysis is paywalled, so not read).
3. **Preview: 3 lines**
   - Him: "[QB] averages **22.5** completions, last 4" (agrees / watch)
   - Matchup: "[OPP] allows **23.8** catches / game, 5th-most · **25.1** last 6" (derived)
   - What changed: "[TEAM] pass attempts **31 → 38** / game, last 3" (agrees with Over / watch)
4. **Checks**

| Group | Row label | What it means | High → | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Completions, last-4 avg | Recent completions vs the line. | Over | needs plumbing | v1 check (all-market) |
| HIM | Median this season | His typical game. | Over | needs plumbing | none |
| HIM | Completion %, season → last 4 | How often his throws are caught. | Over | needs plumbing | none |
| MATCHUP | [OPP] catches allowed / game, season (rank) | Completions this defense gives up. | Over | derived (sum of receptions allowed) | WR/TE rec unders passed a gate (receiver-side, not QB) |
| MATCHUP | [OPP] catches allowed, last 6 (rank) | Same, recent games. | Over | derived | none |
| MATCHUP | [OPP] catch rate allowed (all receivers) | Completion % against them. | Over | yes (opponent efficiency; summed) | none |
| MATCHUP | [TEAM] implied points / spread | Trailing teams throw more short passes late. | Over when underdog | yes | not tested |
| WHAT CHANGED | Team pass attempts, season → last 3 | More throws means more chances to complete. | Over | yes | none |
| WHAT CHANGED | Team targets by role, last 3 (fact) | Short-area targets (RBs, TEs) raise completion %. | fact | yes | none |
| WHAT CHANGED | His snap share, last 3 | Catches partial games. | Over | yes | none |

5. **Charts + week by week**
   - Charts: "[OPP] catches allowed: season vs last 6". "[OPP] vs each receiver role: catches / game" (WR1, WR2, WR3,
     TE1, RBs all). This is the same chart as RB receptions, so it can be reused.
   - His weeks: W · Opp · Cmp (dot) · Att · Cmp% · Snap% · Spread.
   - Defense weeks: W · Faced · Catches allowed · Targets faced · "QB that game" (dot vs line; needs plumbing).
6. **More stats fold**
   - In: team pass rate, average depth of throw (team air yards ÷ targets, derived).
   - Moved elsewhere: yards go to Pass yds.
7. **Lean:** **Data only until plumbing**, then the v1 lean as-is. The receiver-side hint (WR / TE receptions unders passed
   a gate) is the closest evidence, and it's indirect. Don't claim it carries over.
8. **Open questions for Kobe**
   - Merge completions + attempts into one page with a toggle, since the data is nearly the same?

---

### QB pass attempts

> **DECIDED (Kobe, 2026-12-13).** "Data only" until plumbing + test; no team stand-ins posing as his stats.
> - Preview: (1) avg attempts, last 4 · (2) SF pass attempts faced / game, rank · last 6 (derived) · (3) team pass rate, season → last 3 ·
>   (4) key: **game script**.
> - Checks (8): HIM attempts last-4 avg · median. MATCHUP SF attempts faced season · last 6 · game script (merged). WHAT CHANGED team
>   pass rate trend · team plays / game trend · his snap share last 3.
> - Charts: SF attempts faced (season vs last 6, tick). + add-ons.
> - Week by week: his = W · Opp · Att (dot) · Team pass rate · Spread · Result margin. SF = W · Faced · Attempts faced · QB that game (dot).

1. **How common:** Not counted in Pare. In the feed for KC @ CIN W14 (type 16). Other games not verified.
2. **What's commonly shown:** Team pass rate, plays per game, spread / game script and implied total (general knowledge).
   [OddsShopper](https://www.oddsshopper.com/articles/betting-101/nfl-passing-yards-props) frames passing as volume
   first: "trailing teams pass."
3. **Preview: 3 lines**
   - Him: "[QB] averages **34.0** attempts, last 4" (agrees / watch). Team-level stand-in until plumbing.
   - Matchup: "[OPP] faces **35.2** targets / game, 4th-most · **33.0** last 6" (derived)
   - What changed: "[TEAM] are **6.5-pt underdogs**, implied **19.5** vs **23.0** avg" (agrees with Over: chasing)
4. **Checks**

| Group | Row label | What it means | High → | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Attempts, last-4 avg | Recent throws vs the line. | Over | needs plumbing (team pass attempts / week = yes, as stand-in) | v1 check (all-market) |
| HIM | Median this season | His typical game. | Over | needs plumbing | none |
| MATCHUP | [OPP] pass attempts faced / game (rank) | How often teams throw against this defense. | Over | derived (sum of targets allowed) | none |
| MATCHUP | Same, last 6 | Recent games. | Over | derived | none |
| MATCHUP | Spread: [TEAM] +/− X | Underdogs throw more to catch up. | Over when underdog | yes (spread script) | not tested for QBs |
| MATCHUP | [TEAM] implied points vs average | Low totals can mean fewer plays overall. | mixed (fact) | yes | none |
| WHAT CHANGED | Team pass rate, season → last 3 | Has the play-calling shifted? | Over | yes | none |
| WHAT CHANGED | Team plays / game, season → last 3 | Faster or slower offense lately. | Over | derived (team targets + carries) | none |
| WHAT CHANGED | His snap share, last 3 | Catches partial games or a benching. | Over | yes | none |

5. **Charts + week by week**
   - Charts: "[OPP] attempts faced: season vs last 6". "[TEAM] pass rate by week" (only if the redesign allows a line /
     bar for team data).
   - His weeks: W · Opp · Att (dot) · Team pass rate · Spread · Result margin (Pare stores final scores, *Claude-checked*)
     · Snap%.
   - Defense weeks: W · Faced · Targets faced · "QB that game" attempts (dot vs line; needs plumbing).
6. **More stats fold**
   - In: team carries / game (the other side of the pass rate).
   - Moved elsewhere: efficiency (yds/att, cmp%) goes to Pass yds / Completions.
7. **Lean:** **Data only until plumbing.** Attempts is the prop where team data stands in best: a full-game starter's
   attempts are about equal to team attempts (team totals include backup throws in blowouts). Testable later if old
   lines exist (not verified).
8. **Open questions for Kobe**
   - OK to show team attempts with a "team" tag before his own attempts are plumbed?

---

### QB interceptions

> **DECIDED (Kobe, 2026-12-13).** Shown, TD-style, **no lean ever**: top = "Data only · Book X% · Threw an INT in Y%".
> - Preview: (1) "threw an INT in N of last 4 · M of season" · (2) SF INTs made / game (verify) · (3) team pass attempts trend · (4) key:
>   **game script**. Checks (6, all facts) as the draft table below.

1. **How common:** Not counted in Pare. In the feed for KC @ CIN W14 (type 15). Lines sit at **0.5** for most QBs
   ([PFF](https://pff.com/news/bet-pff-turnover-worthy-plays-bet-nfl-player-props)).
2. **What's commonly shown:** [PFF](https://pff.com/news/bet-pff-turnover-worthy-plays-bet-nfl-player-props) says:
   - The bet "is less about the index (0.5) than it is the price."
   - INTs are noisy: past INT rate explains ~5% of next season's rate.
   - PFF's model is turnover-worthy-play rate × expected attempts, run through a Poisson distribution.
   - Pare has no turnover-worthy plays.
3. **Preview: 3 lines**
   - Him: "[QB] threw an INT in **2 of last 4**" (fact)
   - Matchup: "[OPP] makes **0.9** INTs / game" (not verified that Pare has it)
   - What changed: "[TEAM] pass attempts **31 → 38**, last 3" (fact: more throws, more chances)
4. **Checks**

| Group | Row label | What it means | High → | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Games with an INT, last 4 | How often he threw one lately. | Over | needs plumbing | PFF: INTs very noisy |
| HIM | Games with an INT, season (x of y) | Same, whole season. | Over | needs plumbing | same |
| HIM | INTs per 100 attempts | His interception rate. | Over | needs plumbing | same |
| MATCHUP | [OPP] INTs made / game (rank) | How often this defense picks passes off. | Over | not verified (team-level; may be in team defense data, check) | none |
| MATCHUP | Spread / implied points | Trailing QBs throw more and riskier. | Over when underdog | yes | not tested |
| WHAT CHANGED | Team pass attempts, season → last 3 | More throws means more chances for an INT. | Over | yes | PFF uses attempts as the driver |
| WHAT CHANGED | His snap share, last 3 | Catches partial games. | Over | yes | none |

5. **Charts + week by week**
   - Charts: none needed. One "[OPP] INTs made: season vs last 6" bar only if the data exists.
   - His weeks: W · Opp · INT (dot) · Att · Spread.
   - Defense weeks: W · Faced · INTs made (not verified) · "QB that game" (dot).
6. **More stats fold:** In: fumbles lost (only if Sleeper has it; not verified). Otherwise skip.
7. **Lean:** **Data only, recommend no lean at all.**
   - A 0.5 line is really "zero vs one-plus." The price (often far from even, per PFF) is the real signal, and Pare doesn't
     show prices (not verified).
   - A last-4 + season-hit lean would mostly chase noise. Overs lose overall, so an "Over 0.5" lean is the worst case.
   - Show "No lean" with a fixed explanation.
8. **Open questions for Kobe**
   - Show INTs at all in v1, or hide them until there's a price-aware method?

---

### QB rush yds

> **DECIDED (Kobe, 2026-12-13). Build first among QB (works today).**
> - Preview: (1) "averages X rush yds, last 4 · median Y" · (2) SF QB rush yds allowed / game, rank · last 6 · (3) his carries, season →
>   last 3 · (4) key, combined: "SF allows X yds per QB carry · Y QB carries / game".
> - Checks (10): HIM last-4 avg · median · carries / game. MATCHUP SF QB rush yds allowed season · last 6 · SF QB carries allowed · game
>   script. WHAT CHANGED carries trend · red-zone carries · snap share.
> - Lean: testable if old type-12 lines kept QB rows (CC checks). Test: swap the fantasy tier for "QB rush yds allowed". Tiny lines
>   (pocket QBs, ~10 yds) tagged "low line, noisy".

1. **How common:** Read today (type 12). QB posting counts aren't broken out. The RB counts are 514 / 406 / 441 for
   2024 / 2025 / 2026 wk1–13. A QB split from the same type-12 history is not verified.
2. **What's commonly shown:**
   - Designed runs vs scrambles. [Fantasy Points](https://www.fantasypoints.com/nfl/articles/2025/statistically-significant-scrambles-and-qb-runs)
     found them "roughly equally important and predictive." Designed runs are very stable year to year (r 0.88).
     Scrambles are only slightly tied to pressure.
   - Rushing attempts per game, opponent QB rush yds allowed, kneel-downs (general knowledge).
   - Pare has carries but **no designed vs scramble split** (not available).
3. **Preview: 3 lines**
   - Him: "[QB] averages **28.5** rush yds, last 4" (agrees / watch)
   - Matchup: "[OPP] allows **24.0** QB rush yds / game, 5th-most · **31.2** last 6" (agrees / fact)
   - What changed: "[QB] carries **4.5 → 7.0** / game, last 3" (agrees with Over / watch)
4. **Checks**

| Group | Row label | What it means | High → | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Rush yds, last-4 avg | Recent rushing vs the line. | Over | yes (confirm QBs are stored) | v1 check (all-market) |
| HIM | Median this season | His typical game. Kneel-downs and one long scramble skew the average. | Over | yes | none |
| HIM | Carries / game, season → last 4 | Is he running more? | Over | yes | none |
| MATCHUP | [OPP] QB rush yds allowed / game, season (rank) | How much QBs run on this defense. | Over | yes (QB allowance table) | RB version: "rush yds allowed to RBs" looked useful for unders (not proven, not QBs) |
| MATCHUP | [OPP] QB rush yds allowed, last 6 (rank) | Same, recent games. | Over | yes (by-week table) | none |
| MATCHUP | [OPP] QB carries allowed / game | How often QBs take off against them. | Over | yes | none |
| MATCHUP | [TEAM] implied points / spread | Game script. Leading teams kneel late, which costs yards. | fact | yes | not tested |
| WHAT CHANGED | His carries, season → last 3 | Usage change (designed runs added or cut). | Over | yes | none |
| WHAT CHANGED | His red-zone carries, season → last 3 | QB sneaks and goal-line runs. | fact | yes | none |
| WHAT CHANGED | His snap share, last 3 | Catches games he left early. | Over | yes | none |

5. **Charts + week by week**
   - Charts: "[OPP] vs QBs: rush yds season vs last 6" (+ league avg). "[OPP] rush yds allowed: QBs vs RBs" (shows whether
     QB runs are the leak).
   - His weeks: W · Opp · Rush yds (dot) · Carries · Long (not verified) · RZ carries · Snap%.
   - Defense weeks: W · Faced (QB) · QB rush yds allowed · QB carries allowed · "QB that game" (dot vs line). All exists.
6. **More stats fold**
   - In: rush yds after contact, broken tackles, rushing 1st downs (all exist).
   - Moved elsewhere: rush TDs go to Anytime TD.
7. **Lean:** **Testable now** if type-12 history kept QB rows (not verified).
   - The v1 lean's fantasy-tier check uses points allowed to QBs, which are mostly passing points. It's the **wrong
     thing** for rush yds, like the RB-receptions finding. Not tested for QBs.
   - Best test candidate: swap in "QB rush yds allowed" in Round-03 style research, mirroring the RB result.
   - Lines for pocket QBs are tiny, and kneel-downs count as negative yards (general knowledge). Expect noise at low lines.
8. **Open questions for Kobe**
   - Hide or flag tiny lines (e.g. under ~10 yds) as "low line, noisy"?
   - Include QB rush yds in the next backtest round as the first QB market?

---

### QB anytime TD

> **DECIDED (Kobe, 2026-12-13).** Same as the other TD pages: "Data only · Book % · Scored in %", neutral dots, all facts. Shown for
> every QB. Key line 4: "X red-zone carries / game · Y% of team's". Mostly rushing TDs (passing TDs don't count for the passer;
> book rules not verified).

1. **How common:** Read today (type 31), priced **one way ("yes" only)**. RB anytime TD has **no gradable history**; QB
   is probably the same (not verified).
2. **What's commonly shown:** Rushing TD history, red-zone carries, goal-line sneak role, implied team total (general
   knowledge). For a QB this is usually a **rushing** TD, since passing TDs don't count for the passer (general knowledge;
   book rules not verified).
3. **Preview: 3 lines**
   - Him: "[QB] scored in **3 of 12** games this season" (fact)
   - Matchup: "[OPP] allows **0.6** red-zone QB carries / game, 4th-most" (fact)
   - What changed: "[QB] red-zone carries **0.4 → 1.3** / game, last 3" (fact)
4. **Checks**

| Group | Row label | What it means | High → | Pare data? | Evidence |
|---|---|---|---|---|---|
| HIM | Games with a TD, season (x of y) | How often he finds the end zone himself. | Yes | yes (rush TD + rec TD) | none |
| HIM | Red-zone carries / game | His chances near the goal line. | Yes | yes | none |
| MATCHUP | [OPP] red-zone QB carries allowed | Do QBs get goal-line runs against them? | Yes | yes (QB allowance table) | none |
| MATCHUP | [OPP] QB rush TDs allowed | Rushing TDs QBs score on them. | Yes | not verified (TDs allowed by position not verified) | none |
| MATCHUP | [TEAM] implied points vs average | More expected points means more TD chances. | Yes | yes | none |
| WHAT CHANGED | Red-zone carries, season → last 3 | Is he getting goal-line work now? | Yes | yes | none |
| WHAT CHANGED | Team red-zone carry share, last 3 | Do they run near the goal line? | fact | derived | none |

5. **Charts + week by week**
   - Charts: "[OPP] vs QBs: red-zone carries season vs last 6".
   - His weeks: W · Opp · TD (dot: scored / not) · Carries · RZ carries · Rush yds.
   - Defense weeks: W · Faced · QB RZ carries allowed · QB rush TD (not verified).
6. **More stats fold:** In: team rush TDs / game (if available; not verified). Otherwise reuse the RB anytime-TD layout.
7. **Lean:** **Data only. No lean, no record line.** With one-way pricing there's no Under to grade, and there's no
   gradable history. Replace the lean pill with "Data only" and drop the hit-rate record. Keep the dots as scored / didn't.
8. **Open questions for Kobe**
   - Show QB anytime TD for every QB, or only those with real red-zone carry volume?

---

**Sources (web, read Dec 2026; claims tagged above):**
- OddsShopper, [passing yards props](https://www.oddsshopper.com/articles/betting-101/nfl-passing-yards-props)
- OddsShopper, [passing TD props](https://www.oddsshopper.com/articles/betting-101/nfl-passing-touchdown-props)
- PFF, [turnover-worthy plays + INT props](https://pff.com/news/bet-pff-turnover-worthy-plays-bet-nfl-player-props)
- Fantasy Points, [scrambles and QB runs](https://www.fantasypoints.com/nfl/articles/2025/statistically-significant-scrambles-and-qb-runs)
- Establish The Run, [QB props intro](https://establishtherun.com/miller-how-to-beat-weekly-quarterback-props/) (paywalled; only its market list was read)
- Legal Sports Report, [passing props](https://www.legalsportsreport.com/nfl/odds/qb-passing-props/) (listing only, not read)
- Everything about Pare's data comes from CONTEXT.md only.
