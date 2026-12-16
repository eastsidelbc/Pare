# Faster ships: Playwright workers, no CI in the ship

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

**Then, same day, after the first fast ship (Kobe):** "no CI, no green, no nothing like that, unless we really need it…
whenever a feature is done, we just ship it, deploy after a self-check." So CI is out of the ship entirely: no
alarm-watching either, and the deploy's CI step (refuse an already-red run) is removed. The self-check =
one full `npm run verify`. Any extra gate only if Kobe agrees it's needed. CI still runs on GitHub per push
(workflow untouched); nobody waits for it.

Flagged before building (note, not blocker): dropping the CI gate leaves very little uncovered. verify runs more e2e
than CI (WebKit too). The deploy still runs check + unit + build on the exact commit, with health checks and
auto-rollback. The one thing only CI's Linux runner catches is a wrong-case import, and prod (macOS) is
case-insensitive, so it wouldn't break pare.gg. (The first version kept a "refuse an already-red CI" guard; Kobe's follow-up removed it.)

## What changed

- `playwright.config.ts`: `workers` 4 in verify (`PW_BASE_URL`), 2 in CI (the 4-vCPU public runner also builds and
  serves the app), 1 against the dev server (Turbopack cold compiles, the original reason for 1). Spec files run in
  parallel; tests inside a file stay in order (no `fullyParallel`).
- `scripts/deploy.sh`: the CI step is gone (steps renumbered 1/5–5/5, `gh` no longer required). Its own check + unit +
  build on the exact commit, the commit health checks and the JSON check remain, with auto-rollback.
- `CLAUDE.md` Verification + Deploy edited in place: a ship = one full verify; no local prod-build probes (measure on
  pare.gg after deploy); ship order verify → push → deploy, no CI wait or check; broken pare.gg → `--rollback`, tell
  Kobe. Also fixed the stale CI line (it didn't mention the `e2e` job).
- No workflow file change, no dependency.

## After (this branch's own ship, `52cf457`, 2026-12-16)

| Step | Before | After |
|---|---|---|
| verify (wall) | ~5.6 min (Playwright 309.9 s) | **2 m 29 s** (Playwright 122.2 s, 339 passed / 47 skipped) |
| commit + merge + push | seconds | 11 s |
| wait for CI | 5.5–7.1 min | **0** (deployed while CI was queued) |
| deploy (pull → live) | ~1 min | **45 s** (build stages 38 s, switch + health 6 s) |
| **verify start → live on pare.gg** | **~13 min** | **3 m 33 s** |

## Open risks

- 4 workers ran clean in 2 full runs; the frame-timing navigation tests could still flake under load. If one does,
  lower `workers` in verify (one line) before touching the test.
- Nothing checks CI any more. A bad ship is caught by verify, the deploy's own check + unit + build, and its health
  checks, or by Kobe on pare.gg (rollback in seconds).
- The design-token guard (no raw Tailwind palette classes) runs only in CI, so it no longer protects a ship. Moving
  it into `npm run verify` (< 1 s) is an open suggestion for Kobe.
