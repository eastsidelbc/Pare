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
- `npm run verify` itself stops at lint: ESLint and Vitest also scan the leftover session worktrees in `.claude/worktrees/` (all 77 files with lint errors are there, none in the repo's own code).
- The same steps, run by hand without that folder, all pass: typecheck, ESLint, Vitest (1064 tests), production build, Playwright on :3100 (iPhone 393, iPad 834, both WebKit projects).
- The runs included two uncommitted local edits that are not part of this branch (`components/mobile/CompactComparisonRow.tsx`, `lib/metricsConfig.ts`).

## Open
- Exclude `.claude/**` in `eslint.config.mjs` and the Vitest config, or remove the old worktrees, so `npm run verify` is green again.
- Leans screens don't use the switch, so they still show abbreviations.
