# Matchup Notes — scorer + Week 14 blind study (2026-12-15)

Branch: `feat/matchup-notes-study` (uncommitted — study only; nothing in the app reads it).
Plan: `claude/plan-home-matchup-notes.md` (not edited). Pre-registration: `docs/devnotes/matchup-notes-study-preregistration.md` (sha256 in `docs/devnotes/matchup-notes-study/prereg-hash.log`).

## Why
Home cards will carry short matchup FACTS ("3rd-ranked rush offense vs. the 5th-worst run defense"). Before any UI, test whether the scoring picks notes that mean something, on games it never saw.

## What was built
- `lib/matchupNotes/config.ts` — weights, families, cutoff 0.45, 5 tracked, `maxPerSubject` 3, spotlight 0.6×, rarity bonus, momentum knobs.
- `lib/matchupNotes/notes.ts` — `scoreMatchup(away, home, league)`. Per-game ranks via `calculateBulkRanking` (app tie rules). Pairing = w × offense goodness × defense weakness; defense-edge = the mirror (strong D vs weak O); styles = w × average leg fit, every leg top/bottom 10; one note per family per offense-with-the-ball; style notes block the pairings they replace; spotlight only when nothing clears; min-games guard = `LEAN_CONFIG.minGames`.
- `lib/matchupNotes/seasonRows.ts` — league tables as of any week, rebuilt from box scores (no peeking).
- `lib/matchupNotes/claims.ts` — grade a claim on a finished game; control = same claim on every team-game of the week; Wilson 95% range.
- `lib/last4.ts` — helpers exported (no behavior change) so the rebuild reuses L4's arithmetic.
- `scripts/matchup-notes-study.ts` — `lvm` (DET @ MIN live), `prereg`, `grade`.
- Tests: `lib/__tests__/matchupNotes.test.ts` (17) on the live DET/MIN tables (`lib/__fixtures__/matchupNotes/league-2026-thru-w14.json`) + synthetic leagues.

## Lions @ Vikings (Week 15, live)
Output: `docs/devnotes/matchup-notes-study/w15-det-at-min-live.txt`. Top 5: scoring SvS 0.952 · turnover SvS 0.794 · red-zone SvS 0.747 · explosive SvS 0.675 · Vikings pass O vs Lions pass D 0.517. All three chat problems fixed (same-story flood, flat style weight, one-sided card).

## Study (Week 14, pre-registered, graded 2026-12-15)
Pre-registration hash `8500d491…` unchanged at grading (the script refuses to grade otherwise). Raw output: `docs/devnotes/matchup-notes-study/w14-grade-output.txt`, `w14-results.json`.

Leakage: **none** — pre-game tables rebuilt from weeks 1–13 box scores only. Rebuild vs ESPN's own season stats (through Week 14): points, yards, first downs, TDs, YPP, NY/A identical; red-zone TD % ≤ 2.5% off, YPC ≤ 1.3%, takeaways ±1 for a few teams (`rebuild-vs-espn-thru-w14.txt`).

| Game (pick rule) | Final | Notes ≥ 0.45 hit |
|---|---|---|
| LAR @ SF (biggest mismatch) | LAR 12 – SF 27 | 2 of 5 (SF points below avg ✓, SF red zone below ✓; LAR YPC, SF 3rd down, LAR clock eater ✗) |
| KC @ CIN (strength vs. strength) | KC 20 – CIN 30 | 1 of 5 (CIN red zone below ✓; CIN points, CIN one-dimensional, KC YPC, KC YPP ✗) |
| IND @ PHI (even — fallback, none was even) | IND 27 – PHI 0 | 1 of 1 (PHI 3rd down below ✓); below cutoff 1 of 4 |

- **Graded (≥ 0.45): 4 of 11 = 36%, 95% range 15%–65%.** Luck (same claims on all 30 Week 14 team-games): 48% on average → 5.2 hits expected.
- **Verdict vs the pre-registered bar: FAIL** (hits ≤ luck). Plain reading: no sign the scoring beats a coin flip in these 3 games. With 11 notes the range is wide and includes luck, so this does NOT prove the formula is bad either.
- By type: strength vs. strength 3 of 6 · offense vs. weak defense 0 of 2 · defense edge 1 of 1 · single-team styles (clock eater, one-dimensional) 0 of 2.

### Next: Weeks 5–14 backtest (outlined, not run)
Box scores for weeks 1–14 are already cached (`.cache/matchup-notes/2026/`). Loop the `prereg`/`grade` steps over study weeks 5–14: rebuild through W−1, score every game, grade the 5 tracked notes, control per week. ≈ 140 games / 700 notes (≈ 450+ above cutoff) — enough to see a 5–8 point edge. Write its pass bar down first. If weights get tuned, tune on 2025 (≈ 270 more ESPN calls) and grade once on 2026, like Leans.

## Verified
- `tsc --noEmit` ✓ · eslint (new files) ✓ · full vitest 1107/1107 ✓.
- Not run: `npm run verify` (no app/UI change).

## Open risks
- Weights + style definitions are judgment calls; 3 games can only catch a broken formula.
- Cutoff 0.45: no Week 14 game came out "even" — likely too loose.
- Single-team style claims ("beats its own average") are coin flips by design — they test nothing about the matchup.
- Passer rating + explosive plays can't be rebuilt from box scores → absent from the study.
