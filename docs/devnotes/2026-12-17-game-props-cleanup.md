# 2026-12-17 — Leans game-screen props cleanup (Round 07)

Branch `feat/game-props-cleanup` (local). Plan / prompt: `docs/plans/leans/prompts/07-game-props-cleanup.md`. Full report
with before → after: `docs/plans/leans/reports/07-game-props-cleanup.md`. Decisions: `docs/plans/leans/LEANS_PLAN.md`
(2026-12-17 rows).

## Why

- The game screen showed 2 lean cards and hid the other ~65 lines behind "Show all", in one long unsorted list.
- Prop checks read the **opening** spread: SF @ LAC opened LAC −2.5 and sat at SF −10.5, so 16 of 65 cards had the game
  script backwards.
- Several row arrows came from the wrong number (the averages row from last-4 hits; the TD row from "last 6 beats his
  season"), and rows whose two numbers disagreed showed nothing.

## What changed

- **Part A (`ead94eb`, engine, `lib/leans/`):** pregame line for everything shown (`pregameOdds` vs `openingOdds`),
  typical-game / TD-50% / two-window rules in `propChecks/rules.ts`, new `mixed` row state, counts tally, `propPreview.ts`
  (`recordLine`, `previewOf`, `otherLines`), basic checks for markets with no config.
- **Part B (screen):**
  - `lib/leans/gameProps.ts` — `groupGameProps()`: Pare Leans · Likely to score (60%+ · 4 of last 6 · 8+ games) · QB / RB /
    WR / TE / TD tabs (away first, role order, fixed market order; TD by season %, long shots behind a button).
  - `components/leans/PropRow.tsx` — the closed row (record · 6 dots · ⚠ Mixed) + the opened card (note · record · bars ·
    4 checks · Other lines · Full prop page).
  - `components/leans/GameView.tsx` — the three sections + sticky tabs; `GameScreen.tsx` keeps tab / open rows / long shots
    with `useViewState` (memory only; `showAll` dropped).
  - `GameLogBars.tsx` — `tone="side"` (green over / red under) and the line label in its own lane (never covers a bar, on
    the full page too). `ui.tsx` `LeansLabel` — the note truncates, the title never wraps.
  - `propPreview.ts` — `previewOf().short` for the row.

## How it was verified

- Unit: `gameProps07.groups.test.ts`, `gameProps07.render.test.ts`, `gameProps07.engine.test.ts` on the SF @ LAC fixture;
  old GameView / preview-card render tests moved to rows. `npm run check` ✓, `npm run test:run` ✓ (1,211).
- e2e (`e2e/leans.spec.ts`): open a row, no sideways scroll, axe on the prop sections, Full prop page → Back keeps the row
  open, every tab walked, one prop page per market.
- `npm run verify` full tier ✓ (shared leans components + `LeansLabel`): Playwright 389 passed, 51 skipped.
- Screenshots: `docs/plans/leans/after/07/` (taken with a throwaway spec through `npm run verify`'s own build, then deleted).
- Lean math untouched: `git diff 8980202 --stat` lists none of `lib/leans/{config,propLean,board,propSignals}.ts`.

## Open risks

- Tab counts on the fixture (QB 12 · RB 13 · WR 14 · TE 8 · TD 22) differ from the prompt's Dec 16–17 board (fixture =
  openers, incl. lines the book later pulled). Same rules.
- Pre-existing: the hero wordmark (`MatchupHero`, Seattle's team color) fails axe color contrast on the game screen; the new
  e2e scans only the prop sections. Not fixed here — needs Kobe's call (shared with Compare).
- `PropCard` default export and `PropDetailView` are now unused — left in place until Kobe OKs `_to-delete/`.
- "Pare Leans" note reads "can still miss" (the prompt's "not a sure thing" is a banned phrase in `leansCopy.test.ts`).
