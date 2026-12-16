/**
 * Home matchup notes (simple, face value) — pure. Two teams + the league tables → up to
 * `maxNotes` short, neutral facts. No prediction, no score, no weights.
 * Plan: docs/plans/2026-12-15-home-matchup-notes-simple.md ("Final picks — round 6").
 *
 * Kinds: plain (top N vs bottom N, same stat) · combo (perfect fit, funnel, …) · best vs. best.
 * Every note is built away-team-first (the card's left side), so a two-team line and its value
 * line always read left = away, right = home. "vs." / "meets" are symmetric, so the flip is safe.
 *
 * Story de-dupe: a note claims `<offense team>:<story>` for every offense it names; a note whose
 * claim is already held is skipped (fixes SEA @ PHI: plain Scoring + Momentum on one offense).
 */

import { rankTable, worstRank, type RankTable, type UnitRank } from '@/lib/matchupNotes/notes';
import type { TeamData } from '@/lib/useNflStats';
import {
  COMBO_ORDER,
  LABELS,
  MOMENTUM_STORIES,
  MOMENTUM_UNITS,
  SIMPLE_NOTES_CONFIG as C,
  STORIES,
  TURNOVERS,
  type ComboType,
  type Story,
  type StoryKey,
} from './config';
import { formatValue, nicknameOf } from './wording';

export type TeamSide = 'away' | 'home';

/** One team's rank on one stat, as a note shows it. */
export interface NoteItem {
  team: string;
  side: TeamSide;
  unit: UnitRank;
  /** "rushing offense"; empty for a momentum note's second leg. */
  stat: string;
  when?: 'season' | 'last4';
}

export interface NoteLine {
  a: NoteItem;
  join: 'vs.' | 'meets' | ',';
  b: NoteItem;
}

export interface SimpleNote {
  id: string;
  kind: 'plain' | 'combo' | 'best';
  combo?: ComboType;
  /** Gold label (combos + best vs. best); plain facts have none. */
  label?: string;
  lines: NoteLine[];
  /** Opened card only: away half (left) and home half (right). */
  values?: { away: string; home: string };
  /** Rank distance — sorts plain facts (widest first) and combos of one type. */
  gap: number;
  /** `<offense team>:<story>` for every offense the note names. */
  claims: string[];
}

export interface SimpleTables {
  off: RankTable;
  def: RankTable;
  /** Last-4 offense ranks (momentum only) — absent until the L4 rows load. */
  offL4?: RankTable;
  games: Map<string, number>;
}

export interface SimpleLeague {
  offense: readonly TeamData[];
  defense: readonly TeamData[];
  last4Offense?: readonly TeamData[];
}

const STORY_FIELDS = STORIES.map((s) => s.field);
const storyOf = (key: StoryKey): Story | undefined => STORIES.find((s) => s.key === key);

/** Rank the league once for a whole week. */
export function buildSimpleTables(league: SimpleLeague): SimpleTables {
  const games = new Map<string, number>();
  for (const r of league.offense) {
    const g = parseFloat(String(r.g ?? ''));
    games.set(r.team, Number.isFinite(g) ? g : 0);
  }
  const l4 = league.last4Offense;
  return {
    off: rankTable(league.offense, 'offense', [...STORY_FIELDS, TURNOVERS.giveField, TURNOVERS.takeField]),
    def: rankTable(league.defense, 'defense', STORY_FIELDS),
    offL4: l4 && l4.length ? rankTable(l4, 'offense', MOMENTUM_STORIES.map((k) => storyOf(k)?.field ?? '')) : undefined,
    games,
  };
}

const get = (t: RankTable | undefined, field: string, team: string): UnitRank | undefined => t?.get(field)?.get(team);
const top = (u: UnitRank | undefined, n: number): u is UnitRank => !!u && u.rank <= n;
const bottom = (u: UnitRank | undefined, n: number): u is UnitRank => !!u && worstRank(u) <= n;

const fill = (tpl: string, team: string, v: string) => tpl.replace('{t}', nicknameOf(team)).replace('{v}', v);

/** Put the away team's item first (no-op for a one-team line). */
function oriented(a: NoteItem, join: NoteLine['join'], b: NoteItem): NoteLine {
  return a.side === 'home' && b.side === 'away' ? { a: b, join, b: a } : { a, join, b };
}

function valuesFor(x: { team: string; side: TeamSide; text: string }, y: { team: string; side: TeamSide; text: string }) {
  const away = x.side === 'away' ? x : y;
  const home = x.side === 'away' ? y : x;
  return { away: away.text, home: home.text };
}

/** Notes for one game, best first. `max` defaults to the config (tests raise it). */
export function buildMatchupNotes(away: string, home: string, t: SimpleTables, max: number = C.maxNotes): SimpleNote[] {
  if ((t.games.get(away) ?? 0) < C.minGames || (t.games.get(home) ?? 0) < C.minGames) return [];
  const sideOf = (team: string): TeamSide => (team === away ? 'away' : 'home');
  const item = (team: string, unit: UnitRank, stat: string, when?: NoteItem['when']): NoteItem => ({ team, side: sideOf(team), unit, stat, when });

  const plain: SimpleNote[] = [];
  const best: SimpleNote[] = [];

  for (const [o, d] of [[away, home], [home, away]] as const) {
    for (const s of STORIES) {
      const ou = get(t.off, s.field, o);
      const du = get(t.def, s.field, d);
      if (!ou || !du) continue;
      const line = oriented(item(o, ou, s.offName), 'vs.', item(d, du, s.defName));
      const values = valuesFor(
        { team: o, side: sideOf(o), text: fill(s.offValue, o, formatValue(ou.value, s.format)) },
        { team: d, side: sideOf(d), text: fill(s.defValue, d, formatValue(du.value, s.format)) },
      );
      const claims = [`${o}:${s.key}`];
      if (top(ou, C.plainBand) && bottom(du, C.plainBand)) {
        plain.push({ id: `plain:${s.key}:${o}:off`, kind: 'plain', lines: [line], values, gap: du.rank - ou.rank, claims });
      } else if (top(du, C.plainBand) && bottom(ou, C.plainBand)) {
        plain.push({ id: `plain:${s.key}:${o}:def`, kind: 'plain', lines: [line], values, gap: ou.rank - du.rank, claims });
      } else if (top(ou, C.bestBand) && top(du, C.bestBand)) {
        best.push({ id: `best:${s.key}:${o}`, kind: 'best', label: LABELS.bestVsBest, lines: [line], values, gap: -(ou.rank + du.rank), claims });
      }
    }

    // Turnovers: o's giveaways (rank 1 = fewest) vs d's takeaways (rank 1 = most).
    const gv = get(t.off, TURNOVERS.giveField, o);
    const tk = get(t.off, TURNOVERS.takeField, d);
    if (gv && tk) {
      const line = oriented(item(o, gv, TURNOVERS.giveName), 'vs.', item(d, tk, TURNOVERS.takeName));
      const values = valuesFor(
        { team: o, side: sideOf(o), text: fill(TURNOVERS.giveValue, o, formatValue(gv.value, 'decimal')) },
        { team: d, side: sideOf(d), text: fill(TURNOVERS.takeValue, d, formatValue(tk.value, 'decimal')) },
      );
      const claims = [`${o}:${TURNOVERS.key}`];
      if (top(gv, C.plainBand) && bottom(tk, C.plainBand)) {
        plain.push({ id: `plain:turnovers:${o}:off`, kind: 'plain', lines: [line], values, gap: tk.rank - gv.rank, claims });
      } else if (bottom(gv, C.plainBand) && top(tk, C.plainBand)) {
        plain.push({ id: `plain:turnovers:${o}:def`, kind: 'plain', lines: [line], values, gap: gv.rank - tk.rank, claims });
      }
    }
  }

  const combos = comboNotes(away, home, t, item);
  plain.sort((x, y) => y.gap - x.gap || x.id.localeCompare(y.id));
  best.sort((x, y) => y.gap - x.gap || x.id.localeCompare(y.id));
  return pickNotes(plain, [...combos, ...best], max);
}

type ItemFn = (team: string, unit: UnitRank, stat: string, when?: NoteItem['when']) => NoteItem;

function comboNotes(away: string, home: string, t: SimpleTables, item: ItemFn): SimpleNote[] {
  const B = C.comboBand;
  const out: SimpleNote[] = [];
  const combo = (type: ComboType, key: string, lines: NoteLine[], gap: number, claims: string[], values?: SimpleNote['values']): SimpleNote => ({
    id: `combo:${type}:${key}`,
    kind: 'combo',
    combo: type,
    label: LABELS[type],
    lines,
    ...(values ? { values } : null),
    gap,
    claims,
  });

  // Perfect fit: away's strength meets home's weakness AND home's strength meets away's weakness.
  for (const s1 of STORIES) {
    for (const s2 of STORIES) {
      if (s1.key === s2.key) continue;
      const oA = get(t.off, s1.field, away), dH = get(t.def, s1.field, home);
      const oH = get(t.off, s2.field, home), dA = get(t.def, s2.field, away);
      if (top(oA, B) && bottom(dH, B) && top(oH, B) && bottom(dA, B)) {
        out.push(
          combo(
            'perfectFit',
            `${s1.key}-${s2.key}`,
            [oriented(item(away, oA, s1.offName), 'meets', item(home, dH, s1.defName)), oriented(item(home, oH, s2.offName), 'meets', item(away, dA, s2.defName))],
            dH.rank - oA.rank + (dA.rank - oH.rank),
            [`${away}:${s1.key}`, `${home}:${s2.key}`],
          ),
        );
      }
    }
  }

  const pass = storyOf('passing')!;
  const rush = storyOf('rushing')!;
  const score = storyOf('scoring')!;
  /** Strong leg first: "7th run defense, 31st pass defense". */
  const split = (team: string, x: UnitRank, xName: string, y: UnitRank, yName: string): NoteLine =>
    x.rank <= y.rank ? { a: item(team, x, xName), join: ',', b: item(team, y, yName) } : { a: item(team, y, yName), join: ',', b: item(team, x, xName) };

  for (const team of [away, home]) {
    const dp = get(t.def, pass.field, team), dr = get(t.def, rush.field, team);
    if (dp && dr && ((top(dr, B) && bottom(dp, B)) || (top(dp, B) && bottom(dr, B)))) {
      out.push(combo('funnel', team, [split(team, dr, rush.defName, dp, pass.defName)], Math.abs(dp.rank - dr.rank), []));
    }
    const op = get(t.off, pass.field, team), or = get(t.off, rush.field, team);
    if (op && or && ((top(op, B) && bottom(or, B)) || (top(or, B) && bottom(op, B)))) {
      out.push(combo('oneDimensional', team, [split(team, or, rush.offName, op, pass.offName)], Math.abs(op.rank - or.rank), [`${team}:passing`, `${team}:rushing`]));
    }
    const so = get(t.off, score.field, team), sd = get(t.def, score.field, team);
    if (top(so, B) && bottom(sd, B)) {
      out.push(combo('glassCannon', team, [{ a: item(team, so, score.offName), join: ',', b: item(team, sd, score.defName) }], sd.rank - so.rank, [`${team}:scoring`]));
    }
  }

  // Same identity on both sides: "Bears T-7th, Bills 2nd in scoring offense".
  for (const [type, s] of [['firepower', score], ['groundGame', rush]] as const) {
    const a = get(t.off, s.field, away), h = get(t.off, s.field, home);
    if (top(a, B) && top(h, B)) {
      out.push(combo(type, s.key, [{ a: item(away, a, s.offName), join: ',', b: item(home, h, s.offName) }], -(a.rank + h.rank), [`${away}:${s.key}`, `${home}:${s.key}`]));
    }
  }

  // Momentum: season rank vs last-4 rank moved ≥ momentumMove places (only once L4 rows are in).
  if (t.offL4) {
    for (const team of [away, home]) {
      for (const key of MOMENTUM_STORIES) {
        const s = storyOf(key);
        if (!s) continue;
        const season = get(t.off, s.field, team), l4 = get(t.offL4, s.field, team);
        if (!season || !l4 || Math.abs(season.rank - l4.rank) < C.momentumMove) continue;
        // One-team value line on that team's side of the card: "4.6 yds/carry season · 3.6 last 4".
        const v = `${formatValue(season.value, s.format)} ${MOMENTUM_UNITS[key] ?? ''} season · ${formatValue(l4.value, s.format)} last 4`;
        const values = team === away ? { away: v, home: '' } : { away: '', home: v };
        out.push(
          combo(
            'momentum',
            `${key}:${team}`,
            [{ a: item(team, season, s.offName, 'season'), join: ',', b: item(team, l4, '', 'last4') }],
            Math.abs(season.rank - l4.rank),
            [`${team}:${key}`],
            values,
          ),
        );
      }
    }
  }

  const order = (n: SimpleNote) => COMBO_ORDER.indexOf(n.combo ?? 'momentum');
  return out.sort((x, y) => order(x) - order(y) || y.gap - x.gap || x.id.localeCompare(y.id));
}

/**
 * Plain facts first (widest gap first), holding 1 slot when a combo / best-vs-best exists;
 * then the pool fills; then leftover plain facts. A note whose story is already held is skipped.
 */
export function pickNotes(plain: readonly SimpleNote[], pool: readonly SimpleNote[], max: number): SimpleNote[] {
  const picked: SimpleNote[] = [];
  const held = new Set<string>();
  const tryAdd = (n: SimpleNote, limit: number) => {
    if (picked.length >= limit || picked.includes(n) || n.claims.some((c) => held.has(c))) return;
    picked.push(n);
    n.claims.forEach((c) => held.add(c));
  };
  const plainLimit = pool.length ? max - 1 : max;
  plain.forEach((n) => tryAdd(n, plainLimit));
  pool.forEach((n) => tryAdd(n, max));
  plain.forEach((n) => tryAdd(n, max));
  return picked;
}
