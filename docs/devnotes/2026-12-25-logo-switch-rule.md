# Logo switch: one global rule (2026-12-25)

Branch `chore/logo-switch-rule`. Docs and tests only, no app change.

## Why
Kobe wants switching between team logos and team names to be easy, global and free of conflicts with other code.
The switch itself was already one word. Turning logos on took longer because the branch came from an outdated
local `main` (see `2026-12-25-team-logos-on.md`).

## What changed
- `CLAUDE.md`, "Logos vs names" row: change only `default` in `config/teamIdentity.ts`, on a branch from fresh `origin/main`.
- `lib/__tests__/teamIdentityGuard.test.ts`: fails if any file in `app/` or `components/` other than
  `components/ui/TeamIdentity.tsx` uses the logo files, `teamLogoSrc`, the ESPN / Sleeper team-logo CDNs, or a row's `teamLogo`.
- `docs/design-system.md` §9 rule 4: same rule, plus the missing `myTeam` surface and Leans listed as text-only.

## Verification
- Typecheck, ESLint, token guard and Vitest pass. The guard was checked by adding a direct logo to a component: it failed and named the file.

## Open
- Leaderboard rows carry an unused `teamLogo` URL (`lib/leaders.ts`, `lib/fantasy.ts`). No screen draws it; left alone because it's the data layer.
- The guard catches logos drawn outside the switch. It can't catch a new screen that shows plain team text and never uses `<TeamIdentity>`.
- Leans screens are still text only. Putting them on the switch is a UI change that needs Kobe's OK.
