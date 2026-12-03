/**
 * lib/liveSmoke.ts — the game-day smoke rules (audit Phase 3).
 * Two fixtures from a REAL run (pare.gg, PHI@DAL live, 2026-11-26): the double-gzip bytes prod
 * sent (must FAIL) and the same ticks with the inner layer removed = the fixed build (must PASS).
 * Plus KC@BUF (2026-11-27, clock running, rebuilt from the run's printed log): must PASS even
 * though ESPN's per-play clock jumps read as a 41s gap.
 * Synthetic ticks cover each threshold.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import {
  espnGames,
  evaluateSmoke,
  fromFixture,
  pareGames,
  readBody,
  toFixtureTick,
  type SmokeFixture,
  type SmokeGame,
  type SmokeTick,
} from '@/lib/liveSmoke';

const FIX = join(__dirname, '../__fixtures__/live-smoke');
const load = (name: string) => fromFixture(JSON.parse(readFileSync(join(FIX, name), 'utf8')) as SmokeFixture);

describe('recorded fixtures (real prod run)', () => {
  it('fixed build → PASS', () => {
    const r = evaluateSmoke(load('prod-2026-11-26-fixed.json'));
    expect(r.failures).toEqual([]);
    expect(r.pass).toBe(true);
    expect(r.games['401873080']).toMatchObject({ label: 'PHI @ DAL', ticks: 12, mismatchRunMax: 0, missedChanges: 0 });
  });

  it('prod 3121651 (double gzip) → FAIL, says why', () => {
    const r = evaluateSmoke(load('prod-2026-11-26-double-gzip.json'));
    expect(r.pass).toBe(false);
    expect(r.pareBodyProblems['double-gzip']).toBe(12);
    expect(r.failures[0]).toMatch(/12 of 12 Pare 200 bodies aren't JSON/);
    expect(r.failures.some((f) => /PHI @ DAL: state differed .* 12 ticks/.test(f))).toBe(true);
  });

  it('KC@BUF with the clock running → PASS; the 41s clock gap is reported, not failed', () => {
    const r = evaluateSmoke(load('prod-2026-11-27-kcbuf.json'));
    expect(r.failures).toEqual([]);
    expect(r.pass).toBe(true);
    expect(r.games['401873082']).toMatchObject({
      label: 'KC @ BUF', ticks: 120, changes: 7, changeLagAvgMs: 10_000, changeLagWorstMs: 15_000,
      missedChanges: 0, clockLagWorstS: 41, mismatchRunMax: 0,
    });
    expect(r.games['401873080']).toMatchObject({ label: 'PHI @ DAL', changes: 1, changeLagWorstMs: 5_000, mismatchRunMax: 1 });
  });

  it('fixture round-trip keeps the exact bytes', () => {
    const ticks = load('prod-2026-11-26-double-gzip.json');
    const again = fromFixture({ note: '', week: 12, base: '', ticks: ticks.map(toFixtureTick) });
    expect(Buffer.from(again[0].pare!.body).equals(Buffer.from(ticks[0].pare!.body))).toBe(true);
  });
});

// ── synthetic runs ──────────────────────────────────────────────────────────────────────
const T0 = Date.UTC(2026, 10, 29, 18, 30);
const g = (detail: string, away: number, home: number, state: SmokeGame['state'] = 'in'): SmokeGame => ({
  id: '401873087', label: 'NO @ CIN', state, detail, away, home,
});
const wire = (x: SmokeGame) => ({
  espnEventId: x.id, state: x.state, statusDetail: x.detail, awayScore: x.away, homeScore: x.home,
  away: { abbr: 'NO' }, home: { abbr: 'CIN' },
});
const body = (x: SmokeGame | null) => new TextEncoder().encode(JSON.stringify({ week: 13, matchups: x ? [wire(x)] : [] }));
/** One tick per 5s: [espn, pare] pairs (pare null = network error). */
function run(pairs: [SmokeGame, SmokeGame | null][]): SmokeTick[] {
  return pairs.map(([e, p], i) => ({
    at: T0 + i * 5_000,
    espn: [e],
    pare: p === null ? null : { status: 200, contentEncoding: 'br', body: body(p) },
  }));
}
const A = g('10:00 - 2nd', 7, 3);
const B = g('10:00 - 2nd', 7, 10); // ESPN moves on: a field goal, clock stopped
const F = g('Final', 24, 20, 'post');

describe('evaluateSmoke thresholds', () => {
  it('Pare catches up 15s after ESPN → pass (bar = 15s + one 5s tick)', () => {
    const r = evaluateSmoke(run([[A, A], [B, A], [B, A], [B, A], [B, B], [B, B]]));
    expect(r.games['401873087'].changeLagWorstMs).toBe(15_000);
    expect(r.pass).toBe(true);
  });

  it('Pare catches up 25s after ESPN → fail', () => {
    const r = evaluateSmoke(run([[A, A], [B, A], [B, A], [B, A], [B, A], [B, A], [B, B]]));
    expect(r.games['401873087'].changeLagWorstMs).toBe(25_000);
    expect(r.pass).toBe(false);
    expect(r.failures[0]).toMatch(/25s after ESPN/);
  });

  it('the final never reaches Pare → fail (state run + overdue change)', () => {
    const r = evaluateSmoke(run([[A, A], [F, A], [F, A], [F, A], [F, A], [F, A], [F, A]]));
    expect(r.pass).toBe(false);
    expect(r.failures.join('\n')).toMatch(/never reached Pare/);
    expect(r.failures.join('\n')).toMatch(/state differed .* 6 ticks/);
  });

  it('a change still pending when the run ends is not counted until it is older than the bar', () => {
    const r = evaluateSmoke(run([[A, A], [A, A], [B, A]]));
    expect(r.games['401873087'].missedChanges).toBe(1);
    expect(r.pass).toBe(true);
  });

  it('game clock gap is reported, not failed: a one-tick lag behind a per-play jump passes', () => {
    const P1 = g('10:23 - 1st', 0, 0);
    const P2 = g('9:42 - 1st', 0, 0); // ESPN's clock jumps 41s at the next snap
    const r = evaluateSmoke(run([[P1, P1], [P2, P1], [P2, P1], [P2, P2]]));
    expect(r.games['401873087']).toMatchObject({ clockLagWorstS: 41, changeLagWorstMs: 10_000 });
    expect(r.pass).toBe(true);
  });

  it('a clock that stays behind still fails, via the change-lag rule', () => {
    const P1 = g('10:23 - 1st', 0, 0);
    const P2 = g('9:42 - 1st', 0, 0);
    const r = evaluateSmoke(run([[P1, P1], [P2, P1], [P2, P1], [P2, P1], [P2, P1], [P2, P1], [P2, P1]]));
    expect(r.pass).toBe(false);
    expect(r.failures.join('\n')).toMatch(/never reached Pare within 20s/);
  });

  it('state mismatch: 3 ticks in a row is tolerated, 4 fails', () => {
    const ok = evaluateSmoke(run([[A, null], [A, null], [A, null], [A, A]]));
    expect(ok.games['401873087'].mismatchRunMax).toBe(3);
    expect(ok.pass).toBe(true);
    const bad = evaluateSmoke(run([[A, null], [A, null], [A, null], [A, null], [A, A]]));
    expect(bad.pass).toBe(false);
  });

  it('an HTML error page / non-JSON body counts as not-json; a 502 counts as no data, not a body problem', () => {
    const ticks = run([[A, A], [A, A]]);
    ticks[0].pare = { status: 200, contentEncoding: null, body: new TextEncoder().encode('<html>oops</html>') };
    ticks[1].pare = { status: 502, contentEncoding: null, body: new TextEncoder().encode('{"error":"upstream"}') };
    const r = evaluateSmoke(ticks);
    expect(r.pareBodyProblems).toEqual({ 'double-gzip': 0, 'not-json': 1 });
    expect(r.pareNon200).toBe(1);
    expect(r.pass).toBe(false);
  });

  it('ticks where ESPN failed are skipped, not judged', () => {
    const ticks = run([[A, A], [A, null], [A, null], [A, null], [A, null], [A, A]]);
    for (const i of [1, 2, 3, 4]) ticks[i].espn = null;
    expect(evaluateSmoke(ticks).pass).toBe(true);
  });

  it('no live game in the run → only the body check applies', () => {
    const pre = g('11/29 - 1:00 PM EST', 0, 0, 'pre');
    expect(evaluateSmoke(run([[pre, pre], [pre, pre]]))).toMatchObject({ pass: true, games: {} });
  });
});

describe('readBody / mappers', () => {
  it('readBody: JSON ok, gzip inside → double-gzip, garbage → not-json', () => {
    expect(readBody(new TextEncoder().encode('{"a":1}'))).toEqual({ json: { a: 1 }, problem: null });
    expect(readBody(new Uint8Array(gzipSync('{"a":1}'))).problem).toBe('double-gzip');
    expect(readBody(new TextEncoder().encode('nope')).problem).toBe('not-json');
  });

  it('espnGames + pareGames read the same game the same way', () => {
    const espn = {
      events: [{
        id: '401873087', shortName: 'NO @ CIN',
        competitions: [{ status: { type: { state: 'in', shortDetail: '10:00 - 2nd' } }, competitors: [{ homeAway: 'home', score: '3' }, { homeAway: 'away', score: '7' }] }],
      }],
    };
    expect(espnGames(espn)).toEqual([A]);
    expect(pareGames({ matchups: [wire(A)] })).toEqual([A]);
    expect(pareGames({ matchups: [{ ...wire(A), espnEventId: null }] })).toEqual([]);
  });
});
