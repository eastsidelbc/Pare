# 2026-11-24 — Home: screen-reader names match what the cards show

Branch `fix/home-matchup-label`. Follow-up deferred from the Leans reorg review
(`docs/devnotes/2026-11-24-leans-reorg.md`, "Still deferred").

## Why

WCAG 2.5.3 (label in name): a button's accessible name has to contain its visible text, so a
Voice Control user can say what they see ("tap ATL") and a screen reader reads what's on screen.
axe flags it as `label-content-name-mismatch` (serious).

- **Home matchup card** (`MatchupCard`, accordion mode): `aria-label="Compare Atlanta Falcons at
  Las Vegas Raiders"` replaced the visible "ATL Falcons 3–7 … Raiders". The Leans reorg already
  fixed this for Leans (`mode="link"`). Home was left for this fix.
- **Team chips** (`TeamGrid`, the first-launch picker + the Your-teams sheet): `aria-label="Dallas
  Cowboys"` over a visible "DAL" (+ "Cowboys" on a tile). Found by the new Home axe test: a fresh
  browser has no favourites, so Home opens the picker first.

## What changed

- `components/schedule/MatchupCard.tsx`:
  - The `aria-label` is gone in both modes, so the name is the visible text (in the test:
    "JAX Jaguars 6–2 33 Final JAX -9.5 O/U 40.5 10 BAL 4–5 Ravens").
  - Accordion mode keeps `aria-expanded`.
  - The favourite ★ got `role="img"` so its "Your team" label is read. The old label carried that
    as a "Your team:" prefix.
- `components/favorites/TeamGrid.tsx`: no `aria-label`. A `sr-only` full team name sits after the
  visible text. `aria-pressed` already says whether it's picked, which replaces the old
  ", in Your teams" suffix.
- `e2e/home.spec.ts` (new): axe on the first-launch picker and on the week list (after "Skip for
  now"), and checks that a card has no label override and still opens.
- Unit: `lib/__tests__/matchupCardA11y.test.ts`, `lib/__tests__/teamGridA11y.test.ts`.

## How it was verified

- RED first:
  - Both unit tests failed on the old code (the label was there).
  - `npm run verify -- e2e/home.spec.ts` on the old code failed with
    `label-content-name-mismatch` on all 16 picker tiles, and on the card label check.
- GREEN: `npm run verify -- e2e/home.spec.ts --repeat-each=3` gave 18 / 18 (iPhone 393 + iPad 834).
- Full `npm run verify`: VERIFY PASSED, 648 unit tests and 84 browser tests (22 skipped = dev-only sandbox).
- Two test-only issues found on the way, both fixed in the spec, not the app:
  - **Contrast:** axe once reported a contrast fail on "Continue" while the picker was still fading
    in (0.25s), because it measured blended colours. At rest it's `--subtext` on `--hairline`,
    about 6:1. The test now waits for opacity 1.
  - **iPad tap:** the card list can shift under a tap while weeks load in around the current one,
    so the test checks that *a* card opened, not which one.

## Open risks

- **Longer names:** screen readers now read a card's whole visible text (score, time, line),
  which is longer than the old "Compare X at Y" but is what's on screen. That's the WCAG-preferred
  trade.
- **Possible layout shift on iPad:** a quick tap right after load may open a neighbouring card.
  Not confirmed on a device. Worth a look if it ever happens to you.
