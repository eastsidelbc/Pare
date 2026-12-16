# Design-token guard runs locally (verify + deploy)

Date: 2026-12-16 · Branch `chore/token-check-local` · Follows [`2026-12-16-ship-speed.md`](2026-12-16-ship-speed.md)

## Why

Shipping no longer waits for CI (Kobe's rule, 2026-12-16), and the "no raw Tailwind palette classes" guard lived only
in CI, so nothing enforced it on a ship. Kobe OK'd moving it.

## What changed

- `scripts/check-tokens.mjs` (no dependencies): the CI step's regex over `app/` + `components/` `.ts`/`.tsx`; prints
  `file:line` and exits 1 on a hit. The informational hex list from CI is left out (noise).
- `npm run check` = `tsc --noEmit && eslint && node scripts/check-tokens.mjs`, so the Mac deploy (which runs
  `npm run check`) runs it too. `scripts/verify.mjs` runs it in the lint step.
- CI's own inline copy stays (editing the workflow file isn't worth it). Keep the two regexes in sync.
- CLAUDE.md standing rule + Verification lines updated in place.

## Verification

- Clean tree → `✓`, exit 0. A temp file with `bg-slate-700` → listed, exit 1 (file removed).
- `npm run verify`: see the ship message.
