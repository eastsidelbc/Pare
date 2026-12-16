# Home Matchup Notes (simple, face value) — plan (2026-12-15)

Folder: `docs/plans/2026-12-15-home-matchup-notes-simple/` — `PROMPT.md`, `DECISIONS.md`, `mockups.html` + `r1-*.png`,
`week15-facts.ts/.txt` (how the real Week 15 numbers were made). Study that led here:
`docs/devnotes/2026-12-15-matchup-notes-study.md` (weighted scorer paused, kept on `feat/matchup-notes-study`).
**Status: built 2026-12-16 on `feat/home-matchup-notes` (pushed, not merged) — waiting on Kobe's iPhone + iPad check. Handoff: `docs/plans/2026-12-15-home-matchup-notes-simple/HANDOFF.md`; dev note `docs/devnotes/2026-12-16-home-matchup-notes.md`.**
**Round 2 (tappable):** `mockups-r2.html` — 4 note styles (V1 text line · V2 rank chips · V3 rank track · V4 strip below), A/B expander, iPhone / iPad / iPad landscape, rule toggles (Q4, Q6, Q8), questions as tap-to-pick + "Copy my picks". Value lines are real (pare.gg offense/defense rows, 2026-12-16).

## Goal
Home matchup cards show short, true, neutral **facts** about the matchup. No prediction, no score, no weights.
Closed card = 1 preview note. Open card = up to 3. Games with nothing worth saying = no row.

## Rules (decided — `DECISIONS.md`)
- Facts only. Flair may describe the setup ("meets", "best vs. worst"), never the result. Copy test bans will / should / could / expect / feast / trouble / lock / fade (like `lib/__tests__/leansCopy.test.ts`).
- Neutral to both teams. Rank words as the app writes them ("1st", "T-29th", "32nd"); "best" / "worst" only for an untied 1st / 32nd. Always name the stat.
- Defense ranks: 1st = fewest allowed. "31st pass defense" = weak.
- Two kinds: **plain facts** (one side top N vs the other bottom N, same stat, either direction) and **clever combos** (perfect fit, funnel, one-dimensional, glass cannon, same identity twice, momentum).
- One note per story per offense. Stories: Scoring · Passing · Rushing · Downs · Red zone · Big plays · Possession · Turnovers. Headline stat first (points; net yds/att; yds/carry; 3rd %; red-zone TD %; explosive plays; time of possession; giveaways vs takeaways).
- Reuses `rankTable` / `worstRank` from the paused scorer (`lib/matchupNotes/notes.ts`).

## Assumptions I made (flag — change any)
1. Plain-fact threshold = top 5 vs bottom 5; combo legs = top 8 / bottom 8; momentum = rank moved ≥ 14 places (season vs last 4). Only the 5 vs 5 is decided; 8 and 14 are mine.
2. Headline stat only per story (no side-stat fallback yet) — so my counts below are lower than the earlier chat (10 of 16, not 11, at top 5).
3. Home is one 600px column on iPad too (not a grid) — mockups show it centred at 834; landscape 1194 is the same column.
4. Notes sit **inside the card's own frame**, under the team row (not a separate strip). Plain facts: no label. Combos: gold 11px label.
5. Notes text 12px/600, labels 11px (standard min 11). The card's own 9–10px labels are unchanged.
6. Nicknames from the app ("Buccaneers", not "Bucs").

## Real Week 15 numbers (live pare.gg tables, 2026-12-16 — `week15-facts.txt`)
| Rule | Games with ≥ 1 plain fact (of 16) |
|---|---|
| top 3 vs bottom 3 | 5 |
| **top 5 vs bottom 5** | **10** |
| top 8 vs bottom 8 | 13 |

- At top 5: 3 games have no plain fact and no combo at all (IND @ TEN, NYJ @ ARI, **DET @ MIN**). 3 more have a combo only (CLE @ NYG, JAX @ HOU, NE @ KC — all "momentum").
- Most plain facts in one game at top 5: 4 (SEA @ PHI). Only 1 game passes 3. → **max 3 is enough**; 5 would almost never fill.
- DET @ MIN (10–3 vs 10–3, NBC night game) gets **nothing** — its story is best-vs-best (Lions 4th scoring offense vs Vikings best scoring defense, etc.). See Q6.

## Mockup round 1 — what to look at
Open `mockups.html` (or the PNGs): `r1-closed` · `r1-a-open` · `r1-b-closed` · `r1-b-open` · `r1-wording`. iPhone 393 + iPad 834. Real games: CIN @ CAR, DAL @ LAR, NO @ TB, DET @ MIN (no row), SEA @ PHI, CHI @ BUF, MIA @ GB.

### Wording (real, all passes the ban list)
Plain facts
- Rams: T-1st rushing offense vs. Cowboys: worst run defense (DAL @ LAR)
- Seahawks: best pass defense vs. Eagles: worst passing offense (SEA @ PHI)
- Saints: T-30th ball security vs. Buccaneers: best takeaways (NO @ TB)
- Bengals: 2nd 3rd-down offense vs. Panthers: worst 3rd-down defense (CIN @ CAR)

Combos
- **Perfect fit** — Bengals T-7th scoring offense meets Panthers 27th scoring defense. Panthers T-6th big-play offense meets Bengals T-30th big-play defense.
- **One-dimensional** — Buccaneers: T-1st rushing offense, 30th passing offense.
- **Funnel** — Dolphins: 7th run defense, 31st pass defense.
- **Glass cannon** — Cowboys: 3rd scoring offense, 31st scoring defense.
- **Firepower on both sides** — Bills 2nd, Bears T-7th in scoring offense.
- **Momentum** — Eagles: 29th scoring offense this season, 11th over the last 4 games.
- Also found: ground and pound twice (ATL @ WAS, both T-4th rushing offense).

### Expander: A vs B scorecard (✓ meets · ~ partly · ✗ misses)
| Standard / concern | A: inside the accordion | B: own arrow on the note row |
|---|---|---|
| One tap model (card tap = open) | ✓ unchanged | ✗ two zones in one card: arrow = notes, card = compare |
| Touch target ≥ 44pt | ✓ whole card ≥ 64px | ✓ only if the arrow is a real 44px button (drawn 52×44) |
| Valid semantics / a11y | ✓ one `aria-expanded` | ~ a button can't sit inside the card `<button>` → card must be split; two `aria-expanded` |
| Text room for the preview (iPhone) | ✓ ~337px | ~ ~285px → more 2-line previews |
| Extra notes found without opening compare | ✗ notes + peek open together | ✓ notes alone |
| Discoverability of "more" | ~ "+2" chip (info only) | ✓ explicit arrow |
| State to keep (§10 rule 6: tabs keep view state) | ✓ reuses `isOpen` in `ScheduleProvider` | ✗ second open state per card, must persist |
| Reduced motion | ✓ reuses the existing height animation | ~ same + a chevron rotate to guard |
| Code size / risk to Home (busiest screen) | ✓ small: notes block in the frame | ✗ card split + new state + new tests |
| Vertical cost (16 cards) | ~ +34–50px per card with a note | ~ +44–50px per card with a note |
| **Tally** | **7 ✓, 2 ~, 1 ✗** | **3 ✓, 4 ~, 3 ✗** |

Other standards (both options): team-color names on the card background 4.85–12.5:1 (need 4.5 ✓, lowest = Buccaneers at the card's left edge); `--subtext` 7.3:1 ✓; gold label 11.8:1 ✓; text ≥ 11px ✓; no animation at rest ✓. Existing miss (not from this work): team record in `--muted` at 10px = 3.9:1.

### Recommendation
**A.** One tap model, no markup surgery, same state, more text room. Weak spot: you can't read the extra notes without the compare peek opening too — acceptable, the notes are the intro to the compare. Revisit B only if people ask for notes without the peek. Tradeoff accepted: "+2" is a hint, not a control.

## Questions for Kobe — please answer (recommendation first)
1. **Expander:** A (recommended) or B?
2. **Max notes:** 3 (recommended — only 1 of 16 games had 4 plain facts) or 5?
3. **Threshold:** top 5 vs bottom 5 (recommended — 10 of 16 games) or top 3 (5 of 16)?
4. **Order:** plain facts first, widest rank gap first; combos fill; **keep 1 of the 3 slots for a combo when one exists** (2 plain + 1 combo); if a game has no plain fact, the best combo is the preview. (recommended) Or: strictly best-gap-first mixed?
5. **Empty:** no row (recommended; 2–3 of 16 games) or a filler line?
6. **NEW — best-vs-best (strength vs strength) as a third plain fact?** Today's rule only shows strong-vs-weak, so **DET @ MIN, the week's marquee game, shows nothing**. Adding top 5 vs top 5 ("Lions: 4th scoring offense vs. Vikings: best scoring defense") fills DET @ MIN and NE @ KC → only IND @ TEN and NYJ @ ARI stay empty. Still a fact, no prediction. Recommend yes. (Study result on this type: 3 of 6 — a coin flip, but we aren't claiming a result.)
7. **NEW — finished games:** the tables move after every game, so a note on a final game would describe a matchup that no longer matches the numbers at kickoff. Recommend: show notes only on **upcoming** games (and live), hide on finals. OK?
8. **NEW — rushing / passing naming:** the headline is yards per carry / net yards per attempt, but the row says "rushing offense". A rank by total rush yards can differ. Recommend: keep the short name on the row, show the value line ("5.1 yds/carry vs. 5.6 allowed") only on the opened card. OK, or name the stat on the row ("yards per carry")?
9. **NEW — combo labels:** "Perfect fit" and "Momentum" lean toward a verdict. Keep (recommend, they're setup words) or rename to "Strengths meet weaknesses" / "Trending: …"?
10. **NEW — branch:** the scorer + study code are **uncommitted** on `feat/matchup-notes-study`, and the simple notes reuse its helpers. Commit the study first (recommend, one commit + its dev note), then build on a new branch off it?

Later (not now): defense "made" stats (sacks, INTs, forced fumbles) → pass-rush and ball-hawk stories; side-stat fallback per story; backtest of weeks 5–14 if the weights come back.

## Final picks — round 6 (Kobe, 2026-12-16)
Mockup: `mockups-r6.html` (same folder; opens on the picked look, other styles still switchable).

**Picked by Kobe in the mockups**
- **Look = V1 text line, full words.** Team nickname in team color, rank bold, stat spelled out ("offense" / "defense", not O / D). Tried short O/D with no names (V6) — went back to full.
- **Order matches the card's sides.** The away team's half of every sentence comes first (it's the left team); "vs." / "meets" are symmetric so flipping is safe. Same-team combos unchanged. Ex: "Bears 30th run defense vs. Bills T-4th rushing offense."
- **Value line split by side** (opened card only): away value left-aligned, home value right-aligned, one row.
- **Gold label on its own line**, stats on the line(s) below (Momentum, Funnel, Glass cannon, Perfect fit, Best vs. best, …).
- **Combos with 2+ pairings: one line per pairing** (Perfect fit = 2 lines).
- **Expander = B, small pill.** Tapping the card opens the compare peek. A small "+2 ▾" pill on the note row (≈22px tall, 11px/800, `--subtext`, rounded) opens only the extra notes; "▴" when open. Invisible hit area ≥ 44×44pt around the pill. Both can be open. Gold ring + glow when either is open.

**Not answered — went with the recommendation (flag to change)**
Max 3 notes · top 5 vs bottom 5 · plain first by widest rank gap + hold 1 slot for a combo · empty game = no row · best vs. best = yes (top 5 vs top 5, gold "Best vs. best" label, after combos in the pool) · notes on upcoming + live games only · short stat name + value line when open · keep "Perfect fit" / "Momentum" · commit the study code first, then a new branch.

**Decided by Claude (flag)**
- **Story clash fix:** a combo claims the story of every offense it names (Eagles Momentum = Eagles Scoring story). If a note already picked holds that story, skip the combo and take the next one. Fixes SEA @ PHI (plain Scoring + Momentum both on the Eagles' scoring offense).
- **B without nested buttons:** the card's button role moves to the team row; the pill is its own `<button>` with `aria-expanded` + `aria-controls`. Second open state (`notesOpen`) lives next to `isOpen` in `ScheduleProvider` and is kept the same way (§10 rule 6).
- **Pushback on record:** round 1 scored A 7✓ vs B 3✓ (card split, second state, more tests). Kobe chose B after trying it; cost accepted.
- V1 has no rank badges, so the red/slate badge contrast miss (white on #e5484d ≈ 3.9:1, on #7c8698 ≈ 3.7:1) doesn't apply here — still worth its own fix on Compare later.
- The brief said "Fri Dec 19"; Dec 19, 2026 is a Saturday. Day headers must come from the game date, never hardcoded.

## Build prompt (paste into Claude Code)
```
Build Home matchup notes (simple). Read first: docs/plans/2026-12-15-home-matchup-notes-simple.md ("Final picks — round 6" wins over anything older in the file) and open docs/plans/2026-12-15-home-matchup-notes-simple/mockups-r6.html — it is the visual spec (defaults = the picked look).

1. Branch: commit the uncommitted study code on feat/matchup-notes-study (one commit + its dev note). Then branch feat/home-matchup-notes off it.
2. Logic in lib/matchupNotes/simple/* (pure, typed): story table, plain facts, best vs. best, combos, story de-dupe (combos claim their offenses' stories), ordering (widest gap first, hold 1 combo slot, max 3), side flip (away first; value line split away/home), wording. All thresholds in lib/matchupNotes/simple/config.ts. Min-games guard (LEAN_CONFIG.minGames). Reuse rankTable / worstRank.
3. Tests: lib/__tests__/matchupNotesCopy.test.ts (ban list will/should/could/expect/feast/trouble/lock/fade + wording shape + "best"/"worst" only for untied 1st/32nd) and unit tests on the Week 15 tables (fixture from week15-facts.ts inputs): expected preview note per game, SEA @ PHI story de-dupe, DET @ MIN best-vs-best only, empty game = no row.
4. UI (option B): notes block inside the MatchupCard frame under the team row (hairline divider, 12px/600 text, gold 11px/800 label on its own line). Closed = 1 preview note + small "+N ▾" pill (44pt invisible hit area). Pill toggles notesOpen (new state next to isOpen in ScheduleProvider); card/team-row tap toggles the compare peek as today. No nested buttons. Notes render only after stats are loaded (no layout jump on return). Hide on finals. Tokens from app/globals.css only — no hardcoded colors.
5. Docs: design-system §9 row, CHANGELOG line, devnote, update this plan's status.
6. Verify: npm run verify green. Don't drive the browser or take screenshots — I check iPhone + iPad portrait/landscape myself.

Ask me before adding a dependency, moving/deleting files, or changing ScheduleProvider beyond adding notesOpen. Stop at a pushed branch — don't merge or deploy until I say okay.
```

## Build outline (built 2026-12-16 — see the dev note)
1. **Logic** `lib/matchupNotes/simple/*`: story table, plain facts, combos, ordering, wording. Pure + typed. Min-games guard (`LEAN_CONFIG.minGames`). Thresholds in one config (`lib/matchupNotes/simple/config.ts`).
2. **Copy test** `lib/__tests__/matchupNotesCopy.test.ts` (ban list + wording shape) + unit tests on the live Week 15 tables (fixture refreshed from `week15-facts.ts` inputs).
3. **UI** notes block in `MatchupCard` frame + open list in `MatchupAccordion` (option picked). Notes computed client-side from the stats `ScheduleProvider` already holds; momentum combos only when last-4 rows are loaded (never a spinner for them).
4. **Docs** design-system §9 row, CHANGELOG bullet, dev note, HANDOFF.
5. **Verify** `npm run verify` green; Kobe checks iPhone + iPad portrait/landscape.

## Risks
- Row appears after stats load → card height jumps on first paint. Fix to decide in build: render the note row only once stats are in, and keep layout stable on return (stats stay in memory per §10 rule 7). Verify, don't assume.
- Whole-card tap must keep working over the note text (A): note stays inside the card button; button name gets longer (WCAG 2.5.3 still met — it matches visible text).
- Stats freshness is 10 min (CLAUDE.md table); notes inherit it.
- Combos are three or four extra rule sets to get right and test; start with the ones shown here, add the rest later.
- 16 cards × a note row = ~600–800px more scroll per week. Acceptable (document scroll), but watch it.
