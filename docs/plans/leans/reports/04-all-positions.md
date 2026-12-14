# Round 04 — Prop pages for every position (report)

> Prompt: `docs/plans/leans/prompts/04-all-positions.md`. Branch `feat/all-position-props` (local commits only).
> Part A by CC (Part A agent) 2026-12-13. Part B by four CC sub-agents 2026-12-13. Part C by CC (reviewer) 2026-12-14.

## Part A — plumbing, shared look, architecture

**Status:** done. `npm run check` ✓ · `npm run test:run` ✓ (97 files, 844 tests). No build / verify run (dev server on :4000
left alone, as asked). Lean math, `LEAN_CONFIG`, `PROP_V2_*` and the props-board ranking untouched.

### Files

| Area | Files |
|---|---|
| A1 prop types | `lib/leans/propLines.ts` (`PROP_TYPES` + `BACKTEST_PROP_TYPES`, `ONE_WAY_TARGET`, `MARKET_ONLY_STATS`, `statFitsPosition`), `types.ts` (`PropStat`), `format.ts` (labels / short / tiny words), `resultText.ts`, `propLean.ts` (`statValue`), `evaluate.ts` (why keys), `autoProps.ts` (filters + `dataOnly`), `propSignals.ts` (`LineStat` = the 4 v2 stats, `isLineStat`), `matchupData.ts`, `backtestV2.ts`, `scripts/leansBacktestData.ts` |
| A2 QB stats | `lib/leans/players.ts` (`toPlayerGame`), `types.ts` (`PlayerGame`) |
| A3 defense / team data | `lib/leans/tables.ts` (new counters, `compactTables` / `hydrateTables` / `hydrateBundle`), `bundle.ts` (all 32 defenses), `client.ts` (hydrate after fetch), `lib/espnBoxscore.ts` + `lib/myteam/defenseProfile.ts` + `gameLog.ts` (red-zone TDs) |
| A5 price log | `scripts/leans-price-log.ts`, `lib/leans/priceLog.ts` |
| A6 registry | `lib/leans/propChecks/{core,mode,rb,wr,te,qb,index}.ts`; old file copied to `_to-delete/2026-12-13-propChecks-single-file/propChecks.ts` (untracked, like every `_to-delete` entry) and removed, so `@/lib/leans/propChecks` resolves to the folder index |
| A7 shared look | `components/leans/CheckRows.tsx` (corner badges), `GameLogBars.tsx` (new), `PropMarketCard.tsx` (new), `ChecksCharts.tsx` (new), `ChecksWeeks.tsx` (new), `PropCard.tsx`, `PropChecksView.tsx`, `PropScreen.tsx`, `GameScreen.tsx`, `GameView.tsx`, `PropHistory.tsx` (top-RB branch moved to `ChecksWeeks`), `lib/leans/placeMemory.ts` (`MARKET_TIP_KEY`), `app/privacy/page.tsx` |
| Tests | `lib/leans/__tests__/propChecks.core.test.ts` (new), `priceLog.test.ts` (new), `propChecks.test.ts` + `propChecksRender.test.ts` (Corum in the new look), `autoProps.test.ts`, `placeMemory.test.ts`, `lib/__tests__/espnBoxscore.test.ts` |

### A4 verify answers

| Question | Answer |
|---|---|
| TDs allowed by position | **Yes.** Sleeper `rush_td` / `rec_td` per player line, summed by the defense faced → `allowWeeks[def][pos].rushTd / recTd` (weekly, all 32 defenses). Helper `tdsAllowed(pos, last?)`. |
| Red-zone TD % allowed (team) | **Yes.** ESPN box score `redZoneAttempts` is "TDs-trips" → new `redZoneTd` → `defenseLog.red_zone_td`. Helper `redZoneTdPct(f)` (games before the week, ranked). Box scores cached before today lack it until their 24h refresh (cache key not bumped); those games are left out, never counted as 0. |
| End-zone targets | **No.** Sleeper has no end-zone target key (`rec_10_19`, `rec_5_9` … are catch lengths). Only red-zone targets (`rec_rz_tgt`, inside the 20). |
| Inside-10 / inside-5 (goal-line) carries | **No.** Only red-zone carries (`rush_rz_att`, inside the 20). |
| One-way "yes" price stored for 31 / 32 / 33 | **2026: no.** Every 31 / 32 / 33 item has an EMPTY `open` / `current` (no target, no price), and the whole 2026 feed is unpriced (0 of 132,896 items priced). 2025: type 31 priced on 294 of 14,377 items (yes + no sides). 2024: 7 of 12,183. The parser used to DROP empty-body TD items (no anytime-TD props in 2026 at all); now they get their fixed target 0.5 / 1.5 / 2.5. Book % hides when unpriced. |
| 2024 / 2025 histories hold types 8–16, 32 / 33 | **2024:** 271 games; types 8, 9, 10, 11, 16 in ~251–259 games; **no 15, 32, 33**. **2025:** 193 games; all of 8–16 incl. 15 (1,591 items); **no 32 / 33**. **2026 (wk 1–13):** 193 games; all of 8–16 + 32 (5,983 items) + 33 (5,448), all unpriced. Type 29 (first TD) is also present. |
| WR1 / 2 / 3 label check (non-blocking) | "WR1" isn't the team's top WR target-getter that game in **34%** (2024: 175 / 512), **33%** (2025), **34%** (2026: 122 / 354). WR1 under 50% snaps: 4 / 5 / 7%. WR2 out-targeted WR1: 26 / 25 / 26%. TE1 not the top TE target-getter: 16 / 16 / 20%. Same order as Round 02's RB finding: labels are a season-to-date ranking, so a game's "WR1" is often not that game's lead WR. Show role rows as facts until tested. |
| Old type-12 history has QB rows | **Yes.** QBs among type-12 athletes with a cached position: 2024 16 / 69, 2025 20 / 99, 2026 29 / 127. QB rush yds is backtestable. |

### A2 Sleeper keys (verified on 2026 W13 QB lines, `api.sleeper.com`)

`pass_yd`, `pass_att`, `pass_cmp`, `pass_td`, `pass_int` (absent when 0), `pass_sack`, `pass_sack_yds`, `pass_rz_att`,
`pass_air_yd`, `pass_fd`, `pass_inc`, `fum_lost`. Example QB 421 LAR W13: att 22, cmp 14, yd 126, td 1, sack 3, rz_att 2.
Copied into `PlayerGame` (QBs only): `passYd · passAtt · passCmp · passTd · passInt · sacks · rzPass · fumLost`.

### A3 bundle gzip delta

`/api/leans/data?teams=LAR,SF` from the local dev server (curl), body measured with Node `zlib` (gzip default level / brotli
default); no build needed.

| | raw | gzip | br |
|---|---|---|---|
| Before (Round 03) | 282,939 B | 38,866 B | 28,404 B |
| After (Round 04 A) | 422,947 B | 60,733 B | 45,191 B |
| **Delta** | +140 KB | **+21.9 KB** | +16.8 KB |

What it buys: every defense's weeks for every position (ranks among all 32 for QB / WR / TE / RB / TD numbers) + every
defense's WR1–3 / TE1 role cells. Kept small by dropping zero counters on the wire (`compactTables`; the client
re-fills them in `hydrateTables`), thin role cells for the 30 other defenses, and the Round 04 team counters only for the two
teams + their opponents. An interim version without that was +32 KB gzip.

### A5 price log — run proposal (not scheduled)

`npx vite-node --config vitest.config.ts scripts/leans-price-log.ts <season> <week> [--dry-run]` → appends to
`.cache/leans-price-log/<season>/w<week>.jsonl` (`/.cache/` is already gitignored; nothing added). Tested live on 2026 W15:
54 rows (SF @ LAC, the only game posted so far), re-run → 0 rows (idempotent). Proposal for Kobe to OK:
1. **Pregame snapshots:** a pm2 cron job on the Mac mini, Thu 18:00 + Sun 09:00 + Mon 18:00 ET (before each slate), current
   week. Catches opener → near-close moves.
2. **Inside the Tuesday leans lab:** one more run for the finished week (logs any opener the pregame runs missed; current is
   frozen after kickoff anyway).
Cost: ~3 ESPN calls per game per run (~50 per run). Needs Kobe's OK (confirm-first: scheduling on the Mac).

### Decided and flagged (deviations)

- **"Data only" gate is live-only** (`evaluateAutoProp` → `dataOnly`): data-mode markets keep their v1 hit history but read
  verdict `none`. Effect: **anytime-TD props no longer show a v1 lean on the props board / carousel / game screen**. That
  changes board CONTENT (not its ranking or the lean math); it follows the DECIDED "Data only" rule for all anytime TDs. Backtests
  call `evaluateProp` directly, so they are unchanged.
- **2+ / 3+ TDs are PropStats but market-only:** never their own prop or page; type 32 only feeds "2+ TDs: Book X%" on the
  anytime-TD Market card.
- **Backtests + leans lab pinned** to `BACKTEST_PROP_TYPES` (the original five) so no report or frozen rule moves.
- **Box-score cache key not bumped** (`final-boxscore-v5`): red-zone TDs fill in as cached games refresh (24h). Bumping
  would refetch every final at once.
- **Conflict (TD props):** the TE / QB anytime-TD DECIDED blocks say "neutral dots", while the gallery round (A7) says green
  bars = went over with no lean and ▲ / ▼ badges. Followed A7 (the later section). Part B: same.
- **QB passing allowed:** besides the DECIDED "derived vs passers" numbers (`DERIVED.*`, label them "derived"), REAL numbers now
  exist from Sleeper QB lines summed by the defense faced (`QB_ALLOWED.*`). DECIDED says derived; Kobe may prefer real. Open question.
- **Privacy:** new localStorage key `pare:leans-market-tip:v1` (Market explainer closed). `app/privacy/page.tsx` updated
  ("Exactly five entries"); the Effective date was left as is (Round 03 did the same for the tap-hint key) — Kobe may want it bumped.
  **CLAUDE.md privacy cell needs (Part C / main agent, not edited here):** in the "Privacy policy" row, after
  `pare:leans-tap-hint:v1` (Leans prop-page tip closed) add `+ pare:leans-market-tip:v1` (Leans Market explainer closed).
- **Markets without a config keep today's card / page.** The new look is driven by `PropChecks`, so each prop gets it the
  moment Part B registers its config.
- `allowWeeksFor` (Round 03 bundle helper) is no longer called (kept for its test; retire later).

### Part B guide

**Your files only:** `lib/leans/propChecks/<group>.ts`, `lib/leans/__tests__/propChecks.<group>.test.ts`,
`lib/leans/__tests__/fixtures/<group>/`. Append your configs to `<GROUP>_CONFIGS` (the registry imports it). Need a shared change?
Write it in your report section; don't edit `core.ts`.

**A config (`MarketConfig`, core.ts):**
- `stat`, `position`, `title` ("WR receptions checks"), `leanMode: 'lean' | 'data'` — must equal `leanModeOf(stat, position)`
  (a registry test checks it; `mode.ts` is the live gate: TDs, RB carries, QB passing = data).
- `yes?: { word: 'td' | 'int' }` for yes / no props: line 0.5, count bars, top = "Data only · Book X% · Scored in Y%".
- `preview`: 4 `RowSpec`s (line 1 = `avgLine(f, word)` → "averages X, last 4 · Y season").
- `groups`: `[{ title: 'Him' | 'Matchup' | 'What changed', rows }]`; `more`: More stats rows.
- `RowSpec = { key, kind: 'claim' | 'fact', dir?, idea?, build(f) → RowOut | null }`. `RowOut = { label, value?, at?, from?, to?, rank?, x? }`
  (`**bold**` in labels). Return null to hide a row (no data) — or a "—" value where the DECIDED fallback says so.
- `dir` (claims): `{ by: 'line' }` (`at` vs the prop line) · `{ by: 'trend' }` (`from` → `to`) · `{ by: 'rank' }` (`rank` half;
  #1 = allows the least → ▼) · `{ by: 'sign' }` (`x`) · `{ by: 'signal', signal }` (v2 / C1 signal on the prop's own LineStat).
  `invert: true` flips it (a row where more of it points ▼, e.g. more 0-TD games).
- `idea`: tally key; rows with the same idea vote once (first row with a way). Default = `key`.
- `charts: [{ key, build(f) → Chart | null }]`; `Chart = { key, title, bars: ChartBar[], tick?, note? }`; `ChartBar = { label,
  value, display?, rank?, mine?, rowKey? }` (`rowKey` → green when that row agrees with a lean). `tick` = `leagueAvg(f, query)`.
- `weeks: { his: WeekCol<HisWeekCtx>[], def: { allowedLabel, allowed(c), whoLabel, who(c) → WhoCell } | null }`. His view fixes
  W · Opp · <stat>; def view fixes W · Faced; newest 6 of the defense's games. `HisWeekCtx = { g, tw, value, f }`,
  `DefWeekCtx = { week, faced, rows: {QB?, RB?, WR?, TE?: AllowWeek}, f }`. `WhoCell = { value, over, name } | { text } | null`.
- `info(f)` → `{ [rowKey]: { title, text } }` (tap a row); `watchText` (lean props: split sentence), `watchStrength` (see rb.ts),
  `dataNote` ("Not tested yet: sandbox test planned."), `howNote`, `ladderStep` (default `LADDER_STEP[stat]`).

**Facts every builder gets (`PropFacts`):** `e, prop, first, team, opp, stat, position, week, line` (TD 0.5), `games` (his, before
the week), `tables` (weekly rows cut), `bundle`, `odds` (pregame opener), `lean` (null = none / data), `v2(stat?)` (v2 context +
`MatchupFacts` for a LineStat: allow / eff / share / snaps / median / implied / passRate …), `signals`.

**Helpers (core.ts):** words `one avg1 whole pctTrend numTrend num pct rankWords(rank, n, 'defense' | 'passRate' | 'most')`;
his `avgWindow avgLine countLine medianOf hitCount valuesOf rateTrend shareTrend positionShareTrend snapTrend`;
team `teamWeeks teamTrend passRateOf teamWeekOf resultText(teamLog, team, week) gameScript(f)` (spread text, total, implied,
ppg); defense `defenseWeeksOf defFact(f, query) leagueAvg defText allowed allowedSum tdsAllowed(pos, last?) DERIVED.* QB_ALLOWED.*
redZoneTdPct(f)`; roles `roleOf roleFact(f, role, value) receiverBars topOfRoles whoScored cellOf`; existing v2 / Round 02:
`f.v2()`, `defVsBackfieldFact`, `backfieldShareFact` (research/rbSignals). A `DefQuery` = `{ positions, num(rows), den?(rows),
last? }` (per game, or a rate with `den`).

**Data fields that exist:**
- `PlayerGame`: rush_yd · rec · rec_yd · rush_td · rec_td · tgt · att · snp / tmSnp · air · rzTgt · rzAtt · yac · rushYac ·
  recFd · rushFd · drop · btkl · **QB: passYd · passAtt · passCmp · passTd · passInt · sacks · rzPass · fumLost** (absent = 0).
- `AllowWeek` (per defense · position · week, all 32): rec · tgt · recYd · rushAtt · rushYd · air · rzTgt · rzAtt · yac ·
  **rushTd · recTd · QB rows: passYd · passAtt · passCmp · passTd · passInt**.
- `TeamWeekVolume`: tgt · rushAtt · passAtt · air · rzTgt · rzAtt · **passYd · passCmp · passTd · passInt · sacks · rzPass ·
  rushTd · recTd** (new ones only for the two teams + their opponents).
- `RoleCell` (RB1 / RB2 / WR1–3 / TE1, last ≤ 6 per role): rec · recYd · rushYd · **att · tgt · td**. Tonight's two defenses:
  full cells (player id + name). Other defenses: WR1–3 + TE1 only, rec · recYd · tgt · td (ranks only).
- `defenseLog` (box scores): pass / rush yds · TDs · INT · sacks · points · red_zone_att · **red_zone_td** · drives.
- `teamLog`: final scores (Result column).

**Not available (use the DECIDED fallback, else "—", and list it):** end-zone targets · inside-10 / goal-line carries · routes /
slot vs outside / coverage · weather · O-line / front injuries and any injury history · past games' spreads · the name of the QB a
defense faced each week (the QB row is the QBs combined; show the numbers, no name) · offense red-zone trips per drive (only the
defense's `red_zone_att` in `defenseLog`) · a priced 2026 line (Book % hides).

**Fixture + test pattern:** fetch `/api/leans/data?teams=<A>,<B>` once from a completed week (local :4000 or pare.gg), keep the
two teams' players you need + `tables` + `teamLog` + `defenseLog` + `completedWeeks`, commit under `fixtures/<group>/`
(Round 03: `fixtures/corum-w14.json`, ~110 KB). The bundle arrives compacted: `hydrateBundle(fixture)` before use. Build a
`SavedProp` (`week` = the game's week, `side` = 'over', `line` = the real line), `evaluateAutoProp(prop, bundle)` (applies the
data gate), then `propChecks(e, bundle, odds)`. Assert: preview (4 labels + states), groups / rows / states, tally, charts, his + def
week columns, More stats, `mode`. Render one card: `render(createElement(PropCard, { e, why: [], checks, book }))` (see
`propChecks.core.test.ts` "renders on a card").

## Part B — per group

### B-rb — RB rush yds · rush attempts · rush + rec yds · rec yds · anytime TD

**Files:** `lib/leans/propChecks/rb.ts` (`RUSH_RB`, `CARRIES_RB`, `RUSH_REC_RB`, `REC_YD_RB`, `TD_RB` appended to `RB_CONFIGS`;
`REC_RB` untouched) · `lib/leans/__tests__/propChecks.rb.test.ts` (43 tests) · `lib/leans/__tests__/fixtures/rb/corum-w14-rb.json` (217 KB).

**Fixture:** `/api/leans/data?teams=LAR,SF` from local :4000 (Round 04 A data, weeks 1–13 final), W14 LAR @ SF (kickoff 21:25Z).
Trimmed: LAR RBs + QBs (Corum, K. Williams, Rivers, Stafford, Bennett); allowWeeks RB for all 32 defenses + QB for LAR's
opponents + every position for SF; allow RB (SF all); fpa QB + RB (QB = the played-weeks clock `rankFpa` reads); roleLog SF;
teamLog / defenseLog / teamWeek whole. `_lines` = Corum's W14 book lines (`/api/leans/props?week=14`, unpriced);
`_market` = `/api/leans/market?event=401873120` (SF +1.5 / 49.5 opener). Lines = the openers (game had started):
rush 76.5 · carries 17.5 · rush + rec 96.5 · rec yds 15.5 · TD 0.5. All three lean props read **No lean** on the real lines,
so the ✓ / ⚠ path is also tested on the same data at what-if lines (rush 115.5, rush + rec 120.5, rec yds 20.5 → v1 UNDER).

| Prop | Mode | "—" / fallback |
|---|---|---|
| RB rush yds | lean | none |
| RB rush attempts | data | none |
| RB rush + rec yds | lean | none |
| RB rec yds | lean | none |
| RB anytime TD | data (`yes: td`) | Card line 4: goal-line (inside-10 / 5) carries don't exist (A4) → DECIDED fallback, implied points. Red-zone TD % allowed = "—" (0 of 386 cached box scores carry `red_zone_td`; a test proves it ranks once they do) |

**Gate:** `tsc --noEmit` clean (whole repo at the time) · `eslint` rb.ts + test clean · vitest `propChecks.rb` 43/43,
`propChecks.core` ✓, `leansCopy` ✓. **2 red by design** (Part A placeholders asserting rush yds:RB has no config):
`propChecks.test.ts` "only rec:RB has a config so far…" and `propChecksRender.test.ts` "rush yds (RB) → no checks config …"
(request 1).

**Shared-change requests (Part C):**
1. `lib/leans/__tests__/propChecks.test.ts` "only rec:RB has a config so far": replace the body with a market no group builds,
   e.g. `const odd = evaluateProp(corumProp({ id: 'q', position: 'QB', stat: 'rec' }), CORUM_BUNDLE); expect(hasChecks(odd)).toBe(false);
   expect(propChecks(odd, CORUM_BUNDLE, null)).toBeNull();` (keep the `propChecks(…, null, null)` line) and rename it "a market
   with no config → null". `propChecksRender.test.ts` "rush yds (RB) → no checks config": delete `expect(hasChecks(e)).toBe(false);`
   (it renders `PropDetailView` directly, so the rest still holds) or build `savedProp({ position: 'QB', stat: 'rec' })`.
2. Optional: `WeeksSpec.def` takes one `allowed` column; DECIDED rush yds wants "RB car · RB rush yds allowed" as two. Meanwhile
   one cell "16 · 46" under "RB car · yds". If wanted: `allowed` → `Array<{ label; cell(c) }>` + `ChecksWeeks` `defCols` from its length.

**DECIDED conflicts resolved:**
- RB anytime TD "Checks (9, all facts)" vs gallery round "▲ / ▼ per row on data-only props (TD: toward scoring)": gallery
  round wins (later decision; same call as Part A for TE / QB TDs). Rows with a direction are claims; season TD rate stays a fact.
- RB rec yds: "copy receptions" keeps card line 3 = snaps (receptions' line); gallery sample shows target share. Kept the copy.

**Choices (decide-and-flag):** rush yds card line 2 (SF season + last 6) shows a badge only when both point the same way
(draft: "mixed = fact"); same for rush attempts line 2. Season + last-6 defense rows share one tally idea (`defAllow` /
`defCarries` / `defTd`). "Touches" counts = carries + catches; touch *shares* = carries + targets (v2's `usageTrend`, info text
says so). Lead back = most carries (rush yds / attempts), most carries + catches (rush + rec), most catches (rec yds, Round 03 rule);
name shown only when no other back could have had more. "Who scored" = names of SF's RB1 / RB2 cells with a TD that week
("another RB" if the TD isn't theirs). Ladder step = core default (rush / combo / rec yds 5, carries 2).

**Mockup differences (prop · what differs · why):**
- Rush yds · SF week view has "RB car · yds" in one cell (gallery: RB YDS only) · DECIDED lists both, core has one column.
- Rush yds / attempts / rush + rec · his week table has 6–8 columns (gallery shows 5) · DECIDED column lists (Result etc.); tight at 393px — check on iPhone.
- Rush + rec · last-4 avg is a claim (gallery 'fact'), touches / game a fact · draft: one of v1's 3 checks; touch share already carries the usage idea.
- Rec yds · card line 3 = snaps (gallery: target share) · DECIDED "copy receptions".
- Anytime TD · line 4 = implied points (gallery: goal-line carries "if data exists") · no data (A4), DECIDED fallback.
- Anytime TD · rows carry ▲ / ▼ (DECIDED "all facts") · gallery round.
- All · sample numbers in the gallery; real Corum W14 numbers here (e.g. SF allows 70 RB rush yds, 6th-fewest).

### B-wr — WR receptions · WR rec yds · WR anytime TD

**Files:** `lib/leans/propChecks/wr.ts` (`REC_WR`, `REC_YD_WR`, `TD_WR` → `WR_CONFIGS`) · `lib/leans/__tests__/propChecks.wr.test.ts`
(35 tests) · `lib/leans/__tests__/fixtures/wr/samuel-w14.json` (160 KB).

**Fixture:** `/api/leans/data?teams=LAR,SF` from local :4000, fetched 2026-12-13, W14 LAR @ SF (SF home, kickoff 21:25Z).
Trimmed to Deebo Samuel Sr. (5872, WR2) + Mike Evans (2216, WR1); WR allow / allowWeeks for all 32 defenses + every
position for LAR; role log WR1–3 for all, full for LAR; fpa QB + WR; defenseLog LAR only. Lines = the feed's W14 openers
(game started): Deebo rec 3.5 (v1 UNDER), rec yds 31.5 (v1 UNDER), anytime TD (unpriced); Evans rec yds 56.5 (no lean);
Deebo rec 2.5 for a no-lean case. Game line = market opener SF +1.5 / 49.5 (checked on `/api/leans/market`).

| Prop | Mode | "—" / fallback |
|---|---|---|
| WR receptions | lean | No WR1–3 label → card line 2 falls back to all WRs ("allows X WR rec / game, rank · Y last 6"); role row hidden, "His-role WR" cells empty |
| WR rec yds | lean | same role fallback |
| WR anytime TD | data (`yes: td`) | Red-zone TD % allowed = "—" (no `red_zone_td` in cached box scores, A4; fills in as the cache refreshes). Line 4: end-zone targets don't exist (A4) → DECIDED "(if the data exists)" = red-zone targets only |

**Gate:** `tsc` no errors in my files · `eslint` wr.ts + test clean · vitest `propChecks.wr` 35/35, `propChecksRender` 15/15
(before B-rb's rush config landed), `propChecks.core` 45/45. `propChecks.test.ts` "only rec:RB has a config so far" is red
by design once Part B registers configs (request 1).

**Shared-change requests (Part C):**
1. `lib/leans/__tests__/propChecks.test.ts` "only rec:RB has a config so far": the WR line now fails (rec:WR exists). Replace
   `expect(hasChecks({ prop: corumProp({ position: 'WR' }) })).toBe(false);` with
   `expect(hasChecks({ prop: corumProp({ position: 'WR' }) })).toBe(true);` (or a market no group builds, e.g.
   `corumProp({ position: 'WR', stat: 'rush_yd' })` → false). The rush:RB lines there + in `propChecksRender.test.ts` "other
   markets keep today's layout" break on B-rb's config, not mine.
2. Optional: `WeeksSpec.def.whoLabel: string | ((f: PropFacts) => string)` so the header can read "WR2 that game" (mockup).
   In `buildChecks`: `const whoLabel = typeof d.whoLabel === 'function' ? d.whoLabel(f) : d.whoLabel;` and use it in `cols`.
   Meanwhile: "His-role WR" (DECIDED wording).
3. Optional: move my `minus` / `signed1` / `signedPct` helpers (real minus on negatives; "-0.0" → "0.0") into core — only air
   yards go negative today (Deebo: −11 air yds W11).
4. Not mine, seen while running `leansCopy.test.ts`: `lib/leans/propChecks/qb.ts` contains "underdog" (a banned sportsbook name).

**DECIDED conflicts resolved:**
- Rec yds card line 1: DECIDED "averages X yds, last 4 · median Y" vs gallery round "… · Y season, median → More stats" →
  gallery (later) wins: line 1 = season; More stats opens with "Median · average this season". The HIM median check stays
  (DECIDED checks list + mockup).
- WR TD "Checks (9, all facts) · dots" vs gallery round 2 (▲ / ▼ + tally + bars) → gallery wins (same as Part A's flag): claims
  carry ▲ / ▼; implied points + team target share stay facts, as in the mockup.
- Role rows: mockup shows ✓ on "SF vs WR1s"; WR group notes + A4 label check (34%) → facts everywhere.

**Calls made (flag for Kobe):** game script = one merged row ("Game script: SF +1.5 · 24.0 implied" · "may chase"), its way
= v2 `spreadScript` (getting points → over for receivers); implied vs average is shown, not voted. Row kinds follow the
mockup (targets, catch rate, snaps, aDOT, YAC = facts; rec yds target share = fact, air-yards share = the claim). TD
"scoring" rows point by his scoring rate vs 50% (exactly 50% → no way); season + last-6 TDs allowed share one tally idea.
watchStrength = default (first watch row; no frozen θ for WRs). Real-data oddity kept: Deebo W3 = 80 rec yds on 0 targets
(Sleeper's line).

**Mockup differences:**

| Prop | What differs | Why |
|---|---|---|
| WR rec / rec yds | Role row + card line 2 have no ✓ | A4 label check: role rows are facts until tested |
| WR rec / rec yds | Game script row reads "SF +1.5 · 24.0 implied" + "may chase" | Merged spread + implied (Claude review: one game-script row) |
| WR rec / rec yds | Defense table header "His-role WR", not "WR1 that game" | `whoLabel` is a fixed string in core (request 2); DECIDED wording |
| WR rec | His table: Tgt · Share · Snap · aDOT (mockup Tgt · Snap) | DECIDED columns |
| WR rec yds | His table: Tgt · Rec · Air · aDOT · YAC = 8 columns (mockup Rec · aDOT) | DECIDED columns; Part C: check width at 393 px |
| WR rec yds | "SF deep-vs-YAC" = two More rows (air yds allowed / WR target · YAC allowed / WR catch, ranked) | Two ranked numbers read clearer than one mixed row |
| WR TD | Line 4 has no end-zone targets | Not in Pare's data (A4) |
| WR TD | "Games with a TD, last 6" (mockup "TDs, last 6"); "Share of SF targets" is season → last 3 (mockup one %) | Value is games scored in; WHAT CHANGED shows a trend |
| WR TD | His table adds Result | DECIDED columns |

### B-te — TE receptions · TE rec yds · TE anytime TD

**Files:** `lib/leans/propChecks/te.ts` (`REC_TE`, `REC_YD_TE`, `TD_TE` → `TE_CONFIGS`) · `lib/leans/__tests__/propChecks.te.test.ts`
(32 tests) · `lib/leans/__tests__/fixtures/te/kittle-w14.json` (145 KB).

**Fixture:** `/api/leans/data?teams=LAR,SF` from local :4000, fetched 2026-12-13, W14 LAR @ SF (SF home, kickoff 21:25Z).
Trimmed to George Kittle (4217, SF TE1) + the two backup SF TEs (TE2 row); TE allow / allowWeeks / TE1 role cells for all 32
defenses + every position + full role log for LAR; every team week (pass-rate ranks); fpa QB + TE; defenseLog LAR + SF.
`_lines` = Kittle's W14 feed lines (unpriced). Lines used = the openers (game started): rec 3.5, rec yds 48.5, anytime TD 0.5.
Both line props read v1 "No lean" → a ladder line (rec 5.5, same real data, v1 UNDER) tests the ✓ / ⚠ look. Game line = market
opener SF +1.5 / 49.5 (checked on `/api/leans/market`).

| Prop | Mode | "—" / fallback |
|---|---|---|
| TE receptions | lean | Routes run don't exist → "Targets per snap (rough stand-in for routes)" (DECIDED). TE2 = the busiest other TE in the bundle (role log names TE1 only) |
| TE rec yds | lean | Defense table's "TE YAC allowed" column folded into the allowed cell ("TE yds · YAC": core has 4 fixed columns, request 2) |
| TE anytime TD | data (`yes: td`) | Book % hidden (2026 feed unpriced). More stats "team red-zone trips" → red-zone targets + carries / game (offense trips don't exist, A4) |

**Gate:** `tsc` 0 errors in my files (0 repo-wide at run time) · `eslint` te.ts + test clean · vitest `propChecks.te` 32/32,
`propChecks.core` 45/45. `propChecks.test.ts` + `propChecksRender.test.ts` "rush yds / a WR → no config" fail on B-rb's / B-wr's
configs (B-wr request 1), not TE. `leansCopy` fails on "underdog" in `qb.ts` (B-wr note 4).

**Shared-change requests (Part C):**
1. Optional: `DefFact.tied` (rankAll knows ties) and `defText` / `rankWords(…, tied)` → "tied fewest". Kittle TD: LAR allows 0.0 TE TDs
   last 6, read "fewest" while several defenses share it.
2. Optional (same as B-wr 2, bigger): let `WeeksSpec.def` take extra columns, e.g. `extra?: WeekCol<DefWeekCtx>[]` after
   `allowed`, so TE rec yds shows "TE YAC allowed" as its own column (DECIDED). In `buildChecks`: `cols: ['W', 'Faced',
   d.allowedLabel, ...(d.extra ?? []).map((c) => c.label), d.whoLabel]` + a `cells` array on `DefWeekRow` (and `ChecksWeeks` renders it).

**DECIDED conflicts resolved:**
- Rec yds card line 1: DECIDED "averages X yds, last 4 · median Y" vs gallery round "· Y season, median → More stats" → gallery
  (later) wins on the card. The median stays once, as the HIM check (DECIDED checks); not repeated in More stats.
- TE TD "Checks (9, all facts) · neutral dots" vs gallery round 2 (▲ / ▼ + tally + green = scored) → gallery wins (Part A's flag).
  DECIDED lists 8 checks under "9"; built the 8 listed (= the mockup).
- TE TD week columns aren't in its DECIDED block → "same as RB / WR anytime TD": his = TD · RZ tgt · Tgt · Result, LAR = TE TDs ·
  who scored (mockup + WR DECIDED).

**Calls made (flag for Kobe / Part C):**
- "vs TE1s, last 6" = a **fact** (A4: "show role rows as facts until tested"; TE1 label off in 16–20% of games; matches B-wr).
  Mockup shows ✓.
- Card line 2 (season + last 6 allowed) points only when both windows rank on the same side, else plain (TE draft wording).
- **Not consistent with B-wr:** TD "scoring rate" row points by last 6 vs season (Part A's `countLine` x); B-wr points by rate vs 50%.
  Part C: pick one for RB / WR / TE / QB.
- Defense rows read core `defFact` (weekly rows, no look-ahead), not v2 `mf.allow`; directions = rank half / trend; HIM avg +
  median keep the v2 `l4Hits` / `medianEdge` signals (RB template).
- More "points / game" = plain average (30.8); the implied-points row compares to the shrunk one (28.8) — info text says so.
- How fold: TE receptions carries the "unders did better here (a hint, not proof)" line.

**Mockup differences:**

| Prop | What differs | Why |
|---|---|---|
| TE rec | "vs TE1s" row has no ✓ | A4 role-label finding: fact until tested |
| TE rec | "Targets / game" + "Share of team TE targets" read season → last N (mockup one value / ✓ on targets) | Trend rows like RB; targets is a claim (trend) as in the mockup |
| TE rec | His table: Tgt · Share · Snap · Tgt / snap · aDOT (mockup Tgt · Tgt/snap) | DECIDED columns |
| TE rec yds | Defense cell "TE yds · YAC" (two numbers) instead of a 5th column | Core has 4 fixed columns (request 2) |
| TE rec yds | His table: Rec · Tgt · aDOT · YAC · Snap (mockup Rec · YAC) | DECIDED columns; YAC = game total. Part C: check width at 393 px (8 columns) |
| TE rec yds | YAC allowed is a fact (no badge) | Matches the mockup's data points; DECIDED gives no way |
| TE TD | Line 4 (red-zone targets · TE red-zone share) is plain, not ▲ | A level with no baseline has no honest way to point |
| TE TD | His table adds Result | WR / RB TD DECIDED columns ("same as") |
| TE TD | More stats: "red-zone looks (targets + carries)" not "red-zone trips" | Offense trips not in Pare's data |

### B-qb — QB rush yds · pass yds · attempts · completions · pass TDs · INTs · anytime TD

**Files:** `lib/leans/propChecks/qb.ts` (`RUSH_YD_QB`, `PASS_YD_QB`, `PASS_ATT_QB`, `PASS_CMP_QB`, `PASS_TD_QB`, `PASS_INT_QB`,
`ANYTIME_TD_QB` → `QB_CONFIGS`) · `lib/leans/__tests__/propChecks.qb.test.ts` (38 tests) ·
`lib/leans/__tests__/fixtures/qb/allen-w14.json` (308 KB).

**Fixture:** `/api/leans/data?teams=BUF,GB` from local :4000, fetched 2026-12-13, W14 BUF @ GB (weeks 1–13 done). Trimmed to
Josh Allen (4984); role log GB + BUF only; fpa QB rows only; tables / teamWeek / defenseLog / teamLog kept whole (ranks
among all 32 + v2 league averages need them). Lines = the feed's W14 openers (game started → openers): rush yds 30.5 · pass
yds 225.5 · att 30.5 · cmp 19.5 · pass TD 1.5 · INT 0.5 · anytime TD (all unpriced). Game line = market opener GB −1.5 / 49.5
(`/api/leans/market?event=401873122`) → BUF +1.5, implied 24.0. Rush yds at 30.5 = no v1 lean; a 45.5 line (v1 UNDER) proves ✓ / ⚠.

**Gate:** `tsc` no errors in my files · eslint clean · vitest `propChecks.qb` 38 ✓, `leansCopy` 10 ✓, `propChecks` +
`propChecksRender` green except the 2 Part A "only rec:RB has a config" tests (expected; Part C).

**Per prop (mode · what's "—" / fallback):**
- **Rush yds** · lean. Preview 4 lines, 10 checks, 2 charts (GB vs QBs + league tick; QBs vs RBs), his Car · RZ car, GB QB car ·
  QB that game. "Low line, noisy" tag in More stats under 10 yds (DECIDED). Kneel-down game script = claim (⚠ when favored).
- **Pass yds** · data. 10 checks. Season "pass yds allowed" = box score (team-level, as the draft table); last 6 = DERIVED (labeled).
  Spread column → not shown (past spreads not in Pare).
- **Attempts** · data. 8 checks, all "vs passers" numbers DERIVED (targets). His Pass % · Result; Spread not shown.
- **Completions** · data. 10 checks (DERIVED completions / catch rate). Short-area share = RB + TE targets ÷ all targets (fact).
  More stats: team aDOT **left out** (see open question 3).
- **Pass TDs** · data. Counts, not averages ("Threw 2+ TDs in 1 of last 4 · 5 of 12"); count rows point vs 50%. Pass TDs allowed =
  box score (exists, so no fallback needed). Team red-zone trips = the box-score trips of the defense he faced that week (real).
- **INTs** · data, yes / no (`yes: int`), never a lean (test: no ✓ / ⚠ on any line). INTs made = box score. No ladder.
- **Anytime TD** · data, yes / no. QB rush TDs allowed = `tdsAllowed('QB')`; key line 4 = his red-zone carries · share of the team's.

**Shared-change requests for Part C (none blocking):**
1. Promote the box-score ranker to core (qb.ts has a local copy): `logFact(f, key: 'pass_yds' | 'pass_td' | 'int', last?)` +
   `logLeague(f, key)` — rank `bundle.defenseLog` per game, games before the week, `rankAll(vals, false)`, same min-games rule as
   `defFact`. Also `tripsOf(f, week, team)` (offense red-zone trips via the opponent's defense row).
2. `scriptRow` / `scriptLine` (game-script row + card line) look reusable for WR / TE too.

**DECIDED conflicts resolved (later section wins):**
- Line 1 "averages X, last 4 · median Y" (rush / pass yds DECIDED) → gallery "averages X, last 4 · Y season"; median stays a check row.
- INTs "Checks (6, all facts)" and QB TD "neutral dots, all facts" → gallery round A7: claims with ▲ / ▼ (toward an INT / scoring)
  + tally. Same call Part A made for TE / QB TD.
- Pass-yds How fold says "no pressure, sacks or weather data": sacks now exist (A2) → howNote "No pressure or weather data in these checks."
- Rush-yds game script: draft table = fact; gallery note = "watch" → claim.

**Open questions for Kobe:**
1. **Derived vs real (Part A note 6).** Real QB numbers would differ: GB pass yds allowed season = 195 (box score, net of sacks,
   5th-fewest) · 212 (real QB_ALLOWED, 6th-fewest) · 212 (derived, 6th) · last 6 = 216 derived / 216 real. Mixing net season
   with gross derived last 6 makes "195 → 216" look like a trend that is partly sack yards. Recommend: real `QB_ALLOWED` for
   season + last 6 on pass yds / attempts / completions (attempts real 33.6 vs derived 31.2: targets miss throwaways + spikes).
   Kept DECIDED meanwhile.
2. Week tables drop "Spread" (pass yds / att / cmp / INT): past spreads aren't in Pare. OK, or show "—"?
3. aDOT: Sleeper `rec_air_yd` reads like air yards on catches (BUF ≈ 4.0 per target), so team air ÷ targets isn't depth of
   target. Left out until checked.
4. QB rush yds test: swap the v1 fantasy tier for "QB rush yds allowed" (DECIDED) — not done here (lean math untouched).

**Mockup differences (prop · differs · why):**

| Prop | What differs | Why |
|---|---|---|
| Rush yds | "Carries / game" is a fact (mockup ✓) | No baseline to point against; the trend row (What changed) carries the direction |
| Rush yds | Red-zone carries "season → last 3" (mockup one value) | Draft table row |
| Rush yds | GB view: QB car · QB that game (mockup QB yds twice) | Avoids a duplicate column; QB carries is in the draft |
| All passing | "Snap share, last 3" is a fact | Mockup shows it plain; QBs play ~100% |
| Pass yds | His table Att · Cmp · Y/A (DECIDED adds Spread) | No past spreads |
| Pass yds | Chart bar "Last 6 (derived)" + note on net vs gross | DECIDED source mix, labeled |
| Pass att | His table Pass % · Result (no Spread) | No past spreads |
| Cmp | More stats: no aDOT | Open question 3 |
| Pass TD | His table Att · RZ trips (draft had RZ targets / carries / implied) | Mockup columns |
| INT | Chart "GB INTs made" added (mockup none) | Draft: "only if the data exists" — it does |
| INT / TD | Rows ▲ / ▼ instead of all facts | Gallery A7 (above) |
| Anytime TD | "Games with a TD, season · last 6" one row (mockup season only) | Gives the row a direction (recent vs season), like TE TD |
| Game script (all) | Card line "BUF +1.5, expected 24.0 pts → …" without "underdog" / "favorite" | "Underdog" is a banned sportsbook name (`leansCopy.test.ts`) |

## Part C — review, docs, verify

**Status:** done 2026-12-14 (CC, reviewer). `npm run check` ✓ · `npm run test:run` ✓ · `npm run verify` — see "Verify"
below. Local commits only (no push / merge / deploy). Lean math, `LEAN_CONFIG`, `PROP_V2_*` and the props-board ranking
untouched; the tally is display only.

### Kobe's decisions (2026-12-14), applied

1. **QB "allowed" = the REAL QB numbers** (`QB_ALLOWED`: Sleeper QB lines summed by the defense they faced, the QBs combined)
   for pass yds, attempts and completions allowed — and, same source, completion % and yds per attempt allowed — season AND
   last 6, so a season → last-6 move is never net-vs-gross. Plain labels (no "derived"). DERIVED stays only where no real
   number exists: **red-zone throws faced** (pass TDs page), still labeled "(derived)". GB on Allen's W14 page: pass yds
   allowed 212 (6th-fewest) season · 216 last 6 (was 195 box-score net · 216 derived); attempts faced 33.6 (10th-most, was
   31.2 derived, 15th-fewest → the row now points ▲); completions 21.0 · completion % 63% (was catch rate 67%). QB week
   tables: the allowed column now shows a *different* real number than "QB that game" so they don't repeat — pass yds →
   Att faced, attempts → Pass yds, completions → Att faced. Tests: `propChecks.qb.test.ts` (+ "QB passing allowed = REAL").
2. **QB Spread week column: dropped** (as B-qb built it; past spreads aren't in Pare). In the differences table.
3. **Price log: not scheduled in this round.** `scripts/leans-price-log.ts` stays a manual script; running it weekly is a
   separate step after ship (Part A's run proposal above is the starting point; needs Kobe's OK, Mac mini / pm2).
4. **One TD direction rule** for every anytime TD (RB / WR / TE / QB): his last 6 vs his season (core `countLine`). WR changed
   from rate-vs-50%: card line 1 = `countLine`, "Games with a TD, last 6" points by last 6 − season, "Season TD rate" is
   now the baseline (a fact). Test: Deebo minus W2 → 3 of 6 vs 4 of 7 → ▼ (the old rule read "no way").

### Shared-change requests, applied in core (with tests)

| Request | What changed |
|---|---|
| B-rb 1 / B-wr 1: Part A placeholder tests | `propChecks.test.ts` → "a market with no config (QB receptions) → null; every group's markets have one"; `propChecksRender.test.ts` → the old-layout test checks `hasChecks` on QB receptions |
| B-rb 2 / B-te 2: more defense columns | `WeeksSpec.def.extra?: WeekCol<DefWeekCtx>[]` after `allowed`; `DefWeekRow.extra: string[]`; `ChecksWeeks` renders them. RB rush yds: "RB car" · "RB yds"; TE rec yds: "TE yds" · "TE YAC" |
| B-wr 2: `whoLabel` from facts | `whoLabel: string \| ((f) => string)`; WR rec / rec yds read "WR2 that game" ("His-role WR" without a WR role) |
| B-te 1: ties | `DefFact.tied` (from `rankAll`'s `isTied`) → `defText` / new `defRank` / every config's DefFact rank words read "tied …" (e.g. "LAR allows 0.1 TE TDs / game, tied fewest") |
| B-qb 1 (optional, done) | `logFact` / `logLeague` / `logWeek` / `tripsOf` moved from qb.ts to core (same rules, tie-aware) |
| B-qb 2 (optional, done) | `scriptRow` / `scriptLine` (+ `ScriptWords`) moved to core; qb.ts imports them (WR keeps its merged one-row script) |
| B-wr 3 (optional, done) | `minus` / `signed1` / `signedPct` moved to core; wr.ts imports them |
| B-wr 4 | "underdog" in qb.ts: already fixed by B-qb before its commit (`leansCopy.test.ts` green) |
| Width | his tables with 7+ columns go **dense** in `ChecksWeeks` (11px cells, 6px side padding, sentence-case headers with no tracking that wrap at spaces, each extra column weighted 0.8–1.6fr by its longest text). Every column stays `minmax(0, …)` and the table box clips, so the page can't scroll sideways. Horizontal scroll inside a table isn't a pattern Pare uses, so tightened instead |

New tests: `propChecks.core.test.ts` (ties, box-score helpers, extra columns + whoLabel fn, script rows, signed numbers),
`propChecks.allGroups.test.ts` (new: all 19 markets × card + page on the real fixtures; per group a lean prop shows ✓ / ⚠ and
no tally, a data / no-lean prop shows ▲ / ▼ + tally, anytime TD shows "O/U 0.5" + count bars + Book % on a priced stand-in
line and hides it unpriced; dense table weights). **e2e** (`e2e/leans.spec.ts`, new describe): the game of this week's #1 board
row (else two weeks back) → its prop cards (no sideways scroll) → one prop page per market posted → no sideways scroll, no week
table header / cell spilling out of its column (his + defense view), axe clean. Data-tolerant: skips only when no board rows.

### Files (Part C)

`lib/leans/propChecks/{core,qb,wr,te,rb}.ts` · `components/leans/ChecksWeeks.tsx` · tests `lib/leans/__tests__/propChecks.{core,qb,wr,te,rb}.test.ts`,
`propChecks.test.ts`, `propChecksRender.test.ts`, new `propChecks.allGroups.test.ts` · `e2e/leans.spec.ts` · docs `docs/design-system.md`
§9.5, `DATA_SOURCES.md` §7, `docs/data-catalog.md`, `CHANGELOG.md`, `docs/devnotes/2026-12-14-all-position-props.md`, this report,
`docs/plans/leans/LEANS_PLAN.md`. Privacy page: nothing new in Part C (Part A added `pare:leans-market-tip:v1`).

**Branch vs main (`git diff --stat main...HEAD`):** Leans lib / components / tests / fixtures, `scripts/leans-price-log.ts` +
`scripts/leansBacktestData.ts` (backtest pinned to the original five types), `app/privacy/page.tsx`, docs, CHANGELOG — plus,
outside Leans, **`lib/espnBoxscore.ts`, `lib/myteam/defenseProfile.ts`, `lib/myteam/gameLog.ts` (+ `lib/__tests__/espnBoxscore.test.ts`)**:
Part A's red-zone TDs from box scores (A3, "red-zone TD % allowed"). `.gitignore` untouched (`/.cache/` already ignored).
(`git diff main` without `...` also lists main's newer PWA / viewport commits — not this branch.)

### Mockup differences (all rounds, consolidated — prop · what differs · why)

| Prop | What differs from the gallery / DECIDED | Why |
|---|---|---|
| All | Sample numbers / names in the gallery; real W14 numbers here | Gallery numbers were stand-ins (only Corum receptions was real) |
| All TD props (RB / WR / TE / QB) | ▲ / ▼ per claim + tally + green = scored, not "neutral dots, all facts" | Gallery round A7 is the later decision (Part A flag; every B agent followed it) |
| All anytime TD | Direction = his last 6 vs his season, not vs 50% | Kobe 2026-12-14: one TD rule |
| All anytime TD | Book % hidden; "2+ TDs: Book X%" hidden | 2026 feed is unpriced (A4); shows once priced (tested on a stand-in price) |
| All anytime TD | Red-zone TD % allowed reads "—" for now | Box scores cached before Round 04 lack the TD count; fills in over ~24h (A4) |
| Data-only props (TD, QB passing, RB carries, INTs) | No v1 lean ever, incl. on the props board / carousel | "Data only" DECIDED; v1 TD leans left the board (Part A flag) |
| Wide his tables (RB rush yds / rush + rec, WR rec / rec yds, TE rec / rec yds) | Dense look: 11px cells, sentence-case headers, columns weighted by text; 6–8 columns (gallery shows 4–5) | DECIDED column lists are longer than the gallery's; tightened to fit 393px (no sideways scroll) |
| Rank words | "tied 15th-fewest" when defenses share a value | B-te request 1 (honest ranks) |
| RB rush yds | SF view "RB car" + "RB yds" (gallery: RB yds only) | DECIDED lists both; now two columns (Part C) |
| RB rush yds / attempts / rush + rec | His table 6–8 columns incl. Result | DECIDED columns |
| RB rush + rec | Last-4 avg = claim (gallery fact), touches / game = fact | One of v1's 3 checks; touch share carries the usage idea |
| RB rec yds | Card line 3 = snaps (gallery: target share) | DECIDED "copy receptions" |
| RB anytime TD | Line 4 = implied points (gallery: goal-line carries "if data exists") | No inside-10 / goal-line data (A4) → DECIDED fallback |
| WR rec / rec yds | Role row + card line 2 have no ✓ | A4 label check: role rows are facts until tested |
| WR rec / rec yds | Game script row = "SF +1.5 · 24.0 implied" + "may chase" | One merged game-script row (Claude review) |
| WR rec / rec yds | Defense header "WR2 that game" | Now matches the mockup (Part C); "His-role WR" only without a WR role |
| WR rec | His table Tgt · Share · Snap · aDOT (mockup Tgt · Snap) | DECIDED columns |
| WR rec yds | His table Tgt · Rec · Air · aDOT · YAC (8 columns) | DECIDED columns (dense) |
| WR rec yds | "SF deep-vs-YAC" = two More rows | Two ranked numbers read clearer than one mixed row |
| WR anytime TD | Line 4 has no end-zone targets; "Games with a TD, last 6"; target share as season → last 3; His table adds Result | No end-zone data (A4); a count + a trend; DECIDED columns |
| TE rec | "vs TE1s" row has no ✓ | A4 role-label finding: fact until tested |
| TE rec | Targets / game + share of team TE targets as season → last N | Trend rows like RB |
| TE rec | His table Tgt · Share · Snap · Tgt / snap · aDOT | DECIDED columns (dense) |
| TE rec yds | Defense view "TE yds" + "TE YAC" columns | DECIDED (now its own column, Part C; was one "TE yds · YAC" cell) |
| TE rec yds | His table Rec · Tgt · aDOT · YAC · Snap (8 columns); YAC allowed = fact | DECIDED columns (dense); DECIDED gives YAC no way |
| TE anytime TD | Line 4 plain (no ▲); His table adds Result; More stats "red-zone looks" not "red-zone trips" | A level with no baseline has no honest way; "same as RB / WR"; offense trips aren't in the data |
| QB rush yds | "Carries / game" a fact; red-zone carries season → last 3; GB view QB car · QB that game | No baseline; draft table row; avoids a duplicate column |
| QB passing (all) | "Snap share, last 3" a fact | QBs play ~100% |
| QB pass yds / att / cmp | "Allowed" = REAL QB numbers, no "derived" (DECIDED said derived) | Kobe 2026-12-14 |
| QB pass yds / att / cmp / INT | No Spread column in his table | Kobe 2026-12-14 (past spreads aren't in Pare) |
| QB pass yds | GB view: Att faced · QB that game (DECIDED: Pass yds allowed · QB that game) | "QB that game" already shows the real pass yds; a second copy would repeat it (Part C) |
| QB pass att | GB view: Pass yds · QB that game (DECIDED: Attempts faced) | Same reason |
| QB completions | GB view: Att faced · QB that game (DECIDED: Completions allowed); "completion % allowed" (was "catch rate, derived") | Same reason; real number exists |
| QB completions | More stats: no team aDOT | `rec_air_yd` reads like air yards on catches (open question) |
| QB pass TDs | His table Att · RZ trips; counts, not averages | Mockup columns; DECIDED "counts" |
| QB INTs | Chart "GB INTs made" added; rows ▲ / ▼ | Draft "only if the data exists" — it does; gallery A7 |
| QB anytime TD | "Games with a TD, season · last 6" in one row | Gives the row a direction (the one TD rule) |
| QB (all) | Card game-script line without "underdog" / "favorite" | Banned sportsbook word (`leansCopy.test.ts`) |

### Verify

`npm run verify` (2026-12-14, third run):

```
✓ typecheck                                1.4s
✓ lint                                     4.5s
✓ unit tests                               4.0s   (102 files, 1,031 tests)
✓ production build (.next-verify)          15.4s
✓ browser tests (prod build on :3100)      79.4s  (125 passed, 47 skipped)
✓ port 3100 free · ✓ .next-verify deleted
VERIFY PASSED
```

Runs 1–2 failed only on the new e2e at iPad 834 (axe `label-content-name-mismatch`, serious), on markup older than this
round: the prop page header link had `aria-label="{name} vs {opp} — the full matchup"` (hid the visible text), and the
Market ⓘ button had `aria-label="Market: what these numbers mean"` (dropped the ⓘ). Fix: no aria-label; the visible text
names both, plus an `sr-only` hint (`PropCard.tsx`, `PropMarketCard.tsx`; render tests updated).

### Open questions for Kobe

1. **QB week tables**: OK that the defense view's allowed column shows a *different* real number (Att faced / Pass yds) instead
   of repeating the "QB that game" number? (DECIDED named "Pass yds allowed" etc.; with real numbers those are the same thing.)
2. **Dense week tables**: headers drop the uppercase + letter spacing on 7+ column tables (to fit 393px). OK, or trim columns
   instead (DECIDED lists them)?
3. **Price log schedule** (decision 3): separate step after ship — when you want it, OK the run proposal in Part A.
4. **Privacy page Effective date**: Part A left it as is after adding `pare:leans-market-tip:v1` (Round 03 did the same). Bump?
5. **QB completions aDOT** (B-qb Q3): left out until Sleeper `rec_air_yd` is checked (it reads like air yards on catches).
6. **QB rush yds lean** (B-qb Q4): v1 still uses the fantasy tier; "QB rush yds allowed" as the 3rd check is a lean-math change
   → Round 05 research, not this build.
7. `allowWeeksFor` (Round 03 bundle helper) is unused since Part A — retire to `_to-delete/` later?

### What Kobe should check on iPhone + iPad (portrait + landscape)

Use a game with lines (this week's, or two weeks back on the Props board). For each: card on the game screen, then the page.
1. **RB** rush yds (lean or "No lean"): card = 4 lines + bars + line; page = ✓ / ⚠ (or ▲ / ▼ + tally), week table his view
   (7 columns, dense) + SF view "RB car · RB yds · Lead back".
2. **WR** receptions: card line 2 by role; page header "WR2 that game" in the defense view; rec yds his table (8 columns) fits.
3. **TE** rec yds: defense view "TE yds · TE YAC · Top TE that game"; his table 8 columns fits; "tied …" rank words read fine.
4. **A TD** (any position): "Data only" chip, "O/U 0.5", "Scored in X%" (no Book % today: unpriced), count bars vs 0.5, tally
   with "(▲ = toward scoring)", ▲ / ▼ follow last 6 vs season.
5. **A data-only QB prop** (pass yds or completions): "Data only", ▲ / ▼ + tally, GB rows read the real QB numbers (no
   "derived"); pass TDs page still says "(derived)" on red-zone targets allowed.
6. **Market card**: MARKET ⓘ reopens the explainer; ✕ closes it for good; ladder on line props, none on TD / INT.
7. **Back from a prop** → the game screen (or board) at the same scroll spot, "Show all lines" kept.
8. iPad: 2 columns on the prop page; the week tables don't wrap oddly.
