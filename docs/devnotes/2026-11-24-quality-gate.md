# 2026-11-24 — `npm run verify`: one-command quality gate

Branch `feat/leans-reorg` (Task 0 of `docs/plans/2026-11-24-leans-reorg.md`).

## Why

Kobe asked for the Leans reorg to be built "with self checks and quality gate so I don't have to
approve anything". The repo had the pieces (`check`, `test:run`, `build`, Playwright in CI) but no
single local command that runs them all against a real production build without touching the dev
server.

## What

- `scripts/verify.mjs` (`npm run verify`) runs these steps in order and stops at the first ✗:
  - typecheck (`tsc --noEmit`)
  - lint (`eslint`)
  - unit (`vitest run`)
  - build (`next build --turbopack` with `NEXT_DIST_DIR=.next-verify`)
  - e2e (`next start -H 127.0.0.1 -p 3100`, wait for `/api/health`, then
    `playwright test` with `PW_BASE_URL`)
- Preflight: it fails if :3100 is busy.
- `finally`: `taskkill /T /F` the server tree, delete `.next-verify`, check the port is free, then
  print a ✓/✗ summary. Arguments after `--` go to Playwright.
- `next.config.ts`: `distDir` comes from `NEXT_DIST_DIR` when it's set (unset = Next's default,
  so dev, CI and the Mac mini are unchanged).
  - Next writes `.next-verify/types/**/*.ts` into `tsconfig.json` `include`. That version is
    committed, so builds stop rewriting it.
  - `.next-verify` is ignored by git and ESLint.
- `playwright.config.ts`: a third mode. `PW_BASE_URL` set → no web server, base URL = that.
  `forbidOnly: true`.
- `e2e/myteam.spec.ts`:
  - The P6 sandbox specs skip on any production build (CI *or* verify). `/sandbox/myteam` is
    dev-only and 404s there; these 4 specs were failing under verify for that reason only.
  - The mockup screenshot test writes into its Playwright output folder during verify instead of
    overwriting `docs/design/my-team-p4/after/*.png`.
- `@axe-core/playwright` **4.14.0**, pinned exactly: the newest release at least 2 weeks old
  (4.14.1 shipped today). Used by `e2e/leans.spec.ts` (0 serious / critical).
- `CLAUDE.md` (Verification + Commands) now has the rule: after every feature or fix, add tests,
  run `npm run verify`, show the summary.

## Left out on purpose

- **Prettier check**: the repo has no Prettier, and `--check` would fail on every file.
- **Screenshot baselines**: Leans and Home show live weekly data, so baselines would flake every week.
- **`STATUS.md`**: `CHANGELOG.md` is the state authority (CLAUDE.md).
- **Axe on every page**: Leans, plus Home since `2026-11-24-home-matchup-label.md` (which fixed
  Home's `label-content-name-mismatch`). Compare, Leaders, Fantasy and Standings aren't covered yet.

## How it was verified

- On unchanged `main` code: the 4 dev-only sandbox specs failed, which is how this was found.
- After the fixes: VERIFY PASSED (596 unit, 64 e2e).
- At the end of the branch: VERIFY PASSED (632 unit, 74 e2e).
- No tracked file changed after a run, port 3100 was free, and `.next-verify` was gone.

## Hardening (same day, after the branch review)

- **No shell:** each tool runs as `node <its JS entry>` (`node_modules/typescript/bin/tsc`,
  `eslint/bin/eslint.js`, `vitest/vitest.mjs`, `next/dist/bin/next`, `@playwright/test/cli.js`).
  - Before: on Windows, `shell: true` split `-g "props board"`, so all 10 Leans specs ran instead
    of 4, and Node 24 warned DEP0190.
  - After: exactly 4 ran, with no warning.
- **Cleanup:** `finish()` runs the cleanup and never throws, so the summary always prints.
  - `rmSync` retries 5× and reports a failure as ✗ instead of crashing.
  - There's a `main().catch`.
  - Ctrl+C (SIGINT) stops :3100, deletes `.next-verify` and prints "VERIFY INTERRUPTED".

## Open risks

- **Never run it on the Mac mini.** Playwright is banned there (:4000 is production).
- **Live data**: Leans e2e reads live ESPN / Sleeper data. If the upstream is down, verify goes
  red. That's deliberate (the props error note fails the test instead of skipping).
