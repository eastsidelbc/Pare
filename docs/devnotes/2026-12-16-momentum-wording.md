# Momentum note wording: "down to" / "up to" — 2026-12-16

Branch `fix/momentum-wording`. Follows `docs/devnotes/2026-12-16-home-matchup-notes.md`.

## Why
Kobe read "Patriots 10th passing offense this season, 30th over the last 4 games" on NE @ KC and
couldn't tell what the 30th was. Root cause (wording, not data): the second rank had no stat name,
no direction and no numbers. Kobe picked "down to" / "up to" over "dropped to" / "climbed to"
(shorter, plain direction, no commentary feel). No colored arrows — the words carry it.

## What changed
- `lib/matchupNotes/simple/wording.ts` — momentum lines: "<Team> <stat>: <rank> this season, down to / up to <rank> over the last 4 games." The last-4 rank is a plain ordinal ("down to 32nd", never "down to worst").
- `lib/matchupNotes/simple/notes.ts` + `config.ts` (`MOMENTUM_UNITS`) — momentum notes now carry a value line on that team's side of the card: "4.6 yds/carry season · 3.6 last 4" (other side empty). Other combos still have none.
- Rank math and thresholds unchanged.

## Verified
- `lib/__tests__/matchupNotesSimple.test.ts`: NE @ KC (both "down to", values on the right side), SEA @ PHI "up to", BAL @ PIT "down to 32nd"; updated previews.
- `lib/__tests__/matchupNotesCopy.test.ts`: all 992 pairings still pass the ban list and the rank-word shape.
- `npm run verify` before the ship.

## Open risks
- Longer line: momentum now often wraps to 2 lines on a 393px iPhone.
