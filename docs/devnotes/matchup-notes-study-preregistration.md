# Matchup Notes — pre-registration (Week 14, 2026)

Written 2026-12-16T02:44:21.294Z by `scripts/matchup-notes-study.ts prereg`, BEFORE any Week 14 score or box score was fetched.
SHA-256 + timestamp: `docs/devnotes/matchup-notes-study/prereg-hash.log`. This file is never edited after that hash. Full scores for every game: `docs/devnotes/matchup-notes-study/w14-pregame.json`.

## Data (no leakage)
- Pre-game tables rebuilt from ESPN box scores of weeks 1–13 only (`lib/matchupNotes/seasonRows.ts`): 32 offense / 32 defense rows, last-4 = each team's last 4 games played by Week 13.
- The Week 14 scoreboard was read for team pairings only; scores were dropped before saving (`.cache/matchup-notes/2026/w14-schedule-no-scores.json`).
- Box scores have no passer rating (yards are net of sacks) and no explosive plays, so notes on those two stats cannot fire in this study (they can on the live tables).
- Scorer: `lib/matchupNotes/notes.ts`, knobs `lib/matchupNotes/config.ts` (cutoff 0.45, 5 tracked, ≤ 3 per offense, min games 4).

## Claims (fixed now, graded later)
- Offense vs. weak defense (`pairing`): the offense's stat in the game is ABOVE its own pre-game per-game average (rates: season rate).
- Strength vs. strength, and strong defense vs. weak offense (`defense-edge`): the offense's stat is BELOW its own pre-game average.
- Defensive grind: total points BELOW the sum of both teams' pre-game points-scored averages. Shootout / mirror: ABOVE that sum (the mirror uses its own stat).
- Turnover notes: the team with the better pre-game turnover margin per game wins the game's turnover battle (fewer giveaways). Equal giveaways = no result.
- Momentum clash: the improving unit beats its own pre-game SEASON average (offense above / defense allows below).
- Spotlight: strong offense above its average, weak offense below; strong defense allows below its average, weak defense above.
- Single-team styles (glass cannon, stalls in the red zone, chain mover, clock eater, one-dimensional, funnel, bend-don't-break): the claim printed under each note.
- No result (excluded from every count, reported): a stat with no denominator in the game (e.g. 0 red-zone trips), an exact tie with the baseline.

## Control (luck baseline)
For every graded note, the SAME claim is applied to every Week 14 team-game (e.g. "team X scores below its own average" for all ~30 team-games; game-level claims for all 15 games). Its hit share = that note's base rate. Expected hits = sum of the base rates of the graded notes; we compare actual hits with that.

## Pass bar (proposed — Kobe approves before grading)
- Graded set = the above-cutoff notes in the 3 games (below-cutoff notes are reported, not judged).
- **FAIL (formula looks broken):** hits ≤ expected hits from the control (no better than luck).
- **PASS (smoke test only):** hit rate ≥ the control's average base rate + 15 percentage points.
- In between: **INCONCLUSIVE.**
- Every rate is reported as "k of n" with a Wilson 95% range. Honest limit: with ~10 graded notes the range is about ±30 points, so this can catch a broken formula, not prove a good one. A pass only earns the Weeks 5–14 backtest; it does not ship anything.

## The 3 picks
### 1 · biggest mismatch (highest top-note score)

**Los Angeles Rams @ San Francisco 49ers (event 401873120, 2026-12-13)** — status `notes`

1. **0.919** · strength-vs-strength · family `moving-ball` · Strength vs. strength: the 49ers' 1st-ranked scoring offense vs. the Rams' 6th-ranked scoring defense.
   - Claim: In this game the 49ers finish below their pre-game average in points (30.75).
2. **0.843** · strength-vs-strength · family `red-zone` · Strength vs. strength: the 49ers' 1st-ranked red-zone offense (TD %) vs. the Rams' 3rd-ranked red-zone defense (TD %).
   - Claim: In this game the 49ers finish below their pre-game average in red zone td % (79.07).
3. **0.819** · strength-vs-strength · family `run` · Strength vs. strength: the Rams' 3rd-ranked run game (yards per carry) vs. the 49ers' 2nd-ranked run defense (yards per carry).
   - Claim: In this game the Rams finish below their pre-game average in yards/attempt (4.72).
4. **0.781** · strength-vs-strength · family `downs` · Strength vs. strength: the 49ers' 1st-ranked 3rd-down offense vs. the Rams' 4th-ranked 3rd-down defense.
   - Claim: In this game the 49ers finish below their pre-game average in 3rd down % (51.5).
5. **0.675** · clock-eater · family `possession` · Clock eater: the Rams' offense is 2nd-ranked in time of possession and 4th-ranked in rush attempts.
   - Claim: In this game the Rams finish above their pre-game average in time of possession (32.75).

### 2 · strength vs. strength (highest-scoring strength-vs-strength note among the other games)

**Kansas City Chiefs @ Cincinnati Bengals (event 401873119, 2026-12-13)** — status `notes`

1. **0.903** · strength-vs-strength · family `moving-ball` · Strength vs. strength: the Bengals' 7th-ranked scoring offense vs. the Chiefs' 1st-ranked scoring defense.
   - Claim: In this game the Bengals finish below their pre-game average in points (27.25).
2. **0.815** · strength-vs-strength · family `red-zone` · Strength vs. strength: the Bengals' 5th-ranked red-zone offense (TD %) vs. the Chiefs' 1st-ranked red-zone defense (TD %).
   - Claim: In this game the Bengals finish below their pre-game average in red zone td % (68.89).
3. **0.740** · one-dimensional · family `run-pass-split` · One-dimensional: the Bengals' offense is 4th-ranked through the air (yards per pass) but 5th-worst on the ground.
   - Claim: In this game the Bengals finish below their pre-game average in yards/attempt (3.74).
4. **0.728** · pairing · family `run` · The Chiefs' 4th-ranked run game (yards per carry) vs. the Bengals' 3rd-worst run defense (yards per carry).
   - Claim: In this game the Chiefs finish above their pre-game average in yards/attempt (4.67).
5. **0.702** · pairing · family `moving-ball` · The Chiefs' 2nd-ranked offense in yards per play vs. the Bengals' 7th-worst defense in yards per play.
   - Claim: In this game the Chiefs finish above their pre-game average in yards per play (6.19).

### 3 · even matchup (NO even game — fallback: lowest top score)

**Indianapolis Colts @ Philadelphia Eagles (event 401873114, 2026-12-13)** — status `notes`

1. **0.537** · defense-edge · family `downs` · The Colts' T-5th-ranked 3rd-down defense vs. the Eagles' 9th-worst 3rd-down offense.
   - Claim: In this game the Eagles finish below their pre-game average in 3rd down % (36).
2. **0.435** (below cutoff) · defense-edge · family `moving-ball` · The Colts' T-8th-ranked defense in completion % allowed vs. the Eagles' 3rd-worst offense in completion %.
   - Claim: In this game the Eagles finish below their pre-game average in completion % (59).
3. **0.430** (below cutoff) · pairing · family `red-zone` · The Eagles' 3rd-ranked red-zone offense (TD %) vs. the Colts' 16th-worst red-zone defense (TD %).
   - Claim: In this game the Eagles finish above their pre-game average in red zone td % (70.37).
4. **0.393** (below cutoff) · defense-edge · family `moving-ball` · The Eagles' 15th-worst defense in yards per play vs. the Colts' 2nd-worst offense in yards per play.
   - Claim: In this game the Colts finish below their pre-game average in yards per play (4.62).
5. **0.374** (below cutoff) · pairing · family `run` · The Colts' 12th-ranked rushing offense vs. the Eagles' 7th-worst run defense.
   - Claim: In this game the Colts finish above their pre-game average in rushing yards (119.58).

## Every Week 14 game (pick audit)

| Game | Status | Top score | Top note |
|---|---|---|---|
| LAR @ SF | notes | 0.919 | Strength vs. strength: the 49ers' 1st-ranked scoring offense vs. the Rams' 6th-ranked scoring defense. |
| KC @ CIN | notes | 0.903 | Strength vs. strength: the Bengals' 7th-ranked scoring offense vs. the Chiefs' 1st-ranked scoring defense. |
| TEN @ DET | notes | 0.871 | The Lions' 2nd-ranked pass offense (net yards per attempt) vs. the Titans' worst pass defense (net yards per attempt). |
| PIT @ JAX | notes | 0.871 | Strength vs. strength: the Jaguars' 5th-ranked scoring offense vs. the Steelers' 5th-ranked scoring defense. |
| BUF @ GB | notes | 0.813 | Strength vs. strength: the Bills' 5th-ranked pass offense (net yards per attempt) vs. the Packers' 3rd-ranked pass defense (net yards per attempt). |
| CHI @ MIA | notes | 0.806 | The Bears' 7th-ranked scoring defense vs. the Dolphins' worst scoring offense. |
| TB @ BAL | notes | 0.805 | Strength vs. strength: the Buccaneers' 1st-ranked run game (yards per carry) vs. the Ravens' 5th-ranked run defense (yards per carry). |
| MIN @ NE | notes | 0.798 | Strength vs. strength: the Patriots' 7th-ranked pass offense (net yards per attempt) vs. the Vikings' 2nd-ranked pass defense (net yards per attempt). |
| HOU @ WAS | notes | 0.781 | Turnover battle, strength vs. strength: the Texans' 1st-ranked ball security (fewest giveaways) vs. the Commanders' T-4th-ranked takeaway defense. |
| DEN @ NYJ | notes | 0.729 | Funnel: the Broncos' defense is 5th-ranked against the pass but 8th-worst against the run; the Jets' run offense ranks 20th. |
| NO @ CAR | notes | 0.696 | Turnover battle: the Panthers' T-4th-ranked takeaway defense vs. the Saints' 3rd-worst ball security. |
| NYG @ SEA | notes | 0.695 | The Seahawks' 1st-ranked run defense (yards per carry) vs. the Giants' 7th-worst run game (yards per carry). |
| ATL @ CLE | notes | 0.694 | The Browns' T-9th-ranked scoring defense vs. the Falcons' 3rd-worst scoring offense. |
| LAC @ LV | notes | 0.619 | Turnover battle: the Raiders' T-8th-ranked takeaway defense vs. the Chargers' 2nd-worst ball security. |
| IND @ PHI | notes | 0.537 | The Colts' T-5th-ranked 3rd-down defense vs. the Eagles' 9th-worst 3rd-down offense. |
