# Prop cards — weather on top, over / under split, right-side row icons (2026-12-14)

Folder: `docs/plans/2026-12-14-prop-row-arrows/` (PROMPT, DECISIONS, HANDOFF).
Mockups: Claude canvas "Prop cards: weather on top, over/under split, right-side arrows"
(https://claude.ai/artifact/W65sKEyEeZgj4PF3w4e5iw — boards "A + weather" iPhone 393 / iPad 834, "B" for comparison).
Kobe picked **A + weather**.

## Scope (display only — lean math, thresholds, tally votes unchanged)

1. **Row icons** — the corner badge moves to the row's right end: 18px tinted circle after the value.
   Rows go dense (Kobe's mockup comments): one shared dark box per group, hairline dividers, no gaps.
   ▲ green / ▼ red on no-lean + Data-only props; ✓ green / ⚠ grey on lean props; facts none. sr-only words kept.
2. **Over / under split** — on no-lean + Data-only props (where the tally showed), a box right under the header:
   "▲ Over 71%" green · "Under 29% ▼" red · green/red bar · caption "5 of 7 data points point over · not tested".
   Same one-vote-per-idea count as the old tally (`tallyOf`), now with `total` + `upPct`.
3. **Weather strip** — top of every prop card (game screen + prop page), pregame only:
   "Gusts 14 mph · 51° · 49% rain · Forecast" or "Indoors · Ford Field". Fact, no arrow, never a signal.
   - Weather: ESPN summary `gameInfo.weather` (already in `/api/leans/market`).
   - Indoors: ESPN Core `/venues/{id}` `indoor` (summary has no roof flag; dome games have no weather) —
     fetched once per stadium per server process in `lib/leans/marketServer.ts`.

## Files

`lib/leans/propChecks/core.ts` (Tally) · `lib/leans/market.ts` + `marketServer.ts` (venue.indoor) ·
`lib/leans/weather.ts` (new) · `components/leans/{CheckRows,PropCard,WeatherStrip(new),PropChecksView,PropDetailView,PropScreen,GameView}.tsx` ·
tests · `docs/design-system.md` §9.5 · `docs/data-catalog.md`.

## Done when

`npm run verify` green · iPhone 393 + iPad 834 · split hidden with a lean · strip hidden after kickoff ·
no color-only meaning (shape + word on every arrow) · CHANGELOG + dev note + HANDOFF.
