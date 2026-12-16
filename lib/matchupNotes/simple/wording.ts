/**
 * Home matchup notes — wording (pure). Turns a note into tokens the card renders (team name in
 * team color, rank bold, the rest plain) and into plain text (copy test, screen readers).
 *
 * Rules (plan "Rules"): rank words as the app writes them ("1st", "T-29th", "32nd"); "best" /
 * "worst" only for an untied 1st / last. Always name the stat. Facts only — the copy test
 * (lib/__tests__/matchupNotesCopy.test.ts) bans prediction words.
 */

import type { UnitRank } from '@/lib/matchupNotes/notes';
import { getTeamByName } from '@/lib/teams';
import type { ValueFormat } from './config';
import type { NoteItem, NoteLine, SimpleNote, TeamSide } from './notes';

export type NoteToken =
  | { kind: 'team'; side: TeamSide; text: string }
  | { kind: 'rank'; text: string }
  | { kind: 'text'; text: string };

/** "Buccaneers" — the app's nickname (lib/teams.ts), never a short form. */
export const nicknameOf = (team: string): string => getTeamByName(team)?.nickname ?? team.split(' ').slice(-1)[0];

/** "best" / "worst" only for an untied first / last place; otherwise "T-12th", "2nd". */
export function rankWord(u: UnitRank): string {
  if (!u.isTied && u.rank === 1) return 'best';
  if (!u.isTied && u.rank === u.total && u.total > 1) return 'worst';
  return u.formatted;
}

/** Per-game value as the opened card prints it. `clock` = minutes → "30:36". */
export function formatValue(v: number, format: ValueFormat): string {
  if (format === 'pct') return `${v.toFixed(1)}%`;
  if (format === 'clock') {
    const total = Math.round(v * 60);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }
  return v.toFixed(1);
}

const WHEN: Record<NonNullable<NoteItem['when']>, string> = {
  season: 'this season',
  last4: 'over the last 4 games',
};

const team = (i: NoteItem): NoteToken => ({ kind: 'team', side: i.side, text: nicknameOf(i.team) });
const rank = (i: NoteItem): NoteToken => ({ kind: 'rank', text: rankWord(i.unit) });
const text = (t: string): NoteToken => ({ kind: 'text', text: t });

/** "<Team> <rank> <stat> <when>" — the team name only when asked. */
function itemTokens(i: NoteItem, showTeam: boolean): NoteToken[] {
  const tail = [i.stat, i.when ? WHEN[i.when] : ''].filter(Boolean).join(' ');
  return [...(showTeam ? [team(i), text(' ')] : []), rank(i), ...(tail ? [text(` ${tail}`)] : [])];
}

/** One sentence, ending in a period. */
export function lineTokens(line: NoteLine): NoteToken[] {
  const { a, join, b } = line;
  if (a.when === 'season' && b.when === 'last4') {
    // Momentum (Kobe, 2026-12-16): name the stat once, then say which way the rank went —
    // "Chiefs rushing offense: T-4th this season, down to 29th over the last 4 games."
    // The second rank is a plain ordinal ("down to 32nd", never "down to worst").
    const dir = b.unit.rank > a.unit.rank ? 'down to' : 'up to';
    return [
      team(a),
      text(` ${a.stat}: `),
      rank(a),
      text(` ${WHEN.season}, ${dir} `),
      { kind: 'rank', text: b.unit.formatted },
      text(` ${WHEN.last4}`),
      text('.'),
    ];
  }
  const out: NoteToken[] =
    join === ',' && a.team !== b.team && a.stat === b.stat
      ? // Same stat, two teams: "Bears T-7th, Bills 2nd in scoring offense."
        [team(a), text(' '), rank(a), text(', '), team(b), text(' '), rank(b), text(` in ${a.stat}`)]
      : [...itemTokens(a, true), text(join === ',' ? ', ' : ` ${join} `), ...itemTokens(b, b.team !== a.team)];
  return [...out, text('.')];
}

export const tokensText = (tokens: readonly NoteToken[]): string => tokens.map((t) => t.text).join('');

/** Whole note as plain text: "Label: line. line." (label only when the note has one). */
export function noteText(note: SimpleNote): string {
  const body = note.lines.map((l) => tokensText(lineTokens(l))).join(' ');
  return note.label ? `${note.label}: ${body}` : body;
}
