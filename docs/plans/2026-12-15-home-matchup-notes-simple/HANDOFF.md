# Home matchup notes — HANDOFF (2026-12-16)

**Status:** live on pare.gg since 2026-12-16 (`aa4ade4` notes, `65695bb` Momentum "down to / up to").
Dev notes: `docs/devnotes/2026-12-16-home-matchup-notes.md`, `docs/devnotes/2026-12-16-momentum-wording.md`.

## Kobe checks (iPhone 393 + iPad 834, portrait + landscape)
1. Home → an upcoming week: cards with notes show one line under the team row; cards with none look as before.
2. "+N ▾" pill opens the rest (value lines appear); the card ring turns gold; tapping the team row still opens the compare peek; both can be open.
3. Go to Compare and back: open notes stay open; no card jumps.
4. A finished game shows no notes; a live game does.
5. Wording: anything that reads like a prediction or picks a side → tell me.

## Next steps
1. **Decided — Passing / Rushing stat names stay as they are (Kobe, 2026-12-16; don't reopen unless he asks).**
   Notes rank Passing by Net Yards/Attempt and Rushing by Yards/Attempt (per play) and call them "passing offense" /
   "rushing offense"; the Compare peek's default rows are Passing / Rushing Yards per game, so the two ranks can differ
   (NE @ KC: "30th" note above "Passing Yards 32nd"). Kobe likes the current wording; per-play suits fantasy / betting users.
   Con accepted: a reader may think the note and the peek disagree. Options weighed and declined: A = rank by yards per
   game (matches the peek), B = name the per-play stat exactly ("in net yards per pass", "in yards per carry").
2. Later (plan "Later"): defense "made" stats stories, side-stat fallback per story, Funnel + One-dimensional merge, best vs. best for turnovers.

## Resume prompt
```
Read docs/plans/2026-12-15-home-matchup-notes-simple/HANDOFF.md. Apply Kobe's feedback on the live matchup notes, then ship per CLAUDE.md (tiered self-check, push, deploy). Feedback: <…>
```
