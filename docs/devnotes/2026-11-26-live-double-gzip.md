# 2026-11-26: Live scores + box scores unreadable since Next 15.5.29 (double gzip), fixed

Branch `fix/live-double-gzip`. Audit with all evidence: [docs/plans/2026-11-26-live-audit.md](../plans/2026-11-26-live-audit.md)
(Phase 1 of its fix plan, with Kobe's amendments).

## Why

On Thanksgiving, Kobe saw CHI@DET at "2:00 left" on Home while the real game was final. Finished games had also lost
their PostGameBox (player lines, Sleeper PPR, headline) and the "Game details" fold.

**Root cause.** Since 2026-10-12, `liveOk()` gzipped `/api/live/*` itself and set `Content-Encoding: gzip`.
Next **15.5.29** (security bump `d8f033f`, 2026-11-18) added `FORBIDDEN_HEADERS = ['content-length',
'content-encoding', 'transfer-encoding']` to `next/dist/server/send-response.js`; 15.5.27 doesn't have it. So the header
was dropped and the gzip bytes still went out. Cloudflare saw an unlabeled body and encoded it again (gzip/br/zstd). Every
client undid one layer and got gzip, so `res.json()` threw. Two silent paths hid it: `useLiveScores` swallows errors
(live cards froze at page load), and `PostGameBox` returns `null` on error (box score gone on **every** final).
The server copy itself was on time: 36 probe ticks during PHI@DAL, 0.4s average and 5s worst lag vs ESPN.

## What changed

- `lib/espnLive.ts`: `liveOk(body, result)` always sends plain JSON text. Removed `acceptsGzip`, `GZIP_MIN_BYTES`,
  `WireBody` (+ its `gz`) and the `gzipSync` import. `scoreboardWire` still memoizes the body **string** once per upstream
  fetch per fresh/stale variant. `Cache-Control`, `X-Pare-Cache` and `Vary: Accept-Encoding` are unchanged. The header
  comment now states the measured truth (below).
- `app/api/live/scoreboard/route.ts`, `app/api/live/summary/route.ts`: the new `liveOk` signature (no `req`).
- `lib/__tests__/liveRoutes.test.ts`: the gzip block is replaced by "plain JSON for every Accept-Encoding" (scoreboard
  MISS/HIT/STALE, summary small + > 1 KB, errors) plus "body text built once per fetch". No zlib mock.
- `e2e/api-contract.spec.ts` (new): **every** GET `/api/*` route (16, found by scanning `app/api/**/route.ts`. A new
  route without a case fails the test), asked with `Accept-Encoding: gzip, br`. Whatever the status, the body must
  `JSON.parse` after Node's `fetch` undoes the HTTP encoding (exactly like a browser), and must not start with `1f 8b`.
  Plus one real-Chromium `res.json()` check of the live scoreboard and summary. It prints a `[wire]` line per request
  with the `Content-Encoding` it saw.
- `scripts/deploy.sh`: `verify_live_json`, run after the commit/health check on forward deploys only (a `--rollback`
  target may predate it). The live scoreboard + a fixed final summary, on 127.0.0.1:4000 **and** pare.gg via
  `curl --compressed`, must be JSON. Otherwise auto-rollback ("live API not readable as JSON").
- Docs: CLAUDE.md (live-scores line, freshness row, new rule: any `next`/`react` bump must pass `npm run verify`
  including the API contract e2e before deploy), DATA_SOURCES.md §6, ADR `2026-10-12-live-scores-proxy` (decision 4
  marked superseded), audit report (correction: the second layer is Cloudflare's).

## Who compresses on prod (amendment 3)

The production `next start` serving this PC's :4000 reports `/api/health` `commit 3121651`, `builtAt
2026-11-25T03:08:12.518Z` (the same build as pare.gg, to the millisecond) and sends HSTS (production mode). With
`Accept-Encoding: gzip`:

- `/api/schedule?week=12` → **no `Content-Encoding`**, plain JSON. `next start` does not compress route handlers,
  `compress: true` notwithstanding.
- `/api/live/scoreboard?week=1` → no `Content-Encoding`, body starts `1f 8b` (our gzip, header stripped).
- Through Cloudflare, the same routes come back `Content-Encoding: gzip | br | zstd` (whatever the client asks for).

So **Cloudflare is the only compressor** for the browser, and the Mac → tunnel leg is uncompressed. After the fix,
`/api/live/*` matches every other route. The verify run's `[wire]` lines (below) confirm it on the fixed build. **Confirmed on the Mac
after the deploy** (7156343, 2026-11-26 16:49 CST, over SSH):
- `curl -s -D - -o /dev/null -H "Accept-Encoding: gzip" "http://127.0.0.1:4000/api/live/scoreboard?week=12"` → `200`,
  `cache-control: public, s-maxage=10, …`, `x-pare-cache: HIT`, **no `Content-Encoding`**.
- The body starts `7b22` (`{"`); before the fix it started with `1f8b`.
- `npm run smoke:live -- 12 45` from the Mac → PASS (PHI@DAL, 9/9 JSON, state match).

## Verification

- Red before green: `PW_BASE_URL=https://pare.gg npx playwright test e2e/api-contract.spec.ts --project=iphone-393 --grep "live|every GET"`
  against the broken prod: 3 failed (scoreboard 200, summary 200, Chromium `res.json()`), 4 passed (400 cases + the
  route-list check).
- `git grep -n "Content-Encoding\|Content-Length\|gzipSync" -- app lib middleware.ts` → matches only in `lib/__tests__/`.
- `verify_live_json` run alone on this PC: ✗ on 127.0.0.1:4000 (the old build) → exit 1, as intended.
- `npm run verify` → **VERIFY PASSED**: typecheck ✓, lint ✓, unit 645/645 (88 files) ✓, production build
  (`.next-verify`) ✓, Playwright on :3100 109 passed / 47 skipped (iPad skips the server-only checks) ✓, port freed,
  folder deleted. The contract's `[wire]` lines on the fixed prod build show `content-encoding=none` on all 23 requests
  (e.g. `/api/live/scoreboard?week=12 → 200 … bytes=10569`, `/api/live/summary?event=401873079 → 200 … bytes=3907`,
  `/api/schedule?week=12 → 200 … bytes=10738`). That confirms `next start` sends every route uncompressed.

## Open risks

- **Mac upload is uncompressed again:** ~8.3 KB per scoreboard poll instead of ~1.7 KB. Noise at today's traffic. At the
  ADR's 10,000-viewer scenario (2,000 req/s) it would be ~133 Mbps. The remedy, if needed, is a Cloudflare Cache Rule on
  `/api/live/*` (our `s-maxage` is already sized to remaining freshness), not our own gzip.
- Phase 2 of the audit (poll failures visible + fall back to the week refresh; box score error state; `redZone` in
  `differsLive`) is **not** done. A future backend break would still be silent, but the contract e2e and the deploy check
  now catch this class of break before or at deploy.
- `scripts/live-fresh-gates.mjs` and `scripts/live-proxy-smoke.mjs` (10-12 plan tools, not in verify or CI) still assert the
  old own-gzip and would fail if run. They're historical. Retire them to `_to-delete/` on Kobe's OK.
- This PC's :4000 is serving that production build, not `npm run dev` of this folder. Playwright's local mode
  (`reuseExistingServer`) would run against it.
