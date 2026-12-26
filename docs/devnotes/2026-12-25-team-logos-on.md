# Team logos back on (2026-12-25)

Branch `feat/team-logos-on`.

## Why
Kobe asked for team logos instead of abbreviations. They had been off by default since 2026-10-06 (`4be957d`).

## What changed
- `config/teamIdentity.ts`: `TEAM_IDENTITY.default` `'name'` → `'logo'`. No component changes.
- `overrides.compareHero: 'name'` stays, so the big Compare wordmarks don't change.

## Decision and risk
- NFL logos are trademarks and pare.gg is public. Kobe was told and chose to turn them on.
- `default` must go back to `'name'` before any ads or Pro tier (`docs/design-system.md` §9, rule 4).
- Rollback: change the same word back to `'name'`.

## Verification
The branch was cut from an outdated local `main`, so the results that count are from the merge onto live `4c26c71`:
- Typecheck, ESLint, token guard, Vitest (1215 tests) and the production build pass.
- Playwright (all projects, prod build on :3100): 399 passed, 63 skipped, 2 failed. Both were re-run 8 times with logos and 8 times on `4c26c71` without logos:
  - `home.spec.ts` "+N" notes pill, 44pt hit area: fails 8/8 on both, so it was there before this change.
  - `navigation.spec.ts` view capsule slides sideways (WebKit): passes 8/8 on both, a one-off in the full run.
- `CHANGELOG.md` had a merge conflict (both sides added bullets); both sets were kept.

## Open
- Home "+N" notes pill: the points 20px above and below its centre don't land on it, so its tap area is under 44pt tall.
- ESLint and Vitest scan `.claude/worktrees/` when run from the main folder; exclude `.claude/**` in both configs.
- Leans screens don't use the switch, so they still show abbreviations.
