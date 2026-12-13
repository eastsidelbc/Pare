/**
 * Round 02 RB signals (research) — each C signal on a synthetic league, the since-role-change
 * rule, the Part B rebuild of v1, the statistics, and the no-look-ahead guarantee on a sample week.
 */
import { describe, expect, it } from 'vitest';
import type { FeatureRow } from '../backtestV2';
import type { PlayerGameLine } from '@/lib/myteam/types';
import { toPlayerGame } from '../players';
import { propLean } from '../propLean';
import type { PropContext } from '../propSignals';
import { buildPropTables } from '../tables';
import type { PlayerGame, TeamGame } from '../types';
import { bEligible, bFires, disagreement, rbRowFeatures, votes } from '../research/rbBacktest';
import {
  backfieldShare,
  backfieldShareFact,
  defVsBackfield,
  defVsBackfieldFact,
  expectedPiece,
  rbSignals,
  rbTargetsAllowed,
  rbTargetsAllowedFact,
  RB_CFG,
  roleChangeWeek,
  roleChurn,
  sinceRoleChange,
  spearman,
  wilson,
} from '../research/rbSignals';

type Pos = PlayerGameLine['position'];
const row = (playerId: string, position: Pos, team: string, opponent: string, week: number, s: Record<string, number>): PlayerGameLine => ({
  playerId, position, team, opponent, week, stats: { gp: 1, off_snp: 40, tm_off_snp: 65, ...s },
});

/**
 * Four teams, a 3-week round robin repeated. Each backfield: RB "r" (15 carries, 4 targets, 3 catches)
 * and RB "s" (5 carries, 2 targets, 1 catch). SOFT's defense lets every RB catch double. From week 5
 * AAA-r's role grows: 8 targets, 6 catches, snaps 30 → 55 of 65.
 */
const TEAMS = ['AAA', 'BBB', 'CCC', 'SOFT'];
const OPP: Record<number, Record<string, string>> = {
  1: { AAA: 'BBB', BBB: 'AAA', CCC: 'SOFT', SOFT: 'CCC' },
  2: { AAA: 'CCC', CCC: 'AAA', BBB: 'SOFT', SOFT: 'BBB' },
  3: { AAA: 'SOFT', SOFT: 'AAA', BBB: 'CCC', CCC: 'BBB' },
};
const oppOf = (team: string, week: number) => OPP[((week - 1) % 3) + 1][team];

function season(weeks: number, wildFrom = Infinity): PlayerGameLine[] {
  const out: PlayerGameLine[] = [];
  for (let w = 1; w <= weeks; w++) {
    for (const t of TEAMS) {
      const opp = oppOf(t, w);
      const soft = opp === 'SOFT' ? 2 : 1;
      const wild = w >= wildFrom ? 10 : 1;
      const grown = t === 'AAA' && w >= 5;
      out.push(
        row(`${t}-r`, 'RB', t, opp, w, {
          rush_att: 15 * wild,
          rush_yd: 60 * soft * wild,
          rec_tgt: grown ? 8 : 4,
          rec: (grown ? 6 : 3) * soft,
          rec_yd: 20,
          off_snp: t === 'AAA' ? (grown ? 55 : 30) : 40,
        }),
        row(`${t}-s`, 'RB', t, opp, w, { rush_att: 5, rush_yd: 20, rec_tgt: 2, rec: 1 * soft, rec_yd: 8, off_snp: 20 }),
        row(`${t}-w`, 'WR', t, opp, w, { rec_tgt: 8, rec: 5, rec_yd: 60 }),
      );
    }
  }
  return out;
}

const TEAM_LOG: TeamGame[] = Array.from({ length: 9 }, (_, i) => i + 1).flatMap((w) => TEAMS.map((t) => ({ team: t, opp: oppOf(t, w), week: w, points: 21, pointsAllowed: 21 })));
const candidates = (team: string) => [
  { id: `${team}-r`, position: 'RB' },
  { id: `${team}-s`, position: 'RB' },
  { id: `${team}-w`, position: 'WR' },
];

function ctx(lines: PlayerGameLine[], week: number, over: Partial<PropContext> = {}): PropContext {
  const tables = buildPropTables(lines, week, { candidates });
  const games = lines.filter((l) => l.playerId === 'AAA-r' && l.week < week).map(toPlayerGame);
  return { playerId: 'AAA-r', position: 'RB', team: 'AAA', opp: 'SOFT', stat: 'rec', line: 3.5, games, tables, teamLog: TEAM_LOG, teamLine: -3, total: 44, rating: null, ...over };
}

describe('C1 defVsBackfield — all RBs combined, opponent’s last 6', () => {
  it('SOFT allows the most RB catches → rank n → +1; per game = both backs combined', () => {
    const c = ctx(season(9), 8);
    const f = defVsBackfieldFact(c);
    expect(f?.rank).toBe(4);
    expect(f?.n).toBe(4);
    expect(defVsBackfield(c)).toBe(1);
    // SOFT's last 6 opponents' backs: r catches 6 (or 12 vs SOFT from AAA's grown back), s catches 2 → ≥ 8 per game
    expect(f?.games).toBe(6);
    expect(f?.perGame).toBeGreaterThanOrEqual(8);
    expect(defVsBackfield({ ...c, opp: 'BBB' })).toBeLessThan(0);
  });
  it('needs ≥ backfieldMinGames games in the window', () => {
    expect(RB_CFG.backfieldMinGames).toBe(3);
    // Week 3 tables: each defense has 2 games → nobody ranked.
    expect(defVsBackfield(ctx(season(9), 3))).toBeNull();
  });
});

describe('C2 backfieldShare — his piece of the RB volume only (WR targets ignored)', () => {
  it('receiving: share of RB targets; season vs last 3', () => {
    const c = ctx(season(9), 8);
    const f = backfieldShareFact(c);
    // weeks 1–4: 4 of 6 RB targets; weeks 5–7: 8 of 10
    expect(f?.recent).toBeCloseTo(0.8, 6);
    expect(f?.season).toBeCloseTo((4 * 4 + 3 * 8) / (4 * 6 + 3 * 10), 6);
    expect(backfieldShare(c)).toBeCloseTo((0.8 - (f?.season ?? 0)) / (f?.season ?? 1), 6);
  });
  it('rush yds: share of RB carries (flat 15 of 20 → trend 0)', () => {
    const c = ctx(season(9), 8, { stat: 'rush_yd' });
    expect(backfieldShareFact(c)?.season).toBeCloseTo(0.75, 6);
    expect(backfieldShare(c)).toBeCloseTo(0, 6);
  });
  it('C1×C2: defense’s per-game RB catches × his blended share, vs the line', () => {
    const c = ctx(season(9), 8);
    const e = expectedPiece(c);
    const c1 = defVsBackfieldFact(c)?.perGame ?? 0;
    const f = backfieldShareFact(c);
    const share = 0.5 * (f?.season ?? 0) + 0.5 * (f?.recent ?? 0);
    expect(e?.piece).toBeCloseTo(c1 * share, 6);
    expect(e?.x).toBeCloseTo((c1 * share - 3.5) / 3.5, 6);
    expect(expectedPiece({ ...c, line: 0 })).toBeNull();
  });
});

describe('C3 rbTargetsAllowed — volume, receiving markets only', () => {
  it('ranks RB targets allowed per game; null for rush yds', () => {
    const c = ctx(season(9), 8);
    expect(rbTargetsAllowedFact(c)).not.toBeNull();
    expect(rbTargetsAllowed(c)).not.toBeNull();
    expect(rbTargetsAllowed({ ...c, stat: 'rush_yd' })).toBeNull();
    expect(rbTargetsAllowed({ ...c, stat: 'rush_rec_yd' })).not.toBeNull();
  });
});

describe('C4 sinceRoleChange — the pre-registered rule', () => {
  const g = (week: number, snp: number, rec = 2): PlayerGame => ({ week, opp: 'X', rush_yd: 0, rec, rec_yd: 0, rush_td: 0, rec_td: 0, snp, tmSnp: 100 });
  it('a step from 30% to 70% at week 4 → the role starts at week 4 (the peak of the detection run)', () => {
    const games = [1, 2, 3].map((w) => g(w, 30)).concat([4, 5, 6, 7].map((w) => g(w, 70)));
    expect(roleChangeWeek(games)).toBe(4);
  });
  it('a jump < 15 pts is no change; < 6 games with snaps is no change', () => {
    expect(roleChangeWeek([1, 2, 3, 4, 5, 6, 7].map((w) => g(w, w <= 3 ? 50 : 60)))).toBeNull();
    expect(roleChangeWeek([1, 2, 3, 4, 5].map((w) => g(w, w <= 2 ? 10 : 90)))).toBeNull();
    expect(roleChangeWeek([1, 2, 3, 4, 5, 6, 7].map((w) => ({ ...g(w, 0), snp: null })))).toBeNull();
  });
  it('the latest change wins (a role gained then lost)', () => {
    const snaps = [20, 20, 20, 70, 70, 70, 70, 20, 20, 20];
    expect(roleChangeWeek(snaps.map((s, i) => g(i + 1, s)))).toBe(8);
  });
  it('over-share only since the change; whole season when none', () => {
    const games = [1, 2, 3].map((w) => g(w, 30, 0)).concat([4, 5, 6, 7].map((w) => g(w, 70, 5)));
    expect(sinceRoleChange({ games, stat: 'rec', line: 2.5 })).toBe(0.5); // 4 of 4 over since week 4
    const flat = [1, 2, 3, 4].map((w) => g(w, 50, w <= 2 ? 5 : 0));
    expect(sinceRoleChange({ games: flat, stat: 'rec', line: 2.5 })).toBe(0); // 2 of 4 over
    expect(sinceRoleChange({ games: [], stat: 'rec', line: 2.5 })).toBeNull();
  });
  it('on the synthetic league: AAA-r’s snaps jump at week 5', () => {
    expect(roleChangeWeek(ctx(season(9), 9).games)).toBe(5);
  });
});

describe('no look-ahead (sample week 7)', () => {
  it('every C signal is identical with or without games from week 7 on — even wild ones', () => {
    const full = rbSignals(ctx(season(9, 7), 7));
    const cut = rbSignals(ctx(season(6), 7));
    expect(full).toEqual(cut);
    for (const stat of ['rush_yd', 'rec_yd', 'rush_rec_yd'] as const) {
      expect(rbSignals(ctx(season(9, 7), 7, { stat }))).toEqual(rbSignals(ctx(season(6), 7, { stat })));
    }
    // …and the values are real, not all null
    expect(Object.values(full).filter((x) => x !== null).length).toBeGreaterThanOrEqual(4);
  });
});

describe('Part B — v1 rebuilt from its parts', () => {
  const games = [1, 2, 3, 4, 5].map((w): PlayerGame => ({ week: w, opp: 'X', rush_yd: 0, rec: w === 1 ? 4 : 1, rec_yd: 0, rush_td: 0, rec_td: 0 }));
  const rating = { tier: 'avoid' as const, label: 'Avoid', rank: 5, isTied: false, formattedRank: '#5', perGame: 10, text: 'Avoid · #5' };
  const base = ctx(season(9), 8);
  const rowOf = (c: PropContext, oppAllow: number | null): FeatureRow => ({
    season: 2026, week: 8, market: 'rec:RB', stat: 'rec', position: 'RB', playerId: 'p', line: c.line, actual: 1, overPrice: null, underPrice: null,
    sigs: [{ id: 'oppAllow', x: oppAllow }],
    v1: null,
    f: rbRowFeatures(c),
  });
  it('B1 = the engine’s v1 verdict; B2 drops the tier; B3 swaps in oppAllow at the tier cut', () => {
    const c = { ...base, games, line: 2.5, rating };
    expect(propLean({ games, stat: 'rec', line: 2.5, side: 'under', position: 'RB', rating }).verdict).toBe('under');
    const r = rowOf(c, 0.9); // oppAllow says generous → over
    expect(votes(r).tier).toBe('under');
    expect(votes(r).oppAllow).toBe('over');
    expect(bFires('B1', r, 'under')).toBe(true);
    expect(bFires('B2', r, 'under')).toBe(true);
    expect(bFires('B3', r, 'under')).toBe(false);
    expect(bFires('B5', r, 'under')).toBe(false);
    expect(bFires('B3', rowOf(c, -0.3), 'under')).toBe(true); // rank ≤ 12 of 32
    expect(bFires('B3', rowOf(c, -0.2), 'under')).toBe(false); // inside the Avg band
  });
  it('disagreement: tier says under, oppAllow says over → graded both ways on the same prop', () => {
    const c = { ...base, games, line: 2.5, rating };
    const d = disagreement([rowOf(c, 0.9)], 'oppAllow');
    expect(d.opposite).toBe(1);
    expect(d.tierSide.wins).toBe(1); // actual 1 < 2.5 → under won
    expect(d.otherSide.losses).toBe(1);
  });
  it('bEligible needs every compared signal', () => {
    const c = { ...base, games, line: 2.5, rating };
    expect(bEligible(rowOf(c, 0.9))).toBe(true);
    expect(bEligible(rowOf(c, null))).toBe(false);
  });
});

describe('statistics', () => {
  it('wilson: 50 of 100 → about 40–60%; n = 0 → null', () => {
    const w = wilson(50, 100);
    expect(w?.lo).toBeCloseTo(0.4038, 3);
    expect(w?.hi).toBeCloseTo(0.5962, 3);
    expect(wilson(0, 0)).toBeNull();
  });
  it('spearman: monotone = 1, reversed = −1, ties handled, too short = null', () => {
    expect(spearman([1, 2, 3, 4], [10, 20, 30, 400])).toBeCloseTo(1, 9);
    expect(spearman([1, 2, 3, 4], [4, 3, 2, 1])).toBeCloseTo(-1, 9);
    expect(spearman([1, 1, 2, 3], [1, 1, 2, 3])).toBeCloseTo(1, 9);
    expect(spearman([1, 2], [1, 2])).toBeNull();
  });
});

describe('role churn (evidence)', () => {
  it('AAA’s backs swap the lead → an RB1 ↔ RB2 flip is counted', () => {
    const lines = season(8).map((l) => (l.playerId === 'AAA-s' && l.week >= 3 ? { ...l, stats: { ...l.stats, rush_att: 40, off_snp: 50 } } : l));
    const c = roleChurn(lines);
    expect(c.changed).toBeGreaterThanOrEqual(2); // s becomes RB1, r becomes RB2
    expect(c.rb2Half).toBeGreaterThan(0);
  });
  it('stable backfields: labels never change, the RB2 never reaches half the snaps', () => {
    const c = roleChurn(season(6).filter((l) => !l.playerId.startsWith('AAA')));
    expect(c.changed).toBe(0);
    expect(c.gainedLost).toBe(0);
    expect(c.pairs).toBeGreaterThan(0);
    expect(c.rb2Half).toBe(0);
    expect(c.rb2OutTouched).toBe(0);
  });
});
