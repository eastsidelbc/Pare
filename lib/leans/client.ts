/**
 * Leans client data — fetch + hooks for /api/leans/data, /api/leans/market and /api/schedule.
 *
 * One in-memory copy per request key for `data.cacheTtlMs` (10 min, the server's
 * window), shared by every Leans screen in the session: list → game → prop →
 * back never refetches. A failed fetch is not cached (the next mount retries). An open tab
 * re-asks for the bundle when you come back to it after that window (props grade game by game).
 *
 * The last loaded value per key is also kept (any age), and each hook starts from it, so a
 * tab return or Back renders full data on its first frame; a stale copy refreshes behind it.
 * Only team abbreviations, event ids and week numbers go over the wire — no user data.
 */

'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { isDataStale } from '@/lib/hooks/useRefreshOnReturn';
import { reviveMatchups, type SerializedMatchup } from '@/lib/liveClient';
import type { Matchup } from '@/lib/schedule';
import { LEAN_CONFIG } from './config';
import type { GameMarket } from './market';
import type { GamePropLine } from './propLines';
import { hydrateBundle } from './tables';
import type { LeansBundle } from './types';

interface Entry<T> {
  at: number;
  promise: Promise<T>;
}

/** The last value a key loaded, and when (kept past the TTL: it's what a return shows first). */
export interface Kept<T> {
  at: number;
  value: T;
}

function memo<T>() {
  const map = new Map<string, Entry<T>>();
  const kept = new Map<string, Kept<T>>();
  const get = (key: string, load: () => Promise<T>): Promise<T> => {
    const hit = map.get(key);
    if (hit && Date.now() - hit.at < LEAN_CONFIG.data.cacheTtlMs) return hit.promise;
    const promise = load().then(
      (value) => {
        kept.set(key, { at: Date.now(), value });
        return value;
      },
      (err: unknown) => {
        map.delete(key);
        throw err;
      },
    );
    map.set(key, { at: Date.now(), promise });
    return promise;
  };
  return { get, peek: (key: string): Kept<T> | undefined => kept.get(key) };
}

const bundles = memo<LeansBundle>();
const weeks = memo<Matchup[]>();
const markets = memo<GameMarket | null>();
const propWeeks = memo<Record<string, GamePropLine[]>>();

async function json<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Stable request key: unique, sorted team abbreviations. */
export function teamsKey(teams: readonly string[]): string {
  return [...new Set(teams)].sort().join(',');
}

export function fetchLeansBundle(teams: readonly string[]): Promise<LeansBundle> {
  const key = teamsKey(teams);
  return bundles.get(key, async () => hydrateBundle(await json<LeansBundle>(`/api/leans/data?teams=${encodeURIComponent(key)}`)));
}

export function fetchWeekMatchups(week: number): Promise<Matchup[]> {
  return weeks.get(String(week), async () => reviveMatchups((await json<{ matchups: SerializedMatchup[] }>(`/api/schedule?week=${week}`)).matchups));
}

export function fetchGameMarket(eventId: string): Promise<GameMarket | null> {
  return markets.get(eventId, () => json<GameMarket | null>(`/api/leans/market?event=${encodeURIComponent(eventId)}`));
}

/** Kept copies (lib/leans/client.ts header): what a hook shows on its first render. */
export const peekLeansBundle = (teams: readonly string[]) => bundles.peek(teamsKey(teams));
export const peekGameMarket = (eventId: string) => markets.peek(eventId);
export const peekWeekPropLines = (week: number) => propWeeks.peek(String(week));
export const peekWeekMatchups = (week: number) => weeks.peek(String(week));

/** Market facts for one game (lib/leans/market.ts); null while loading, on failure, or with no ESPN event. */
/** The game's market facts + whether the request has settled (loaded or failed). */
export function useGameMarketLoad(eventId: string | null): { market: GameMarket | null; settled: boolean } {
  const [loaded, setLoaded] = useState<{ id: string; market: GameMarket | null } | null>(() => {
    const kept = eventId ? peekGameMarket(eventId) : undefined;
    return eventId && kept ? { id: eventId, market: kept.value } : null;
  });
  useEffect(() => {
    if (!eventId) return;
    let alive = true;
    fetchGameMarket(eventId)
      .then((market) => alive && setLoaded((prev) => (prev?.id === eventId && prev.market === market ? prev : { id: eventId, market })))
      .catch(() => alive && setLoaded({ id: eventId, market: null }));
    return () => {
      alive = false;
    };
  }, [eventId]);
  const mine = loaded && loaded.id === eventId ? loaded : null;
  return { market: mine?.market ?? null, settled: !eventId || mine !== null };
}

export function useGameMarket(eventId: string | null): GameMarket | null {
  return useGameMarketLoad(eventId).market;
}

export function fetchWeekPropLines(week: number): Promise<Record<string, GamePropLine[]>> {
  return propWeeks.get(String(week), async () => (await json<{ games: Record<string, GamePropLine[]> }>(`/api/leans/props?week=${week}`)).games);
}

/** The book's prop lines for every game of a week, keyed by Matchup id. */
export function useWeekPropLines(week: number | null): { lines: Record<string, GamePropLine[]> | null; state: LoadState } {
  const [loaded, setLoaded] = useState<{ week: number; lines: Record<string, GamePropLine[]> } | null>(() => {
    const kept = week != null ? peekWeekPropLines(week) : undefined;
    return week != null && kept ? { week, lines: kept.value } : null;
  });
  const [failed, setFailed] = useState<number | null>(null);
  useEffect(() => {
    if (week == null) return;
    let alive = true;
    fetchWeekPropLines(week)
      .then((lines) => alive && setLoaded((prev) => (prev?.week === week && prev.lines === lines ? prev : { week, lines })))
      .catch(() => alive && setFailed(week));
    return () => {
      alive = false;
    };
  }, [week]);
  const lines = loaded && loaded.week === week ? loaded.lines : null;
  return { lines, state: lines ? 'ready' : failed === week ? 'error' : 'loading' };
}

export type LoadState = 'loading' | 'ready' | 'error';

/**
 * The Props board's load state: ready only once the week's games, its prop lines AND the bundle
 * for exactly those teams are in (an older bundle would build an empty board for a moment).
 */
export function propsLoadState(s: { gamesStatus: 'loading' | 'ready' | 'empty'; linesState: LoadState; bundleState: LoadState }): LoadState {
  if (s.linesState === 'error' || s.bundleState === 'error') return 'error';
  return s.gamesStatus !== 'loading' && s.linesState === 'ready' && s.bundleState === 'ready' ? 'ready' : 'loading';
}

/**
 * The bundle for these teams. While a new team set loads, the previous bundle stays
 * on screen (league-wide parts are identical; only the players differ).
 *
 * Coming back to the tab / app after `data.cacheTtlMs` re-asks (the memo has expired by then),
 * so props graded since show up — the old bundle stays on screen meanwhile. No polling (§9.8).
 */
export function useLeansBundle(teams: readonly string[]): { bundle: LeansBundle | null; state: LoadState } {
  const key = teamsKey(teams);
  const [first] = useState(() => {
    const kept = bundles.peek(key);
    return kept ? { loaded: { key, bundle: kept.value }, at: kept.at } : null;
  });
  const [loaded, setLoaded] = useState<{ key: string; bundle: LeansBundle } | null>(first?.loaded ?? null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const loadedAt = useRef(first?.at ?? Date.now());
  useEffect(() => {
    let alive = true;
    fetchLeansBundle(key ? key.split(',') : [])
      .then((bundle) => {
        if (!alive) return;
        loadedAt.current = bundles.peek(key)?.at ?? Date.now();
        setLoaded((prev) => (prev?.key === key && prev.bundle === bundle ? prev : { key, bundle }));
      })
      .catch(() => alive && setFailedKey(key));
    return () => {
      alive = false;
    };
  }, [key, round]);
  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState !== 'visible' || !isDataStale(loadedAt.current, Date.now(), LEAN_CONFIG.data.cacheTtlMs)) return;
      loadedAt.current = Date.now(); // one re-ask per return
      setRound((r) => r + 1);
    };
    // `pageshow` covers iOS Safari restoring the page from its back/forward cache.
    const onPageShow = (e: PageTransitionEvent) => e.persisted && onReturn();
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);
  const state: LoadState = loaded?.key === key ? 'ready' : failedKey === key ? 'error' : 'loading';
  return { bundle: loaded?.bundle ?? null, state };
}

/** The week a Matchup id belongs to ("2026-w7-ATL-LV" → 7), or null. */
export function weekOfGameId(id: string): number | null {
  const m = /^\d{4}-w(\d{1,2})-[A-Z]{2,3}-[A-Z]{2,3}$/.exec(id);
  return m ? Number(m[1]) : null;
}

/** Remembered Leans week for this session (list ↔ game screen keeps its place). */
let rememberedWeek: number | null = null;

export function useLeansWeek(fallback: number): [number, (w: number) => void] {
  const [week, setWeek] = useState(() => rememberedWeek ?? fallback);
  const set = useMemo(
    () => (w: number) => {
      rememberedWeek = w;
      setWeek(w);
    },
    [],
  );
  return [week, set];
}
