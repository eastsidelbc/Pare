# 2026-12-13: Leans round 03, RB receptions prop page (preview + full)

Branch `feat/rb-rec-prop-page` (local, from `research/rb-signals`). Prompt: `docs/plans/leans/prompts/03-rb-rec-prop-page.md`.
Spec: `docs/plans/leans/mockups/2026-12-13-rb-rec-r4-SPEC.html`. Handoff (files per phase, mockup differences, what to
check): `docs/plans/leans/reports/03-rb-rec-prop-page.md`. Decisions: `docs/plans/leans/LEANS_PLAN.md`, 2026-12-13 rows.

## Why
Corum's receptions UNDER 2.5 leaned on the fantasy tier, which failed Round 02 for RBs. The page showed one generic
"SF allows pass yds" row and none of the numbers that actually split the call (SF's season vs last-6 RB catches, his
growing role). Kobe picked the round-4 mockup: prop-specific checks, each marked as agreeing with the lean or worth
watching. Display only — the lean is unchanged until step 2.

## What changed (key files)
- `lib/leans/propChecks.ts`: one config per market (only `rec:RB` today; null = today's layout). Rows read existing
  signals (`computeSignals`, Round 02 C1); sign vs the lean → agrees / watch, facts never get a side, no lean → all facts.
  Also `rankWords` ("2nd-most"), the 3 preview lines, the split callout, receiver bars, top-RB weeks, `pregameOdds`.
- `components/leans/PropChecksView.tsx` + `CheckRows.tsx`: the new page and the dark check row (agrees = `--green`
  outline, watch = word). `PropScreen` picks it for `rec:RB`; 2 columns from ~720px (`LeansShell twoColumn`).
- `PropCard` / `PropBody`: tier bars off every card; `rec:RB` cards show the 3 preview lines.
- `components/leans/useKeepPlace.ts` + `lib/leans/placeMemory.ts`: Back restores the list / game scroll + carousel spot.
- `lib/leans/tables.ts` `allowWeeksFor` (used by `bundle.ts`): RB weeks for all 32 defenses (C1's rank and C2 need them;
  the bundle had trimmed them to 2 teams). +~6 KB gzip per bundle.
- `app/privacy/page.tsx`: lists the new hint flag + session scroll spots.

## Implied points (verified)
Not in-game odds: ESPN sends none for live games and the live poll keeps the last pregame line. The scoreboard line moves
until kickoff (LAR −1.5 / 49.5 → SF −4.5 / 46.5), while the research measured `impliedTotal` on the opener. The prop page
now reads the opener from `/api/leans/market` (`pregameOdds`), falling back to the scoreboard's pregame line.

## Verified
- Unit + render tests: `propChecks.test.ts` (rank words, states, preview, split, top RB, pregame line on a live game, the
  real Corum W14 fixture = the spec's 3 agree / 5 watch / 2 fact), `placeMemory.test.ts` (keys, fresh visit never
  restores, blocked storage), `propChecksRender.test.ts` (Corum page, no-lean page, rush-yds old layout, cards).
- `npm run check`, `npm run test:run`, `node scripts/leans-gates.mjs l3` (no threshold literals), production build.
- Not run: `npm run verify` (Playwright) — before shipping. Kobe checks the UI on iPhone + iPad.

## Open risks
- Restore depends on a popstate to the same URL; anything that reaches the list without one starts at the top (safe).
- The fixture is a real-data snapshot (2026-12-13); it never changes, so tests stay stable.
