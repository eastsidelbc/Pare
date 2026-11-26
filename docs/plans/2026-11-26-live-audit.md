# Live scores lag + finished games lost their box score: audit (2026-11-26)

> **Correction (2026-11-26, during the Phase 1 fix):** the second gzip layer is **Cloudflare's**,
> not Next's `compress`. A production `next start` of the live commit (3121651) answers
> `/api/schedule` with no `Content-Encoding`, even when the request accepts gzip. On
> `/api/live/*` it sends our gzip bytes with the header stripped (one layer, unlabeled), and
> Cloudflare then encodes that body again. The root cause (Next 15.5.29 drops the route's
> `Content-Encoding`) and the fix are the same. Read "compress gzips them a second time" below as
> "Cloudflare encodes them a second time". Details: `docs/devnotes/2026-11-26-live-double-gzip.md`.

Audit only. No app code was changed. Prompt: [PROMPT.md](2026-11-26-live-audit/PROMPT.md).
Evidence: [2026-11-26-live-audit/](2026-11-26-live-audit/).

## TL;DR

Both symptoms have **one root cause**. Since the **Next 15.5.27 → 15.5.29 security bump** (`d8f033f`, 2026-11-18),
Next drops the `Content-Encoding: gzip` header that our `/api/live/*` routes set, but it still sends our gzip
bytes. Then `compress: true` gzips them a second time. Every client (phone browser, iOS app, PWA, and even
`npm run dev`) removes one gzip layer and is left holding gzip bytes, so `res.json()` throws. The live poll
swallows that error, and `PostGameBox` renders `null` on error. Nothing on screen says anything broke:
live scores freeze at page load, and every final's box score / headline / Game details disappears.

The server side is healthy. ESPN, our cache, the budgets, Cloudflare and the rate limiter all check out.
The data is correct; it just can't be read.

---

## 1. Then vs now

| Feature | Promised (dev notes) | Prod today (evidence) |
|---|---|---|
| Live poll | Phone polls `/api/live/scoreboard` every 5s, server copy 10s, ≤15s behind ESPN | The server copy is on time: probe 36 ticks, avg **0.4s**, worst **5s** game-clock lag, **0** state/score mismatches, **0** STALE ([lag-probe.json](2026-11-26-live-audit/lag-probe.json)). But **0 of 36** responses parse as JSON after HTTP decoding (`browserJsonOkTicks: 0`, `browserSeesGzipTicks: 36`), so the phone never applies a single poll |
| gzip | "We gzip `/api/live/*` ourselves", one encoding layer, `Content-Encoding: gzip` | **Two** gzip layers. Cloudflare re-encodes the outer one (gzip/br/zstd/identity) and the inner `1f 8b` is always there ([headers-prod.txt](2026-11-26-live-audit/headers-prod.txt)) |
| Live card (clock + down & distance while `in`) | Updates every ≤15s | Frozen at whatever the page loaded with. `/api/schedule` refreshes don't help a game that is `in` (see H10) |
| Final flip | ≤15s after ESPN | Only when a week refresh happens to fire (week data >5 min old **and** a scroll-into-view or app-foreground event), or on reload. That's how CHI@DET sat at "2:00" after the real final |
| PostGameBox (player lines, Sleeper PPR, headline) | Shown on every final | **Missing on every final**, not only today's. The server sends full data: CHI@DET and GB@LAR both have `byAbbr`, `headline` and `extras` ([summary-prod.txt](2026-11-26-live-audit/summary-prod.txt)), but `res.json()` throws → `error` → `return null` |
| "Game details" (GameExtras) | Collapsed button under PostGameBox | Missing. It's rendered inside PostGameBox, so it disappears with it |
| My Team live | Same poll (`lib/myteam/livePoll.ts`) | Affected the same way (inferred from the code; not measured) |
| Surfaces | Phone browser, iOS app, PWA | **All of them.** The bytes are wrong on the server, so the client doesn't matter. Local dev too: there the header is stripped and nothing re-compresses, so the browser gets raw gzip with no `Content-Encoding` ([headers-local-dev.txt](2026-11-26-live-audit/headers-local-dev.txt)) |

## 2. Hypotheses

| # | Hypothesis | Verdict | Evidence | Confidence |
|---|---|---|---|---|
| H1 | Shared ESPN budget starved | **FAIL** | `espnBudget`/`summaryBudget` are module-private in `lib/espnLive.ts`. The only spenders are `scoreboardCache` and `summaryCache`. Leans, market, leaders, last4, standings and odds don't touch them (Sleeper has its own budget in `lib/myteam/sleeper/http.ts`). Probe: 0 STALE, a MISS every ~10s = normal refills | High |
| H2 | Cloudflare edge caching `/api/live/*` | **FAIL** | `cf-cache-status: DYNAMIC` on all 36 probe ticks and on every route checked. `s-maxage` counts down correctly (10 → 4) | High |
| H3 | Service worker serving cached API | **FAIL** | The served HTML has `var ENABLE_SW = false`. `public/sw.js` is the 10-06 kill switch: no fetch handler, it deletes `pare-*` caches and unregisters | High |
| H4 | Client poll not running / stuck | **FAIL (as a cause)** | `shouldPollLive` is true while a game is `in`. `inFlight` is reset in `finally` on every path (timeout, abort, error), so the poll never freezes. It runs every 5s and fails at `res.json()` every time, and the `catch {}` swallows it | High |
| H5 | Our rate limiter | **FAIL** | `/api/live/scoreboard` is in the general tier (240/min/IP) and `/api/live/summary` in upstream (60/min/IP). One phone polls 12/min, so even 10 devices on one IP are far under. A 429 is swallowed like any other error and the next tick retries (no freeze) | High |
| H6 | ESPN 403/429/timeouts → last-good forever | **FAIL** (today) | `stale:false` on 36/36 ticks, `x-pare-cache` HIT/MISS only, and the server copy matches ESPN. pm2 logs weren't read (Mac only): see the Mac box | High for today |
| H7 | Merge layer drops updates | **FAIL (as a cause)** | `differsLive` compares state, completed, statusDetail, both scores, winner, records, network, situation down/possession/spot. Minor gap: `situation.redZone` isn't compared, so a change in red-zone status alone isn't drawn | High |
| H8a | Summary broken on prod | **PASS** | 200 + full JSON inside, but double-gzipped. `res.json()` throws `Unexpected token`, both for today's game and last night's | High |
| H8b | 11-24 MatchupCard / leans-reorg stopped rendering it | **FAIL** | `061e8f2` and `80d8fb6` only changed `aria-label`/`role`/`mode`. `MatchupAccordion.tsx:126` still renders `<PostGameBox>` when `state === 'post'` | High |
| H8c | Box hidden because the card still thinks it's live | **PASS, for today's game only** | CHI@DET stayed `in` on screen (frozen poll), so PostGameBox wasn't even mounted. For every other final the cause is H8a | High |
| H9 | Prod isn't the code we think | **FAIL** | `/api/health` → `3121651` = `HEAD` = `origin/main`, `builtAt 2026-11-25T03:08Z`. The regression is in a **dependency** we shipped on purpose (Next 15.5.29), not in our code | High |
| **H10 (new)** | Next 15.5.29 strips `Content-Encoding` + `compress: true` = double gzip | **PASS: root cause** | `next/dist/server/send-response.js` 15.5.29 added `FORBIDDEN_HEADERS = ['content-length','content-encoding','transfer-encoding']`; 15.5.27 doesn't have it ([diff](2026-11-26-live-audit/next-send-response-diff.txt)). `router-server.js` runs `compression()` on every request; it skips only bodies that already have `Content-Encoding`, and that header is now gone | High |
| **H11 (new)** | Failure is silent by design → an outage looks like "lag" plus a "missing feature" | **PASS: amplifier** | `useLiveScores` has `catch { /* Swallow */ }`. `PostGameBox.tsx:73` has `if (error \|\| !data) return null;`. No log, no badge, no retry | High |
| **H12 (new)** | A refresh can't rescue a frozen live game | **PASS: amplifier** | `lib/scheduleRefresh.ts` `mergeGame`: `old.state==='in' && fresh.state==='in'` → keep `old` ("the live poll is fresher"). With the poll dead, the score/clock only moves when the state changes to `post` | High |
| **H13 (new)** | Why tests/CI/deploy didn't catch it | **PASS** | `lib/__tests__/liveRoutes.test.ts` calls the route handler directly, so it never runs Next's `sendResponse`. The only e2e that touches `/api/live/*` is the bad-input 400 check (`e2e/security.spec.ts:42`). The deploy health check reads `/api/health` only | High |
| **H14 (new)** | Doc drift | **PASS** | `lib/espnLive.ts:16` says "`next start` sends route handlers uncompressed", but prod gzips `/api/schedule`, `/api/health`, `/api/nfl-2025/offense` through Next's own `compress`. CLAUDE.md says "responses gzipped by us". Both are wrong today | High |

**Since when:** from the first deploy that shipped `d8f033f` (merged 2026-11-18). The weekend games (W11 Sun 11-22, MNF 11-23) were most likely broken too. The Mac's `deploy-history.log` has the exact deploy time (Mac box below).

## 3. Root causes, ranked

1. **Double gzip on `/api/live/*` (H10).** `liveOk()` in `lib/espnLive.ts` hands Next pre-gzipped bytes plus `Content-Encoding: gzip`. Next 15.5.29 drops the header and its `compress` gzips again. No client can parse the result. This one bug causes **both** symptoms.
2. **Silent failure (H11).** The poll and the box score hide every error, so a total outage looked like "behind" and "feature gone".
3. **The refresh merge trusts a dead poll (H12).** It turns "the poll is down" into "the live score is frozen until final", instead of "≤5 min behind".

**Is symptom 2 caused by symptom 1?** Only for today's CHI@DET (the card still thought the game was live). For every other final, symptom 2 has the **same cause** (double gzip on `/api/live/summary`) but doesn't depend on symptom 1.

## 4. Fix plan (not built — waiting for Kobe's go-ahead)

### Phase 1: stop gzipping ourselves (fixes both symptoms)

> **Status:** built 2026-11-26 on `fix/live-double-gzip`. Dev note: `docs/devnotes/2026-11-26-live-double-gzip.md`.

- **Files:** `lib/espnLive.ts` (`liveOk` sends plain text; delete `acceptsGzip`, `GZIP_MIN_BYTES`, `WireBody.gz`, the `gzipSync` import), `lib/__tests__/liveRoutes.test.ts` (the gzip block becomes "never sets Content-Encoding; body is plain JSON"), new `e2e/live-api.spec.ts`, `scripts/deploy.sh` (one extra post-flip check), fix the comment at `lib/espnLive.ts:16` and the CLAUDE.md freshness row.
- **Why this fix:** we can't send pre-compressed bodies from a route handler on 15.5.29 (Next strips the header). Next's `compress` already gzips every route once, and Cloudflare re-encodes to br/zstd for browsers anyway.
- **Tradeoff:** we lose "gzip once per ESPN fetch". Next gzips about 8 KB per response instead, a fraction of a millisecond of CPU. At today's traffic that's noise. The 10-12 scale table (2,000 req/s) is hypothetical.
- **Rejected:** `compress: false` plus our own gzip doesn't work, because the header is still stripped. A custom `server.js` is an architecture change.
- **Regression tests:**
  - Unit: `liveOk` never sets `Content-Encoding`.
  - e2e on `next start` (:3100): `GET /api/live/scoreboard?week=1` and `/api/live/summary?event=<id>` with `Accept-Encoding: gzip` → if 200, `await res.json()` works and the decoded body starts with `{`. If ESPN isn't reachable in CI (502), the test still asserts JSON.
  - Deploy: after the flip, `curl --compressed` the current week's scoreboard on 127.0.0.1 → `JSON.parse` must pass, otherwise auto-rollback. That would have caught this on 11-18.

```text
/goal Phase 1 — /api/live/* sends plain JSON; Next compresses it once (fix double gzip from Next 15.5.29)
Branch: fix/live-double-gzip (from main). Root cause: docs/plans/2026-11-26-live-audit.md §3.1.
Do: lib/espnLive.ts liveOk() returns plain text (keep Cache-Control, X-Pare-Cache, Vary); remove acceptsGzip,
GZIP_MIN_BYTES, WireBody.gz and the gzipSync import; fix the header comment (Next's compress gzips route handlers).
Rewrite the gzip block in lib/__tests__/liveRoutes.test.ts. Add e2e/live-api.spec.ts. Add a post-flip
"live scoreboard parses as JSON" check to scripts/deploy.sh (rollback on fail). Fix the CLAUDE.md freshness row.
Done when (all machine-checked):
- git grep -n "gzipSync\|Content-Encoding" -- lib/espnLive.ts  → no output
- npm run verify → every step ✓, including e2e/live-api.spec.ts:
    scoreboard + summary with Accept-Encoding: gzip → 200 bodies JSON.parse OK, first decoded byte "{"
- vitest: "liveOk never sets Content-Encoding" passes
- CHANGELOG [Unreleased] ### Fixed bullet + docs/devnotes/2026-11-26-live-double-gzip.md
Commit: fix(live): stop double-gzipping /api/live/* (Next 15.5.29 strips our Content-Encoding)
After deploy, Kobe runs: node docs/plans/2026-11-26-live-audit/lag-probe.mjs <week> 180 while a game is live
  → summary.browserJsonOkTicks == summary.ticks, gameClockLagWorstS ≤ 15, stateMismatchTicks == 0
```

### Phase 2: a broken live feed can't hide again

> **Status:** built 2026-11-26 on `fix/live-failure-visible` (Kobe picked "muted line + Retry"). Dev note: `docs/devnotes/2026-11-26-live-failure-visible.md`.

- **Files:**
  - `lib/hooks/useLiveScores.ts`: count consecutive failures, `console.warn` once, expose `liveHealthy`.
  - `lib/scheduleRefresh.ts` `mergeGame`: when the poll is unhealthy, take the `/api/schedule` copy for `in`/`in` games too.
  - `ScheduleProvider.tsx`: when the poll is unhealthy, refresh the current week on the 60s window check.
  - `PostGameBox.tsx`: on error, show a one-line "Box score unavailable · Retry" instead of `null`. **This is a UI change, so it needs Kobe's OK on the copy and look.**
- **Why:** a backend break should degrade to "≤ ~1–5 min behind, and you can see that", not "frozen, nothing said".
- **Regression tests:**
  - vitest, fake clock + fixture replay: the poll fails 3× → `liveHealthy=false` → a fixture `/api/schedule` week with CHI@DET `in` 2:00 → `post` Final is merged, so the card shows Final.
  - vitest: `mergeGame(in, in)` takes fresh when unhealthy and keeps old when healthy.
  - e2e with `page.route` on `/api/live/summary`: a 200 fixture → "Game details" button visible on a final card; a 500 → the "unavailable" line is visible.

```text
/goal Phase 2 — live poll failures are visible and self-healing; box score never silently vanishes
Branch: fix/live-failure-visible (after Phase 1 merges). Audit §3.2–3.3.
Do: useLiveScores tracks consecutive failures (≥3 → liveHealthy=false, console.warn once, back to true on the next
success); mergeGame accepts fresh 'in' over old 'in' when !liveHealthy; ScheduleProvider re-fetches the current
week every 60s while !liveHealthy; PostGameBox shows a compact unavailable + Retry row on error (copy/visual
approved by Kobe first). Add situation.redZone to differsLive (H7 gap).
Done when:
- vitest: fixture replay "poll down, final reaches the card within one 60s refresh" passes (fake timers)
- vitest: mergeGame in/in honors liveHealthy both ways
- e2e: final card with mocked summary 200 → "Game details" visible; mocked 500 → unavailable row visible
- npm run verify → every step ✓
- CHANGELOG bullet + docs/devnotes/2026-11-2x-live-failure-visible.md
Commit: fix(live): poll failures surface + fall back to the week refresh; box score shows an error state
```

### Phase 3: watch it on game day (optional, small)

> **Status:** built 2026-11-26 on `chore/live-smoke` as `scripts/live-smoke.ts` (`npm run smoke:live`; the repo runs TS scripts through vite-node, hence not `.mjs`). Run by hand; no pm2 cron yet (needs Kobe's OK). Dev note: `docs/devnotes/2026-11-26-live-smoke.md`.

- **Files:** `scripts/live-smoke.mjs` (a cleaned-up `lag-probe.mjs`: browser-JSON check plus lag vs ESPN, exits non-zero over 15s), added to the Mac's leans-lab-style pm2 cron for Sundays, or run by hand.
- **Why:** a "≤15s behind ESPN" promise that nobody measures stops being true without anyone noticing.

```text
/goal Phase 3 — game-day live smoke: Pare vs ESPN, fails loudly
Branch: chore/live-smoke. Do: scripts/live-smoke.mjs <week> <seconds> (≤1 ESPN req/5s), exit 1 when any 200
body isn't JSON after HTTP decoding, or worst game-clock lag > 15s, or any state mismatch lasting > 3 ticks.
Done when: node scripts/live-smoke.mjs --fixture passes on a recorded fixture and fails on a double-gzip fixture
(vitest covers both); npm run verify ✓; CHANGELOG + dev note.
Commit: chore(ops): live smoke — Pare vs ESPN lag + encoding check
```

---

## Mac evidence still wanted (doesn't change the verdict)

```bash
cd ~/Pare
pm2 logs pare --lines 200 --nostream
tail -n 20 ~/pare-releases/deploy-history.log
curl -s https://pare.gg/api/health
curl -s -H "Accept-Encoding: gzip" "http://127.0.0.1:4000/api/live/scoreboard?week=12" | gunzip | head -c 4 | xxd
```

The last line printing `1f8b` (still gzip after one gunzip) shows the origin does the double gzip by itself,
without Cloudflare. `deploy-history.log` dates the first broken release.
