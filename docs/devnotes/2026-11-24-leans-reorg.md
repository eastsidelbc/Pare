# 2026-11-24 — Leans reorg: Games | Props + strongest-first board

Branch `feat/leans-reorg`. Plan: `docs/plans/2026-11-24-leans-reorg.md` (incl. the
"Decisions made after the prompt" table). Spec + mockups: `docs/plans/2026-11-24-leans-reorg/`
(`PROMPT.md`, `DECISIONS.md`, `mockups.html`, six PNGs).

## Why

Live `/leans` (Week 11) put ~44 prop rows above the games, sorted by name. The games started
about five screens down, one player showed up on 2–3 rows, and the props sat far from their game.
On top of that: "Data leans BUF 0" on game cards, an always-blank Moneyline cell on past weeks,
and leans for players tagged OUT. Kobe picked layout **B + V3** over four design rounds.

## What changed

- **Odds fallback** (`lib/espnCoreOdds.ts` `coreBookOdds` / `teamMoneyline`, `lib/schedule.ts`).
  - Root cause of both "BUF 0" and the blank moneyline: ESPN's scoreboard drops odds once a game
    is final, so `fetchClosingOdds` fills them from the per-game Core book. It kept only
    `{ spread, overUnder }`, with no `spreadLine`, so `lineFor()` returned 0.
  - It now maps the book exactly like the scoreboard does. Checked on the real MIA @ BUF book:
    `BUF -16.5`, −1660 / +930.
  - `leanText` adds a number only when a spread line exists.
- **Direction tokens** (`app/globals.css`, design-system §9 rule 3 amendment): `--lean-over`
  `#34d399` / `--lean-under` `#fb7185` (+ `-bg` / `-edge`).
  - `PropLine` arrows moved over too, so the app has one over/under pair.
  - Measured contrast on the tint: 7.58:1 / 5.76:1.
- **Board model** (`lib/leans/board.ts`, pure): leaning props minus Out / IR → Strongest
  (hits = games) and Solid.
  - Sort: hit fraction → hits → kickoff (unknown last) → name → stat.
  - Carousel = Strongest by kickoff.
  - Counts feed the filter, `splitShare`, `gameLabel` and `propsPerGame`.
- **Views**: `PropBoard`, `PropCarousel`, `LineBlock`, `direction.tsx` (one source for color +
  word + arrow), and `HitDots variant="compact"`.
  - `LeansHeader` holds the big `ViewToggle size="lg"`; `LeansListView` has the two views.
  - `GameCard` = Home card + lean pill + "N props ›".
  - `LeansShell wide` widens the list (1040px); `LeansScreen` reads `?view=` (page wrapped in
    `<Suspense>`; `/leans` is still static ○).
- **`MatchupCard mode="link"`** (Leans only): no "Compare X at Y" label and no aria-expanded,
  because the tap opens the game. This cleared an axe `label-content-name-mismatch`. Home is unchanged.
- **Load state** (`propsLoadState`, `lib/leans/client.ts`): the board waits for the bundle that
  matches the current teams. Before, an earlier bundle built an all-zero board for a moment, and
  the Props view flashed "No prop leans this week yet".
- `PropRow.tsx` retired → `_to-delete/2026-11-24-leans-reorg/`; `propHref` / `circlePlayer` → `components/leans/propLinks.ts`.

## How it was verified

- **`npm run verify` → VERIFY PASSED**: typecheck, lint, 632 unit tests, production build,
  74 browser tests on iPhone 393 + iPad 834 (22 skipped = dev-only sandbox specs). Gate:
  `docs/devnotes/2026-11-24-quality-gate.md`.
- **Unit tests**: `closingOdds.test.ts`, `copy.test.ts` (no bare "0"), `board.test.ts` (OUT/IR
  exclusion, tiers, sort, counts invariant, filter, split), `propsLoadState.test.ts`,
  `leansBoardRender.test.ts`, and the updated list tests in `leansRender.test.ts`. Each one was
  watched failing first.
- **Browser** (`e2e/leans.spec.ts`): the toggle has 44px targets, `?view=props` survives reload,
  Back from a prop returns to Props, the Over / Under filters show only their side, there's no
  sideways scroll, and axe finds 0 serious / critical on both views and both devices.
  - Axe caught two contrast failures, both fixed: the record line in `--muted`, and the active
    Under count at 75% opacity.
  - The Leans spec was run 2 × 2 more times: 40 / 40 passed.
- **Dev log on :4000, Week 11** (dev only): `carousel 8 · strongest 8 · solid 33 · over 24 ·
  under 17 · excludedOut 3`. Strongest + Solid = Over + Under = 41, matching the UI rows (8 + 33)
  and the filter buttons (All 41 · Over 24 · Under 17).
- `/leans` in the build route table: `○` static.

## Final review (fresh reviewer, whole branch)

0 critical, 1 important, 9 minor; all five Review Focus items passed.

**Fixed (test-first, then `npm run verify` → PASSED, 632 unit / 74 e2e):**
- **Layout jump:** the carousel popped in 1–3s after the game cards and pushed them down under
  a finger. Fix: `PropCarouselSkeleton` holds its space while props load.
- **Blank first paint** (re-graded from minor): `<Suspense>` made the static HTML an empty box.
  Fix: `LeansLoading` (header shape + skeletons + footer) is now the fallback.

**Deferred (minor, for Kobe to decide):**
- the Over / Under filter resets to All on Back (it isn't in the URL)
- anytime-TD line block reads "↑ OVER / TD yes / TD"
- a deep-linked prop's Back goes to Games, not Props
- tier labels aren't headings (screen-reader navigation)
- tier labels hard-code "4 of last 4" instead of `LEAN_CONFIG.lastN`
- `verify.mjs` hardening: args with spaces get split on Windows; a failed `rmSync` skips the
  summary; Ctrl+C leaves `.next-verify`
- after a verify run, the git-ignored `next-env.d.ts` points at the deleted `.next-verify` types
  (harmless, and the next dev / build rewrites it)

## Open risks / for Kobe to check on device

- **Look and feel**: tap Games ↔ Props after scrolling (the list should start at the top), and Back
  from a prop should land on Props. Check the carousel swipe on the phone, and the two-column
  layout in iPad portrait and landscape.
- **Card centre**: the game card's spread / O/U comes from Home's card (9px, muted), smaller than the
  mockup's 13px. That's the cost of reusing Home's card unchanged.
- **Home still has the axe finding** fixed here for Leans: the "Compare X at Y" label doesn't match
  the visible text. Follow-up: give Home a label that starts with the visible text, or `mode="link"`.
- **Game screen** (`/leans/[gameId]`): Out / IR players' lines are hidden too (Kobe, after the review; `GameView`).
- **Prop-card hit dots** keep `--green` = hit even for an UNDER (their "win" meaning, per the
  amendment). The board's compact dots use the direction color.
- **Compact dots** are in game order (oldest → newest), not sorted like the mockup's ●●●○.
- **Stat words**: the line block / carousel use `PROP_STAT_TINY` ("rec", "rec yds", "rush yds",
  "R+R", "TD"), while the prop screen keeps `PROP_STAT_SHORT`.
