# Leans — results on past weeks (2026-12-06)

Branch `feat/leans-results`. Plan + audit: `docs/plans/2026-12-03-leans-results.md`.
Kobe picked mockup **A** (gold ✓ / grey ✕ result block) + the **2-box record card**.

## Why

On a finished week, Leans still listed the props and game leans but never said how they did.
Kobe wanted a clear marker per row ("did it hit") plus the real number.

## What changed

**Grading (pure).**
- `lib/leans/grade.ts` (new): `gradeOverUnder` / `gradeCover` / `gradeMoneyline` moved here from
  `backtest.ts`, which re-exports them, so the backtest's behaviour is unchanged.
- `gradeProp(e, side, statWeeks)` grades on the line the row shows (the opener once the game has
  started, the same line `record.ts` and the backtest use). It returns null until the week is in the
  bundle's `completedWeeks`. If the player has no game that week, the result is `dnp`.
- `gradeGameLeans(matchup, leans)` grades every leaning line of a final game: the total on the final
  total, the spread and moneyline on the lean side's margin.
- `weekRecord(...)` counts the results.
- `lib/leans/resultText.ts` (new) holds all the result copy: main number, the small line, aria text,
  record text, and the margin ("cleared by 26.5").

**Board.**
- `buildBoard(props, kickoffs, statWeeks)` adds `result` to each row and never re-sorts.
- **History fix:** the Out/IR filter uses today's tag. On a graded week it now drops a row only when
  the player is Out/IR now *and* didn't play that week. Before, a player who went on IR in week 10
  disappeared from week 5.
- **Traded players:** `buildGameProps` uses the player's team for that week (`PlayerGame.team`) when he
  played it. Partial fix: the server still matches book athletes to Sleeper ids through **today's**
  ESPN rosters (`propLinesServer.ts`), so a traded player whose Sleeper entry has no ESPN id can still
  be missing.

**UI** (`components/leans/`).
- `ResultBlock.tsx` (new) replaces `LineBlock` on graded rows in `PropBoard` / `BoardRow`. A miss or
  DNP dims the name.
- `PropCarousel`: the corner shows "✓ 112" instead of "4/4".
- `WeekRecordCard.tsx` (new) sits at the top of both views once anything is graded. The Games view
  shows game leans first.
- `GameCard`: a result chip next to the pill grades the line the pill shows.
- `PropResultBar.tsx` (new) sits above the prop card through the new `top` slot on `PropDetailView`.
  A prop with no lean shows only the final stat and never a grade.
- `LeansScreen` passes `bundle.completedWeeks` to the board and builds the game results and the
  record.

Design-system §9.5 has the new rows ("Results (past weeks)") and the Out/IR note.

## Verification

- Unit: `grade.test.ts` (grading, record, copy, margin), new cases in `board.test.ts` (result,
  history fix, no re-sort) and `autoProps.test.ts` (traded player), `leansResultsRender.test.ts`
  (block, dimmed name, carousel, record card, game chip, prop bar).
- e2e (`e2e/leans.spec.ts`, live data): a week two back shows the record card, every board row is
  graded with no line blocks left, nothing scrolls sideways, and axe is clean on both views, iPhone 393
  + iPad 834.
- `npm run verify` (2026-12-06): ✓ typecheck · ✓ lint · ✓ unit tests (729) · ✓ production build ·
  ✓ browser tests (119 passed, 47 skipped = sandbox-only My Team / dev-only specs, as before; the 4 new
  past-week tests ran and passed) · port 3100 free, `.next-verify` deleted — **VERIFY PASSED**.

## Open risks

- **Line seen vs line graded:** before kickoff a row shows the current line; once the game starts,
  the lean is re-read on the opener, and grading uses the opener. A Saturday lean can read differently
  on Monday. Fixing that needs a kickoff snapshot (storage), which is out of scope.
- **The week just played** has finals but no player stats until ESPN flips the week (~Tuesday). Until
  then the props box reads "—", "after the week's stats are in". Sunday-night grading from box scores
  is a later change.
- **DNP rows** can show a player who was ruled Out before that game and is healthy today. We don't
  keep historic injury tags. A book voids these, and they never count in the W–L.
- The week record counts every leaning game line (spread, total and ML separately). The game card
  chip shows only the line on the pill.
