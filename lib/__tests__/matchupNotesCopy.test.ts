/**
 * Home matchup notes copy rules (plan "Rules", DECISIONS #2–3): facts only — never a result;
 * rank words as the app writes them; "best" / "worst" only for an untied 1st / last; always name
 * the stat. Runs every note every Week 15 game can produce (max raised so nothing is cut).
 */
import { describe, expect, it } from 'vitest';
import fx from '@/lib/__fixtures__/matchupNotes/league-2026-thru-w14.json';
import type { UnitRank } from '@/lib/matchupNotes/notes';
import { LABELS } from '@/lib/matchupNotes/simple/config';
import { buildMatchupNotes, buildSimpleTables } from '@/lib/matchupNotes/simple/notes';
import { lineTokens, noteText, rankWord } from '@/lib/matchupNotes/simple/wording';
import { NFL_TEAMS } from '@/lib/teams';
import type { TeamData } from '@/lib/useNflStats';

const BANNED = ['will', 'should', 'could', 'expect', 'expects', 'expected', 'feast', 'feasts', 'trouble', 'lock', 'locks', 'fade', 'fades'];
const bannedIn = (s: string) => BANNED.filter((w) => new RegExp(`\\b${w}\\b`, 'i').test(s));

const LEAGUE = fx as unknown as { offense: TeamData[]; defense: TeamData[]; last4: { offense: TeamData[] } };
const TABLES = buildSimpleTables({ offense: LEAGUE.offense, defense: LEAGUE.defense, last4Offense: LEAGUE.last4.offense });

/** Every pairing in the league, both ways (992 games) — every rule fires somewhere. */
const ALL = NFL_TEAMS.flatMap((a) => NFL_TEAMS.filter((h) => h !== a).flatMap((h) => buildMatchupNotes(a.name, h.name, TABLES, 50)));

const RANK = /^(best|worst|T-\d+(st|nd|rd|th)|\d+(st|nd|rd|th))$/;

describe('matchup notes copy', () => {
  it('produces notes of every kind to check', () => {
    expect(new Set(ALL.map((n) => n.kind))).toEqual(new Set(['plain', 'combo', 'best']));
    expect(new Set(ALL.map((n) => n.combo).filter(Boolean)).size).toBe(Object.keys(LABELS).length - 1);
  });

  it('no prediction words in any note, label or value line', () => {
    const hits = ALL.flatMap((n) => [noteText(n), n.values?.away ?? '', n.values?.home ?? ''].flatMap(bannedIn));
    expect(hits).toEqual([]);
    expect(Object.values(LABELS).flatMap(bannedIn)).toEqual([]);
  });

  it('every line: team + rank word + named stat, ends with a period', () => {
    for (const n of ALL) {
      for (const l of n.lines) {
        const tokens = lineTokens(l);
        expect(tokens.at(-1)?.text).toBe('.');
        expect(tokens.filter((t) => t.kind === 'team').length).toBeGreaterThanOrEqual(1);
        for (const t of tokens.filter((x) => x.kind === 'rank')) expect(t.text).toMatch(RANK);
        // The first item always names its stat.
        expect(l.a.stat.length).toBeGreaterThan(0);
      }
    }
  });

  it('"best" / "worst" only for an untied 1st / last', () => {
    for (const n of ALL) {
      for (const i of n.lines.flatMap((l) => [l.a, l.b])) {
        const w = rankWord(i.unit);
        if (w === 'best') expect([i.unit.rank, i.unit.isTied]).toEqual([1, false]);
        if (w === 'worst') expect([i.unit.rank, i.unit.isTied]).toEqual([i.unit.total, false]);
      }
    }
  });

  it('rank words: ties keep "T-", the very top / bottom read best / worst', () => {
    const u = (rank: number, isTied: boolean, formatted: string): UnitRank => ({ rank, isTied, formatted, tiedCount: isTied ? 2 : 1, total: 32, value: 0 });
    expect(rankWord(u(1, false, '1st'))).toBe('best');
    expect(rankWord(u(1, true, 'T-1st'))).toBe('T-1st');
    expect(rankWord(u(32, false, '32nd'))).toBe('worst');
    expect(rankWord(u(31, true, 'T-31st'))).toBe('T-31st');
    expect(rankWord(u(12, false, '12th'))).toBe('12th');
  });
});
