import { describe, expect, it } from 'vitest';
import fx from '@/lib/__fixtures__/matchupNotes/league-2026-thru-w14.json';
import type { TeamGameLine } from '@/lib/espnBoxscore';
import { MATCHUP_NOTES_CONFIG as C } from '@/lib/matchupNotes/config';
import { baseRate, controlClaims, evaluateClaim, gameValue, wilson } from '@/lib/matchupNotes/claims';
import { buildTables, goodness, rankWords, scoreMatchup, weakness, worstRank, type LeagueRows, type UnitRank } from '@/lib/matchupNotes/notes';
import { buildSeasonRows } from '@/lib/matchupNotes/seasonRows';
import { NFL_TEAMS } from '@/lib/teams';
import type { TeamStats } from '@/lib/types';

// JSON import types missing keys as optional; the rows are plain string maps.
const LEAGUE = fx as unknown as LeagueRows;
const DET = 'Detroit Lions';
const MIN = 'Minnesota Vikings';

const unit = (rank: number, extra: Partial<UnitRank> = {}): UnitRank => ({
  rank,
  formatted: `${rank}`,
  isTied: false,
  tiedCount: 1,
  total: 32,
  value: 0,
  ...extra,
});

describe('rank math', () => {
  it('goodness: #1 = 1, #32 = 0; weakness is the mirror', () => {
    expect(goodness(unit(1))).toBe(1);
    expect(goodness(unit(32))).toBe(0);
    expect(weakness(unit(1))).toBe(0);
    expect(goodness(unit(4))).toBeCloseTo(28 / 31);
  });

  it('Nth-worst = 32 − rank + 1 (rank 25 = 8th-worst); ties count from the group’s lowest spot', () => {
    expect(worstRank(unit(25))).toBe(8);
    expect(rankWords(unit(25, { formatted: '25th' }))).toBe('8th-worst');
    expect(rankWords(unit(3, { formatted: '3rd' }))).toBe('3rd-ranked');
    // T-22nd with 3 teams = places 22–24 → 9th-worst (tied)
    expect(rankWords(unit(22, { formatted: 'T-22nd', isTied: true, tiedCount: 3 }))).toBe('T-9th-worst');
  });
});

describe('Lions @ Vikings (live tables through Week 14, ranks recomputed from raw values)', () => {
  const t = buildTables(LEAGUE);
  const r = scoreMatchup(DET, MIN, LEAGUE);

  it('recomputes the hand ranks from raw data', () => {
    expect(t.off.get('points')?.get(DET)?.rank).toBe(4);
    expect(t.def.get('points')?.get(MIN)?.rank).toBe(1);
    expect(t.off.get('yds_per_play_offense')?.get(DET)?.rank).toBe(2);
    expect(t.def.get('yds_per_play_offense')?.get(MIN)?.rank).toBe(2);
    expect(t.off.get('turnovers')?.get(DET)?.formatted).toBe('T-1st');
    expect(t.off.get('takeaways')?.get(MIN)?.rank).toBe(3);
    expect(t.def.get('red_zone_td_pct')?.get(MIN)?.rank).toBe(3);
  });

  it('top note = scoring strength vs. strength at ~0.95, using the stat weight (1.0), not a flat 0.85', () => {
    const top = r.notes[0];
    expect(top.id).toBe(`svs:points:${DET}`);
    expect(top.weight).toBe(1.0);
    expect(top.score).toBeCloseTo(1.0 * ((28 / 31 + 1) / 2), 5);
    const ypp = r.candidates.find((n) => n.id === `svs:yds_per_play_offense:${DET}`);
    expect(ypp?.weight).toBe(0.9);
  });

  it('same story can’t take two slots: one moving-the-ball note per offense', () => {
    const mb = r.notes.filter((n) => n.family === 'moving-ball');
    expect(new Set(mb.map((n) => n.subject)).size).toBe(mb.length);
    expect(r.notes.map((n) => n.id)).not.toContain(`svs:yds_per_play_offense:${DET}`);
    expect(r.notes.map((n) => n.id)).not.toContain(`svs:pass_net_yds_per_att:${DET}`);
  });

  it('not one-sided: the Vikings’ offense gets a note, and no offense owns more than maxPerSubject', () => {
    expect(r.notes.some((n) => n.subject === MIN)).toBe(true);
    expect(r.notes.filter((n) => n.subject === DET).length).toBeLessThanOrEqual(C.maxPerSubject);
    expect(r.notes).toHaveLength(C.trackedPerGame);
    expect(r.status).toBe('notes');
  });

  it('wording uses real ranks in words, never "top 5 / bottom 5"', () => {
    expect(r.notes[0].text).toBe("Strength vs. strength: the Lions' 4th-ranked scoring offense vs. the Vikings' 1st-ranked scoring defense.");
    for (const n of r.candidates) expect(n.text).not.toMatch(/top \d|bottom \d/i);
  });

  it('every tracked note carries a claim', () => {
    for (const n of r.notes) expect(n.claim).not.toBeNull();
  });
});

// ── synthetic leagues ─────────────────────────────────────────────────────────

/** 32 teams; team i (0-based) gets value `f(i)` for every field. */
function league(f: (i: number, field: string, side: 'offense' | 'defense') => number, g = 10): LeagueRows {
  const fields = ['points', 'yds_per_play_offense', 'rush_yds_per_att', 'pass_net_yds_per_att', 'third_down_pct', 'turnovers', 'takeaways', 'turnover_diff', 'penalties', 'plays_offense'];
  const rows = (side: 'offense' | 'defense'): TeamStats[] =>
    NFL_TEAMS.map((t, i) => ({ team: t.name, g: String(g), ...Object.fromEntries(fields.map((fl) => [fl, String(f(i, fl, side))])) }));
  return { offense: rows('offense'), defense: rows('defense') };
}

describe('guards and fallbacks', () => {
  it('min-games guard (LEAN_CONFIG.minGames = 4): 3 games → not-enough-games', () => {
    const lg = league((i) => i, 3);
    expect(scoreMatchup(NFL_TEAMS[0].name, NFL_TEAMS[1].name, lg).status).toBe('not-enough-games');
  });

  it('two middling teams → nothing clears 0.45 → even matchup (candidates still tracked, flagged)', () => {
    // Every unit sits in the middle except other teams; teams 15 and 16 are mid-pack everywhere.
    const lg = league((i) => i * 10);
    const r = scoreMatchup(NFL_TEAMS[15].name, NFL_TEAMS[16].name, lg);
    expect(r.status).toBe('even');
    expect(r.notes.length).toBeGreaterThan(0);
    expect(r.notes.every((n) => n.belowCutoff)).toBe(true);
  });

  it('spotlight fills in when only one team is extreme', () => {
    // Team 15 = worst scoring offense; otherwise both teams sit mid-pack (16th / 21st).
    const lg = league((i, field, side) => (i === 15 && field === 'points' && side === 'offense' ? -1 : i * 10));
    const r = scoreMatchup(NFL_TEAMS[15].name, NFL_TEAMS[20].name, lg);
    expect(r.status).toBe('spotlight');
    const top = r.notes[0];
    expect(top.kind).toBe('spotlight');
    expect(top.id).toBe(`spot:offense:points:${NFL_TEAMS[15].name}`);
    expect(top.weight).toBeCloseTo(C.spotlightWeight * 1.0);
    expect(top.text).toMatch(/ranks 32nd \(worst\)/);
  });

  it('momentum clash fires on 12+ place swings and uses the agreed (proposed) math', () => {
    const base = league((i) => 100 - i); // team i ranks i+1 on offense, 32-i on defense (allowed: lower = better)
    const x = NFL_TEAMS[21].name; // offense season rank 22
    const y = NFL_TEAMS[22].name; // defense season: value 78 → many allow less → rank 23? computed below
    const l4 = league((i, _f, side) => {
      if (side === 'offense' && i === 21) return 200; // offense climbs to 1st over the last 4
      if (side === 'defense' && i === 22) return 1000; // defense slips to last
      return 100 - i;
    }, 4);
    // Make y's defense good on the season: lowest allowed.
    const lg: LeagueRows = {
      offense: base.offense,
      defense: base.defense.map((r) => (r.team === y ? { ...r, points: '0' } : r)),
      last4: { offense: l4.offense, defense: l4.defense },
    };
    const r = scoreMatchup(x, y, lg);
    const m = r.candidates.find((n) => n.id === `momentum:points:${x}:off`);
    expect(m).toBeDefined();
    // offense 22nd → 1st (21 places), defense 1st → 32nd (31 places): both legs capped at 1.
    expect(m?.base).toBeCloseTo(C.weights.momentum * 1);
  });
});

// ── claims + season rebuild ───────────────────────────────────────────────────

const line = (team: string, opponent: string, week: number, eventId: string, over: Partial<TeamGameLine> = {}): TeamGameLine => ({
  team, opponent, week, eventId,
  points: 20, pointsAllowed: 17, totalYards: 350, passYds: 230, rushYds: 120, passTd: 2, rushTd: 1, interceptions: 1, sacks: 2,
  fumblesLost: 0, turnovers: 1, redZoneAtt: 4, redZoneTd: 2, drives: 11, td3Conv: 5, td3Att: 12, firstDowns: 20, passCmp: 20,
  passAtt: 32, rushAtt: 25, plays: 60, passFd: 12, rushFd: 6, penFd: 2, penalties: 6, penaltyYds: 50, td4Conv: 1, td4Att: 2, topSec: 1800,
  ...over,
});

describe('claims', () => {
  const game = [line('DET', 'MIN', 15, 'e1', { points: 17, turnovers: 0 }), line('MIN', 'DET', 15, 'e1', { points: 24, turnovers: 2, penalties: 9 })];

  it('gameValue reads rates from the line', () => {
    expect(gameValue(game[0], 'yds_per_play_offense')).toBeCloseTo(350 / 60);
    expect(gameValue(game[0], 'pass_net_yds_per_att')).toBeCloseTo(230 / 34);
    expect(gameValue(game[0], 'red_zone_td_pct')).toBe(50);
    expect(gameValue(game[0], 'explosive_plays')).toBeUndefined();
  });

  it('grades offense, defense, totals and battles', () => {
    expect(evaluateClaim({ kind: 'unit-vs-own-avg', team: DET, side: 'offense', field: 'points', direction: 'below', baseline: 28.77, text: '' }, game).outcome).toBe('hit');
    // MIN defense allowed DET's 17 → below its 22 average allowed
    expect(evaluateClaim({ kind: 'unit-vs-own-avg', team: MIN, side: 'defense', field: 'points', direction: 'below', baseline: 22, text: '' }, game).outcome).toBe('hit');
    expect(evaluateClaim({ kind: 'game-total-vs-sum', teams: [DET, MIN], field: 'points', direction: 'below', baselineRule: 'offenses', baseline: 48.3, text: '' }, game).outcome).toBe('hit');
    expect(evaluateClaim({ kind: 'turnover-battle', team: DET, opponent: MIN, text: '' }, game).outcome).toBe('hit');
    expect(evaluateClaim({ kind: 'penalty-battle', team: MIN, opponent: DET, text: '' }, game).outcome).toBe('miss');
    expect(evaluateClaim({ kind: 'turnover-battle', team: DET, opponent: MIN, text: '' }, [game[0], { ...game[1], turnovers: 0 }]).outcome).toBe('no-result');
  });

  it('control applies the same claim to every team-game', () => {
    const pre = { offense: [{ team: DET, g: '1', points: '30' }, { team: MIN, g: '1', points: '20' }], defense: [] };
    const set = controlClaims({ kind: 'unit-vs-own-avg', team: DET, side: 'offense', field: 'points', direction: 'below', baseline: 0, text: '' }, [{ away: DET, home: MIN, lines: game }], pre);
    expect(set).toHaveLength(2);
    // DET 17 < 30 (hit), MIN 24 > 20 (miss)
    expect(baseRate(set)).toEqual({ hits: 1, n: 2, rate: 0.5 });
  });

  it('Wilson 95% interval: 7 of 10 ≈ 40%–89%', () => {
    const { lo, hi } = wilson(7, 10);
    expect(lo).toBeCloseTo(0.397, 2);
    expect(hi).toBeCloseTo(0.892, 2);
  });
});

describe('season rebuild through a week (no peeking)', () => {
  it('ignores games after throughWeek and counts takeaways from the opponent line', () => {
    const lines = [
      line('DET', 'MIN', 1, 'a', { points: 30, turnovers: 1 }),
      line('MIN', 'DET', 1, 'a', { points: 10, turnovers: 3 }),
      line('DET', 'MIN', 2, 'b', { points: 99 }),
      line('MIN', 'DET', 2, 'b', { points: 0 }),
    ];
    const { offense, defense } = buildSeasonRows(lines, NFL_TEAMS, 1);
    const det = offense.find((r) => r.team === DET);
    expect(det?.g).toBe('1');
    expect(det?.points).toBe('30');
    expect(det?.takeaways).toBe('3');
    expect(det?.turnover_diff).toBe('2');
    expect(det?.red_zone_td_pct).toBe('50');
    expect(defense.find((r) => r.team === DET)?.points).toBe('10');
  });
});
