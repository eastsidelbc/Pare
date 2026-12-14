# 2026-12-14: Leans round 04, prop pages for every position

Branch `feat/all-position-props` (local commits, not pushed / merged / deployed). Prompt:
`docs/plans/leans/prompts/04-all-positions.md`. Spec: `docs/plans/leans/PROP_PROPOSALS.md` (DECIDED blocks) + the gallery
`docs/plans/leans/mockups/2026-12-13-prop-gallery-all-positions.html` (round 2). Full report (files per part, A4 answers,
fixtures, per-group results, mockup differences, open questions, what to check):
`docs/plans/leans/reports/04-all-positions.md`. Decisions: `docs/plans/leans/LEANS_PLAN.md`, 2026-12-13 + 2026-12-14 rows.

## Why
Round 03 gave RB receptions its own checks page; every other prop still showed the generic page (tier bars, one "allows
pass yds" row). Kobe decided every position gets the same treatment (RB first, then WR / TE / QB), with one shared look:
corner badges, last-6 bars with the line, a "Data points" tally where there's no lean, and a Market card. Display only:
the lean is still v1 (3 checks, all agree); the tally is a count, never a lean.

## What changed (key files)
- **Part A (plumbing + look):** ESPN prop types 8–16 + 32 / 33 (`lib/leans/propLines.ts`), QB passing stats from Sleeper
  (`players.ts`), every defense's weekly allowance by position incl. TDs + passing allowed to QBs (`tables.ts`, `bundle.ts`,
  +22 KB gzip per bundle), red-zone TDs from box scores (`lib/espnBoxscore.ts`), the price-log script
  (`scripts/leans-price-log.ts`, not scheduled), the config registry `lib/leans/propChecks/{core,mode,rb,wr,te,qb,index}.ts`
  and the shared look (`CheckRows`, `GameLogBars`, `PropMarketCard`, `ChecksCharts`, `ChecksWeeks`, `PropCard`,
  `PropChecksView`, `PropScreen`, `GameScreen`), `app/privacy/page.tsx` (`pare:leans-market-tip:v1`).
- **Part B (4 groups):** `lib/leans/propChecks/{rb,wr,te,qb}.ts` — 19 markets from their DECIDED blocks, each tested on a
  real W14 fixture (`lib/leans/__tests__/fixtures/{rb,wr,te,qb}/`).
- **Part C (this note's day):**
  - Kobe 2026-12-14: QB pass yds / attempts / completions (+ completion %, yds per attempt) "allowed" read the REAL QB
    numbers (`QB_ALLOWED`), season and last 6 from the same source, no "derived" label. DERIVED stays (labeled) only for
    red-zone throws faced. QB week tables: the allowed column now shows a different real number than the "QB that game"
    column (pass yds → Att faced, attempts → Pass yds, completions → Att faced) so the two don't repeat.
  - One TD direction rule for every anytime TD: his last 6 vs his season (core `countLine`). WR changed from rate-vs-50%.
  - Core: `DefFact.tied` → "tied fewest" (`defText`, `defRank`, rank words in every config); `WeeksSpec.def.extra` (more
    allowed columns: RB rush yds "RB car · RB yds", TE rec yds "TE yds · TE YAC"); `whoLabel` can read the facts ("WR2 that
    game"); B-qb's box-score helpers (`logFact`, `logLeague`, `logWeek`, `tripsOf`) and game-script rows (`scriptRow`,
    `scriptLine`) and B-wr's signed-number helpers (`minus`, `signed1`, `signedPct`) moved into `core.ts`.
  - `components/leans/ChecksWeeks.tsx`: extra defense columns; tables with 7+ columns go dense (11px, 6px padding,
    sentence-case headers, columns weighted by their longest text) so 6–8 column tables fit 393px.
  - Part A placeholder tests now test a market no group builds (QB receptions).

## How it was verified
- Unit + render tests: `propChecks.core.test.ts` (ties, box-score helpers, extra columns + whoLabel, script rows, signed
  numbers), `propChecks.{rb,wr,te,qb}.test.ts` (real fixtures; QB real numbers; WR TD rule), new
  `propChecks.allGroups.test.ts` (all 19 markets: card + page render on real data; per group a lean prop shows ✓ / ⚠, a data
  / no-lean prop shows ▲ / ▼ + tally, anytime TD shows "O/U 0.5" + count bars + Book % on a priced stand-in line; dense
  table weights).
- `npm run check` ✓ · `npm run test:run` ✓ (102 files, 1,029 tests before the e2e was added).
- `npm run verify` ✓ (clean production build into `.next-verify` + Playwright iPhone 393 / iPad 834 + axe): typecheck,
  lint, unit (102 files, 1,031 tests), build, browser (125 passed, 47 skipped). Summary block in the report's Part C.
  The new e2e caught 2 axe name/label misses on the prop page (header link, Market ⓘ button): fixed with visible text +
  an `sr-only` hint instead of an aria-label. New e2e (`e2e/leans.spec.ts`): a live game's prop cards + one prop page per market — no
  sideways scroll, no week-table header or cell spilling out of its column (his + defense view), axe clean.
- No browser driving / screenshots: Kobe checks iPhone + iPad (checklist in the report).

## Open risks
- **Anytime-TD props left the board** (Data only): the props board, carousel and game screen no longer show a v1 TD lean.
  Board content changed, not its ranking or the lean math.
- **Red-zone TD % allowed fills in over ~24h**: box scores cached before Round 04 lack the TD count; those games are left out
  (never 0) and the row reads "—" until enough refresh (cache key not bumped on purpose).
- **2026 feed is unpriced** (0 of ~133k items): Book % and the 2+ TDs line stay hidden; line move shows the target only.
- Bundle +22 KB gzip per Leans data request (all 32 defenses' weeks for ranks).
- Role labels (WR1–3 / TE1) are season-to-date: a game's "WR1" isn't its top WR ~1 time in 3, so role rows stay facts.
- The dense week tables were sized from character counts, not measured on a device; the e2e checks a live game's pages,
  but a long value on another game could still be tight. Kobe's iPhone check covers it.
- The price log isn't scheduled: running it weekly is a separate step after ship (Kobe's OK, Mac mini).
