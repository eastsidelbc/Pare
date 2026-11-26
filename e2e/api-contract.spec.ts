/**
 * API wire contract, against the real server (CI + `npm run verify`: a production build, so
 * Next's own `compress` and response pipeline are in the loop — unit tests that call a route
 * handler directly can't see what Next does to the headers).
 *
 * Every GET /api/* route, asked with Accept-Encoding "gzip, br": whatever the status
 * (200 / 4xx / 5xx — live + ESPN-backed routes may 502 in CI), the body must JSON.parse after
 * the HTTP Content-Encoding is undone, exactly like a browser. Node's fetch decodes only what
 * the Content-Encoding header says, so a double gzip (or gzip bytes with the header stripped)
 * fails here — the 2026-11-18 → 11-26 live outage (docs/devnotes/2026-11-26-live-double-gzip.md).
 *
 * A new GET route without a case below fails the "every route has a case" test.
 * Only the iPhone project runs these (server checks, not layout).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { expect, test } from '@playwright/test';

/** A finished 2026 game (GB @ LAR, week 12) — ESPN keeps finals, our summary cache keeps it 6h. */
const FINAL_EVENT = '401873079';

/** Route → requests to check. Bad inputs never reach ESPN/Sleeper; My Team stays offline (400s). */
const CASES: Record<string, string[]> = {
  '/api/health': ['/api/health'],
  '/api/preferences': ['/api/preferences'],
  '/api/schedule': ['/api/schedule', '/api/schedule?week=12', '/api/schedule?week=999'],
  '/api/standings': ['/api/standings'],
  '/api/leaders': ['/api/leaders'],
  '/api/nfl-2025/offense': ['/api/nfl-2025/offense'],
  '/api/nfl-2025/defense': ['/api/nfl-2025/defense'],
  '/api/nfl-2025/last4': ['/api/nfl-2025/last4'],
  '/api/live/scoreboard': ['/api/live/scoreboard?week=12', '/api/live/scoreboard?week=abc'],
  '/api/live/summary': [`/api/live/summary?event=${FINAL_EVENT}`, '/api/live/summary?event=../../etc'],
  '/api/leans/props': ['/api/leans/props?week=12', '/api/leans/props?week=0'],
  '/api/leans/market': [`/api/leans/market?event=${FINAL_EVENT}`, '/api/leans/market?event=1'],
  '/api/leans/data': ['/api/leans/data?teams=GB,LAR', '/api/leans/data?teams=NOPE'],
  '/api/myteam/user': ['/api/myteam/user?u=../../x'],
  '/api/myteam/league': ['/api/myteam/league?id=abc&uid=1'],
  '/api/myteam/live': ['/api/myteam/live?id=1&uid=1&w=99'],
};

/** Every app/api/**\/route.ts that exports GET, as its URL path. */
function getRoutes(): string[] {
  const root = join(process.cwd(), 'app', 'api');
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name === 'route.ts' && /export\s+(async\s+)?function\s+GET\b/.test(readFileSync(p, 'utf8'))) {
        out.push('/api/' + relative(root, dir).split(sep).join('/'));
      }
    }
  };
  walk(root);
  return out.sort();
}

const isGzip = (b: Buffer) => b.length >= 2 && b[0] === 0x1f && b[1] === 0x8b;

test.describe('API wire contract: JSON after HTTP decoding', () => {
  test.skip(({ isMobile, viewport }) => !isMobile || (viewport?.width ?? 0) > 400, 'server checks run once');

  test('every GET /api/* route has a contract case', () => {
    expect(getRoutes()).toEqual(Object.keys(CASES).sort());
  });

  for (const path of Object.values(CASES).flat()) {
    test(`${path}: body is JSON (Accept-Encoding: gzip, br)`, async ({ baseURL }) => {
      test.setTimeout(150_000); // cold ESPN-backed routes (leans data, last4) on a fresh build
      const res = await fetch(new URL(path, baseURL), {
        headers: { 'accept-encoding': 'gzip, br' },
        signal: AbortSignal.timeout(140_000),
      });
      const body = Buffer.from(await res.arrayBuffer()); // already decoded per Content-Encoding
      const enc = res.headers.get('content-encoding');
      // Evidence line: who compresses (none = the app sends plain; Cloudflare encodes in prod).
      console.log(`[wire] ${path} → ${res.status} content-encoding=${enc ?? 'none'} bytes=${body.length}`);
      expect(isGzip(body), `${path} ${res.status}: still gzip after decoding (Content-Encoding: ${enc})`).toBe(false);
      expect(() => JSON.parse(body.toString('utf8')), `${path} ${res.status}: not JSON`).not.toThrow();
      expect(res.headers.get('content-type') ?? '').toContain('application/json');
    });
  }

  // The same thing the Home poll + box score do, from a real browser (its own Accept-Encoding).
  test('browser fetch: live scoreboard + summary parse with res.json()', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/');
    const results = await page.evaluate(async (event) => {
      const check = async (url: string) => {
        const r = await fetch(url, { cache: 'no-store' });
        return { url, status: r.status, json: await r.json().then(() => true, () => false) };
      };
      return [await check('/api/live/scoreboard?week=12'), await check(`/api/live/summary?event=${event}`)];
    }, FINAL_EVENT);
    for (const r of results) expect(r.json, `${r.url} ${r.status}`).toBe(true);
  });
});
