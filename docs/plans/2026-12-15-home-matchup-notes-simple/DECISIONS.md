# Home Matchup Notes (simple, face value) — decisions so far (2026-12-15)

Context: the weighted scorer + Week 14 blind study (`docs/devnotes/2026-12-15-matchup-notes-study.md`) FAILED its pre-registered bar (4 of 11 vs 48% luck — too few to judge either way). Kobe: pause the weighting, keep it for later, ship obvious face-value notes instead. Plan doc + mockups still to write.

## Decided (Kobe, 2026-12-15)
1. **Weighted scorer paused**, kept on branch `feat/matchup-notes-study` (`lib/matchupNotes/*`). The simple notes reuse its ranking helpers (`rankTable`, `worstRank`).
2. **Facts only.** Flair may describe the matchup ("meets", "best vs. worst, three times over"), never the result (no will / should / could / expect / feast / trouble / lock / fade). Enforce with a copy test like `lib/__tests__/leansCopy.test.ts`. Neutral to both teams.
3. **Wording:** rank numbers as the app writes them ("1st", "T-29th", "32nd"); "best" / "worst" only for 1st and 32nd. Always name the stat ("1st rushing offense", not "1st offense").
4. **Two kinds of notes on the card:**
   - **Plain matchup facts** — one side top 5 vs the other bottom 5 on the same stat, in either direction (strong offense vs weak defense, strong defense vs weak offense). E.g. "Bucs: 1st rushing offense vs. Saints: T-29th run defense".
   - **Clever combos** (cross-stat, make people think): perfect fit (each team's strength meets the other's weakness), funnel, one-dimensional, glass cannon, both teams same identity (ground-and-pound twice, big plays both ways, firepower on both sides), momentum (last 4 vs season). Also possible: boom or bust, bend-don't-break, discipline. Real Week 15 examples: see the chat log summary in the plan once written.
5. **Stories** (one note per story per offense; the headline stat first, side stats only as fallback):
   Scoring (points → yards per play, total yards, first downs) · Passing (net yds/att → pass yds, pass TDs, comp %, passer rating, pass 1st downs) · Rushing (yds/carry → rush yds, rush TDs, rush 1st downs) · Downs (3rd % → 4th %) · Red zone · Big plays · Possession · Turnovers (giveaways vs takeaways).
   Scoring and Passing are separate stories, so "1st scoring O vs 32nd scoring D" and "1st passing O vs 32nd pass D" can both show.
6. **Card:** 1 note on the closed card as a preview, more when opened.

## Open (decide in the plan / mockups)
- Expander: (A, recommended) the extra notes sit inside the card's existing tap-to-open accordion; (B) a separate arrow on the note row (needs a 44pt row, aria-expanded, reduced motion).
- Max notes: 3 (data says 5 distinct stories never happened in Week 15) vs 5.
- Threshold: top 5 vs bottom 5 (11 of 16 Week 15 games get ≥1 note) vs top 3 (6 of 16).
- Order on the card: plain facts vs combos — which leads; biggest rank gap first within each.
- Empty state: no row (recommended) vs a filler line.
- Later data task: defense "made" stats (sacks, INTs, forced fumbles) → pass-rush and ball-hawk stories.
- Combo labels: "Shootout setup" renamed "Firepower on both sides" (no prediction).

## Status (2026-12-15, later)
Plan + mockup round 1 written: `docs/plans/2026-12-15-home-matchup-notes-simple.md` (10 questions for Kobe at the bottom), `mockups.html` + `r1-*.png`. Nothing built.
