# Leans — results on past weeks (hit / miss + the actual stat)

Status: **approved 2026-12-06** — Kobe picked mockup **A** (gold ✓ / grey ✕ result block) with the **2-box record card**; built on `feat/leans-results` (dev note `docs/devnotes/2026-12-06-leans-results.md`).

## What Kobe asked

On a finished week in the Leans tab the props and the game leans are still listed, but nothing
says how they did. Add a clean result marker to each one: **did it hit**, and **the real number**
(Bijan 112 rush yds vs u85.5; ATL @ LV total 51 vs o44.5).

## Audit — how past weeks work today

| Area | Today | Verdict |
|---|---|---|
| Prop lines for past weeks | `/api/leans/props?week=N` still returns the book lines (prod 2026-12-03: wk 5 = 502 lines / 15 games, wk 12 = 601 / 16). Once a game started, the **opening** line is used (`lineFor`, `current` moves in-game). | ✓ Works. Same line the backtest grades on. |
| Lean math for a past week | `evaluate.ts` cuts every input to games **before** the prop's week (hit rates, FPA tier, team form). | ✓ No look-ahead. A past week reads the way it did before kickoff. |
| Actual stat | `bundle.players[].games` has each played week's line (rush yd, rec, rec yd, TDs). No row for a week = he didn't play. | ✓ Data is already on the client. No new request. |
| Game result | `Matchup.state === 'post'` + `away/home score` + `odds` (spread / total / moneyline kept after the game). | ✓ Already on the client. |
| Grading rules | `gradeOverUnder`, `gradeCover`, `gradeMoneyline` exist in `lib/leans/backtest.ts` (push on exact line, DNP = void). | ✓ Reuse — but they live in the backtest file (imports formula libs). Move to a small `lib/leans/grade.ts`. |
| **Out / IR filter** | `board.ts isOut()` uses the player's injury tag **today**. A WR who went on IR in week 10 vanishes from the week-5 board. | ✗ **Bug for history.** Drops exactly the props a result view should show, and skews the week's record. Fix: only filter Out / IR on games that haven't started. |
| **Current team** | `buildGameProps` matches `player.team` (today's team) to the game. A player traded since then disappears from his old team's past games. | ⚠ Smaller (a few players a season). Fix: for a played week use `PlayerGame.team` for that week. |
| Bundle covers which weeks | `completedWeeks = 1 … currentWeek − 1` (ESPN's week flips ~Tuesday). | ⚠ Sunday night → Tuesday, the week just played has finals but **no player stats yet**. Game leans can be graded (scores), props can't until the flip. |
| Line seen vs line graded | Before kickoff the row shows the **current** line; after kickoff it switches to the **open** line, and the lean is re-computed on it. | ⚠ Existing behaviour, not new: a lean seen Saturday on 85.5 can read differently on Monday on the 82.5 opener. Grading on the opener matches the published record (`record.ts`). Fixing it properly needs a kickoff snapshot (storage) — out of scope, noted. |
| Copy rules | §9.5 + `leansCopy.test.ts`: no promise words, no book names, footer on every screen. | "Hit" / "Miss" / "Push" / "DNP" are fine. No money / ROI on the week (prices are often missing on old lines). |

## Recommendations

1. **Result chip replaces the line block once graded** (rows stay 64px, nothing reflows). The
   line block's side tint stays so the eye still reads OVER / UNDER; the chip adds the result.
2. **Don't use green / red for hit / miss.** Over is green and under is red everywhere in Leans, so
   a green ✓ on an UNDER row (red block) reads as noise, and red/green alone fails colour-blind
   users. Use **shape + word + gold**: hit = gold ✓ "HIT", miss = `--muted` ✕ "MISS" and the row
   text dims to `--subtext`, push = slate "PUSH", didn't play = slate "DNP". Gold already means
   "the strong one" in Leans (4/4, Strongest tier), so a hit reads as a win without a new colour.
3. **The actual stat is the headline number** on a graded row: big "112" with "u85.5 · rush yds"
   under it, so you see the line and the result together.
4. **A week record line** at the top of the Props view and on the Games carousel header when the
   week has graded rows: "Week 12 · **14–9** · 1 push · 2 DNP" (props) and "Game leans **3–1**".
   Plain counts, no %, no units. Matches the existing measured-record line.
5. **Game cards:** the lean pill gets a small result suffix — `↑ Data leans OVER 44.5 · ✓ 51` /
   `✕ 38` — and Home's card already shows the final score, so nothing else changes.
6. **Prop screen** (`/leans/prop/[id]`) on a graded game: a one-line result bar above the 3 checks
   ("Final · 112 rush yds · ✓ Hit on u85.5" … ). Hit dots for "last 4" stay pre-game (they explain
   the lean); the result is separate so the two are never confused.
7. **Live games:** no grade until final (no "on pace" — it moves every 5s and invites chasing).
   Show the existing line block untouched.
8. **Fix the two history bugs first** (Out/IR, traded player) — without them the result view
   undercounts misses and looks better than it was.

### Sketches (393px)

Props row, graded:

```
 1  WR Puka Nacua        ●●●●  4/4 · LAR @ SEA   ┌──────────────┐
                                                 │ ✓ HIT     112 │  gold edge
                                                 │ ↑ o85.5 rec yd│
                                                 └──────────────┘
 2  RB Bijan Robinson    ●●●○  3/4 · ATL @ NO    ┌──────────────┐
    (row text dimmed)                            │ ✕ MISS     41 │  muted edge
                                                 │ ↑ o72.5 rush  │
                                                 └──────────────┘
```

Week record (top of Props view on a finished week):

```
 WEEK 12 RESULTS   Props 14–9 · 1 push · 2 DNP   Game leans 3–1
```

Game card lean row:

```
 [↑ Data leans OVER 44.5 · ✓ 51]                     6 props ⌄
```

## Plan (after OK)

Branch `feat/leans-results`. TDD on the pure parts.

1. **`lib/leans/grade.ts`** (pure, client-safe): move `Outcome`, `gradeOverUnder`, `gradeCover`,
   `gradeMoneyline` from `backtest.ts` (backtest re-imports them — no behaviour change). Add
   `gradeProp(e: EvaluatedProp, week games) → { outcome: 'hit'|'miss'|'push'|'dnp'|'pending', actual: number | null }`
   and `gradeGameLean(m: Matchup, leans: GameLeans) → { outcome, actual }` (total = sum; spread =
   margin + line; ML = margin). `pending` when the game isn't final or the week's stats aren't in
   the bundle yet (`week > max(completedWeeks)`). Tests: push on the line, DNP, anytime TD
   (0.5), under hit, spread push, not-final → pending, stats-not-in-yet → pending.
2. **History fixes** (`board.ts`, `autoProps.ts`): `isOut` only for games with `state === 'pre'`;
   team match uses that week's `PlayerGame.team` when the player has one. Tests for both.
3. **Board**: `BoardProp` gains `result` (from `gradeProp`); `LeansBoard.counts` gains
   `{ hit, miss, push, dnp }`. Order on a finished week stays the same (Strongest first) — the
   ranking is what it was, the result is added, not re-sorted.
4. **UI**: `ResultBlock` (replaces `LineBlock` on graded rows, same 92×52) in `BoardRow` and the
   carousel card; result suffix on `LeanPill` in `GameCard`; result bar on the prop screen;
   `WeekResults` line in `PropBoard` + Games header. Tokens only (`--gold`, `--muted`, `--subtext`,
   `--lean-*-edge`); new tokens if needed go in `globals.css :root` + design-system §9.5 table.
   `aria-label` on each chip ("Hit: 112 receiving yards, line over 85.5").
5. **Tests + verify**: unit (grade, board counts, history fixes), e2e on a past week (week 12):
   rows show HIT/MISS/PUSH/DNP chips, record line present, axe passes on the Props view;
   `leansCopy` still green. `npm run verify` all ✓.
6. **Docs**: design-system §9.5 rows (Result block, week record, pill suffix), CHANGELOG
   `### Added`, dev note `docs/devnotes/2026-12-03-leans-results.md`. Then merge + deploy (Claude
   ships it).

### Later (not in this pass)

- **Sunday-night grading of the current week's props** from the box score (`/api/live/summary`,
  ESPN athlete ids → Sleeper ids via `athleteMatch`) instead of waiting for the Tuesday flip.
  Worth it, but it's a new data path; do it as its own change.
- **Kickoff snapshot of the line** so the graded line = the line you saw pregame (needs storage).
- A season-to-date "Pare's live record" from these graded weeks next to the backtest record.

## Decisions (2026-12-06)

1. Hit / miss colours: **gold ✓ / muted ✕** (mockup A). B (green / red) and C (line block kept, mark on the left) not taken.
2. Week record: **yes, the 2-box card** (not the one-line strip of mockup C).
3. Out/IR + traded-player history fixes: **in this branch** (Claude's recommendation; Kobe said "go build it").
4. Sunday-night current-week grading from the box score: **later, its own change**.

Mockups: Artifact canvas "Leans results — mockups to pick" (private to Kobe).
