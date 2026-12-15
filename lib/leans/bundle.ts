/**
 * Leans data bundle (server-only) — everything the Leans screens need, shared by
 * all users (no user data at all: the user's prop lines never reach the server).
 *
 * One shared copy per `data.cacheTtlMs` (10 min, same window as Compare stats) in
 * memory (`createKeyedCache`: in-flight dedupe + last good on failure). The pieces
 * underneath keep their own caches — ESPN game log (`getTeamGameLog`), Sleeper week
 * lines (`getWeekLines`, 24h per completed week), the Sleeper player map (24h),
 * the season schedule (6h/week). Never nested inside another `unstable_cache`.
 *
 * The week being played is graded game by game: `live` = Sleeper lines of games final
 * and ≥ `data.liveGradeAfterKickoffMs` past kickoff (lib/leans/liveWeek.ts), grading only — never in ranks / FPA / tables.
 *
 * Raw per-week values only; the client windows and ranks them (client-side
 * ranking rule). Same completed weeks as My Team's FPA, so tiers agree with the
 * Fantasy tab (but scored as plain Sleeper PPR — Leans has no league).
 */
import 'server-only';
import { createKeyedCache } from '@/lib/apiCache';
import { getTeamGameLog } from '@/lib/espnStats';
import { getPlayerMap } from '@/lib/fantasy';
import { buildFpaTable, type FpaTable } from '@/lib/myteam/fpa';
import { toDefenseLog } from '@/lib/myteam/gameLog';
import { pickTeams, type TeamSchedule } from '@/lib/myteam/schedule';
import { getSeasonSchedule } from '@/lib/myteam/seasonSchedule';
import { getLeansFinalLines, getWeekLines } from '@/lib/myteam/sleeper/statLines';
import { getCurrentWeekInfo, getMatchupsForWeek } from '@/lib/schedule';
import { toInjuryTag } from '@/lib/myteam/sleeper/roster';
import type { InjuryTag } from '@/lib/myteam/types';
import { normalizeTeamAbbr } from '@/lib/teams';
import { LEAN_CONFIG } from './config';
import { buildLiveWeek, pickLive, settledGames, settledKey } from './liveWeek';
import { selectPlayers } from './players';
import type { RoleCandidate } from './roles';
import { buildPropTables, compactTables } from './tables';
import type { LeansBundle, LeansPlayer, LiveWeek, TeamGame } from './types';

/** Sleeper PPR as a scoring rule: every line already carries `pts_ppr`. */
const PPR_RULES = { pts_ppr: 1 };

type Shared = Omit<LeansBundle, 'players' | 'schedule' | 'generatedAt'> & {
  players: LeansPlayer[];
  schedule: TeamSchedule;
  /** Every Sleeper name (server memory only; a request gets the few its role logs need). */
  names: Record<string, string>;
};

/** Injury tags that keep a player out of this week's roles (Questionable still counts). */
const OUT_TAGS: ReadonlySet<InjuryTag> = new Set(['D', 'O', 'IR']);

const shared = createKeyedCache<Shared>({ ttlMs: LEAN_CONFIG.data.cacheTtlMs, max: 2 });

/**
 * The current week's settled games, graded early. Never fails the bundle: any trouble (ESPN week,
 * Sleeper) → undefined, and those props wait for the Tuesday flip like before.
 */
async function loadLive(season: number, week: number): Promise<LiveWeek | undefined> {
  try {
    const games = settledGames(await getMatchupsForWeek(week), Date.now(), LEAN_CONFIG.data.liveGradeAfterKickoffMs);
    if (games.length === 0) return undefined;
    const lines = await getLeansFinalLines(season, week, settledKey(games));
    return buildLiveWeek(week, lines, new Set(games.flatMap((g) => [g.away.abbr, g.home.abbr])));
  } catch (err) {
    console.warn(`[leans] week ${week} early grading skipped:`, err instanceof Error ? err.message : err);
    return undefined;
  }
}

/** Props only rate skill positions — drop K / DEF cells to keep the payload small. */
function skillOnly(table: FpaTable): FpaTable {
  const out: FpaTable = {};
  for (const [team, byPos] of Object.entries(table)) {
    out[team] = { QB: byPos.QB, RB: byPos.RB, WR: byPos.WR, TE: byPos.TE, K: {}, DEF: {} };
  }
  return out;
}

async function buildShared(): Promise<Shared> {
  const { season, week } = await getCurrentWeekInfo();
  const completedWeeks = Array.from({ length: Math.max(0, week - 1) }, (_, i) => i + 1);
  const [gameLines, weekLines, playerMap, schedule, live] = await Promise.all([
    getTeamGameLog(),
    Promise.all(completedWeeks.map((w) => getWeekLines(season, w, true))),
    getPlayerMap(),
    getSeasonSchedule(season),
    loadLive(season, week),
  ]);
  // A missing week would silently skew every rank and hit rate — fail (last good is served).
  const missing = completedWeeks.filter((_, i) => weekLines[i].length === 0);
  if (missing.length > 0) throw new Error(`stat lines missing for week(s) ${missing.join(', ')}`);

  const done = gameLines.filter((l) => l.week <= completedWeeks.length);
  const teamLog: TeamGame[] = done.map((l) => ({ team: l.team, opp: l.opponent, week: l.week, points: l.points, pointsAllowed: l.pointsAllowed }));
  const lines = weekLines.flat();
  // Roles going into this week: the healthy roster (Sleeper map team + injury tag).
  const roster = new Map<string, RoleCandidate[]>();
  for (const [id, p] of Object.entries(playerMap)) {
    const team = normalizeTeamAbbr(p.team);
    const tag = toInjuryTag(p.injury);
    if (!team || (tag && OUT_TAGS.has(tag))) continue;
    const list = roster.get(team) ?? [];
    list.push({ id, position: p.position });
    roster.set(team, list);
  }
  return {
    season,
    week,
    completedWeeks,
    teamLog,
    defenseLog: toDefenseLog(done),
    fpa: skillOnly(buildFpaTable(lines, PPR_RULES)),
    players: selectPlayers(lines, playerMap),
    schedule,
    tables: buildPropTables(lines, week, { candidates: (team) => roster.get(team) ?? [] }),
    names: Object.fromEntries(Object.entries(playerMap).map(([id, p]) => [id, p.name])),
    live,
  };
}

/** The bundle with only `teams`' players + schedule (team abbreviations, already validated). */
export async function getLeansBundle(teams: readonly string[]): Promise<LeansBundle> {
  const data = await shared.get('shared', buildShared, 'leans:shared');
  const want = new Set(teams);
  const players = data.players.filter((p) => want.has(p.team));
  // Round 04 A3: EVERY defense's weekly allowance (all positions) ships, plus every defense's
  // WR1 / WR2 / WR3 log, so a prop page ranks tonight's defense's last-N numbers among all 32
  // (vs WR1s, TEs, QBs, TDs …). Full role logs, names and the new team-week counters only for the
  // defenses the asked teams face this week AND the asked teams themselves; roles only for their
  // players. Zero counters are dropped on the wire (`compactTables`; the client hydrates).
  const opps = new Set([...want, ...[...want].map((t) => data.schedule[t]?.[data.week]).flatMap((e) => (e && e !== 'BYE' ? [e.opp] : []))]);
  const ids = new Set(players.map((p) => p.id));
  const named = new Set(
    Object.entries(data.tables?.roleLog ?? {})
      .filter(([def]) => opps.has(def))
      .flatMap(([, byRole]) => Object.values(byRole).flatMap((cells) => (cells ?? []).map((c) => c.playerId))),
  );
  const tables =
    data.tables &&
    compactTables(
      {
        ...data.tables,
        roles: Object.fromEntries(Object.entries(data.tables.roles).filter(([id]) => ids.has(id))),
        names: Object.fromEntries([...named].flatMap((id) => (data.names[id] ? [[id, data.names[id]]] : []))),
      },
      opps,
    );
  return {
    season: data.season,
    week: data.week,
    completedWeeks: data.completedWeeks,
    teamLog: data.teamLog,
    defenseLog: data.defenseLog,
    fpa: data.fpa,
    players,
    schedule: pickTeams(data.schedule, want),
    tables,
    ...(data.live ? { live: pickLive(data.live, ids) } : {}),
    generatedAt: new Date().toISOString(),
  };
}
