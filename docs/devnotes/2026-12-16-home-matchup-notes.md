# Home matchup notes (simple, face value) — 2026-12-16

Branch `feat/home-matchup-notes` (off `feat/matchup-notes-study`). Plan + picks:
`docs/plans/2026-12-15-home-matchup-notes-simple.md` ("Final picks — round 6"), visual spec
`docs/plans/2026-12-15-home-matchup-notes-simple/mockups-r6.html`. Study that led here:
`docs/devnotes/2026-12-15-matchup-notes-study.md` (weighted scorer paused).

## Why
Kobe wants Home cards to say something true about each matchup before you open Compare — facts,
not predictions. The weighted scorer failed its pre-registered bar, so this ships the face-value
version: rank extremes only, neutral to both teams.

## What changed
- **Logic (pure)** `lib/matchupNotes/simple/`
  - `config.ts` — every threshold (max 3 · plain 5 vs 5 · best vs best 5 vs 5 · combo legs 8 · momentum 14 places · `LEAN_CONFIG.minGames`), story table (headline stat per story), labels, combo order.
  - `notes.ts` — `buildSimpleTables` (league ranked once, reuses `rankTable` / `worstRank`), `buildMatchupNotes` (plain facts, turnovers, best vs. best, combos, story de-dupe, ordering), `pickNotes`.
  - `wording.ts` — tokens (team / rank / text) for the card, `noteText`, `rankWord` ("best"/"worst" only untied 1st/last), value formats.
- **UI** `components/schedule/MatchupNotes.tsx` (new) inside `MatchupCard`'s frame; `MatchupAccordion` builds a card's notes (hidden on finals); `ScheduleScreen` ranks the league once (`useMemo` over shared stats + last-4 rows) and passes the tables down via `WeekSection`.
- **State** `ScheduleProvider`: `notesOpen` (Set of card ids) + `toggleNotes`, next to `openId` — kept across navigation like the peek (§10 rule 6). Nothing else changed there.
- **Card markup (option B)**: with notes, the frame is a `div`, the team row is the button (`aria-expanded` = peek), the pill is its own button (`aria-expanded` + `aria-controls`). No notes → the old single-button markup, so the Leans card (`.leans-frame-card > button`) is untouched.
- `lib/matchupNotes/notes.ts`: `rankTable` takes `TeamData[]` (the app's rows; `TeamStats` still fits) and exports `RankTable`.
- `app/globals.css`: `.pare-hit44-pill` (≥ 44×44 hit area centred on a small pill).
- `docs/plans/…/week15-facts.ts`: two `!` so the plan script typechecks (it's now committed, so `tsc` sees it).
- `docs/design-system.md` §9.1: "Matchup notes" row.

## Decisions made while building (flag to change)
- **Ordering**: plain facts widest gap first, up to max − 1 when a combo / best-vs-best exists; then combos (`COMBO_ORDER`), then best vs. best (lowest rank sum first), then leftover plain facts. A note is skipped when any offense story it names is already held (SEA @ PHI: Momentum takes the Eagles' scoring story; the plain Scoring fact can't also show).
- **Best vs. best covers the 7 stat stories, not turnovers** — same as the reviewed `week15-facts.ts` output. Easy to add.
- **Same-identity combos shipped**: "Firepower on both sides" (scoring) and "Ground game on both sides" (rushing — plan called it "ground and pound twice"; renamed to match the other label).
- **Value lines** on every plain + best-vs-best note (combos have none), per-game numbers: e.g. "Cowboys allow 5.1 yds/carry | Rams gain 4.8 yds/carry"; turnovers are per game ("1.9 giveaways/game"), not season totals as the mockup showed; time of possession as m:ss.
- **No open/close animation** for the extra notes — instant (nothing to guard for reduced motion).
- Tapping the note text toggles the compare peek (pointer only); the team-row button is the keyboard / VoiceOver control.

## Verified
- `lib/__tests__/matchupNotesSimple.test.ts` — the real Week 15 tables (fixture `lib/__fixtures__/matchupNotes/league-2026-thru-w14.json`, same rows `week15-facts.ts` read): preview note for all 16 games, SEA @ PHI order + de-dupe (also at max 5), CIN @ CAR perfect fit skipping held stories, DET @ MIN best-vs-best only, IND @ TEN / NYJ @ ARI empty, minGames guard, no L4 → no momentum, away-first lines + split values.
- `lib/__tests__/matchupNotesCopy.test.ts` — every note for all 992 pairings: ban list (will / should / could / expect / feast / trouble / lock / fade), rank-word shape, "best"/"worst" only untied 1st/last, every line names a stat.
- `e2e/home.spec.ts` — pill is its own button, hit area ≥ 44×44 around the 22px pill, opens notes without opening the peek, axe clean with notes open (skips in a week with no 2+-note game).
- `npm run verify` — see the final message / HANDOFF for the run.
- Not checked by me: the look on iPhone + iPad portrait/landscape (Kobe checks).

## Open risks
- **Momentum arrives late on a cold load**: the last-4 rows load on idle, so a card can gain a Momentum note (or a new row) a second or two after first paint. Returns are stable (rows stay in memory).
- Stats are ≤ 10 min old (Compare freshness); notes inherit it. A live game's notes use pre-game-ish tables.
- 16 cards × a note row ≈ 500–800px more scroll per week.
- The plan's "merge candidate" (Funnel + One-dimensional telling one story, MIA @ GB) is not merged.
