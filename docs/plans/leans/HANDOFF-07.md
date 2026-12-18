# Round 07 handoff — game-screen props cleanup

Prompt: `docs/plans/leans/prompts/07-game-props-cleanup.md`. Branch `feat/game-props-cleanup` (from `origin/main` 8980202),
worktree `.claude/worktrees/bridge-cse_017e2c7RnouuasbqCJbRmSf8`. Local commits only — no push / merge / deploy.

## Status (2026-12-17)

- **Part A — done**, commit `ead94eb` (`fix(leans): 07 A …`). `npm run check` + `npm run test:run` green (1188 tests).
- **Part B — done** (commit `feat(leans): 07 B …`): `lib/leans/gameProps.ts`, `PropRow.tsx`, `GameView` sections + sticky
  tabs, `GameScreen` view state. Report `reports/07-game-props-cleanup.md`, LEANS_PLAN entries, CHANGELOG bullet, dev note
  `docs/devnotes/2026-12-17-game-props-cleanup.md`, screenshots `after/07/`. `npm run verify` ✓ (full tier).
- **Round 07 is complete.** Next: Kobe checks on iPhone + iPad → ship (push + merge + Mac deploy). Then Round 06 research.

## What Part A left for Part B to use (all pure, tested)

| Need | Where |
| --- | --- |
| Row record line `{ text, side }` | `recordLine(e, hits?)` — `lib/leans/propPreview.ts` |
| Row preview `{ record, dots, mixed }` | `previewOf(e, checks)` — same file |
| Other lines chips | `otherLines(checks)` — same file (null for TD / INT) |
| ⚠ mixed row state | `RowState` `'mixed'`; badge in `components/leans/CheckRows.tsx` |
| TD season % | `checks.scoring` (0–1) and `checks.lineText.text` ("85%") |
| QB TD note | `checks.note` |
| Markets with no own config | `configFor` falls back to `basicConfig` (`propChecks/basic.ts`); `hasOwnConfig()` tells them apart |
| Swappable rules (Round 06) | `lib/leans/propChecks/rules.ts`: `typicalGameWay`, `tdScoringWay`, `twoWindowWay`; `previewMixed` in `propPreview.ts` |

- SF @ LAC fixture: `lib/leans/__tests__/fixtures/game/sf-lac-w15.json` (`_matchup` = pregame state, `_market` = the
  Dec 16–17 snapshot SF −10.5 / 50.5, `_lines` = openers with `current` dropped — the feed was read in-game). Tests:
  `lib/leans/__tests__/gameProps07.engine.test.ts` (`build(who, stat, line)` helper — reuse it for B1).
- `PropCard` already has the count tally, the QB-TD note, TD "Scored 85%" as the line (book % only in the chip row).

## Calls made in Part A (put them in the report)

- A1: game market = ESPN's pregame book (live books skipped), so `current` after kickoff = the close. Verified on the
  live feed 2026-12-18 03:11Z (3rd quarter, SF up 14): spread LAC +9.5, ML −552 / +416 — a pregame close, not live.
  Old fixture tests (Corum / Kittle / Deebo / Allen W14) now call `openingOdds` (their numbers were captured against the opener).
- A2: fewer than 4 games → the row shows the median alone (old code hid the row). Median shown with `one()` for counts,
  `whole()` for yards (QJ 29.5 → "30").
- A4: also applied to the full page's "Games with a TD" rows (same idea as the card row), not only the card's.
- A5: converted every single-row "season · last 6" defense line (QB defPreview + pass yds / attempts / TDs; RB rec /
  rush / rec yds / carries / TDs; TE allowS / tdA / rzA; WR all-WR fallback + WR TDs). Role rows stay facts. RB rec /
  rec yds `allowS` preview rows were facts before → now claims.
- A10: TD card shows the season % once (line, label "Scored"); the "Scored in X%" chip text is dropped on TD.
  Air-yards share: label → "Share of {team} air yards"; negative → "—", no arrow. `PropDetailView` (old rank card) is now
  unreachable for every live market (only a yes/no market with no config would hit it) — left in place; ask Kobe before
  staging it in `_to-delete/`.
- Prompt numbers that can't be reproduced exactly: the prompt's prop lines are a Dec 16–17 mix of openers and pregame
  currents (Ladd rec 5.5 = current, QJ 32.5 = opener). Tests set those lines explicitly; the "mixed six" check uses
  Hampton rush yds 54.5 (mixed) — at the opener 60.5 it isn't.

## Next steps (Part B, per the prompt)

1. B1 `lib/leans/gameProps.ts` + tests (expected SF @ LAC counts: QB 12 · RB 10 · WR 14 · TE 4 · TD 23 = 15 + 8 long shots;
   Out / IR dropped first — the fixture has Kimani Vidal + Tre' Harris "O").
2. B2–B4 `GameView` sections, one `PropRow` (closed row + opened card), sticky tabs; B5 `placeMemory` / `useKeepPlace`
   (tab, open ids, long-shots toggle; drop `showAll`) — check `app/privacy/page.tsx` + CLAUDE.md privacy line.
3. Report `docs/plans/leans/reports/07-game-props-cleanup.md`, LEANS_PLAN entries (CC report, status board, 5 decision
   rows, open questions), CHANGELOG bullet, dev note `docs/devnotes/2026-12-17-game-props-cleanup.md`.
4. Once at the end: `npm run verify` (full tier: shared leans components), screenshots → `docs/plans/leans/after/07/`.

Resume prompt (after Kobe's OK on the phone check):

```
Read docs/plans/leans/HANDOFF-07.md and docs/plans/leans/reports/07-game-props-cleanup.md, then ship feat/game-props-cleanup (merge to main from a worktree, push, Mac deploy, confirm /api/health).
```
