# 2026-11-26: `npm run smoke:live`, a game-day check of Pare vs ESPN (audit Phase 3)

Branch `chore/live-smoke` (from `main` after Phases 1 and 2 merged). Plan:
[docs/plans/2026-11-26-live-audit.md](../plans/2026-11-26-live-audit.md) §4 Phase 3.

## Why

"≤15s behind ESPN" was promised (2026-10-12) and enforced only as constants
(`LIVE_POLL_MS + LIVE_TTL_MS ≤ 15s`). Nothing measured it on a real game, so a week-long total outage (the double
gzip, [2026-11-26-live-double-gzip.md](2026-11-26-live-double-gzip.md)) went unnoticed until Kobe saw it. This
turns the audit's throwaway `lag-probe.mjs` into a tool with pass/fail rules and tests.

## What changed

- `lib/liveSmoke.ts` (pure): ticks hold ESPN's games plus Pare's status and body **after** HTTP decoding.
  `evaluateSmoke` fails a run when:
  1. a Pare 200 body isn't JSON (`double-gzip` = `1f 8b` inside, or `not-json`);
  2. an ESPN change (score, clock, state) reaches Pare more than **15s + one 5s tick** later (wall clock).
     "Reached" means Pare is at least as far along, by state, then game clock, then points. A change still pending
     at the end of the run counts only once it's older than the bar;
  3. ~~the game clock is more than **15s** behind while both are live~~. Now info only: ESPN's clock jumps per play, so this
     failed a healthy game ([2026-12-02-live-smoke-clock-info.md](2026-12-02-live-smoke-clock-info.md));
  4. the state differs (or Pare has no data) for more than **3 ticks** in a row.

  Only games live during the run are judged (ESPN-failed ticks are skipped). Game clock parsing reuses
  `gameElapsedSeconds` from `lib/scheduleRefresh.ts`, so there is one parser.
- `scripts/live-smoke.ts` + `npm run smoke:live`:
  - Live mode: `-- <week> [seconds=180] [--base URL] [--save file]`. One Pare and one ESPN GET every 5s
    (≤ 1 ESPN request / 5s), a line per tick, then the report. Exit 0 pass, 1 fail, 2 usage.
  - `-- --fixture file` replays a saved run with no network.
  - It runs through `vite-node` like the other TS scripts, so it isn't `.mjs` as the plan sketched.
- `lib/__fixtures__/live-smoke/`. Both are from a **real** run (pare.gg, week 12, PHI@DAL live, 2026-11-26
  22:38 UTC, build 3121651):
  - `prod-2026-11-26-double-gzip.json`: Pare bodies are the exact bytes prod sent.
  - `prod-2026-11-26-fixed.json`: the same ticks with the inner gzip removed, which is what the fixed build sends.
  - In both, the ESPN and matchup lists are trimmed to games that had started.
- CLAUDE.md Commands line; CHANGELOG `### Added`; audit plan status line.

## Verification

- `npm run smoke:live -- 12 60 --save …` against prod during PHI@DAL: 12 ticks, every body `BODY:double-gzip` → **FAIL**
  ("12 of 12 Pare 200 bodies aren't JSON…", "state differed … 12 ticks"), exit 1.
- `npm run smoke:live -- --fixture lib/__fixtures__/live-smoke/prod-2026-11-26-fixed.json` → **PASS** (0s lag,
  mismatch run 0), exit 0.
- vitest `lib/__tests__/liveSmoke.test.ts` (14):
  - Both real fixtures (pass / fail with the reason), and a byte-exact fixture round-trip.
  - Lag of 15s passes and 25s fails; a final that never arrives fails.
  - A change still pending at the end doesn't count early.
  - Clock lag 20s fails; a mismatch run of 3 passes and 4 fails.
  - An HTML body counts as not-json, while a 502 counts as no data; ESPN-failed ticks are skipped.
  - A run with no live game checks only the bodies.
  - `readBody` and the two mappers.
- `npm run verify` → **VERIFY PASSED**:
  - typecheck ✓, lint ✓, unit tests ✓ (688/688, +14).
  - Production build ✓.
  - Playwright on :3100 ✓: 113 passed / 47 skipped.
  - Port freed, folder deleted.

## How to use

On game day (Mac mini or PC), while a game is live:

```bash
cd ~/Pare
npm run smoke:live -- 13 300
```

## Open risks

- It measures **our server copy** as a phone would read it, not a phone's on-screen state. The 5s client poll adds
  up to 5s on top (the 15s promise already includes it via `LIVE_POLL_MS`). Sampling every 5s means lag readings
  are ±5s, which is why the change bar is 15s + one tick.
- Game-clock lag is only meaningful while the clock runs. It can't see a lag during a stoppage, but the change-lag
  rule does (scores and state).
- Not scheduled. A Sunday pm2 cron (like leans-lab) would need an `ecosystem.config.cjs` entry on the shared host:
  that's Kobe's call.
