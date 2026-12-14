# Prompt 04 — Prop pages for every position (build, with sub-agents)

> Written by Claude (claude.ai) 2026-12-13 for Claude Code. Round 04 of `docs/plans/leans/LEANS_PLAN.md`.
> Runs on Kobe's PC. **Display only: the lean math does not change** (v1, 3 checks, all agree). Research / testing is a
> separate prompt (05) after this ships.

## Assumptions (decide-and-flag; stop and ask only if one is false)
- Round 03 (RB receptions engine, `lib/leans/propChecks.ts`, `PropChecksView`, `CheckRows`, `useKeepPlace`) is merged into
  `main` (merge `f885652`) and **live on pare.gg** since 2026-12-13 (verify passed, deployed by CC). Don't deploy anything.
- Branch `feat/all-position-props` from `main`. Local commits only: no push, no merge, no deploy.
- The plan for every prop is already decided. **Do not re-decide anything.** Where real data can't support a decided row,
  use the fallback written in its DECIDED block, else show "—" and list it in the report.

## Read first (source of truth, in this order)
1. `docs/plans/leans/PROP_PROPOSALS.md` — top sections ("Claude review", "Approved add-ons", "Gallery round: preview
   comments", "Gallery round: full-page comments") + **every `DECIDED` block** (one per prop). The DECIDED block wins over the
   draft text under it. If two DECIDED texts conflict, the later section wins; list it in the report.
2. **Visual spec:** `docs/plans/leans/mockups/2026-12-13-prop-gallery-all-positions.html` (round 2). Read the `.html` source:
   the CSS and the render functions (`gl`, `badge`, `tally`, `topRow`, `head`, `row`, `card`, `market`, `checks`, `why`,
   `charts`, `week`, `folds`). Match layout, order, badges, bars + line, tally, "O/U", Market card + explainer. Colors are
   stand-ins: use `app/globals.css` tokens + `docs/design-system.md` recipes, and today's Leans card styling. All numbers and
   the names Jalen Price / Tyler Hart / Cole Brennan are **samples** (only Corum receptions is real).
3. `docs/plans/leans/LEANS_PLAN.md` — Decisions log rows dated 2026-12-13.
4. Round 03 handoff `docs/plans/leans/reports/03-rb-rec-prop-page.md` + its code: `lib/leans/propChecks.ts`,
   `components/leans/PropChecksView.tsx`, `CheckRows.tsx`, `PropCard.tsx`, `PropScreen.tsx`, `PropHistory.tsx`,
   `lib/leans/placeMemory.ts`. Also `lib/leans/propLines.ts` (`PROP_TYPES`), `propLinesServer.ts`, `types.ts`
   (`PlayerGame`, `PropStat`), `tables.ts`, `propSignals.ts`, `matchupData.ts`, `lib/myteam/sleeper/statLines.ts` + `map.ts`,
   `lib/leans/research/rbSignals.ts`, `docs/data-catalog.md`, `DATA_SOURCES.md`.
5. `CLAUDE.md` (how Kobe works), `docs/design-system.md` §8, §9, §9.5.

## Hard rules
- TypeScript strict, no `any`, tokens only (no hex in `components/` or `app/`), radii 6 / 10 / 14 / 20, 44px tap targets,
  11px minimum text (legal footer stays 10px), width-based CSS (no device sniffing), no new dependencies.
- Lean math, `LEAN_CONFIG`, `PROP_V2_*`, the props-board ranking: untouched. The **tally is display only**.
- Every number shown must use data known before kickoff (games before the week, the pregame opener for game lines).
- Copy rules + `lib/__tests__/leansCopy.test.ts` banned words still apply. Never "leans over" on a tally.
- Pure logic in `lib/leans/` with unit tests; components only render.
- No browser screenshots or browser driving by any agent. `npm run verify` (Playwright + axe) runs once at the very end.
- Privacy: anything new in localStorage / sessionStorage → update `app/privacy/page.tsx` + CLAUDE.md privacy line in place.
- **Confirm-first items (stop and ask Kobe, don't do):** scheduling anything on the Mac mini / pm2, any new external data
  source or API, any new dependency, deleting or moving files.

## How the work is split (sub-agents)
- **Part A — one agent, first, alone.** Shared plumbing + the shared look + the config architecture. Nothing in Part B starts
  until Part A's checks are green and committed.
- **Part B — four agents in parallel** (use your Task / sub-agent tool), one per group. Each agent **only creates / edits
  files it owns** (listed below). If it needs a shared change, it writes the request in its section of the report instead of
  editing shared code.
- **Part C — one reviewer agent, last.** Integrates, fixes conflicts, runs everything, writes the report.
- Commit after each part (Part B: one commit per agent). Messages: `feat(leans): 04 A …`, `feat(leans): 04 B-rb …`, etc.

## Part A — plumbing, shared look, architecture
**A1. Prop types.** Read these ESPN types in `PROP_TYPES` (verified in the feed 2026-12-13, PIT @ JAX W14):
11 carries, 8 pass yds, 9 completions, 10 pass TDs, 15 INTs, 16 pass attempts, **32 "2+ TDs"**, **33 "3+ TDs"** (32 / 33 are
one-way like 31). Don't read 17 / 19 / 21 (longest plays), quarter / half markets, kicking, tackles, or milestones (194–207)
in this build. Filter type 11 to RBs. New `PropStat`s + labels + short words.
**A2. Player stats.** Copy QB passing stats per game from the Sleeper lines Pare already caches into `PlayerGame` (pass yds,
attempts, completions, pass TDs, INTs; sacks only if present). Verify the Sleeper key names on a real week first; report them.
**A3. Defense + team data.** Add what the DECIDED blocks need, built only from weeks before the prop's week:
TDs allowed by position (rush / rec), red-zone TD % allowed (team), QB rush / carries allowed (exists? reuse), and the
**derived** "vs passers" numbers (sum of receptions / rec yds / targets / red-zone targets allowed across positions → completions,
pass yds, attempts faced, red-zone throws faced), labeled "derived" in the UI. Role numbers for **all 32 defenses** so ranks are
right (same fix Round 03 did for RB weeks). Mind the bundle size: report the gzip delta.
**A4. Verify list** (answer each in the report with yes / no / how): TDs allowed by position · red-zone TD % allowed · end-zone
targets · inside-10 / inside-5 (goal-line) carries · is the one-way "yes" price stored for 31 / 32 / 33 · do 2024 / 2025 feed
histories contain types 8–16 and 32 / 33 (for later backtests) · WR1/2/3 label check (how often the "WR1" isn't the team's top
target-getter, like Round 02's RB check; non-blocking) · whether old type-12 history has QB rows.
**A5. Price log (script only).** `scripts/leans-price-log.ts`: snapshot every prop's **opening and current pregame** line +
prices (both sides where offered; one-way for 31 / 32 / 33) for a week into `.cache/leans-price-log/<season>/w<week>.jsonl`
(gitignored, like the other caches). Idempotent, stops reading `current` at kickoff. **Do not schedule it.** In the report,
propose how to run it weekly (e.g. inside the existing Tuesday lab, or a pregame job) for Kobe to OK.
**A6. Config architecture.** Turn `lib/leans/propChecks.ts` into a registry + one config file per group:
`lib/leans/propChecks/{core.ts, rb.ts, wr.ts, te.ts, qb.ts, index.ts}`. `core.ts` = shared types + helpers (rank words,
direction, tally, O/U text, season-average line, game-log bars data, Market card data). Each config declares per prop: the 4
preview lines, the checks (group, label, value fn, **kind**: claim / fact, **direction rule**: vs line / trend sign / rank half,
and an **idea key** for the tally), charts, week columns (his + defense), More stats, and its lean mode (`lean` | `data`).
Move the RB receptions config into `rb.ts` unchanged in behavior.
**A7. Shared look** (every prop page and card, from the gallery's round 2):
- **Corner badges** on each row box: green ✓ = agrees / grey ⚠ = watch (lean props); grey ▲ / ▼ = direction (data-only and
  no-lean props; TD: toward scoring / against; INT: toward an INT / against); facts = none. Screen-reader text on every badge.
  Remove the green outline and the "watch" word.
- **Game-log bars + line** replace the hit dots (card + page): one bar per game (last 6), value on top, week below, dashed line
  at the prop line. Green = hit on the lean's side; with no lean, green = went over. TD / INT: count bars vs 0.5.
- **Line text:** lean → arrow + line as today; no lean / data only → "O/U X"; TD / INT → "O/U 0.5".
- **Tally** (data-only + no-lean): "Data points: X ▲ · Y ▼ · not tested" where the pill would be (TD keeps "Data only · Book % ·
  Scored %" on line 1, tally on line 2). One vote per idea key; facts never count; neutral grey.
- **"Data only" chip** for: all anytime TD / 2+ TD, QB INTs (never a lean), RB rush attempts, all QB passing props.
- **Line 1 = "averages X, last 4 · Y season"** on every card (median → More stats on rec-yds props).
- **Market card** after the game-log bars: Book says % (from the main line's price; hide when unpriced) · His rate · Line move
  (opened → now) · alt-line ladder (his hit rate at the line ± one step, from his game log). Gold explainer strip with ✕ (one-time,
  versioned localStorage key, try/catch) and a "MARKET ⓘ" button that reopens it. TD props: also show "2+ TDs: Book X%" when
  type 32 is posted.
- League-average tick on the matchup bar charts.
**Checks A:** unit tests for every core helper (rank words, direction rules, tally incl. duplicate ideas + facts, O/U text, bars
data, Market numbers incl. unpriced lines, season-average line), the new parsers (types 8–16, 32, 33), the stats copy, a
no-look-ahead test for the new defense numbers, and RB receptions still rendering the same rows in the new look (render test).
`npm run check` + `npm run test:run` green. Commit.

## Part B — four agents in parallel (after A is committed)
Each agent builds **every prop in its group** from its DECIDED block, using only the Part A helpers. Each owns only:
its config file, its tests `lib/leans/__tests__/propChecks.<group>.test.ts`, and fixtures under
`lib/leans/__tests__/fixtures/<group>/`. Fixtures: real data from a recent completed week (fetch once, trim, commit), like
Round 03's Corum fixture.

| Agent | Props (DECIDED blocks) |
|---|---|
| **B-rb** | RB rush yds · RB rush attempts · RB rush + rec yds · RB rec yds (light copy of receptions) · RB anytime TD |
| **B-wr** | WR receptions · WR rec yds · WR anytime TD |
| **B-te** | TE receptions · TE rec yds · TE anytime TD |
| **B-qb** | QB rush yds (lean mode) · QB pass yds · attempts · completions · pass TDs · INTs · anytime TD (all data mode) |

For each prop the agent's tests must prove, on its real fixture: the 4 preview lines (text + badge kind), the checks grouped
HIM / MATCHUP / WHAT CHANGED with the decided rows, the tally (data / no-lean props), the charts' data, the week columns (his +
defense, incl. "top / lead back / role WR / top TE / QB that game" as decided), More stats, and the lean mode. Rows whose data
Part A couldn't provide: the DECIDED fallback, else "—" (and a line in the report).

## Part C — reviewer (after all four B commits)
- Merge-check the four configs + registry; resolve conflicts; apply any shared-change requests from B in core (with tests).
- Render tests: one card + one full page per group renders without errors; a lean prop shows ✓ / ⚠, a data prop shows ▲ / ▼ +
  tally, a TD prop shows "O/U 0.5" + Book % + count bars.
- Compare every prop to the gallery + DECIDED block. **Mockup differences table** (prop · what differs · why). No silent ones.
- `npm run check`, `npm run test:run`, clean `npm run build`, then `npm run verify` once (Playwright + axe). Fix until green.
- Docs: `docs/design-system.md` §9.5 (badges, bars + line, tally, Market card, Data only chip), `DATA_SOURCES.md` (new prop
  types + stats + derived numbers), `docs/data-catalog.md`, `CHANGELOG.md` [Unreleased], dev note
  `docs/devnotes/2026-12-13-all-position-props.md`, privacy page if needed, CLAUDE.md only where a line became false.
- Report → `docs/plans/leans/reports/04-all-positions.md`: files per part, the A4 verify answers, the bundle gzip delta,
  fixtures used, per-group results, the mockup differences table, the price-log run proposal, open questions for Kobe,
  and what Kobe should check on iPhone + iPad (one prop per group + a TD + a data-only QB prop + Back from a prop).
- `LEANS_PLAN.md` (append only): under "Round 04", replace `_pending_` after **CC report** with ≤ 12 lines, dated + signed "CC";
  update the Status board row.

## Done when
- All checks + `npm run verify` green; clean build; every prop in the table renders from real fixture data.
- `git diff --stat main` touches only Leans lib / components / app routes / tests / fixtures, `scripts/leans-price-log.ts`,
  `.gitignore` (cache folder), docs, CHANGELOG, privacy page.
- Final message to Kobe: short; one key snippet + micro-learning + small analogy; the iPhone / iPad checklist; the PowerShell
  box for when he OKs shipping (one command per line, no &&). Per CLAUDE.md, ship only after Kobe says okay.

## Stop and ask Kobe (don't guess)
- A DECIDED block can't be built at all with the data Pare has (not just one row), or two DECIDED blocks truly conflict.
- A check stays red after 3 honest fixes.
- Anything in "confirm-first items".
