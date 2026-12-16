# Home matchup notes — HANDOFF (2026-12-16)

**Status:** built on `feat/home-matchup-notes` (branched off `feat/matchup-notes-study`, which now holds the
study commit + the plan commit). Pushed, **not merged, not deployed** — waiting on Kobe's UI check.
Dev note: `docs/devnotes/2026-12-16-home-matchup-notes.md` (what changed, decisions to flag, risks).

## Kobe checks (iPhone 393 + iPad 834, portrait + landscape)
1. Home → an upcoming week: cards with notes show one line under the team row; cards with none look as before.
2. "+N ▾" pill opens the rest (value lines appear); the card ring turns gold; tapping the team row still opens the compare peek; both can be open.
3. Go to Compare and back: open notes stay open; no card jumps.
4. A finished game shows no notes; a live game does.
5. Wording: anything that reads like a prediction or picks a side → tell me.

## Next steps
- Kobe says okay → merge `feat/home-matchup-notes` to `main` (it brings the study commits with it), push, CI, deploy (CLAUDE.md "Claude ships it").
- Later (plan "Later"): defense "made" stats stories, side-stat fallback per story, Funnel + One-dimensional merge, best vs. best for turnovers.

## Resume prompt
```
Read docs/plans/2026-12-15-home-matchup-notes-simple/HANDOFF.md and docs/devnotes/2026-12-16-home-matchup-notes.md. Apply Kobe's UI feedback on feat/home-matchup-notes, run npm run verify, then (after his okay) merge to main and deploy.
```
