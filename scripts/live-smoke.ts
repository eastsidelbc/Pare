/**
 * Game-day live smoke: Pare vs ESPN (audit Phase 3, docs/plans/2026-11-26-live-audit.md).
 * Logic + pass/fail rules: lib/liveSmoke.ts. Exit 0 = pass, 1 = fail, 2 = bad usage.
 *
 *   npm run smoke:live -- <week> [seconds=180] [--base https://pare.gg] [--save path.json]
 *     Every 5s: GET <base>/api/live/scoreboard?week=N AND ESPN's scoreboard (≤ 1 ESPN request
 *     per 5s). Prints one line per tick, then the report. --save writes the run as a fixture.
 *   npm run smoke:live -- --fixture path.json
 *     Replays a saved run (no network) through the same rules.
 *
 * Bodies are read the way a browser reads them: Node's fetch undoes exactly what the
 * Content-Encoding header says, nothing more — so a double gzip shows up as `1f 8b`.
 * Safe anywhere (Mac mini included: no browser, no dev server, read-only GETs).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import {
  espnGames,
  evaluateSmoke,
  fromFixture,
  pareGames,
  readBody,
  SMOKE_TICK_MS,
  toFixtureTick,
  type SmokeFixture,
  type SmokeReport,
  type SmokeTick,
} from '../lib/liveSmoke';

const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard';
const TIMEOUT_MS = 8_000;

function usage(msg: string): never {
  console.error(`live-smoke: ${msg}\n  npm run smoke:live -- <week> [seconds] [--base URL] [--save file]\n  npm run smoke:live -- --fixture file`);
  process.exit(2);
}

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  if (i === -1) return undefined;
  const v = args[i + 1];
  if (!v || v.startsWith('--')) usage(`${name} needs a value`);
  args.splice(i, 2);
  return v;
}

async function tick(base: string, week: number): Promise<SmokeTick> {
  const at = Date.now();
  const [pare, espn] = await Promise.allSettled([
    fetch(`${base}/api/live/scoreboard?week=${week}`, {
      headers: { 'accept-encoding': 'gzip, br' },
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).then(async (r) => ({ status: r.status, contentEncoding: r.headers.get('content-encoding'), body: new Uint8Array(await r.arrayBuffer()) })),
    fetch(ESPN, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) }).then(async (r) => {
      if (!r.ok) throw new Error(`ESPN HTTP ${r.status}`);
      return espnGames(await r.json());
    }),
  ]);
  return { at, pare: pare.status === 'fulfilled' ? pare.value : null, espn: espn.status === 'fulfilled' ? espn.value : null };
}

function line(t: SmokeTick): string {
  const time = new Date(t.at).toISOString().slice(11, 19);
  if (!t.pare) return `${time} pare=NETWORK-ERROR`;
  const { json, problem } = readBody(t.pare.body);
  const head = `${time} pare=${t.pare.status} enc=${t.pare.contentEncoding ?? 'none'}${problem ? ` BODY:${problem}` : ''}`;
  const pare = new Map(pareGames(json).map((g) => [g.id, g]));
  const live = (t.espn ?? []).filter((g) => g.state === 'in' || pare.get(g.id)?.state === 'in');
  const games = live.map((e) => {
    const p = pare.get(e.id);
    return `${e.label} ESPN[${e.detail} ${e.away}-${e.home}] PARE[${p ? `${p.detail} ${p.away}-${p.home}` : '—'}]`;
  });
  return `${head} ${t.espn ? games.join(' | ') || '(no live game)' : 'espn=ERROR'}`;
}

function print(report: SmokeReport): void {
  console.log('\n── live smoke report ──');
  console.log(`ticks ${report.ticks} · Pare non-200 ${report.pareNon200} · bodies: double-gzip ${report.pareBodyProblems['double-gzip']}, not-json ${report.pareBodyProblems['not-json']}`);
  const ids = Object.keys(report.games);
  if (ids.length === 0) console.log('no live game in this run — only the body check applied');
  for (const id of ids) {
    const g = report.games[id];
    const s = (ms: number | null) => (ms === null ? '—' : `${(ms / 1000).toFixed(1)}s`);
    console.log(
      `${g.label}: ${g.ticks} ticks · ${g.changes} ESPN changes, Pare lag avg ${s(g.changeLagAvgMs)} worst ${s(g.changeLagWorstMs)}` +
        `${g.missedChanges ? `, ${g.missedChanges} not caught up` : ''} · game clock gap (info, ESPN jumps per play) avg ${g.clockLagAvgS ?? '—'}s worst ${g.clockLagWorstS ?? '—'}s · state mismatch run ${g.mismatchRunMax}`,
    );
  }
  if (report.pass) console.log('PASS');
  else for (const f of report.failures) console.log(`FAIL ${f}`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const fixture = flag(args, '--fixture');
  if (fixture) {
    const report = evaluateSmoke(fromFixture(JSON.parse(readFileSync(fixture, 'utf8')) as SmokeFixture));
    print(report);
    process.exit(report.pass ? 0 : 1);
  }

  const base = (flag(args, '--base') ?? 'https://pare.gg').replace(/\/$/, '');
  const save = flag(args, '--save');
  const week = Number(args[0]);
  const seconds = Number(args[1] ?? 180);
  if (!Number.isInteger(week) || week < 1 || week > 18) usage('week must be 1–18');
  if (!Number.isFinite(seconds) || seconds < 5 || seconds > 4 * 3600) usage('seconds must be 5–14400');

  const ticks: SmokeTick[] = [];
  const n = Math.floor((seconds * 1000) / SMOKE_TICK_MS);
  console.log(`live smoke: ${base} week ${week}, ${n} ticks × ${SMOKE_TICK_MS / 1000}s`);
  for (let i = 0; i < n; i++) {
    const started = Date.now();
    const t = await tick(base, week);
    ticks.push(t);
    console.log(line(t));
    const wait = SMOKE_TICK_MS - (Date.now() - started);
    if (wait > 0 && i < n - 1) await new Promise((r) => setTimeout(r, wait));
  }

  if (save) {
    const f: SmokeFixture = { note: `live-smoke run ${new Date(ticks[0].at).toISOString()}`, week, base, ticks: ticks.map(toFixtureTick) };
    writeFileSync(save, JSON.stringify(f, null, 1) + '\n');
    console.log(`saved ${save}`);
  }
  const report = evaluateSmoke(ticks);
  print(report);
  process.exit(report.pass ? 0 : 1);
}

void main();
