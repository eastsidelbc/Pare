/**
 * liveSmoke — game-day check of the live promise, Pare vs ESPN (pure; the runner is
 * scripts/live-smoke.ts, audit Phase 3: docs/plans/2026-11-26-live-audit.md).
 *
 * A run is a list of ticks (one every 5s): what ESPN's scoreboard said, and what our
 * /api/live/scoreboard sent (status + body bytes AFTER the HTTP Content-Encoding was undone,
 * i.e. what a browser's res.json() sees). `evaluateSmoke` fails the run when:
 *   1. any Pare 200 body isn't JSON after decoding (the 2026-11 double gzip: `1f 8b` inside), or
 *   2. Pare shows an ESPN change (score / clock / state) more than `maxChangeLagMs` after
 *      ESPN first showed it — the "≤15s behind ESPN" promise, measured on the wall clock
 *      (5s sampling, so the bar is 15s + one tick), or
 *   3. Pare's state differs from ESPN's (or Pare has no data) for more than
 *      `maxMismatchRun` ticks in a row.
 *
 * The game-clock gap (ESPN elapsed − Pare elapsed) is REPORTED, never failed on: ESPN's
 * scoreboard clock jumps once per play (~40s), so one 5s-late tick reads as a whole play
 * behind (KC@BUF 2026-11-27: "41s" while Pare was ≤15s late). Rule 2 already catches a late
 * clock, since every clock change is an ESPN change.
 */

import { gameElapsedSeconds } from '@/lib/scheduleRefresh';

export const SMOKE_TICK_MS = 5_000;

export interface SmokeGame {
  id: string;
  label: string;
  state: 'pre' | 'in' | 'post';
  /** ESPN short status ("8:50 - 1st", "Halftime", "Final"). */
  detail: string;
  away: number | null;
  home: number | null;
}

/** Pare's response for one tick. `body` = bytes after HTTP decoding (base64 in fixtures). */
export interface SmokePareResponse {
  status: number;
  contentEncoding: string | null;
  body: Uint8Array;
}

export interface SmokeTick {
  at: number; // epoch ms
  espn: SmokeGame[] | null; // null = ESPN fetch failed this tick (tick ignored for lag)
  pare: SmokePareResponse | null; // null = Pare fetch failed (network)
}

export interface SmokeThresholds {
  maxChangeLagMs: number;
  maxMismatchRun: number;
}

export const DEFAULT_THRESHOLDS: SmokeThresholds = {
  maxChangeLagMs: 15_000 + SMOKE_TICK_MS,
  maxMismatchRun: 3,
};

export type BodyProblem = 'double-gzip' | 'not-json';

/** Parse a decoded body like a browser's res.json() would; say why when it can't. */
export function readBody(body: Uint8Array): { json: unknown; problem: BodyProblem | null } {
  if (body.length >= 2 && body[0] === 0x1f && body[1] === 0x8b) return { json: null, problem: 'double-gzip' };
  try {
    return { json: JSON.parse(new TextDecoder().decode(body)), problem: null };
  } catch {
    return { json: null, problem: 'not-json' };
  }
}

interface PareWireMatchup {
  espnEventId?: string | null;
  state: SmokeGame['state'];
  statusDetail: string;
  awayScore: number | null;
  homeScore: number | null;
  away: { abbr: string };
  home: { abbr: string };
}

/** Games from our /api/live/scoreboard body (keyed by ESPN event id). */
export function pareGames(json: unknown): SmokeGame[] {
  const list = (json as { matchups?: PareWireMatchup[] } | null)?.matchups ?? [];
  return list
    .filter((m) => m.espnEventId)
    .map((m) => ({
      id: String(m.espnEventId),
      label: `${m.away.abbr} @ ${m.home.abbr}`,
      state: m.state,
      detail: m.statusDetail,
      away: m.awayScore,
      home: m.homeScore,
    }));
}

interface EspnEvent {
  id: string;
  shortName: string;
  competitions: {
    status: { type: { state: SmokeGame['state']; shortDetail: string } };
    competitors: { homeAway: 'home' | 'away'; score?: string }[];
  }[];
}

/** Games from ESPN's site scoreboard JSON. */
export function espnGames(json: unknown): SmokeGame[] {
  const events = (json as { events?: EspnEvent[] } | null)?.events ?? [];
  return events.map((e) => {
    const c = e.competitions[0];
    const score = (side: 'home' | 'away') => {
      const s = c.competitors.find((t) => t.homeAway === side)?.score;
      return s === undefined || s === '' ? null : Number(s);
    };
    return { id: e.id, label: e.shortName, state: c.status.type.state, detail: c.status.type.shortDetail, away: score('away'), home: score('home') };
  });
}

const STATE_RANK = { pre: 0, in: 1, post: 2 } as const;

/** Orderable "how far along" for one game: state, then game clock, then points. */
function progress(g: SmokeGame): [number, number, number] {
  return [STATE_RANK[g.state], g.state === 'in' ? gameElapsedSeconds(g.detail) ?? -1 : 0, (g.away ?? 0) + (g.home ?? 0)];
}
function atLeast(a: [number, number, number], b: [number, number, number]): boolean {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return true;
}
const snapshotKey = (g: SmokeGame) => `${g.state}|${g.detail}|${g.away}|${g.home}`;

export interface GameReport {
  label: string;
  ticks: number;
  /** ESPN changes seen, and how long Pare took to show each (null = never caught up in the run). */
  changes: number;
  changeLagWorstMs: number | null;
  changeLagAvgMs: number | null;
  missedChanges: number;
  clockLagWorstS: number | null;
  clockLagAvgS: number | null;
  mismatchRunMax: number;
}

export interface SmokeReport {
  pass: boolean;
  failures: string[];
  ticks: number;
  pareBodyProblems: Record<BodyProblem, number>;
  pareNon200: number;
  games: Record<string, GameReport>;
}

/** Games worth judging: live (or turning final) at some point in the run, per ESPN. */
function judgedIds(ticks: readonly SmokeTick[]): Set<string> {
  const ids = new Set<string>();
  let prev = new Map<string, SmokeGame['state']>();
  for (const t of ticks) {
    const now = new Map((t.espn ?? []).map((g) => [g.id, g.state]));
    for (const [id, st] of now) if (st === 'in' || (st === 'post' && prev.get(id) === 'in')) ids.add(id);
    if (t.espn) prev = now;
  }
  return ids;
}

export function evaluateSmoke(ticks: readonly SmokeTick[], th: SmokeThresholds = DEFAULT_THRESHOLDS): SmokeReport {
  const failures: string[] = [];
  const problems: Record<BodyProblem, number> = { 'double-gzip': 0, 'not-json': 0 };
  let non200 = 0;

  // Decode every Pare tick once.
  const pareByTick = ticks.map((t) => {
    if (!t.pare) return null;
    if (t.pare.status !== 200) {
      non200 += 1;
      return null;
    }
    const { json, problem } = readBody(t.pare.body);
    if (problem) {
      problems[problem] += 1;
      return null;
    }
    return new Map(pareGames(json).map((g) => [g.id, g]));
  });
  const bad = problems['double-gzip'] + problems['not-json'];
  if (bad > 0) {
    failures.push(`${bad} of ${ticks.length} Pare 200 bodies aren't JSON after HTTP decoding (double-gzip ${problems['double-gzip']}, not-json ${problems['not-json']}) — every phone sees no live data`);
  }

  const games: Record<string, GameReport> = {};
  for (const id of judgedIds(ticks)) {
    const rep: GameReport = {
      label: '', ticks: 0, changes: 0, changeLagWorstMs: null, changeLagAvgMs: null, missedChanges: 0,
      clockLagWorstS: null, clockLagAvgS: null, mismatchRunMax: 0,
    };
    const changeLags: number[] = [];
    const clockLags: number[] = [];
    const pending: { at: number; target: [number, number, number] }[] = [];
    let lastEspnKey: string | null = null;
    let run = 0;

    ticks.forEach((t, i) => {
      const e = t.espn?.find((g) => g.id === id);
      if (!e) return; // ESPN failed this tick → can't judge it
      rep.label = e.label;
      rep.ticks += 1;
      const p = pareByTick[i]?.get(id) ?? null;

      // New ESPN snapshot → Pare must catch up to it.
      const key = snapshotKey(e);
      if (lastEspnKey !== null && key !== lastEspnKey) {
        rep.changes += 1;
        pending.push({ at: t.at, target: progress(e) });
      }
      lastEspnKey = key;
      if (p) {
        const pp = progress(p);
        for (let k = pending.length - 1; k >= 0; k--) {
          if (atLeast(pp, pending[k].target)) {
            changeLags.push(t.at - pending[k].at);
            pending.splice(k, 1);
          }
        }
      }

      // Game-clock gap while both are live (info only, see header).
      if (p && e.state === 'in' && p.state === 'in') {
        const ee = gameElapsedSeconds(e.detail);
        const pe = gameElapsedSeconds(p.detail);
        if (ee !== null && pe !== null) clockLags.push(ee - pe);
      }

      run = !p || p.state !== e.state ? run + 1 : 0;
      rep.mismatchRunMax = Math.max(rep.mismatchRunMax, run);
    });

    rep.missedChanges = pending.length;
    if (changeLags.length) {
      rep.changeLagWorstMs = Math.max(...changeLags);
      rep.changeLagAvgMs = Math.round(changeLags.reduce((a, b) => a + b, 0) / changeLags.length);
    }
    if (clockLags.length) {
      rep.clockLagWorstS = Math.max(...clockLags);
      rep.clockLagAvgS = +(clockLags.reduce((a, b) => a + b, 0) / clockLags.length).toFixed(1);
    }
    games[id] = rep;

    const name = rep.label || id;
    if (rep.changeLagWorstMs !== null && rep.changeLagWorstMs > th.maxChangeLagMs) {
      failures.push(`${name}: a change reached Pare ${rep.changeLagWorstMs / 1000}s after ESPN (max ${th.maxChangeLagMs / 1000}s)`);
    }
    // A change still pending at the end only counts once it's older than the bar (the run may just have ended).
    const lastAt = ticks.at(-1)?.at ?? 0;
    const overdue = pending.filter((c) => lastAt - c.at > th.maxChangeLagMs).length;
    if (overdue > 0) failures.push(`${name}: ${overdue} ESPN change(s) never reached Pare within ${th.maxChangeLagMs / 1000}s`);
    if (rep.mismatchRunMax > th.maxMismatchRun) {
      failures.push(`${name}: state differed from ESPN (or no data) for ${rep.mismatchRunMax} ticks in a row (max ${th.maxMismatchRun})`);
    }
  }

  return { pass: failures.length === 0, failures, ticks: ticks.length, pareBodyProblems: problems, pareNon200: non200, games };
}

// ── fixture (de)serialization: bodies as base64 so the exact bytes replay ──────────────

export interface SmokeFixtureTick {
  at: string; // ISO
  espn: SmokeGame[] | null;
  pare: { status: number; contentEncoding: string | null; bodyBase64: string } | null;
}

export interface SmokeFixture {
  note: string;
  week: number;
  base: string;
  ticks: SmokeFixtureTick[];
}

export function toFixtureTick(t: SmokeTick): SmokeFixtureTick {
  return {
    at: new Date(t.at).toISOString(),
    espn: t.espn,
    pare: t.pare && { status: t.pare.status, contentEncoding: t.pare.contentEncoding, bodyBase64: Buffer.from(t.pare.body).toString('base64') },
  };
}

export function fromFixture(f: SmokeFixture): SmokeTick[] {
  return f.ticks.map((t) => ({
    at: Date.parse(t.at),
    espn: t.espn,
    pare: t.pare && { status: t.pare.status, contentEncoding: t.pare.contentEncoding, body: new Uint8Array(Buffer.from(t.pare.bodyBase64, 'base64')) },
  }));
}
