/**
 * `npm run verify` — the quality gate. One command, stops at the first failure:
 *
 *   1. typecheck   tsc --noEmit
 *   2. lint        eslint
 *   3. unit        vitest run
 *   4. build       next build into .next-verify (never the dev server's .next)
 *   5. e2e         next start on :3100 (never :4000), then Playwright against it
 *
 * Always (finally): kill the :3100 server's whole process tree, delete .next-verify,
 * check the port is free. Arguments after `--` go to Playwright
 * (`npm run verify -- e2e/leans.spec.ts`, `npm run verify -- --project=iphone-393`).
 *
 * Safe while `npm run dev` runs on :4000 (own port, own build folder). Never run it on
 * the Mac mini — Playwright there is banned (CLAUDE.md, ci-e2e dev note).
 */

import { spawn, spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import net from 'node:net';

const PORT = 3100;
const DIST = '.next-verify';
const BASE = `http://127.0.0.1:${PORT}`;
const isWin = process.platform === 'win32';
const pwArgs = process.argv.slice(2);
const env = { ...process.env, NEXT_DIST_DIR: DIST, NEXT_TELEMETRY_DISABLED: '1' };

const results = [];
let server = null;

/** Run a command with inherited output; true when it exits 0. Args stay separate (spaces kept). */
function run(cmd, args, extraEnv = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', env: { ...env, ...extraEnv }, shell: isWin });
  return r.status === 0;
}

async function step(name, fn) {
  console.log(`\n━━━ ${name} ${'━'.repeat(Math.max(0, 60 - name.length))}`);
  const t0 = Date.now();
  let ok = false;
  try {
    ok = await fn();
  } catch (err) {
    console.error(err);
  }
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  results.push({ name, ok, secs });
  console.log(`${ok ? '✓' : '✗'} ${name} (${secs}s)`);
  if (!ok) throw new Error(`${name} failed`);
}

function portFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.once('listening', () => s.close(() => resolve(true)));
    s.listen(port, '127.0.0.1');
  });
}

async function waitForServer(url, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

function stopServer() {
  if (!server?.pid) return;
  if (isWin) spawnSync('taskkill', ['/PID', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
  else {
    try {
      process.kill(-server.pid, 'SIGTERM');
    } catch {
      // already gone
    }
  }
  server = null;
}

async function main() {
  if (!(await portFree(PORT))) {
    console.error(`✗ Port ${PORT} is busy — stop whatever holds it (netstat -ano | findstr :${PORT}) and re-run.`);
    process.exit(1);
  }
  try {
    await step('typecheck', () => run('npx', ['tsc', '--noEmit']));
    await step('lint', () => run('npx', ['eslint']));
    await step('unit tests', () => run('npx', ['vitest', 'run']));
    await step('production build (.next-verify)', () => run('npx', ['next', 'build', '--turbopack']));
    await step(`browser tests (prod build on :${PORT})`, async () => {
      server = spawn('npx', ['next', 'start', '-H', '127.0.0.1', '-p', String(PORT)], {
        env,
        shell: isWin,
        detached: !isWin,
        stdio: ['ignore', 'ignore', 'inherit'],
      });
      if (!(await waitForServer(`${BASE}/api/health`, 60_000))) {
        console.error(`server on :${PORT} did not answer /api/health within 60s`);
        return false;
      }
      return run('npx', ['playwright', 'test', ...pwArgs], { PW_BASE_URL: BASE });
    });
  } catch {
    // reported in the summary below
  } finally {
    stopServer();
    rmSync(DIST, { recursive: true, force: true });
    await new Promise((r) => setTimeout(r, 500));
    const free = await portFree(PORT);
    console.log('\n━━━ summary ' + '━'.repeat(50));
    for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name.padEnd(40)} ${r.secs}s`);
    console.log(`${free ? '✓' : '✗'} port ${PORT} free · ${DIST} deleted`);
    const ok = results.length === 5 && results.every((r) => r.ok) && free;
    console.log(ok ? '\nVERIFY PASSED' : '\nVERIFY FAILED');
    process.exit(ok ? 0 : 1);
  }
}

main();
