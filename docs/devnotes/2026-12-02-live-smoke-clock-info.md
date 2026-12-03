# 2026-12-02: smoke:live, game-clock gap is info only (false FAIL on KC@BUF)

Branch `fix/live-smoke-clock-info`. Tool: [2026-11-26-live-smoke.md](2026-11-26-live-smoke.md). Audit:
[docs/plans/2026-11-26-live-audit.md](../plans/2026-11-26-live-audit.md).

## Why

First run with the clock running: `npm run smoke:live -- 12 600` from the Mac mini during KC@BUF (2026-11-27
01:33–01:43 UTC, build 7156343). It reported **FAIL: "game clock 41s behind ESPN (max 15s)"**, but by every other
measure Pare was healthy:

- 120/120 bodies were JSON (Cloudflare sent `br`), and there were 0 non-200 responses.
- 7 ESPN changes reached Pare in 10s on average, 15s at worst (the bar is 20s).
- The state never differed from ESPN's.

The cause is how ESPN's site scoreboard reports the clock. It doesn't tick down. It jumps once per play:
`10:23 → 9:42` (41s), `9:42 → 9:02` (40s). When ESPN has just jumped and Pare's copy is one 5s check behind, the two
clocks are a whole play apart. So the rule measured play length, not delay, and any normal 5–15s delay could fail it.

## What changed

- `lib/liveSmoke.ts`: the game-clock rule (old rule 3, `maxClockLagS`) is removed from the pass/fail rules and from
  `SmokeThresholds`. `clockLagAvgS` / `clockLagWorstS` are still computed and reported. A clock that stays behind is
  still a failure through the change-delay rule: every clock change is an ESPN change and must reach Pare within
  15s + one 5s tick. The header comment explains why.
- `scripts/live-smoke.ts`: the report line reads "game clock gap (info, ESPN jumps per play)".
- `lib/__fixtures__/live-smoke/prod-2026-11-27-kcbuf.json` (new), the KC@BUF run with 120 ticks, PHI@DAL going
  final in the same run. **Rebuilt from the run's printed per-tick log**, because the `--save` file went to the Mac's `/tmp`
  and was cleared. Statuses, clocks, scores and encodings are as printed, and Pare bodies are re-serialized (the real
  ones were all JSON). The build script was a one-off and is not kept. The fixture's `note` says all this.
- `lib/__tests__/liveSmoke.test.ts`, 16 tests (+2 net):
  - KC@BUF passes, with the exact real numbers.
  - A one-tick lag behind a 41s jump passes.
  - A clock that stays behind fails ("never reached Pare within 20s").
  - Replaces "clock 20s behind → fail".
- Stale docs corrected: the 2026-11-26 smoke devnote's rule list and the CHANGELOG `smoke:live` Added bullet.

## Verification

- Red: with the old rules, `npm run smoke:live -- --fixture lib/__fixtures__/live-smoke/prod-2026-11-27-kcbuf.json`
  gives the same report as the live run (KC@BUF 7 changes, 10.0s avg, 15.0s worst, clock 41s) and FAIL.
- Green: the same replay now gives PASS, exit 0. Both 2026-11-26 fixtures behave as before (fixed passes,
  double-gzip fails).
- `npm run verify` → **VERIFY PASSED**: typecheck ✓, lint ✓, unit 690/690 (90 files) ✓, production build ✓,
  Playwright on :3100 113 passed / 47 skipped ✓, port freed, folder deleted.

## Open risks

- **The 10s average is the design, not a bug.** The server cache lives 10s (`LIVE_TTL_MS`) and a phone polls every 5s, so on
  screen a change lands about 10–20s after ESPN. That's at the edge of the "≤15s" promise. Lowering the TTL means more
  ESPN calls per minute. That's Kobe's call if he wants it tighter.
- A `--save` to `/tmp` on the Mac doesn't survive a reboot. Save to `~/` for a run worth keeping.
