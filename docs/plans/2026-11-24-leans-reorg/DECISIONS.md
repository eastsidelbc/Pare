# Leans reorg — decision log (2026-11-24)

Design canvas: https://claude.ai/artifact/X9gdCcf7EBQRfBjyqG81ve (pages Round 1 → Final · V3)

## Problem (live pare.gg/leans, Week 11)
- 44 prop rows above the games, sorted alphabetically; games start ~5 screens down
- Same player repeated on 2–3 rows; props sit far from their game card
- Bugs: stray "0" in game lean badges ("Data leans BUF 0"), Moneyline column always "—", props shown for players tagged OUT (Brock Bowers, Dalton Kincaid)

## Rounds
- **R1**: A toggle / B game-first with a carousel / C capped list. Kobe liked B's carousel and wanted a Games | Props tab with props sorted strongest-first.
- **R2**: five hybrids (A carousel on top, B toggle in header + ranked board, C big carousel, D filters, E grid). **Picked B.**
- **R3**: B final + iPad; fixes: 44pt week arrows and toggle, rank-number contrast 3.9 → 6.1:1, 21+ line moved under the board.
- **R4**: Over/Under visuals: V1 colored pills / V2 arrow tiles / V3 line blocks. **Picked V3** (sportsbook-style line block: ↑ OVER / big line / stat).

## Locked
- Header: Games | Props toggle replaces the "Pare LEANS" title; WeekControl stays; ★ and gear dropped from the Leans header only (still on Home)
- Games tab: "Strongest · 4 of last 4" carousel, then the day groups of games
- Props tab: Over/Under filter + split bar; tiers Strongest (4/4) and Solid (3/4); rows numbered 1…N; V3 line blocks; direction-colored hit dots; gold top-3 ranks
- Colors: green ↑ OVER / red ↓ UNDER (new tokens + design-system amendment); gold stays "4 of 4"; never color alone (arrow + word always)
- iPad: games 2-across, tiers side by side

## Later
- A real strength score to rank inside a tier (e.g. average margin vs the line)
