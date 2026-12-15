# Decisions — prop row arrows (2026-12-14)

| # | Decision | Why |
|---|---|---|
| 1 | **Option A** — split block under the header (over B: split on line 2, under the pill) | Kobe's pick after the mockup round. A makes the split the first thing read on no-lean cards. |
| 2 | **Green = over, red = under** for ▲ / ▼ row icons, the split and the legend | Kobe's call; matches the line arrow (`PropLine`). Shape + word always present, so not color alone. Flagged risk: green can read as "bet this" — the caption keeps "not tested" and the split never shows next to a lean. |
| 3 | Split shows only where the tally did (no lean + Data only), never with a lean | A % next to a lean pill would read as a second, untested lean. |
| 4 | **Weather strip = fact only** (no arrow, no vote, never moves a lean) | No past-game weather history to test against. |
| 5 | Gusts, not "wind" | ESPN's forecast has `gust`, no steady wind speed (mockup showed both; checked live 2026-12-15). |
| 6 | "Indoors" from ESPN Core `venues/{id}.indoor`, memory-cached per stadium | Site summary has no roof flag; dome games have no forecast, so "no weather" ≠ "indoors". No new dependency, 1 extra ESPN call per stadium per server restart. |
| 7 | Strip hidden once the game starts | Forecast is pregame-only in ESPN; a stale forecast mid-game misleads. |
| 8 | Strip on every card on the game screen too (same game → same line on each card) | Matches the mockup Kobe picked. Note-level: easy to drop to the prop page only if it reads as noise. |
| 9 | **Dense rows + 18px icons** (Kobe's two mockup comments, 2026-12-14: "dense like how it used to be, no space between each signal" · "make the arrows smaller") | One `WHY_BOX` per group with hairline dividers; page rows keep 44px (tap targets), preview rows 36px (not tappable — the card is the link). |
| 10 | **Weather once per game** (Kobe, 2026-12-15, after seeing it live: "a little noisy on a preview") — supersedes #8: off the game screen's prop previews; one framed strip at the top of the game screen above the lines; Market card's Weather row removed; prop page keeps it | Same fact on every card was noise; weather belongs to the game, next to the lines. |
| 11 | **SoFi = Indoors** via `COVERED_VENUE_IDS` (ESPN venue id 7065) | ESPN says `indoor: false` + a forecast; its fixed roof keeps wind / rain off the field. Retractable roofs stay as ESPN says (open-roof days unknown). |
