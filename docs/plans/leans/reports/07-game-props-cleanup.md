# Round 07 report — game-screen props cleanup + bug fixes

Prompt: `docs/plans/leans/prompts/07-game-props-cleanup.md`. Branch `feat/game-props-cleanup` (from `origin/main` 8980202),
local commits only (Part A `ead94eb`, Part B = the `feat(leans): 07 B …` commit). Display only: the lean math is unchanged
(`propLean.ts`, `LEAN_CONFIG`, `PROP_V2_*`, `board.ts` not in the diff). Example game everywhere: SF @ LAC, Week 15
(`lib/leans/__tests__/fixtures/game/sf-lac-w15.json`).

## What this means (plain English)

- The game screen now reads top to bottom: **Pare Leans** (the only tested picks), **Likely to score** (players who score
  most weeks — not tested), then **every prop by position** in tabs: QB · RB · WR · TE · TD. No more "Show all 65 lines".
- Each prop is a short row: who, the line, a chip, and one line of history ("Under in 8 of 10") with his last 6 games as
  dots. Tap it and it opens in place with the bars, the 4 checks, the nearby lines and a button to the full page.
- Rows that disagree with themselves say **⚠ Mixed** instead of guessing a direction.
- Prop checks now use **today's** spread and total, not the opening one. SF @ LAC moved from LAC −2.5 to SF −10.5, so the
  old cards had the game script backwards.
- Back from a full prop page puts you on the same tab, with the same rows open, at the same spot.

## Part A — engine fixes (`ead94eb`)

| Item | What changed | Files |
| --- | --- | --- |
| A1 stale spread | Everything shown reads the pregame line (`current` before kickoff, the last pregame `current` after, else opener, else scoreboard). `openingOdds()` kept for research callers. Verified on the live feed 2026-12-18 03:11Z (3rd quarter): the market kept the pregame close (LAC +9.5, ML −552 / +416), not live odds. | `propChecks/core.ts`, `GameScreen`, `PropScreen` |
| A2 typical game | "{First}'s typical game: **median** · **last-4 avg** avg, last 4"; arrow = median vs line; last-4 avg across the line → ⚠ mixed. Fewer than 4 games → the median alone (the old code hid the row). Same rule on the full page's HIM pair. | `propChecks/rules.ts` (`typicalGameWay`), `core.ts` |
| A3 record line | "{Over/Under} in n of N this season · last 4: o over, u under", "Split 6–6", TD "Scored in / No TD in …". | `propPreview.ts` (`recordLine`) |
| A4 TD "Scored in" | Arrow = season rate vs 50%; last 6 across 50% → ⚠. Also applied to the full page's "Games with a TD" rows. TD page: no ▲ / ▼ tally, season % instead. | `rules.ts` (`tdScoringWay`), `core.ts` |
| A5 two windows | Non-role "allows … season · … last 6" rows: agree → that arrow, disagree → ⚠. Role rows stay facts. RB rec / rec yds `allowS` preview rows were facts → now claims. | `rules.ts` (`twoWindowWay`), position configs |
| A6 mixed state | New `mixed` row state (grey ⚠, "These two numbers disagree"); never counted. | `CheckRows.tsx`, `core.ts` |
| A7 counts tally | "▲ 5 point over · 1 point under ▼ · 6 checks · not tested". | `PropCard.tsx` (`TallySplit`), `core.ts` |
| A8 preview helper | `previewOf(e, checks)` → record · last-6 dots · mixed. Part B adds `short` (the row's "Under in 8 of 10"). | `propPreview.ts` |
| A9 other lines | Line ± ladder step, each from the side that happened more. Hidden for TD / INT and ≤ 1 line. | `propPreview.ts` (`otherLines`) |
| A10 small bugs | TD never "O/U 0.5" (season % only), QB TD "Rushing TDs only" note, one % per idea, markets with no config get the basic checks (never the old "#18" card), negative air-yards share → "—". | `core.ts`, `basic.ts`, `PropCard.tsx` |

## Part B — the game screen

| Item | What changed | Files |
| --- | --- | --- |
| B1 grouping | `groupGameProps()` → leans · likely · tabs (+ TD long shots) · default tab. Rules as constants (`LIKELY_TO_SCORE`, `LONG_SHOT`, `MARKET_ORDER`); role order = season targets + carries (+ pass attempts for QBs). Out / IR dropped first. | `lib/leans/gameProps.ts` (new), `__tests__/gameProps07.groups.test.ts` (new) |
| B2 screen order | Pare Leans → Likely to score · not tested → Props with sticky tabs (under the title bar, `--header-h`). Section headers never wrap: title whole, note truncates with "…" (shared `LeansLabel`). Tapping a tab while scrolled past it puts the new list right under the tabs. Empty states: no leans → section hidden; nobody likely → hidden; no props → today's loading / error / "No prop lines yet" card; every prop a lean → PROPS hidden. | `GameView.tsx`, `ui.tsx` |
| B3 closed row | One `PropRow`: circle · name · team line · line (`O/U 5.5`, TD `85%`, lean `▼1.5` red) · chip · chevron; preview line = short record in its side's color · 6 dots · ⚠ Mixed. No check counts. Whole row = the button (≥ 56px, `aria-expanded`), several open at once. | `components/leans/PropRow.tsx` (new) |
| B4 opened card | QB-TD note · record line · bars (green over / red under) · 4 check rows · Other lines (today's gold-edged + "now") · "Full prop page ›" (44px). Bars: the line's label now sits in its own lane right of the bars, so it never covers one (all uses, full page too). | `PropRow.tsx`, `GameLogBars.tsx` |
| B5 Back restores | Tab, open rows and the long-shots toggle kept for the session (`useViewState`, memory only); `showAll` dropped. | `GameScreen.tsx` |

Tests: `gameProps07.groups.test.ts` (13), `gameProps07.render.test.ts` (9, the whole screen on SF @ LAC),
`gameProps07.engine.test.ts` (+1 short record), old GameView / preview-card render tests moved to the new rows,
`e2e/leans.spec.ts` (game screen: open a row, axe on the prop sections, Full prop page → Back keeps the row open, walk every
tab, one prop page per market).

## Before → after (SF @ LAC)

| Example | Before | After |
| --- | --- | --- |
| Spread on prop checks | "SF +2.5 · may chase", implied SF 22.5 / LAC 25.0 | "SF −10.5, expected 30.5 pts", LAC 20.0; Hampton's script row flips ▲ → ▼ |
| Ladd rec 5.5 | "Ladd averages 4.8 rec, last 4 · 3.6 season", blank arrow (2–2) | "Ladd’s typical game: 4 · 4.8 avg, last 4" ▼; row "Under in 8 of 10" |
| Keenan rec yds 30.5 | averages row, arrow from last-4 hits | typical game 38 ▲ |
| Quentin Johnston rec yds 32.5 | arrow from last-4 hits | median 30 ▼ vs last-4 avg 47 → ⚠ Mixed |
| Record line | "Over in 2 of last 4 · 2 of 10 this season" | "Under in 8 of 10 this season · last 4: 2 over, 2 under" (red) |
| Herbert anytime TD (season 3 of 12, last 6: 3 of 6) | ▲ (his last 6 beat his season) | ▼ (season 25%, under 50%) |
| Njoku anytime TD | tally 4▲ 1▼ | no tally; season % only; a long shot behind "Show 7 long shots" |
| Full-page tally | "Data points 83%" | "▲ 5 point over · 1 point under ▼ · 6 checks · not tested" |
| Game screen | 2 lean cards + "Show all N lines" | Pare Leans 2 · Likely to score 2 (McCaffrey 85%, Kittle 62%) · tabs QB 12 · RB 13 · WR 14 · TE 8 · TD 22 |

**Counts differ from the prompt** (RB 10 · TE 4 · TD 23 there): the fixture holds the book's **openers**, which include
depth players the book had pulled by Dec 16–17 (Keaton Mitchell ×3 lines, Charlie Kolar, David Njoku, …). The leans, the
likely set and the 15 main TD rows match the prompt exactly; the rules are the same either way.

## Labels renamed / new

- Game screen: "Show all N lines" / "Show leans only" / "No prop leans in this game — the data splits on every posted line." →
  removed. New: "Pare Leans" (note "Tested · an edge, can still miss"), "Likely to score · not tested" ("60%+ · 4 of last 6"),
  "Props" ("by position · both teams"), tab chips "QB 12" …, "Show N long shots" / "Hide long shots", "⚠ Mixed",
  "Other lines · his games this season", "Lower line = over hits more · higher line = under hits more. Both usually pay less.",
  "Full prop page".
- Row chips: "OVER" / "UNDER" (lean), "Data only", "No lean", "Likely to score", **"Few games"** (rows only; the full page
  keeps "Not enough games yet").
- **"not a sure thing" → "can still miss"**: the prompt's Pare Leans note fails `leansCopy.test.ts` ("sure thing" is a
  banned phrase, even negated).
- Part A: averages row → "typical game"; "Scored in X%" chip → the line ("Scored 85%"); air-yards share →
  "Share of {team} air yards" ("—" when negative); "Data points" tally → counts.
- Unclear labels still on screen (not touched): "Book X%" (book's implied chance — no explainer on the card), INT rows read
  "O/U 0.5" (prompt only fixed TD), "WR1s / WR2s" role words on matchup rows.

## Calls made / couldn't do

- **Not color alone:** under / no-TD dots are rings, over / scored dots filled (the mockup had all filled); every dot row
  has screen-reader text.
- **B5 storage:** `useKeepPlace` was retired 2026-12-15 (`_to-delete/2026-12-15-leans-keep-place/`). The game screen keeps
  its view state with `useViewState` (memory only, gone on reload) — no sessionStorage, so `/privacy` and the CLAUDE.md
  privacy line are unchanged (they already say "kept only in the open page's memory").
- **e2e axe scope:** the new game-screen axe check covers the prop sections + tabs only. A full-page scan flags a
  **pre-existing** contrast miss in the hero (`MatchupHero` wordmark, Seattle's team color, "Seattle Seahawks, record 8–5"),
  shared with Compare and not touched here. Flagged for Kobe, not fixed.
- **Dead code left in place (ask before `_to-delete/`):** `PropCard`'s default export (the old game-screen card; `PropBody`
  / `TallySplit` are still used by the full page) and `PropDetailView` (unreachable since A10).
- Screenshots: `docs/plans/leans/after/07/` (393 wide; `08-headers-320.png` at 320) — live data from the local prod
  build, taken 2026-12-17 evening after kickoff. The live tabs match the fixture: QB 12 · RB 13 · WR 14 · TE 8 · TD 22.
- **320px:** section headers hold one line (notes truncate, "60%+ …"), but player names truncate hard next to the
  chip ("Omarion Ha…", "Christian …" beside "Likely to score"). Fine at 393. If it bothers Kobe: shorten the Likely chip
  (the header already says it) or drop the chip on that section.
- Seen, not touched: after kickoff the **Game lines** card reads "No spread posted yet" while Market shows the close
  (−2.5 → +9.5). The card reads the scoreboard's odds; CLAUDE.md says the line is kept for any game state, so this may
  be a bug (local prod build, cause not checked — not part of this round).

## Checks

- `npm run check` ✓ · `npm run test:run` ✓ (1,211) · `npm run verify` ✓ full tier (typecheck · lint + tokens · 1,211 unit · build · Playwright 389 passed, 51 skipped).
- Guard: no hex in `components/` / `app/`; `git diff 8980202 --stat` lists none of `lib/leans/{config,propLean,board,propSignals}.ts`.
