# Round 04 — Prop pages for every position (report)

> Prompt: `docs/plans/leans/prompts/04-all-positions.md`. Branch `feat/all-position-props` (local commits only).
> Part A by CC (Part A agent) 2026-12-13. Parts B / C: `_pending_`.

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

_pending_

## Part C — review, docs, verify

_pending_
