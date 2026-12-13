# Prompt 03 — RB receptions prop page: preview + full redesign (build)

> Written by Claude (claude.ai) 2026-12-13 for Claude Code. Round 03 of `docs/plans/leans/LEANS_PLAN.md`.
> Runs on Kobe's PC. Display only: **the lean math does not change** (v1, 3 checks, all agree).

## Assumptions (decide-and-flag; stop and ask only if one is false)
- The repo is on `research/rb-signals` with Round 02 committed. The Leans docs from 2026-12-13 are in the working
  tree but not committed: `LEANS_PLAN.md`, `prompts/02-*.md`, `prompts/03-*.md`, `mockups/*.html`, and the Round 02
  review. **Step 0 commits them.**
- Scope = **RB receptions** (`rec:RB`) gets the new layout. Every other market keeps today's layout, except one change
  that applies to all prop cards (below). The WR / TE / QB and other RB markets come later, through the same config.
- No lean change, no new dependencies, no new colors.

## Read first
1. `docs/plans/leans/LEANS_PLAN.md`: the **Decisions log, 2026-12-13 rows** = the source of truth. If anything
   here conflicts with them, the log wins. Stop and say so.
2. **The visual spec:** `docs/plans/leans/mockups/2026-12-13-rb-rec-r4-SPEC.html`. Open the `.html` source (the
   `<style>` blocks + the render functions in the script), not just the browser view. **Match layout, section
   order, grouping, spacing, row heights and copy.** The mockup colors are stand-ins: map them to `app/globals.css`
   tokens and `docs/design-system.md` recipes. The shipped look must match **today's** Leans cards (same card
   frame, borders, depth). The numbers are Corum W14 samples. The SF week-view numbers in the mockup are
   placeholders. Rounds 1–3 + the arranger in the same folder are history; don't build from them.
3. `docs/plans/leans/reports/02-rb-signals.md`: which signals exist, their definitions, and the C1 / C2 research code.
4. Code you'll change or reuse (import, don't fork): `components/leans/PropCard.tsx` (`PropBody`, `PropCard`),
   `PropDetailView.tsx`, `PropScreen.tsx`, `PropHistory.tsx`, `MatchupData.tsx`, `ui.tsx` (`WhyList`,
   `SignalList`, `LABEL9`, `WHY_BOX`), `HitDots.tsx`, `TierBars.tsx`, `LeansShell.tsx`, `LeansScreen.tsx`,
   `components/ui/BottomSheet*`, `lib/leans/matchupData.ts`, `propSignals.ts` (`matchupFacts`),
   `research/rbSignals.ts` (C1 `defVsBackfield`, C2 `backfieldShare`), `tables.ts`, `history.ts`, `format.ts`
   (`rankLabel`), `evaluate.ts` (`propWhy`), `lib/leans/url.ts` (`titleBarBack`).
5. `CLAUDE.md` (how Kobe works), `docs/design-system.md` §8, §9, §9.5.

## Hard rules
- TypeScript strict, no `any`, tokens only (no hex in `components/` or `app/`), radii 6 / 10 / 14 / 20, 44px tap
  targets, 11px minimum text (the legal footer stays 10px as today), width-based CSS for layouts (no device sniffing).
- Lean math, `LEAN_CONFIG`, `PROP_V2_*` and the props board ranking are untouched. The "Why" checks still show
  exactly what v1 uses (including the fantasy tier, tagged as below).
- Copy rules + the banned-words test still apply (`lib/__tests__/leansCopy.test.ts`). The new word "watch" is fine.
- Every input to a displayed number must be known before kickoff (same tables + games-before-the-week rule).
- Pure logic in `lib/leans/`, with unit tests. Components only render.
- **No browser screenshots or browser driving.** Cheap checks only. Kobe checks the UI on his iPhone and iPad.
- Branch `feat/rb-rec-prop-page`, from `research/rb-signals` after Step 0. Local commits only: no push, no merge, no deploy.

## Step 0 — housekeeping
- Commit the uncommitted `docs/plans/leans/**` files on `research/rb-signals`
  ("docs(leans): 2026-12-13 decisions, prompts 02–03, RB rec mockups"). Then create `feat/rb-rec-prop-page`.
- If anything outside `docs/plans/leans/` is uncommitted, stop and tell Kobe.

## Phase 1 — data + view model (pure, `lib/leans/`)
Build `lib/leans/propChecks.ts`: per **market** (position × stat) config → the checks view model. Only `rec:RB` gets
a config now. Export a lookup that returns null for every other market (= today's layout).

`rec:RB` rows, in groups:

| Group | Row (label) | Value | Kind |
|---|---|---|---|
| HIM | Receptions, last 4 avg | his last-4 mean | claim: low → under |
| HIM | Median this season | `matchupFacts.median` | claim: vs line |
| HIM | Targets / game, season → last 4 | from `games[].tgt` | **fact** |
| MATCHUP | {OPP} RB catches allowed, season | `matchupFacts.allow` (perGame + rank) | claim |
| MATCHUP | {OPP} RB catches allowed, last 6 | C1 `defVsBackfield` value + rank | claim |
| MATCHUP | {OPP} catch rate allowed to RBs | `matchupFacts.eff` | claim |
| MATCHUP | {TEAM} implied points (avg X) | `matchupFacts.implied` from the **pregame** line (Phase 4) | claim |
| WHAT CHANGED | Share of {TEAM} targets, season → last 3 | `matchupFacts.share` | claim |
| WHAT CHANGED | Snaps, season → last 3 | `matchupFacts.snaps` | claim |
| WHAT CHANGED | Share of {TEAM} RB targets, season → last 3 | C2 `backfieldShare` | **fact** |

- **Each claim row's direction** = the sign of its existing signal `x` (`propSignals.computeSignals` / the C1 code).
  Same sign as the lean = `agrees`; opposite = `watch`; 0 / null = `fact`. Facts never get a side.
- **No lean** (`none` / `not-enough` / no lean yet) → every row is `fact`: no outlines, no "watch". Nothing to agree with.
- **Rank words:** a helper `rankWords(rank, n, convention)`. Defense ranks (#1 = allows the least): top half
  → "Nth-fewest", bottom half → "Nth-most" (e.g. #31 of 32 → "2nd-most", #11 → "11th-fewest"). Team pass rate
  (#1 = most pass-heavy) → its own wording. Ties/edge cases tested.
- **Preview lines** (3) for `rec:RB`: him = "{First} averages **X** rec, last 4"; matchup = "{OPP} allows **X** RB rec /
  game, {rank words} · **Y** last 6"; what changed = "Snaps **A% → B%**, last 3". The matchup line is always `fact`
  (it mixes season + last 6). The other two follow the row rule above.
- **Checks-split callout:** counts of agrees vs watch ("Checks split: 3 agree, 5 to watch") + one plain sentence built
  from the biggest watch row. Shown only when there is a lean and watch ≥ 1.
- **SF vs each receiver chart data:** today's `roles` rows, but the RB bar = **all RBs** (C1, last 6), labeled
  "RBs (all)", marked as his group. WR / TE bars unchanged (one player per role).
- **Week by week, SF view:** the role column becomes **"top RB that game"**: per SF game, the RB with the most catches
  vs SF (from the role log / allowance-by-week data; if the data can't name the top back reliably, say so in the
  report and fall back to the highest of the RB cells you have). Dot vs tonight's line, same hit rule as today.
- Unit tests: rank words, direction / agrees / watch / fact (incl. no-lean → all fact), preview lines, split counts,
  top-RB pick, and a **Corum W14 fixture**: expect the mockup's grouping and the 3 agree / 5 watch / 2 fact split
  (or explain any difference from real data).

**Check:** new tests pass; `npm run check` + `npm run test:run` green; grep: no threshold literals outside config.

## Phase 2 — prop full (`/leans/prop/[propId]`) for `rec:RB`
Order = the spec: header · lean pill + record · hit dots · **Why** (3 checks, dark rows; the fantasy-tier check gets
a small tag "failed Round 02") · **RB receptions checks** card (sub-headers HIM / MATCHUP / WHAT CHANGED, a short
legend line, rows as today's dark `WHY_BOX` rows, 44px tall) · split callout (normal card) · SF vs all RBs
(season vs last 6, filled bars) · SF vs each receiver (filled bar chart) · week by week (`PropHistory`, today's
dots + team colors + Blake / SF toggle; SF side per Phase 1) · folds: Fantasy matchup tier (note "failed Round
02") · More stats (receptions: pass rate, catch rate · drops only) · player vs defense · team compare · How Pare
makes a lean · footer.
- Row states: `agrees` = solid **`--green`** outline (the hit-dot green, not the props-board over green), the only
  outline on the card. `watch` = plain dark box + a small "watch" word (11px, `--subtext`) at the right. `fact` = plain.
- **Tap a row → `BottomSheet`** with a plain-English meaning (copy from the spec's `INFO` texts, generalized with
  names / teams). No (i) buttons. **One-time hint** above the checks ("Tap any row to see what it means", ✕ to
  dismiss): localStorage, versioned key, every read / write in try/catch, renders fine without storage.
- **iPad / wide: 2 columns** (left: header → split callout; right: charts → footer) via a width-based grid (≥ ~720px
  content width). Phones stay one column. The pushed-screen column limit may widen for this screen only.
- Other markets: unchanged (config lookup null → today's `PropDetailView`).

**Check:** render tests: Corum fixture shows the 3 sub-headers, ≥ 1 green row, ≥ 1 "watch", the receiver chart,
and the footer; a no-lean fixture shows 0 outlines and 0 "watch"; another market's fixture renders today's
layout. check + tests green.

## Phase 3 — prop preview (game screen card), all markets + `rec:RB`
- **All prop cards:** remove `TierBars` (the fantasy "Avoid #N" row) from the card, the decision for every market.
  Keep it on prop full (folded, `rec:RB`) and in today's layout for other markets' detail pages.
- **`rec:RB` card:** today's card format (header, lean pill + record, hit dots), then the **3 preview lines in
  today's dark `WhyList` boxes**, with the same outline / "watch" rules. The generic "{OPP} allows X pass yds / game"
  row is gone for `rec:RB`.
- Other markets: their `WhyList` rows as today, minus the tier bars.

**Check:** render tests (rec:RB card = 3 lines, no tier bars; a rush-yds card = no tier bars, old rows);
check + tests green.

## Phase 4 — two small fixes
- **(a) Back keeps your place.** Today Back from a game / prop restores the view + filter (URL) but not the scroll:
  the list scrolls inside `<main>` (`LeansShell`), not the window, and the data reloads. Save `<main>`'s scrollTop
  and the strongest-props carousel's scrollLeft per list URL in sessionStorage when leaving (try/catch). Restore
  them once the list's data has rendered. Same for the game screen (`/leans/[gameId]`) when coming back from a prop.
  Don't restore on a fresh visit or a view switch.
- **(b) Implied points must be pregame.** On 2026-12-13 the live prop page showed LAR implied 20.5 during the game.
  The W14 opening line (LAR −1.5, total 49.5) gives 25.5. Verify the cause first (`matchup.odds` switching to in-game
  odds?), then make the prop page use the pregame / opening line for `implied` (and anything else derived from odds
  on the prop page). Write the cause in the report. If it isn't a bug, explain and change nothing.

**Check:** unit tests for the save / restore keys + the "fresh visit doesn't restore" rule; a test that `implied`
uses the pregame line on a live-game fixture; check + tests green.

## Phase 5 — docs + finish
- `docs/design-system.md` §9.5: the Leans prop recipe (dark rows; agrees = `--green` outline; watch = word; fact
  = plain; rank words rule; 2-column wide layout).
- `CHANGELOG.md` [Unreleased] bullet; dev note `docs/devnotes/2026-12-13-rb-rec-prop-page.md`; handoff
  `docs/plans/leans/reports/03-rb-rec-prop-page.md` (files per phase, the Corum fixture result, any mockup
  differences + why, what Kobe should check on iPhone + iPad).
- `docs/plans/leans/LEANS_PLAN.md` (append only): under "Round 03", replace `_pending_` after **CC report** with
  ≤ 10 lines, dated + signed "CC"; update the Status board rows for Round 03, the back-scroll fix and the odds check.
- CLAUDE.md: only if a line became false (edit in place; no history).

## Done when
- `npm run check` + `npm run test:run` green; `npm run build` clean (stop dev first if it holds the port).
- `git diff --stat research/rb-signals` touches only Leans components / lib / tests, `components/ui` if needed,
  docs, CHANGELOG.
- **Mockup differences table** in the handoff: every visible way the build differs from the spec + why
  (or "none").
- Final message to Kobe: short. One key snippet + micro-learning + small analogy. What to check on his iPhone + iPad:
  the Corum page, a no-lean RB rec prop, a rush-yds prop (old layout, no tier bars), and Back from a prop.
  PowerShell box for when he OKs shipping (one command per line, no &&). Per CLAUDE.md, Claude ships after
  Kobe says okay; don't ship before.

## Stop and ask Kobe (don't guess)
- A decision-log row and the spec disagree, or real data can't fill a row the spec shows.
- A check stays red after 3 honest fixes.
- The odds "bug" turns out to need an API / data-source change.
