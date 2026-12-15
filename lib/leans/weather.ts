/**
 * Weather fact for the prop card strip (plan docs/plans/2026-12-14-prop-row-arrows.md). Pregame
 * only: ESPN's forecast (`GameMarket.weather`, from the site summary) or "Indoors" when the venue
 * has a roof (`GameMarket.venue.indoor`, Core venues). A fact, never a signal: no weather history
 * exists to test it against, so it carries no arrow and never moves a lean.
 */
import type { GameMarket } from './market';

export type WeatherFact =
  | { kind: 'indoor'; venue: string }
  | { kind: 'outdoor'; venue: string | null; tempF: number | null; gustMph: number | null; precipPct: number | null };

/** null = game started, no market yet, or nothing to say (no forecast, roof unknown). */
export function weatherFact(market: GameMarket | null | undefined, started: boolean): WeatherFact | null {
  if (started || !market) return null;
  if (market.venue?.indoor) return { kind: 'indoor', venue: market.venue.name };
  const w = market.weather;
  if (!w) return null;
  const r = (n: number | null) => (n === null ? null : Math.round(n));
  const fact = { tempF: r(w.tempF), gustMph: r(w.gustMph), precipPct: r(w.precipPct) };
  if (fact.tempF === null && fact.gustMph === null && fact.precipPct === null) return null;
  return { kind: 'outdoor', venue: market.venue?.name ?? null, ...fact };
}
