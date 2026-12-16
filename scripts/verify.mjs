/**
 * `npm run verify` — the quality gate. One command, stops at the first failure:
 *
 *   1. typecheck   tsc --noEmit
 *   2. lint        eslint + design-token guard (scripts/check-tokens.mjs)
 *   3. unit        vitest run
 *   4. build       next build into .next-verify (never the dev server's .next)
 *   5. e2e         next start on :3100 (never :4000), then Playwright against it
 *
 * Always (finally, and on Ctrl+C): kill the :3100 server's whole process tree, delete
 * .next-verify, check the port is free, print the summary. Arguments after `--` go to
 * Playwright untouched, spaces included (`npm run verify -- e2e/leans.spec.ts -g "props board"`).
 * Each tool runs as `node <its JS entry>` — no shell, so nothing is re-split or re-quoted.
 *
 * Safe while `npm run dev` runs on :4000 (own port, own build folder). Never run it on
 * the Mac mini — Playwright there is banned (CLAUDE.md, ci-e2e dev note).
 */

import { spawn, spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import net from 'node:net';
import { fileURLToPath } from 'node:url';

/** Each tool's CLI entry file (the same files npm's .bin shims point at), run with this node. */
const bin = (p) => fileURLToPath(new URL(`../node_modules/${p}`, import.meta.url));
const BIN = {
  tsc: bin('typescript/bin/tsc'),
  eslint: bin('eslint/bin/eslint.js'),
  vitest: bin('vitest/vitest.mjs'),
  next: bin('next/dist/bin/next'),
  playwright: bin('@playwright/test/cli.js'),
};

const PORT = 3100;
const DIST = '.next-verify';
const BASE = `http://127.0.0.1:${PORT}`;
const isWin = process.platform === 'win32';
const pwArgs = process.argv.slice(2);
const env = { ...process.env, NEXT_DIST_DIR: DIST, NEXT_TELEMETRY_DISABLED: '1' };

const results = [];
let server = null;
let finishing = false;

/** Run a tool's CLI with inherited output; true when it exits 0. Args are passed as-is. */
function run(tool, args, extraEnv = {}) {
  const r = spawnSync(process.execPath, [BIN[tool], ...args], { stdio: 'inherit', env: { ...env, ...extraEnv } });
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

/** Clean up and print the summary. Never throws, so the summary always prints. */
async function finish(interrupted = false) {
  if (finishing) return;
  finishing = true;
  stopServer();
  let removed = true;
  try {
    // Windows / OneDrive can hold a file for a moment after the server dies: retry, then report.
    rmSync(DIST, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch (err) {
    removed = false;
    console.error(`could not delete ${DIST}: ${err instanceof Error ? err.message : err}`);
  }
  await new Promise((r) => setTimeout(r, 500));
  const free = await portFree(PORT);
  console.log('\n━━━ summary ' + '━'.repeat(50));
  for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name.padEnd(40)} ${r.secs}s`);
  console.log(`${free ? '✓' : '✗'} port ${PORT} free · ${removed ? '✓' : '✗'} ${DIST} deleted`);
  const ok = !interrupted && results.length === 5 && results.every((r) => r.ok) && free && removed;
  console.log(interrupted ? '\nVERIFY INTERRUPTED' : ok ? '\nVERIFY PASSED' : '\nVERIFY FAILED');
  process.exit(ok ? 0 : 1);
}

async function main() {
  if (!(await portFree(PORT))) {
    console.error(`✗ Port ${PORT} is busy — stop whatever holds it (netstat -ano | findstr :${PORT}) and re-run.`);
    process.exit(1);
  }
  // Ctrl+C: still stop the :3100 server, delete the build folder and print the summary.
  process.once('SIGINT', () => void finish(true));
  try {
    await step('typecheck', () => run('tsc', ['--noEmit']));
    await step('lint', () => run('eslint', []) && spawnSync(process.execPath, ['scripts/check-tokens.mjs'], { stdio: 'inherit' }).status === 0);
    await step('unit tests', () => run('vitest', ['run']));
    await step('production build (.next-verify)', () => run('next', ['build', '--turbopack']));
    await step(`browser tests (prod build on :${PORT})`, async () => {
      server = spawn(process.execPath, [BIN.next, 'start', '-H', '127.0.0.1', '-p', String(PORT)], {
        env,
        detached: !isWin,
        stdio: ['ignore', 'ignore', 'inherit'],
      });
      if (!(await waitForServer(`${BASE}/api/health`, 60_000))) {
        console.error(`server on :${PORT} did not answer /api/health within 60s`);
        return false;
      }
      return run('playwright', ['test', ...pwArgs], { PW_BASE_URL: BASE });
    });
  } catch {
    // reported in the summary
  } finally {
    await finish();
  }
}

main().catch(async (err) => {
  console.error(err);
  await finish();
});
