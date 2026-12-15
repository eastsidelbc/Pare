/**
 * Leans market facts — server side (Wave B1). One shared copy per game for
 * `MARKET_TTL_MS` (lines move slowly pregame; the list page reads many games at once),
 * last good copy on an ESPN failure (`createKeyedCache`). Three ESPN calls per game:
 * Core odds + site summary (`gameInfo` weather / venue) + Core predictor (ESPN's model). Never nested in
 * another cache. Plus, once per stadium per process, Core `/venues/{id}` for the `indoor` flag (the
 * prop card's weather strip says "Indoors"; a roof doesn't change, so successes stay in memory).
 */
import 'server-only';
import { createKeyedCache } from '@/lib/apiCache';
import { parseMarket, parseModel, type EspnCoreOdds, type EspnGameInfo, type EspnPredictor, type GameMarket } from './market';

const CORE = 'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl';
const SITE = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';
export const MARKET_TTL_MS = 5 * 60_000;
const TIMEOUT_MS = 5_000;

const markets = createKeyedCache<GameMarket | null>({ ttlMs: MARKET_TTL_MS, max: 400 });
/** Venue id → indoor. Successes only; ~32 stadiums + international sites. */
const indoorByVenue = new Map<string, boolean>();
const INDOOR_MAX = 64;

async function venueIndoor(id: string | undefined): Promise<boolean | null> {
  if (!id || !/^\d+$/.test(id)) return null;
  const known = indoorByVenue.get(id);
  if (known !== undefined) return known;
  const v = await json<{ indoor?: boolean }>(`${CORE}/venues/${id}`).catch(() => null);
  if (typeof v?.indoor !== 'boolean') return null;
  if (indoorByVenue.size >= INDOOR_MAX) indoorByVenue.clear();
  indoorByVenue.set(id, v.indoor);
  return v.indoor;
}

async function json<T>(url: string): Promise<T | null> {
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`ESPN ${res.status}`);
  return (await res.json()) as T;
}

export function getGameMarket(eventId: string): Promise<GameMarket | null> {
  return markets.get(
    eventId,
    async () => {
      const [odds, info, predictor] = await Promise.all([
        json<EspnCoreOdds>(`${CORE}/events/${eventId}/competitions/${eventId}/odds`),
        // Weather/venue + ESPN's model are nice-to-have: their failure must not lose the lines.
        json<EspnGameInfo>(`${SITE}/summary?event=${eventId}`).catch(() => null),
        json<EspnPredictor>(`${CORE}/events/${eventId}/competitions/${eventId}/predictor`).catch(() => null),
      ]);
      const market = parseMarket(odds, info, await venueIndoor(info?.gameInfo?.venue?.id));
      const model = parseModel(predictor);
      return market && model ? { ...market, model } : market;
    },
    'leans:market',
  );
}
