# Weather once per game + SoFi indoors (2026-12-15)

Branch `ui/game-weather-strip`. Follows `docs/devnotes/2026-12-15-prop-row-arrows.md`; decisions #10–11 in
`docs/plans/2026-12-14-prop-row-arrows/DECISIONS.md`.

## Why

Kobe, after the live ship: the strip on every prop preview of a game was noisy (same game → same line), and a
SoFi game showed a forecast although SoFi has a roof. ESPN lists SoFi (venue 7065) `indoor: false` with a forecast.

## What changed

- `components/leans/GameView.tsx`: no `weather` on the prop previews; one `WeatherStrip framed` above `GameLinesCard`.
- `components/leans/WeatherStrip.tsx`: `framed` variant (own `LIST_CARD`); rewritten in repo quote style (the
  first version had been reformatted with double quotes).
- `components/leans/MarketCard.tsx`: Weather row removed (the strip shows it).
- `lib/leans/weather.ts`: `COVERED_VENUE_IDS` (SoFi) → "Indoors"; `lib/leans/market.ts` venue carries `id`.
- Prop page unchanged (strip on its one card).

## Verified

Unit: SoFi → indoor, framed render, Market card has no weather row. `npm run verify` before ship.

## Risks

Retractable roofs follow ESPN (`indoor: true`) even on open-roof days. A new covered stadium needs its id added.
