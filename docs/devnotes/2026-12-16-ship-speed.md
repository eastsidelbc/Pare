# Faster ships: Playwright workers, CI as an alarm

Date: 2026-12-16 · Branch `perf/ship-speed`

## Why

Kobe, 2026-12-16: "verify + CI + green takes forever." A ship was ~13 min, and most of it was the same Playwright
suite run twice in a row (local verify, then CI) on one worker each.

## Measured before (2026-12-16)

| Step | Time | Source |
|---|---|---|
| verify: typecheck · lint · unit · build | 1.5 s · 4.1 s · 4.5 s · 15.0 s | full verify, phase K |
| **verify: Playwright (1 worker)** | **309.9 s** | ″ (339 passed / 47 skipped) |
| CI `check` job (beside `e2e`) | 1.0–1.6 min | last 5 runs on `main` |
| CI `e2e`: npm ci · Chromium install | 44–45 s · 18–34 s | ″ (npm cache was already on) |
| **CI `e2e`: Playwright incl. build** | **4.2–4.7 min** | ″ |
| **CI total** | **5.5–7.1 min** | ″ |
| deploy 1–4 (fetch, CI gate, worktree, check + unit + build) | 39 s | `npm run deploy -- --dry-run`, timed |
| deploy 5–6 (switch, health, tidy) | ~25 s | estimate from the phase K ship's timestamps |
| **Whole ship** (verify → push → wait for CI → deploy) | **~13 min** | phase K ship |

Experiment: `npm run verify -- --workers=4` took Playwright 5.2 → 2.0 min (339 passed, 0 failed, 0 flaky).

## Decision (Kobe, 2026-12-16)

Picked from a ranked proposal: **a ship = one full `npm run verify`, then push and deploy right away. The deploy no
longer waits for green CI; CI stays as a background alarm** (red after a deploy → tell Kobe, roll back or fix).
Raise Playwright workers. Not picked: docs-only verify skip, CI workflow changes (browser cache, `paths-ignore`).

Flagged before building (note, not blocker): dropping the CI gate leaves very little uncovered. verify runs more e2e
than CI (WebKit too). The deploy still runs check + unit + build on the exact commit, with health checks and
auto-rollback. The one thing only CI's Linux runner catches is a wrong-case import, and prod (macOS) is
case-insensitive, so it wouldn't break pare.gg. Kept one cheap guard: the deploy refuses a commit whose CI
**already finished red**.

## What changed

- `playwright.config.ts`: `workers` 4 in verify (`PW_BASE_URL`), 2 in CI (the 4-vCPU public runner also builds and
  serves the app), 1 against the dev server (Turbopack cold compiles, the original reason for 1). Spec files run in
  parallel; tests inside a file stay in order (no `fullyParallel`).
- `scripts/deploy.sh` step 2 is now "CI (alarm, not a gate)":
  - green → ✓
  - `failure` / `timed_out` / `startup_failure` → refuse
  - running, queued, or no run yet → deploy with a yellow warning
  - The history line records CI's state at deploy, and the final line reminds you to watch CI when it wasn't green.
- `CLAUDE.md` Verification + Deploy edited in place: a ship = one full verify; no local prod-build probes (measure on
  pare.gg after deploy); ship order push → deploy → watch CI; red CI → tell Kobe, `--rollback` or fix forward. Also
  fixed the stale CI line (it didn't mention the `e2e` job).
- No workflow file change, no dependency.

## After (this branch's own ship)

See the table below (filled after the ship).

## Open risks

- 4 workers ran clean in 2 full runs; the frame-timing navigation tests could still flake under load. If one does,
  lower `workers` in verify (one line) before touching the test.
- A bad deploy is now caught by the deploy's own checks + health, or by CI a few minutes later (then a rollback in
  seconds), instead of before the switch.
