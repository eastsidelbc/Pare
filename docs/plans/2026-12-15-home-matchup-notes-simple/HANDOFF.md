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
1. **Open — Passing / Rushing stat names (Kobe: leave for now, 2026-12-16).** Notes rank Passing by Net Yards/Attempt
   and Rushing by Yards/Attempt (per play), but call them "passing offense" / "rushing offense", while the Compare peek's
   default rows are Passing / Rushing Yards per game. So NE @ KC reads "Patriots … 30th" above a "Passing Yards 32nd" row
   (both ranks correct, different stats). Options:
   - **B (Claude's pick, deeper fans: fantasy / betting):** keep per-play, name it exactly — offense "in net yards per pass" /
     "in yards per carry", defense "… allowed"; Momentum subject "Patriots net yards per pass: 10th this season, down to 30th
     over the last 4 games." (value line drops the unit). Wording only: `config.ts` names + tests. Tier: check + unit.
   - **A (casual fans first):** switch both stories to `pass_yds` / `rush_yds` per game so every rank matches the peek.
     Some notes change, appear or disappear; tests rewritten.
   Examples (before → after B): "Seahawks best pass defense vs. Eagles worst passing offense." → "Seahawks best in net
   yards per pass allowed vs. Eagles worst in net yards per pass." · "Cowboys worst run defense vs. Rams T-1st rushing
   offense." → "Cowboys worst in yards per carry allowed vs. Rams T-1st in yards per carry."
2. Later (plan "Later"): defense "made" stats stories, side-stat fallback per story, Funnel + One-dimensional merge, best vs. best for turnovers.

## Resume prompt
```
Read docs/plans/2026-12-15-home-matchup-notes-simple/HANDOFF.md. Do Next step 1 with option <A or B>, then ship per CLAUDE.md (tiered self-check, push, deploy).
```
