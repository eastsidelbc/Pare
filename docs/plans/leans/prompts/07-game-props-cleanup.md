# Prompt 07 — Game-screen props cleanup + bug fixes (build)

> Written by Claude (claude.ai) 2026-12-17 for Claude Code. Round 07 of `docs/plans/leans/LEANS_PLAN.md`.
> Runs on Kobe's PC. **Display only: the lean math does not change** (v1 `propLean.ts`, 3 checks, all agree;
> `LEAN_CONFIG`, `PROP_V2_*`, `board.ts` ranking untouched). Lean-rule ideas wait for Round 06 research.
> Kobe OK'd every item below on 2026-12-17 (mockup canvas "Pare game props audit · SF @ LAC", Round 09, plus chat).
> Plan with the why: claude.ai project doc `claude/plan-props-row-arrows-2026-12-17.md`.

## Assumptions (decide-and-flag; stop and ask only if one is false)
- `main` = what is live on pare.gg (Round 04 prop pages shipped). Branch `feat/game-props-cleanup` from `main`.
- Local commits only: no push, no merge, no deploy.
- One agent, no sub-agents (Parts A and B share `lib/leans/propChecks/*` and `PropCard.tsx`).
- Example game for every check: **SF @ LAC, Week 15, `2026-w15-SF-LAC`** (kickoff Thu Dec 17, 2026). Fixture it if
  there's no live data when you run. All numbers below are from that game, Dec 16–17.

## Read first
1. `docs/plans/leans/LEANS_PLAN.md` — How we work, Decisions log, Round 02 / 04 entries.
2. Code: `components/leans/{GameScreen,GameView,PropCard,CheckRows,GameLogBars,LeanPill,PropScreen,PropChecksView,
   MarketCard,useKeepPlace}.tsx|ts`, `lib/leans/{autoProps,board,propLean,propLines,placeMemory,evaluate}.ts`,
   `lib/leans/propChecks/{core,index,mode,qb,rb,wr,te}.ts`, `lib/leans/propSignals.ts` (read only).
3. `docs/design-system.md` §8, §9, §9.5; `CLAUDE.md`.

## Hard rules
- TypeScript strict, no `any`, tokens only (no hex in `components/` or `app/`), radii 6 / 10 / 14 / 20, 44px tap
  targets, 11px minimum text (legal footer stays 10px), width-based CSS, no new dependencies.
- Pure logic in `lib/leans/` with unit tests; components only render.
- Every number uses data known before kickoff.
- Copy rules + `lib/__tests__/leansCopy.test.ts` banned words still apply. Never "leans over" outside a tested lean.
- Not color alone: every green / red also has ▲ / ▼, a word, or a shape.
- sessionStorage: `useKeepPlace` gains fields (Part B5). It's the same per-URL scroll entry; if the privacy page lists
  that entry's contents, update `app/privacy/page.tsx` + the CLAUDE.md privacy line in place.
- No browser driving / screenshots until the final `npm run verify`.
- **Confirm-first (stop and ask Kobe):** anything on the Mac mini / pm2, new data sources or APIs, new dependencies,
  deleting or moving files.

---

## Part A — engine fixes (`lib/leans/`, with tests). Commit: `fix(leans): 07 A …`

**A1. Stale spread on prop checks.** `propChecks/core.ts` `pregameOdds()` deliberately returns the book's **opening**
spread + total (the line Round 02 / v2 research measured on). On screen that's wrong once the line moves. SF @ LAC opened
LAC −2.5 / 47.5 and is SF −10.5 / 50.5 now, so 16 of 65 cards say "SF +2.5 · may chase" / "LAC −2.5 leads → runs late"
and implied SF 22.5 / LAC 25.0 (today: SF 30.5 / LAC 20.0). The game-script rows point the wrong way.
- Fix: everything **shown** (game-script rows, implied points, the "What changed" / "Game" rows, row arrows and the
  full-page tally) reads today's **pregame** line: `current` before kickoff, the last pregame `current` after kickoff
  (never live), else the opener, else the scoreboard. Keep an `openingOdds()` (or a flag) for any research or backtest
  caller that needs the opener, and grep that no lean / backtest path changes.
- Test: SF @ LAC fixture → "SF −10.5", implied 30.5 / 20.0, script rows flipped.

**A2. "Averages" row arrow = his typical game vs the line.** Today the row's text shows averages ("Ladd averages 4.8 rec,
last 4 · 3.6 season") but its arrow comes from `l4Hits` (games over the line in the last 4, minus 2). A 2–2 split gives a
blank arrow on half the board (17 of 34 line props in SF @ LAC).
- New text (every market whose preview line 1 uses `avgLine`): `"{First}'s typical game: **{median}** {unit} ·
  **{last-4 avg}** avg, last 4"`. Median = his season median of this stat (compute in core from `valuesOf(f)` so it
  works for QB passing, carries and TDs too, not only v2 line stats).
- Arrow: median > line ▲, median < line ▼, equal → no arrow. If the last-4 average sits on the **other** side of the
  line from the median → the new grey **⚠ mixed** state (A6).
- Same rule for the full page's HIM "last 4 avg" / "Median this season" rows (one idea: keep both rows, one vote).
- Tests (SF @ LAC): Ladd rec 5.5 → median 4 ▼; Keenan rec yds 30.5 → median 38 ▲; Quentin Johnston rec yds 32.5 →
  median 30, last-4 avg 47 → ⚠.

**A3. Record line reads from the side that happened more.** Today: "Over in 2 of last 4 · 2 of 10 this season".
- New: `"{Over|Under} in {n} of {games} this season · last 4: {o} over, {u} under"`; colored green (over) / red
  (under), grey `"Split 6–6"` on a tie. TD: `"Scored in 11 of 13 this season · 5 of last 6"` / `"No TD in 10 of 12 …"`.
- Lean props keep reading from the lean's side (unchanged meaning, new wording).
- Export the pure piece (`recordLine(e)` → `{ text, side: 'over'|'under'|'split' }`); B2 reuses it.

**A4. Anytime TD "Scored in" row = does he usually score.** Today (`countLine`, x = last-6 rate − season rate) a player
who scored in 1 of his last 6 (17%) gets ▲ because that beats his 8% season. Kobe: that should be ▼.
- New arrow: season scoring rate > 50% ▲, < 50% ▼; ⚠ mixed when the last-6 rate is on the other side of 50%.
- This **replaces** the 2026-12-14 decision "one TD direction rule: his last 6 vs his season" for this row (Kobe,
  2026-12-17). The other TD rows (defense TDs allowed, red-zone share, implied points) keep their rules.
- TD full page: **no ▲/▼ tally** (the TD checks measure "better than his usual", not "will he score": Njoku has 0 TDs
  in 7 games and showed 4▲ 1▼). Show his season scoring % in its place. Round 06 Part D tests a real TD chance.
- Tests: McCaffrey 11 of 13 ▲; Purdy 2 of 12 ▼; Herbert last 6 3 of 6 / season 3 of 12 → ▼.

**A5. Row with two windows that disagree.** e.g. "LAC allows 4.2 RB rec / game, 13th-fewest · 5.0 last 6" (season points
under, last 6 = 7th-most points over) shows no arrow. For "allows … season … · … last 6" rows that are **not role rows**
(role rows stay facts — WR1/2/3 labels are wrong ~34% of the time): both windows agree → that arrow; disagree → ⚠ mixed.

**A6. New row state `mixed`** (grey ⚠, `--subtext`, same badge size as ▲ / ▼). On lean cards ⚠ already means "points
against the lean" (`watch`); keep both, same icon, and the row's tap-explainer says which ("These two numbers disagree").
Mixed rows never count in the tally.

**A7. Full-page tally in counts, not %.** `TallySplit`: `"▲ 5 point over"` · `"1 point under ▼"` · bar · `"6 checks ·
not tested"` (INT: "toward an INT" / "against"). A "5 of 6 / 83%" reads like a win chance; counts don't.

**A8. Preview-line helper (pure).** `previewOf(e, checks)` → `{ record: {text, side}, dots: Array<'over'|'under'>
(last 6, oldest → newest; TD: scored / not), mixed: boolean }`. `mixed` = record side vs last-6 majority disagree, or the
record is a dead split. SF @ LAC expected mixed set (6): Purdy completions + pass yds, Mike Evans receptions, Hampton
rush attempts + rush yds, Quentin Johnston rec yds.

**A9. Other lines.** For the opened card: the book's nearby lines for this prop (the ladder the full page's Market card
already builds) as `{ line, now: boolean, text: 'Over 10 of 12' | 'Under 7 of 12' | 'Split 6–6' }` — each line reads
from the side that happened more at that line. Purdy pass TDs: 1.5 "Over 10 of 12" · 2.5 now "Under 7 of 12" · 3.5
"Under 10 of 12". Hidden for TDs and when there's ≤ 1 line.

**A10. Small display bugs.**
- TD line never reads "O/U 0.5". Row + card show the season scoring % ("85%") only, no "Yes".
- QB anytime TD: card says "Rushing TDs only — his passing TDs don't count" (it settles on rush TDs).
- One fact, one number: TD cards showed "Scored in 85%" and "(83%)" for the same idea — keep the season % once; the
  "Scored in" row drops its percentages.
- Markets with no checks config (e.g. Deebo Samuel's WR rush yds / rush + rec yds) render the new layout with the rows
  they can fill (record, bars, typical game, other lines), never the old "#18" rank card. His full pages for those
  markets showed no checks — same fix.
- Jargon: negative "air-yards share" → explain or show "—"; list every other unclear label you touch in the report.

---

## Part B — the game screen (components + one pure grouping helper). Commit: `feat(leans): 07 B …`

**B1. Grouping (pure, `lib/leans/gameProps.ts`, tested).** From the evaluated props of one game (Out / IR dropped as today):
- **Pare Leans** = `isLean(e)` only (tested). SF @ LAC: Hampton receptions ▼1.5 UNDER, Hampton rec yds ▼7.5 UNDER.
- **Likely to score** = anytime TD with season scoring rate ≥ 60%, scored in ≥ 4 of last 6, ≥ 8 games. SF @ LAC:
  McCaffrey 85%, Kittle 62%. Not tested; never a lean.
- **Position tabs** QB · RB · WR · TE · TD with counts. Position tabs = every non-TD prop that isn't in Pare Leans; TD
  tab = every anytime TD, highest season % first, with **long shots** (0 TDs in last 6 and < 15% season) behind
  "Show N long shots". Inside a position tab: away team then home team; players in role order (season targets /
  carries); markets in a fixed order — QB pass yds, pass TDs, completions, attempts, INTs, rush yds · RB rush yds, rush
  attempts, receptions, rec yds, rush + rec · WR receptions, rec yds, rush + rec, rush yds · TE receptions, rec yds.
  SF @ LAC counts: QB 12 · RB 10 · WR 14 · TE 4 · TD 23 (15 + 8 long shots).
- Default tab = the first with props (QB).

**B2. Screen order** (replaces "leans first + Show all N lines" in `GameView`; hero, Compare, Game lines, Market unchanged):

```
PARE LEANS ─────────── Tested · an edge, not a sure thing
 [ row ] [ row ]                       (gold-edged list card)
LIKELY TO SCORE · NOT TESTED ───── 60%+ · 4 of last 6
 [ row: name · TEAM · Anytime TD · "Scored in 11 of 13 season · 5 of last 6" | Likely to score 85% ]
PROPS ─────────── by position · both teams
 ( QB 12 | RB 10 | WR 14 | TE 4 | TD 23 )   ← sticky under the title bar
 [ row ] [ row ] …   (TD tab: + "Show 8 long shots")
21+ · Info only …   footer
```
- Every section header stays **on one line** at 320px: the title never wraps; the note on the right truncates with "…".
- Empty states: no leans → hide the Pare Leans section; nobody qualifies → hide Likely to score; keep today's
  loading / error / "No prop lines yet" card under PROPS.

**B3. Closed row** (one `PropRow` component, used in all three sections; min-height 56 + preview line):
```
(WR) Ladd McConkey                      O/U 5.5
     LAC · vs SF · Receptions           [No lean]      ˅
     Under in 8 of 10  ● ● ● ● ● ●                    [⚠ Mixed]
```
- Right side: line (`O/U 5.5`; TD → `85%`; lean → `▼1.5` in red) + chip (`No lean` / `Data only` / `UNDER`).
- Preview line (A8): record text in its side's color (green / red / grey) · 6 dots, 7px, oldest → newest, green =
  over / scored, red = under / no TD · `⚠ Mixed` chip (grey) only when `mixed`. **No ▲/▼ check counts on rows** (Kobe:
  too noisy).
- Tap = open / close in place (`aria-expanded`), several can be open. The whole row is the button (≥ 44px).

**B4. Opened card** = today's `PropBody`, **minus** what the row already shows:
- No header (circle, name, team line, LINE), no pill / chip, no tally block.
- Keep, in order: QB-TD note (A10) · record line (A3) · game bars (green over / red under, the line dashed; the line
  label must not overlap a bar — move it beside the line or above the tallest bar) · the 4 check rows (A2–A6) ·
  **Other lines** (A9: label "OTHER LINES · HIS GAMES THIS SEASON", 3 chips, today's line gold-edged and marked "now",
  note "Lower line = over hits more · higher line = under hits more. Both usually pay less.") · a **"Full prop page ›"**
  button (gold text, 44px).
- The full prop page itself is unchanged except A1–A7 (it keeps its header, pill, counts tally, Market, groups, charts).

**B5. Back restores the place.** `useKeepPlace` / `placeMemory`: save + restore the active tab, open row ids and the
long-shots toggle with the scroll spot (drop `showAll`, it's gone). Back from a full prop page → same tab, same rows
open, same scroll.

---

## Checks
- Unit tests for every A item + B1 (use the SF @ LAC numbers above as expected values).
- `npm run check` + `npm run test:run` green after each part.
- Grep: no hex in `components/` / `app/`; `LEAN_CONFIG`, `PROP_V2_*`, `propLean.ts`, `board.ts` unchanged
  (`git diff main --stat` must not list them).
- Once at the end: `npm run verify` (Playwright + axe). Screenshots of `/leans/2026-w15-SF-LAC` at 393 wide: top, QB tab
  closed, one row open, TD tab with long shots open, one full prop page → `docs/plans/leans/after/07/`.

## Report
- `docs/plans/leans/reports/07-game-props-cleanup.md`: what changed per item (files), anything you couldn't do and why,
  every label you renamed, before → after for the SF @ LAC examples above, and a short **"What this means (plain
  English)"** for Kobe.
- `LEANS_PLAN.md` (append only): Round 07 **CC report** entry (≤ 12 lines) + Status board row. Decisions log rows,
  dated 2026-12-17, signed "Kobe (via Claude)":
  1. Game screen props: Pare Leans (tested) on top, Likely to score (not tested, 60%+ · 4 of last 6 · 8+ games), then
     QB / RB / WR / TE / TD tabs; rows open into the card; full prop page stays.
  2. Rows show record (bigger side) + last 6 dots + ⚠ Mixed; no check counts on rows or the opened card; counts
     stay on the full page.
  3. Averages row arrow = typical game (median) vs the line.
  4. TD "Scored in" row arrow = season rate vs 50% (replaces 2026-12-14 "last 6 vs season" for that row); TD shows
     the season % only, no tally.
  5. Shown lines use today's pregame line, not the opener.
- `CHANGELOG.md` `[Unreleased]` bullet + dev note `docs/devnotes/2026-12-17-game-props-cleanup.md`.
- End with: what Kobe should check on his iPhone, a PowerShell box (push branch, one command per line, no `&&`) and a
  Mac deploy box (`cd ~/Pare` first; `pm2 logs pare --lines 30 --nostream`). Don't run either.

## What stays open for later (write it into LEANS_PLAN, don't build it)
This round only changes what's shown. These wait for Round 06 research (`prompts/06-research.md`, run after this
branch is merged), then a later build prompt ships only what passes:
- Lean rule variants: fantasy rating swapped for the stat-specific "allowed" number · 2 of 3 checks instead of all 3 ·
  unders-only · a "vs this line" history check.
- Whether the full-page ▲/▼ tally ever becomes a lean, and whether a tested "Pare TD chance" replaces the season %.
- Keep the new pieces easy to change later: the typical-game rule, the TD row rule and the ⚠ mixed rule each live in
  one pure function in `lib/leans/`, so a research result is a one-place swap.
Add these to LEANS_PLAN's Open questions (owner: Round 06 → Claude review → Kobe) and the Status board (Round 06 =
"next, after 07 merges").

## Stop rules (stop and tell Kobe, don't guess)
- Not on `feat/game-props-cleanup` or tracked changes at start.
- A1 would change any lean, backtest or research result.
- A check stays red after 3 honest fix attempts.
- The book feed for SF @ LAC has no `current` line (then A1 can't be shown on the example — say so and fixture it).
