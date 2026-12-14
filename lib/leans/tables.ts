/**
 * Prop tables — pure (prop engine v2, A1). Everything the v2 signals read about OTHER
 * players and teams, as of one week: built only from lines of weeks BEFORE `asOfWeek`,
 * so a prop's own game (and anything later) can't leak in. The live app builds it once
 * for the current week (`/api/leans/tables`), the backtest once per week — the same code.
 *
 *   allow    defense → position → what it allowed per game (receptions, targets, yards …)
 *   allowWeeks  defense → position → the same, week by week, with the offense it faced
 *   league   position → the league's per-game average (priors + "factor vs league")
 *   teamWeek team → week → its offense volume (targets, carries, pass attempts)
 *   roleLog  defense → role → the opposing WR1 / RB1 … it faced, newest last (≤ roleLastN)
 *   roles    player → his role going into `asOfWeek` (candidates passed in)
 */

import type { PlayerGameLine } from '@/lib/myteam/types';
import { LEAN_CONFIG } from './config';
import { playedGame } from './players';
import { buildRoleBook, playedCandidates, rolesAsOf, type RoleBook, type RoleCandidate } from './roles';
import type { PropPosition, Role } from './types';

const CFG = LEAN_CONFIG.propV2;
const POSITIONS: readonly PropPosition[] = ['QB', 'RB', 'WR', 'TE'];

/** Totals allowed (or produced) over `games` games. */
export interface VolumeTotals {
  games: number;
  rec: number;
  tgt: number;
  recYd: number;
  rushAtt: number;
  rushYd: number;
  /** Air yards, red-zone targets / carries and yards after the catch allowed (research v3). */
  air: number;
  rzTgt: number;
  rzAtt: number;
  yac: number;
  /**
   * Round 04 A3 (absent = 0: the wire copy drops zeros, `hydrateTables` puts them back):
   * rushing / receiving TDs allowed, and — QB rows only — passing allowed to the QBs it faced
   * (yards, attempts, completions, TDs, INTs = picks the defense made).
   */
  rushTd?: number;
  recTd?: number;
  passYd?: number;
  passAtt?: number;
  passCmp?: number;
  passTd?: number;
  passInt?: number;
}

/** One week of what a defense allowed to a position, and who it faced. */
export interface AllowWeek extends Omit<VolumeTotals, 'games'> {
  week: number;
  team: string;
}

export interface TeamWeekVolume {
  tgt: number;
  rushAtt: number;
  passAtt: number;
  /** Air yards + red-zone targets / carries (research v3; air / red-zone shares). */
  air: number;
  rzTgt: number;
  rzAtt: number;
  /**
   * Round 04 A3 (absent = 0): the team's passing (its QBs), times sacked, red-zone pass attempts,
   * rushing / receiving TDs.
   */
  passYd?: number;
  passCmp?: number;
  passTd?: number;
  passInt?: number;
  sacks?: number;
  rzPass?: number;
  rushTd?: number;
  recTd?: number;
}

export interface RoleCell {
  week: number;
  /** The offense he played for. */
  team: string;
  playerId: string;
  rec: number;
  recYd: number;
  rushYd: number;
  /** Round 04 (absent = 0): carries, targets, TDs (rush + rec) — lead back / top TE / who scored. */
  att?: number;
  tgt?: number;
  td?: number;
}

export interface PropTables {
  asOfWeek: number;
  allow: Record<string, Partial<Record<PropPosition, VolumeTotals>>>;
  allowWeeks: Record<string, Partial<Record<PropPosition, AllowWeek[]>>>;
  league: Partial<Record<PropPosition, VolumeTotals>>;
  teamWeek: Record<string, Record<number, TeamWeekVolume>>;
  roleLog: Record<string, Partial<Record<Role, RoleCell[]>>>;
  roles: Record<string, Role>;
  /** Names for the role-log players (the live bundle adds them; pure builds leave it out). */
  names?: Record<string, string>;
}

const stat = (l: PlayerGameLine, k: string) => l.stats[k] ?? 0;
const emptyTotals = (): VolumeTotals => ({ games: 0, rec: 0, tgt: 0, recYd: 0, rushAtt: 0, rushYd: 0, air: 0, rzTgt: 0, rzAtt: 0, yac: 0 });
const isPropPosition = (p: string): p is PropPosition => (POSITIONS as readonly string[]).includes(p);

/** Adds `v` to an optional counter (absent = 0). */
function bump<K extends string>(t: Partial<Record<K, number>>, k: K, v: number): void {
  t[k] = (t[k] ?? 0) + v;
}

function addLine(t: Omit<VolumeTotals, 'games'>, l: PlayerGameLine): void {
  bump(t, 'rushTd', stat(l, 'rush_td'));
  bump(t, 'recTd', stat(l, 'rec_td'));
  if (l.position === 'QB') {
    bump(t, 'passYd', stat(l, 'pass_yd'));
    bump(t, 'passAtt', stat(l, 'pass_att'));
    bump(t, 'passCmp', stat(l, 'pass_cmp'));
    bump(t, 'passTd', stat(l, 'pass_td'));
    bump(t, 'passInt', stat(l, 'pass_int'));
  }
  t.rec += stat(l, 'rec');
  t.tgt += stat(l, 'rec_tgt');
  t.recYd += stat(l, 'rec_yd');
  t.rushAtt += stat(l, 'rush_att');
  t.rushYd += stat(l, 'rush_yd');
  t.air += stat(l, 'rec_air_yd');
  t.rzTgt += stat(l, 'rec_rz_tgt');
  t.rzAtt += stat(l, 'rush_rz_att');
  t.yac += stat(l, 'rec_yar');
}

export interface BuildTablesOptions {
  /**
   * Who can hold a role going into `asOfWeek`, per team. Live: the healthy roster.
   * Backtest: who played that week (default when omitted).
   */
  candidates?: (team: string) => readonly RoleCandidate[];
  /** Reuse one season's role book across many weeks (backtest). */
  book?: RoleBook;
}

/**
 * The per-request copy of `allowWeeks` (Leans bundle): every position for the `keep` defenses
 * (the asked teams + their opponents), and RB weeks for EVERY defense — the RB prop page ranks
 * tonight's defense's last-N RB allowance among all of them (Round 02 C1) and reads a back's
 * share of his team's RB looks from his past opponents' weeks (C2). ≈ 45 KB raw for a season.
 * Round 03 bundle shape; since Round 04 the bundle ships every defense's weeks (`compactTables`)
 * and nothing calls this any more (kept for its test; retire with the next cleanup).
 */
export function allowWeeksFor(allowWeeks: PropTables['allowWeeks'], keep: ReadonlySet<string>): PropTables['allowWeeks'] {
  return Object.fromEntries(Object.entries(allowWeeks).map(([def, byPos]) => [def, keep.has(def) ? byPos : byPos.RB ? { RB: byPos.RB } : {}]));
}

// ── wire copy (Round 04 A3) ─────────────────────────────────────────────
//
// Since Round 04 the bundle ships EVERY defense's weeks (all positions) and role log, so each
// last-N number on a prop page ranks tonight's defense among all 32 (WR1s, TEs, QBs, TDs …).
// To keep that small, the wire copy drops every zero counter from the per-week rows (a QB row
// has no receptions, a WR row no carries …); `hydrateTables` puts the required ones back on the
// client before anything reads them. Optional counters stay absent (= 0, read with `?? 0`).

const ALLOW_KEYS = ['rec', 'tgt', 'recYd', 'rushAtt', 'rushYd', 'air', 'rzTgt', 'rzAtt', 'yac'] as const;
const ROLE_KEYS = ['rec', 'recYd', 'rushYd'] as const;
const TEAM_KEYS = ['tgt', 'rushAtt', 'passAtt', 'air', 'rzTgt', 'rzAtt'] as const;

/** A copy without its zero-valued numbers (never `week`). The result is a wire shape: hydrate it before use. */
function dropZeros<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([k, v]) => k === 'week' || v !== 0)) as T;
}

/** Fills the required counters a wire row left out with 0. */
function fillZeros<T extends object>(o: T, keys: readonly string[]): T {
  const out: Record<string, unknown> = { ...(o as Record<string, unknown>) };
  for (const k of keys) if (typeof out[k] !== 'number') out[k] = 0;
  return out as T;
}

const mapRows = <T extends object>(byKey: Record<string, Partial<Record<string, T[]>>>, f: (r: T) => T) =>
  Object.fromEntries(Object.entries(byKey).map(([k, inner]) => [k, Object.fromEntries(Object.entries(inner).map(([k2, rows]) => [k2, (rows ?? []).map(f)]))]));
const mapTeamWeeks = (tw: PropTables['teamWeek'], f: (v: TeamWeekVolume) => TeamWeekVolume): PropTables['teamWeek'] =>
  Object.fromEntries(Object.entries(tw).map(([team, byWeek]) => [team, Object.fromEntries(Object.entries(byWeek).map(([w, v]) => [w, f(v)]))]));

/** Receiver roles every defense's log keeps on the wire (WR1–3 / TE1 rows rank tonight's defense among all 32). */
const WIRE_ROLES: readonly Role[] = ['WR1', 'WR2', 'WR3', 'TE1'];
/** Team-week counters only the asked teams + their opponents need (their own trends, never ranked). */
const TEAM_ONLY_KEYS: ReadonlySet<string> = new Set(['passYd', 'passCmp', 'passTd', 'passInt', 'sacks', 'rzPass', 'rushTd', 'recTd']);

/**
 * The bundle's wire copy of the tables: zero counters dropped from weekly rows, role cells and
 * team weeks. `keep` = the teams shipped in full (the asked teams + their opponents); every other
 * defense's role log keeps only WR1 / WR2 / WR3 / TE1 cells as week + receptions + rec yds + targets +
 * TDs (enough to rank), and every other team's weeks drop the Round 04 counters (only a prop's own
 * team reads them).
 */
export function compactTables(t: PropTables, keep?: ReadonlySet<string>): PropTables {
  const full = (team: string) => !keep || keep.has(team);
  const roleLog = Object.fromEntries(
    Object.entries(t.roleLog).map(([def, byRole]) => {
      if (full(def)) return [def, Object.fromEntries(Object.entries(byRole).map(([r, cells]) => [r, (cells ?? []).map(dropZeros)]))];
      const thin = WIRE_ROLES.flatMap((r) => {
        const cells = byRole[r];
        return cells ? [[r, cells.map((c) => dropZeros({ week: c.week, rec: c.rec, recYd: c.recYd, tgt: c.tgt ?? 0, td: c.td ?? 0 } as RoleCell))]] : [];
      });
      return [def, Object.fromEntries(thin)];
    }),
  ) as PropTables['roleLog'];
  const teamWeek = Object.fromEntries(
    Object.entries(t.teamWeek).map(([team, byWeek]) => [
      team,
      Object.fromEntries(
        Object.entries(byWeek).map(([w, v]) => [w, dropZeros(full(team) ? v : (Object.fromEntries(Object.entries(v).filter(([k]) => !TEAM_ONLY_KEYS.has(k))) as TeamWeekVolume))]),
      ),
    ]),
  );
  return { ...t, allowWeeks: mapRows(t.allowWeeks, dropZeros) as PropTables['allowWeeks'], roleLog, teamWeek };
}

/**
 * Undo `compactTables` (client, after the fetch; tests reading a wire fixture). Idempotent on full
 * tables. A thin role cell (another defense's) gets `team` / `playerId` '' — it only ranks.
 */
export function hydrateTables(t: PropTables): PropTables {
  return {
    ...t,
    allowWeeks: mapRows(t.allowWeeks, (r: AllowWeek) => fillZeros(r, ALLOW_KEYS)) as PropTables['allowWeeks'],
    roleLog: mapRows(t.roleLog, (r: RoleCell) => ({ ...fillZeros(r, ROLE_KEYS), team: r.team ?? '', playerId: r.playerId ?? '' })) as PropTables['roleLog'],
    teamWeek: mapTeamWeeks(t.teamWeek, (v) => fillZeros(v, TEAM_KEYS)),
  };
}

export function buildPropTables(allLines: readonly PlayerGameLine[], asOfWeek: number, opts: BuildTablesOptions = {}): PropTables {
  const lines = allLines.filter((l) => l.week < asOfWeek && playedGame(l));
  const book = opts.book ?? buildRoleBook(allLines);

  // Defense allowance + league average per position; a game = a week the defense was faced.
  const allow: PropTables['allow'] = {};
  const allowWeeks: PropTables['allowWeeks'] = {};
  const defWeeks = new Map<string, Set<number>>();
  const league: PropTables['league'] = {};
  for (const l of lines) {
    if (!isPropPosition(l.position)) continue;
    const byPos = (allow[l.opponent] ??= {});
    addLine((byPos[l.position] ??= emptyTotals()), l);
    addLine((league[l.position] ??= emptyTotals()), l);
    const byWeek = ((allowWeeks[l.opponent] ??= {})[l.position] ??= []);
    let w = byWeek.find((x) => x.week === l.week);
    if (!w) {
      w = { week: l.week, team: l.team, rec: 0, tgt: 0, recYd: 0, rushAtt: 0, rushYd: 0, air: 0, rzTgt: 0, rzAtt: 0, yac: 0 };
      byWeek.push(w);
    }
    addLine(w, l);
    const weeks = defWeeks.get(l.opponent) ?? new Set<number>();
    weeks.add(l.week);
    defWeeks.set(l.opponent, weeks);
  }
  let leagueGames = 0;
  for (const [def, byPos] of Object.entries(allow)) {
    const games = defWeeks.get(def)?.size ?? 0;
    leagueGames += games;
    for (const t of Object.values(byPos)) t.games = games;
  }
  for (const t of Object.values(league)) t.games = leagueGames;
  for (const byPos of Object.values(allowWeeks)) for (const list of Object.values(byPos)) list?.sort((a, b) => a.week - b.week);

  // Offense volume per team-week.
  const teamWeek: PropTables['teamWeek'] = {};
  for (const l of lines) {
    const byWeek = (teamWeek[l.team] ??= {});
    const v = (byWeek[l.week] ??= { tgt: 0, rushAtt: 0, passAtt: 0, air: 0, rzTgt: 0, rzAtt: 0 });
    v.tgt += stat(l, 'rec_tgt');
    v.rushAtt += stat(l, 'rush_att');
    v.passAtt += stat(l, 'pass_att');
    v.air += stat(l, 'rec_air_yd');
    v.rzTgt += stat(l, 'rec_rz_tgt');
    v.rzAtt += stat(l, 'rush_rz_att');
    bump(v, 'rushTd', stat(l, 'rush_td'));
    bump(v, 'recTd', stat(l, 'rec_td'));
    if (l.position === 'QB') {
      bump(v, 'passYd', stat(l, 'pass_yd'));
      bump(v, 'passCmp', stat(l, 'pass_cmp'));
      bump(v, 'passTd', stat(l, 'pass_td'));
      bump(v, 'passInt', stat(l, 'pass_int'));
      bump(v, 'sacks', stat(l, 'pass_sack'));
      bump(v, 'rzPass', stat(l, 'pass_rz_att'));
    }
  }

  // The roles each defense faced (role as of that earlier week), newest last.
  const roleLog: PropTables['roleLog'] = {};
  const weekGames = new Map<string, { team: string; opp: string; week: number }>();
  for (const l of lines) weekGames.set(`${l.team}|${l.week}`, { team: l.team, opp: l.opponent, week: l.week });
  const sortedGames = [...weekGames.values()].sort((a, b) => a.week - b.week);
  for (const g of sortedGames) {
    const roles = rolesAsOf(book, g.team, g.week, playedCandidates(book, g.team, g.week));
    for (const [playerId, role] of roles) {
      const l = lines.find((x) => x.playerId === playerId && x.week === g.week);
      if (!l) continue;
      const byRole = (roleLog[g.opp] ??= {});
      (byRole[role] ??= []).push({
        week: g.week,
        team: g.team,
        playerId,
        rec: stat(l, 'rec'),
        recYd: stat(l, 'rec_yd'),
        rushYd: stat(l, 'rush_yd'),
        att: stat(l, 'rush_att'),
        tgt: stat(l, 'rec_tgt'),
        td: stat(l, 'rush_td') + stat(l, 'rec_td'),
      });
    }
  }
  for (const byRole of Object.values(roleLog)) {
    for (const role of Object.keys(byRole) as Role[]) byRole[role] = byRole[role]?.slice(-CFG.roleLastN);
  }

  // Roles going into this week.
  const roles: PropTables['roles'] = {};
  for (const team of book.byTeam.keys()) {
    const candidates = opts.candidates ? opts.candidates(team) : playedCandidates(book, team, asOfWeek);
    for (const [id, role] of rolesAsOf(book, team, asOfWeek, candidates)) roles[id] = role;
  }

  return { asOfWeek, allow, allowWeeks, league, teamWeek, roleLog, roles };
}

/** A fetched bundle (or a wire fixture) with its tables hydrated. */
export function hydrateBundle<B extends { tables?: PropTables }>(bundle: B): B {
  return bundle.tables ? { ...bundle, tables: hydrateTables(bundle.tables) } : bundle;
}
