// Throwaway audit probe (2026-11-26 live audit). NOT app code.
// Every 5s for DURATION_S: fetch pare.gg /api/live/scoreboard?week=W and ESPN's
// scoreboard directly; per live game log clock/period/state/score from both + our headers.
// Also records what a BROWSER would get: after the HTTP Content-Encoding is undone
// (fetch does that), is the body JSON — or another gzip layer (1f 8b)?
// Usage: node docs/plans/2026-11-26-live-audit/lag-probe.mjs [week] [durationSeconds]
import { gunzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const WEEK = Number(process.argv[2] ?? 12);
const DURATION_S = Number(process.argv[3] ?? 180);
const TICK_MS = 5000;
const PARE = `https://pare.gg/api/live/scoreboard?week=${WEEK}`;
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard';
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'lag-probe.json');

const ticks = [];

function clockSecs(detail) {
  // "8:50 - 1st" → seconds left in period; "Final" / "Halftime" → null
  const m = /^(\d+):(\d+)/.exec(detail ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
function periodOf(detail) {
  const m = /(1st|2nd|3rd|4th|OT)/.exec(detail ?? '');
  return m ? { '1st': 1, '2nd': 2, '3rd': 3, '4th': 4, OT: 5 }[m[1]] : null;
}
// game-clock "progress" in seconds elapsed (for lag estimate)
function elapsed(period, secsLeft) {
  if (period == null || secsLeft == null) return null;
  return (period - 1) * 900 + (900 - secsLeft);
}

async function pareTick() {
  const t0 = Date.now();
  const r = await fetch(PARE, { cache: 'no-store' });
  const buf = Buffer.from(await r.arrayBuffer());
  const h = (k) => r.headers.get(k);
  const browserSeesGzip = buf[0] === 0x1f && buf[1] === 0x8b;
  let body = null;
  let browserJsonOk = false;
  try { body = JSON.parse(buf.toString('utf8')); browserJsonOk = true; } catch { /* what res.json() hits */ }
  if (!body && browserSeesGzip) body = JSON.parse(gunzipSync(buf).toString('utf8'));
  return {
    ms: Date.now() - t0,
    status: r.status,
    headers: {
      'x-pare-cache': h('x-pare-cache'), 'cache-control': h('cache-control'), 'cf-cache-status': h('cf-cache-status'),
      age: h('age'), 'content-encoding': h('content-encoding'),
    },
    browserJsonOk,
    browserSeesGzip,
    updatedAt: body?.updatedAt ?? null,
    stale: body?.stale ?? null,
    games: (body?.matchups ?? []).map((m) => ({
      id: m.espnEventId, state: m.state, detail: m.statusDetail, away: m.awayScore, home: m.homeScore,
      label: `${m.away.abbr}@${m.home.abbr}`,
    })),
  };
}

async function espnTick() {
  const t0 = Date.now();
  const r = await fetch(ESPN, { cache: 'no-store' });
  const j = await r.json();
  return {
    ms: Date.now() - t0,
    status: r.status,
    games: j.events.map((e) => {
      const c = e.competitions[0];
      const away = c.competitors.find((x) => x.homeAway === 'away');
      const home = c.competitors.find((x) => x.homeAway === 'home');
      return {
        id: e.id, state: c.status.type.state, detail: c.status.type.shortDetail,
        period: c.status.period, clock: c.status.displayClock, away: Number(away.score), home: Number(home.score),
        label: e.shortName,
      };
    }),
  };
}

async function tick(i) {
  const at = new Date().toISOString();
  const [pare, espn] = await Promise.allSettled([pareTick(), espnTick()]);
  const rec = {
    i, at,
    pare: pare.status === 'fulfilled' ? pare.value : { error: String(pare.reason) },
    espn: espn.status === 'fulfilled' ? espn.value : { error: String(espn.reason) },
  };
  ticks.push(rec);
  const live = (rec.espn.games ?? []).filter((g) => g.state === 'in' || (rec.pare.games ?? []).find((p) => p.id === g.id && p.state === 'in'));
  const line = live.map((g) => {
    const p = (rec.pare.games ?? []).find((x) => x.id === g.id);
    return `${g.label} ESPN[${g.state} ${g.detail} ${g.away}-${g.home}] PARE[${p?.state} ${p?.detail} ${p?.away}-${p?.home}]`;
  }).join(' | ');
  console.log(`${at} #${i} pare=${rec.pare.status ?? 'ERR'} ${rec.pare.headers?.['x-pare-cache'] ?? ''} jsonOk=${rec.pare.browserJsonOk} ${line || '(no live game)'}`);
}

const n = Math.floor(DURATION_S * 1000 / TICK_MS);
for (let i = 0; i < n; i++) {
  const start = Date.now();
  await tick(i);
  const wait = TICK_MS - (Date.now() - start);
  if (wait > 0) await new Promise((res) => setTimeout(res, wait));
}

// ---- summary ----
const perGame = {};
for (const t of ticks) {
  for (const g of t.espn.games ?? []) {
    const p = (t.pare.games ?? []).find((x) => x.id === g.id);
    if (g.state !== 'in' && p?.state !== 'in') continue;
    const s = (perGame[g.id] ??= { label: g.label, ticks: 0, stateMismatch: 0, scoreMismatch: 0, lags: [] });
    s.ticks++;
    if (!p || p.state !== g.state) s.stateMismatch++;
    if (!p || p.away !== g.away || p.home !== g.home) s.scoreMismatch++;
    const eE = elapsed(g.period, clockSecs(g.clock));
    const eP = elapsed(periodOf(p?.detail), clockSecs(p?.detail));
    if (eE != null && eP != null) s.lags.push(eE - eP); // game-clock seconds Pare is behind
  }
}
const summary = {
  week: WEEK, ticks: ticks.length, from: ticks[0]?.at, to: ticks.at(-1)?.at,
  browserJsonOkTicks: ticks.filter((t) => t.pare.browserJsonOk).length,
  browserSeesGzipTicks: ticks.filter((t) => t.pare.browserSeesGzip).length,
  pareStaleTicks: ticks.filter((t) => t.pare.stale).length,
  pareCacheHeaders: [...new Set(ticks.map((t) => t.pare.headers?.['x-pare-cache']))],
  cfCacheStatus: [...new Set(ticks.map((t) => t.pare.headers?.['cf-cache-status']))],
  games: Object.fromEntries(Object.entries(perGame).map(([id, s]) => [id, {
    label: s.label, ticks: s.ticks, stateMismatchTicks: s.stateMismatch, scoreMismatchTicks: s.scoreMismatch,
    gameClockLagAvgS: s.lags.length ? +(s.lags.reduce((a, b) => a + b, 0) / s.lags.length).toFixed(1) : null,
    gameClockLagWorstS: s.lags.length ? Math.max(...s.lags) : null,
  }])),
  note: 'Lag = game-clock seconds (ESPN elapsed − Pare elapsed), server copy only. Browser lag is separate: if browserJsonOk is false, the phone never gets ANY poll update.',
};
writeFileSync(OUT, JSON.stringify({ summary, ticks }, null, 1));
console.log('\nSUMMARY', JSON.stringify(summary, null, 1));
