/**
 * Prop price log (Round 04 A5) — snapshot every posted prop's OPENING and CURRENT PREGAME line +
 * prices for one week into `.cache/leans-price-log/<season>/w<week>.jsonl` (gitignored: `/.cache/`).
 * Every type in `PROP_TYPES` (incl. one-way 31 / 32 / 33: the "yes" price). Rows: lib/leans/priceLog.ts.
 *
 *   npx vite-node --config vitest.config.ts scripts/leans-price-log.ts <season> <week> [--dry-run]
 *   npx vite-node --config vitest.config.ts scripts/leans-price-log.ts --current [--dry-run]
 *
 * `--current` = ESPN's current regular-season week + the next one (next week's openers post early);
 * outside the regular season it logs nothing and exits 0. That's the scheduled run (pm2
 * `leans-price-log` in ecosystem.config.cjs, Mac mini).
 *
 * - Idempotent: a row is appended only when a line / price changed since the last row for that
 *   game · player · stat, so running it twice in a row adds nothing.
 * - Stops reading `current` at kickoff (time passed, or the scoreboard says the game isn't pregame):
 *   after that only a changed opener is logged.
 * - ESPN only (the same Core odds → propBets feed the app reads), 4 games at a time, timeouts.
 *   No Sleeper, no user data. Scheduled (Kobe, 2026-12-14): see ecosystem.config.cjs `leans-price-log`.
 */
import { existsSync, mkdirSync, readFileSync, appendFileSync } from 'node:fs';
import { join as joinPath } from 'node:path';
import { mapEspnScoreboard, type EspnScoreboard } from '@/lib/espnScoreboard';
import { lastRows, snapshotRows, type PriceLogRow } from '@/lib/leans/priceLog';
import { parseBookLines, type EspnPropBet } from '@/lib/leans/propLines';

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';
const CORE = 'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl';
const TIMEOUT_MS = 15_000;
const MAX_PAGES = 5;
const CONCURRENCY = 4;

interface OddsItem {
  provider?: { name?: string };
  propBets?: { $ref?: string };
}
interface Paged<T> {
  items?: T[];
  pageCount?: number;
}

async function json<T>(url: string): Promise<T | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 404) return null;
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 2_000 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`ESPN ${res.status} ${url}`);
    return (await res.json()) as T;
  }
  throw new Error(`ESPN 429 (gave up) ${url}`);
}

/** Every propBets item of a game's first pregame book (in-game "live" books skipped). */
async function propItems(eventId: string): Promise<EspnPropBet[]> {
  const odds = await json<Paged<OddsItem>>(`${CORE}/events/${eventId}/competitions/${eventId}/odds`);
  const book = (odds?.items ?? []).find((o) => !/live/i.test(o.provider?.name ?? '') && o.propBets?.$ref);
  const ref = book?.propBets?.$ref?.replace(/^http:/, 'https:');
  if (!ref) return [];
  const base = `${ref}${ref.includes('?') ? '&' : '?'}limit=1000`;
  const first = await json<Paged<EspnPropBet>>(`${base}&page=1`);
  const pages = Math.min(first?.pageCount ?? 1, MAX_PAGES);
  const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => json<Paged<EspnPropBet>>(`${base}&page=${i + 2}`)));
  return [first, ...rest].flatMap((p) => p?.items ?? []);
}

/** ESPN's current week (default scoreboard): regular season only; this week + the next (≤ 18). */
async function currentWeeks(): Promise<{ season: number; weeks: number[] } | null> {
  const board = await json<{ season?: { year?: number; type?: number }; week?: { number?: number } }>(`${SITE}/scoreboard`);
  const season = board?.season?.year;
  const week = board?.week?.number;
  if (board?.season?.type !== 2 || !Number.isInteger(season) || !Number.isInteger(week)) return null;
  return { season: season as number, weeks: [week as number, (week as number) + 1].filter((w) => w >= 1 && w <= 18) };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const dry = args.includes('--dry-run');
  if (args.includes('--current')) {
    const cur = await currentWeeks();
    if (!cur) {
      console.log(`${new Date().toISOString()} not the regular season — nothing to log`);
      return;
    }
    for (const w of cur.weeks) await logWeek(cur.season, w, dry);
    return;
  }
  const [season, week] = args.filter((a) => !a.startsWith('--')).map(Number);
  if (!Number.isInteger(season) || !Number.isInteger(week) || week < 1 || week > 22) {
    console.error('usage: scripts/leans-price-log.ts <season> <week> [--dry-run] | --current [--dry-run]');
    process.exit(2);
  }
  await logWeek(season, week, dry);
}

async function logWeek(season: number, week: number, dry: boolean): Promise<void> {
  console.log(`${new Date().toISOString()} ${season} week ${week}`);
  const board = await json<EspnScoreboard>(`${SITE}/scoreboard?seasontype=2&week=${week}&dates=${season}`);
  const games = (board ? mapEspnScoreboard(board, week) : []).filter((m) => m.espnEventId);
  const file = joinPath(process.cwd(), '.cache', 'leans-price-log', String(season), `w${week}.jsonl`);
  const last = lastRows(existsSync(file) ? readFileSync(file, 'utf8') : '');
  const at = new Date();

  const rows: PriceLogRow[] = [];
  const summary: string[] = [];
  for (let i = 0; i < games.length; i += CONCURRENCY) {
    const batch = games.slice(i, i + CONCURRENCY);
    const fetched = await Promise.all(batch.map(async (m) => ({ m, items: await propItems(m.espnEventId as string).catch((err: unknown) => (console.warn(`${m.away.abbr} @ ${m.home.abbr}: ${String(err)}`), null)) })));
    for (const { m, items } of fetched) {
      if (!items) continue;
      const lines = parseBookLines(items);
      const started = m.state !== 'pre' || at.getTime() >= m.kickoff.getTime();
      const add = snapshotRows({ season, week, eventId: m.espnEventId as string, away: m.away.abbr, home: m.home.abbr, kickoff: m.kickoff }, lines, at, last, started);
      rows.push(...add);
      summary.push(`${m.away.abbr} @ ${m.home.abbr}: ${lines.length} lines, ${add.length} new${started ? ' (started: opener only)' : ''}`);
    }
  }
  for (const s of summary) console.log(s);
  if (dry) {
    console.log(`dry run: ${rows.length} rows would be appended to ${file}`);
    return;
  }
  if (rows.length > 0) {
    mkdirSync(joinPath(file, '..'), { recursive: true });
    appendFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  }
  console.log(`${rows.length} rows appended → ${file}`);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
