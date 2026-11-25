# Leans tab reorg (B layout + V3 line blocks) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `/leans` into a **Games | Props** toggle: Games = a "Strongest · 4 of last 4" carousel over the day groups of game cards; Props = a strongest-first ranked board with V3 line blocks. Ship three bug fixes with it.

**Architecture:** One new pure module, `lib/leans/board.ts`, turns the evaluated props into carousel / tiers / counts (unit-tested). The new components are view-only and receive it as props. `LeansScreen` stays the only container and reads the view from `?view=`. The lean engine, thresholds and hook signatures don't change.

**Tech Stack:** Next 15.5 App Router · React 19 · TS strict · Tailwind v4 + tokens · framer-motion (toggle pill only) · Vitest (node env, `react-dom/server` render tests).

**Spec:** `docs/plans/2026-11-24-leans-reorg/PROMPT.md` + `DECISIONS.md` (canvas "Pare Leans Reorg", page Final · V3).

**Branch:** `feat/leans-reorg` off `main` (after `git pull`). Dev server: port 4000 only. Never `npm run build` while it runs.

## Decisions made after the prompt (Kobe, 2026-11-24)

The root causes were checked on prod (`/api/schedule?week=11` vs `week=12`):

| Prompt said | Found | Decided |
|---|---|---|
| Stray "0" = a `{count && …}` | Week 11 is all finals. ESPN drops odds on finals, so the closing-line fallback (`fetchClosingOdds`, `lib/schedule.ts`) fills `{spread, overUnder}` only. There's no `spreadLine`, so `lineFor()` returns `0` → "Data leans BUF 0". | **Fix the fallback** so it also sets `spreadLine` + `moneyline`. Also guard `leanText`: no spread line → "Data leans BUF" (no number). |
| Moneyline column always "—": remove it | Same cause: finals have no `moneyline`. Week 12 (upcoming) has it on every game. | **Fix the fallback anyway.** The game screen's Game lines card shows moneyline on past weeks too. The list card loses its lines row because of the mockup card (next row). |
| "GameCard unchanged" vs the mockup's simpler card | `iphone-games.png`: Home's card with spread + O/U in the centre, then one 48px row with the lean pill + gold "N props ›" (→ Props tab). No lines row, no reason text, no in-card 3 checks. | **Match the mockup** (Kobe). Keep the team-color Frame Row border + glow (design-system §9.1) instead of the mockup's plain border. The 3 checks stay on the game screen. |
| Mockup merges the record line + "21+ · Info only." | `LeansFooter` must end every Leans screen (§9.5, copy test). | Keep the record line and `LeansFooter` as two lines. |
| iPad "nav pill 480px centered" | The nav is the app-wide capsule (5 × 66px tabs, already centred). | Not touched. |
| New `--lean-over/-under` tokens | §9 rule 3 already has a 2026-10-23 amendment: ▲ `--green` / ▼ `--red` in `PropLine`. | **New tokens everywhere.** Add them and move `PropLine` to them too, so the app has one direction pair. |
| "Log counts once per load" | — | **Dev only.** `boardCounts` invariant is a unit test; `console.info` only when `NODE_ENV !== 'production'`. |
| Rank grey `#8b93a3` | Hard-coded hex is banned; `--subtext` `#94a3b8` is a hair lighter, so contrast is ≥ the measured 6.1:1. | Use `--subtext`. |
| Mockup radii 12 / 16 (filter buttons, line block, carousel card) | House radii are 6 / 10 / 14 / 20 only. | 12 → `--radius-md` (10), 16 → `--radius-lg` (14). |

**Visual spec (match it):** `docs/plans/2026-11-24-leans-reorg/mockups.html` + `iphone-games.png`, `iphone-props.png`, `iphone-props-over.png`, `iphone-props-under.png`, `ipad-games.png`, `ipad-props.png`. The data in them is Week 11 fixture data, so take spacing, sizes, colors and order from them, not the numbers. The sizes in Tasks 4–5 are read from the same markup (canvas boards `R5-V3-iPhone` / `R5-V3-iPad`).

## Global Constraints

- Tokens only. No hex, rgba or raw Tailwind palette classes in components (CI guard). New tokens go in `app/globals.css :root`.
- Direction colors: `--lean-over: #34d399`, `--lean-over-bg: rgba(52,211,153,0.14)`, `--lean-over-edge: rgba(52,211,153,0.5)`, `--lean-under: #fb7185`, `--lean-under-bg: rgba(251,113,133,0.14)`, `--lean-under-edge: rgba(251,113,133,0.5)`.
- Gold = "4 of 4" only (tier label, the "4/4" text, ranks #1–3). Green/red = direction only. Direction always shows as **arrow + word**, never color alone.
- Copy: only words allowed by design-system §9.5 (`lib/__tests__/leansCopy.test.ts`). Every Leans screen still ends with `LeansFooter`.
- 44px hit targets (`.pare-hit44` on smaller drawn chips). No animation at rest. Respect `prefers-reduced-motion`.
- Width-based layout only (`md:` = 768px); no device detection. Phone gutter 16px, ≥768px gutter 24px.
- TS strict, no `any`. Hooks/containers hold logic; components render.
- Don't touch lean math (`propLean`, `gameLean` rules, `config.ts` thresholds) or hook signatures.
- Dead code → `_to-delete/2026-11-24-leans-reorg/`, never deleted.
- Before writing the `useSearchParams` code, read `node_modules/next/dist/docs/` on `useSearchParams` + Suspense (repo CLAUDE.md rule).

## Review Focus

1. **A player who is OUT, with props on two stats**: both are excluded, `excludedOut` counts 2, and he's absent from the carousel, the board and the Over/Under counts. Pinned in Task 3.
2. **The Under filter with zero unders**: the board shows the quiet empty note, not two empty tier cards, and the split bar doesn't divide by zero (0/0 → both halves 0). Pinned in Task 3 (`splitShare`) and Task 4 (render test).
3. **Finals whose closing odds come back with only a total, or a pick'em "EVEN"**: `spreadLine: null`, the badge has no number, the card centre shows ESPN's spread text as Home does, and nothing crashes. Pinned in Task 1.
4. **Switching Games ↔ Props after scrolling down**: the scroller goes back to the top of the new view, and Back from a prop detail returns to `?view=props`. Not unit-testable. Kobe checks it on device (listed in the dev note).
5. **A prop whose game isn't in this week's matchups (kickoff unknown)**: it sorts last within its tier and doesn't throw. Pinned in Task 3.

---

### Task 1: Closing-line fallback keeps spreadLine + moneyline; no bare "0" in a lean

**Files:**
- Modify: `lib/espnCoreOdds.ts` (add a pure mapper)
- Modify: `lib/schedule.ts:212-226` (`fetchClosingOdds` uses it)
- Modify: `lib/leans/copy.ts` (`leanText` spread branch)
- Test: `lib/__tests__/closingOdds.test.ts` (new), `lib/leans/__tests__/copy.test.ts` (new)

**Interfaces:**
- Produces: `coreBookOdds(book: EspnCoreOddsItem): MatchupOdds | null` in `lib/espnCoreOdds.ts`, plus `teamMoneyline(t: EspnTeamOdds | undefined): number | null`.

- [ ] **Step 1: Write failing tests**
  - `closingOdds.test.ts`:
    - `coreBookOdds({ details: 'BUF -16.5', overUnder: 45.5, homeTeamOdds: { current: { moneyLine: { american: '-1200' } } }, awayTeamOdds: { current: { moneyLine: { american: '+750' } } } })` → `{ spread: 'BUF -16.5', overUnder: 45.5, spreadLine: { team: 'BUF', line: -16.5 }, moneyline: { away: 750, home: -1200 } }`.
    - `details: 'EVEN'` → `spreadLine: null`.
    - A book with no moneylines → `moneyline: null`.
    - A book with no `details` → `null`.
    - `teamMoneyline` order: `current.moneyLine.american`, then numeric `moneyLine`, then `open.moneyLine.american`, else `null`.
  - `copy.test.ts`:
    - `leanText({ verdict: 'side', side: 'home' }, { awayTeam: 'MIA', homeTeam: 'BUF', withNumber: true, spreadLine: null, kind: 'spread' })` === `'Data leans BUF'`.
    - Same with `spreadLine: { team: 'BUF', line: -16.5 }` → `'Data leans BUF −16.5'`.
    - Over/under with `total: null` → `'Data leans OVER'`.
    - Property check: for every verdict × kind, with `spreadLine: null` and `total: null`, the text never matches `/\s0$/`.
- [ ] **Step 2: Run** `npx vitest run lib/__tests__/closingOdds.test.ts lib/leans/__tests__/copy.test.ts`. Expected: FAIL (`coreBookOdds` not exported; `'Data leans BUF 0'`).
- [ ] **Step 3: Implement**
  - `coreBookOdds` reuses `parseSpreadDetails` + `parseAmericanOdds` from `lib/espnScoreboard.ts`. The moneyline field is `null` when both sides are `null`, the same convention as `parseMoneyline`.
  - `fetchClosingOdds` returns `coreBookOdds(pregameBook(json))`.
  - In `leanText`, the `side` + `kind === 'spread'` + `withNumber` branch appends the number only when `ctx.spreadLine` is non-null.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then `npm run test:run`. Expected: all green (`leansRender` still shows "LV −1.5" / "LV −125").
- [ ] **Step 5: Commit** `fix(leans): finals keep spread line + moneyline (no "BUF 0", no "—" moneyline)`

### Task 2: Direction tokens + design-system amendment; PropLine on the new tokens

**Files:**
- Modify: `app/globals.css` (`:root`, next to `--pos-*`)
- Modify: `docs/design-system.md` §9 rule 3: replace the "Leans arrows, 2026-10-23" amendment with "Leans direction colors, 2026-11-24"
- Modify: `components/leans/PropLine.tsx` (`--green`/`--red` → `--lean-over`/`--lean-under`)
- Test: `lib/leans/__tests__/leansRender.test.ts:139-145` (regex `var\(--green\)` → `var\(--lean-over\)`, `var\(--red\)` → `var\(--lean-under\)`)

- [ ] **Step 1:** Update the arrow test regexes. Run `npx vitest run lib/leans/__tests__/leansRender.test.ts`. Expected: FAIL on "line arrow".
- [ ] **Step 2:** Add the six tokens (Global Constraints) and switch `PropLine`.
- [ ] **Step 3: Verify contrast.** Compute WCAG contrast of `#34d399` and `#fb7185` on their 14% tint composited over `--card-deep-mid` `#0f121a` (a node one-liner is fine). Expected: ≥ 4.5:1 each (canvas measured 7.6 / 5.8). Record the numbers in the amendment.
- [ ] **Step 4: Write the amendment.**
  - Green ▲ OVER / red ▼ UNDER now mean direction on prop lines, carousel cards, board line blocks and board hit dots.
  - Gold stays "4 of 4".
  - Arrow + word always.
  - Red-for-under is scoped to Leans direction (rule 3's "red = live / bad rank" is unchanged elsewhere).
  - The full-size prop-card `HitDots` keep `--green` = hit (its "win" meaning).
- [ ] **Step 5: Run** `npm run test:run`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(leans): direction color tokens (--lean-over / --lean-under) + design-system amendment`

### Task 3: `lib/leans/board.ts`: OUT exclusion, tiers, sort, counts (pure)

**Files:**
- Create: `lib/leans/board.ts`
- Test: `lib/leans/__tests__/board.test.ts` (build `EvaluatedProp`s with `evaluateAutoProp` + `renderFixtures`, or hand-built `lean.last` values)

**Interfaces:**
- Consumes: `EvaluatedProp` (`lib/leans/evaluate.ts`), `isLean` (`autoProps.ts`), `LEAN_CONFIG.lastN`.
- Produces:
```ts
export type BoardTier = 'strongest' | 'solid';
export type BoardFilter = 'all' | 'over' | 'under';
export interface BoardProp { e: EvaluatedProp; side: PropSide; hits: number; games: number; tier: BoardTier; kickoff: number }
export interface BoardCounts { carousel: number; strongest: number; solid: number; over: number; under: number; excludedOut: number }
export interface LeansBoard { carousel: BoardProp[]; strongest: BoardProp[]; solid: BoardProp[]; counts: BoardCounts }
export function isOut(e: EvaluatedProp): boolean;                        // player.injury 'O' | 'IR'
export function buildBoard(props: readonly EvaluatedProp[], kickoffs: ReadonlyMap<string, number>): LeansBoard;
export function filterBoard(b: LeansBoard, f: BoardFilter): Pick<LeansBoard, 'strongest' | 'solid'>;
export function splitShare(c: BoardCounts): { over: number; under: number }; // 0..1 each; 0/0 when empty
export function gameLabel(p: Pick<SavedProp, 'team' | 'opp' | 'home'>): string; // "NYJ @ LAC" (away @ home)
export function propsPerGame(b: LeansBoard): ReadonlyMap<string, number>; // gameId → strongest + solid count
```
- Rules:
  - Input = every evaluated prop. Keep the leaning ones (`isLean`), then drop `isOut` (count those in `excludedOut`).
  - `hits` = games on the lean side within `lean.last`. `tier` = `'strongest'` when `hits === games`, else `'solid'`.
  - Sort: hit fraction desc → hits desc → kickoff asc (missing = `Infinity`) → `playerName` → `stat`.
  - `carousel` = strongest with `games === LEAN_CONFIG.lastN`, ordered by kickoff → name.
  - Q / D players stay in.

- [ ] **Step 1: Write failing tests**
  - `board: OUT and IR props are excluded from carousel, tiers and counts`: two stats of one `injury: 'O'` player + one `'IR'` → `excludedOut === 3`, none in any list. A `'Q'` player stays.
  - `board: perfect first, then by kickoff`: 4/4 at 18:00, 4/4 at 13:00, 3/4 at 13:00 → strongest = [13:00, 18:00], solid = [3/4].
  - `board: ties by kickoff then name; unknown kickoff sorts last`.
  - `board: counts invariant`: `strongest + solid === over + under === leaning props after OUT`, and `carousel === strongest.length`.
  - `board: filter over/under keeps tiers; splitShare 0/0 on empty`.
  - `gameLabel: home → "NYJ @ LAC" for LAC; away → "NYJ @ LAC" for NYJ`.
  - `propsPerGame: counts leaning props per game, OUT excluded; a game with none is absent`.
- [ ] **Step 2: Run** `npx vitest run lib/leans/__tests__/board.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `lib/leans/board.ts` to the interfaces above.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(leans): board model — OUT exclusion, strongest/solid tiers, sort, counts`

### Task 4: Board + carousel components; HitDots compact variant

**Files:**
- Modify: `components/leans/HitDots.tsx`. Add `variant?: 'full' | 'compact'` (default `'full'`, unchanged).
  - `compact`: last `LEAN_CONFIG.lastN` dots, 7px, filled `var(--lean-over|under)`, empty `var(--matchup-track)`, a soft glow in the direction color when every dot is filled, no value/week text.
  - Keep `aria-label` + sr-only hit/miss.
- Create: `components/leans/LineBlock.tsx`: 92 × 52px block, `--lean-*-bg` fill + 1px `--lean-*-edge` border, `--radius-md`. Centred column, gap 3: arrow (12px stroke arrow icon) + OVER/UNDER 11/800 .5px tracking in `--lean-*` · line 17/800 `--text`, line-height 1 · `PROP_STAT_SHORT` 10/600 `--subtext`.
- Create: `components/leans/PropCarousel.tsx`.
  - Label row (16px gutter): gold 11/700 2px-tracked "STRONGEST · 4 OF LAST 4", and on the right 12px `--subtext` "tap to see".
  - Horizontal scroll-snap row (`scroll-snap-type: x mandatory`, items snap start), gap 10, padding + scroll-padding 0 16px, hidden scrollbar.
  - Each card is a `Link` to `propHref`: `flex: 0 0 168px`, `--radius-lg`, padding 12, column gap 6, 1px `--lean-*-edge` border, `linear-gradient(160deg, var(--lean-*-bg), var(--card-deep-b) 60%)`.
    - row 1: direction tag (arrow + OVER/UNDER 11/800 in `--lean-*`) ↔ gold "4/4" 11/700
    - name 14/700 (ellipsis)
    - line 22/800 −0.5px + stat 12/600 `--subtext` (baseline-aligned, gap 5)
    - row 4: `gameLabel` 11px `--subtext` ↔ compact dots
  - Renders nothing when empty.
- Create: `components/leans/PropBoard.tsx`. Filter state is local `useState<BoardFilter>`, seeded by `initialFilter`. Contents:
  - Filter block (margin 0 16px, column gap 6, capped at `max-w-[520px]`):
    - 3-column grid, gap 6, of 44px buttons (`--radius-md`, 13/800, gap 5): "All N" · "↑ Over N" · "↓ Under N" (count at 75% opacity / 600), `aria-pressed`.
    - Active = text + 1.5px border in its own color (All `--gold-bright`, Over `--lean-over`, Under `--lean-under`) on its tint (gold 10% / `--lean-*-bg`).
    - Inactive = `--subtext` text, `--card-deep-mid` fill, 1px `--matchup-track` border.
    - Under it, a 6px split bar (radius full, `--hairline` track): `--lean-over` width = `splitShare.over`, rest `--lean-under`, `aria-hidden`.
  - Each tier = a header row (16px gutter: label 11/700 2px tracking ↔ 12px `--subtext` "N props") above its card (margin 0 16px, `--radius-lg`, `--card-deep-mid` fill, overflow hidden).
    - Strongest: gold label, border `color-mix(in srgb, var(--gold) 45%, transparent)`, shadow `0 8px 24px -14px color-mix(in srgb, var(--gold) 35%, transparent)`.
    - Solid: label `--text`, border `--matchup-track`.
    - An empty tier is hidden. Both empty → quiet note "No ↑ Over leans this week." / "No ↓ Under leans this week." / the existing "No prop leans this week yet…".
  - At ≥768px the tiers sit side by side (`md:grid-cols-2 items-start`).
  - `BoardRow`: a `Link` to `propHref`, grid `22px minmax(0,1fr) 92px`, gap 10, padding 0 12, height 64, `--hairline` bottom border. Rows are numbered 1…N across both tiers of the *filtered* view.
    - Rank 12/800, right-aligned, #1–3 `--gold`, else `--subtext`.
    - Line 1 (14/700, ellipsis): position letter 11/800 in `posColors(position).fg` (no circle) + name (`shortPlayerName` when > 15 chars) + an inline `--inj-*` letter tag for Q/D (`INJURY_COLOR` / `INJURY_LABEL` from `components/myteam/style`).
    - Line 2 (12px `--subtext`, gap 6, nowrap): compact dots + "4/4" 11/800 (`--gold` when perfect, else `--subtext`) + "· " + `gameLabel`.
    - Right side: `LineBlock`.
  - Under the board: the existing `LEANS_RECORD.props` record line, then `LeansFooter` (rendered by the list view).
- Test: `lib/leans/__tests__/leansRender.test.ts`, new `describe('Leans props board')`:
  - rows numbered 1…N with `data-rank`; the strongest tier has `data-tier="strongest"`
  - a line block reads "OVER" + the line + an arrow `aria-label`
  - an `injury: 'O'` prop never renders
  - an empty Under filter shows the note, not tier cards (render `PropBoard` with an initial filter prop `initialFilter?: BoardFilter` for the test)
  - the carousel renders nothing with zero perfect props

- [ ] **Step 1:** Write the render tests above. Run `npx vitest run lib/leans/__tests__/leansRender.test.ts`. Expected: FAIL (components missing).
- [ ] **Step 2:** Implement `HitDots` compact, `LineBlock`, `PropCarousel`, `PropBoard`.
- [ ] **Step 3:** Run the same command. Expected: PASS. Then run `npm run check`. Expected: no errors.
- [ ] **Step 4: Commit** `feat(leans): props board + strongest carousel (V3 line blocks, compact hit dots)`

### Task 5: Header toggle, `?view=` URL, list wiring, iPad width

**Files:**
- Modify: `components/leans/LeansHeader.tsx`
  - Replace the "Pare LEANS" `h1` with `ViewToggle` (`id="leans-view"`, label "Leans view", options Games / Props). It uses a new `size="lg"` on `ViewToggle` (default `'sm'` = today's look, so PropHistory etc. don't change). `lg` per the mockup:
    - the capsule fills the space left of WeekControl (`flex: 1`), 52px tall, padding 4, 2-column grid, gap 4
    - buttons 44px drawn, 14px text (700 on / 600 off)
    - same glass capsule + sliding `ActivePill`
  - Header row height 68px (was 52).
  - Drop ★ + gear and their imports.
  - Props become `{ week, view, onView, onStep, onJump }`.
  - The inner container widens to match the shell (see `LeansShell`).
  - Keep an sr-only `<h1>Leans</h1>` for screen readers.
- Modify: `components/leans/GameCard.tsx` to match `iphone-games.png`.
  - Props become `{ matchup, leans, propCount, onProps }`.
  - Pass `matchup` to `MatchupCard` **with** its odds (spread + O/U back in the centre, as on Home).
  - Remove `LinesRow`, the reason text, the ▾ and the in-card `SignalList`.
  - Lean row: 48px, `--hairline` top border, padding 0 8 0 14. Left: `LeanPill` (same text rules: `leanText` / "No lean" / "Not enough games yet"). Right: a 44px `button` "N props ›" (13/600 `--gold-bright`) that calls `onProps()`, rendered only when `propCount > 0`. Tapping it must not also open the game screen.
  - The card tap → game screen and the team-color Frame Row frame + glow stay.
- Modify: `components/leans/LeansShell.tsx`: add `wide?: boolean`. Wide = `max-w-[1040px]`; default stays 600, so pushed screens don't change.
- Modify: `components/leans/LeansListView.tsx`:
  - Props become `{ week, view: 'games' | 'props', status, groups, board: LeansBoard | null, propsState, onView }`. Each `GameCard` gets `propCount = propsPerGame(board).get(id) ?? 0` and `onProps = () => onView('props')`.
  - Games = `PropCarousel` + day groups, each group's cards in `CardGrid` (`minCard={340} maxCard={500} maxCols={2} gap={8}`).
  - Props = `PropBoard` (or the loading / error note) + record line.
  - Both end with `LeansFooter`.
  - Gutter `px-4 md:px-6`.
- Modify: `components/leans/LeansScreen.tsx`:
  - `view` from `useSearchParams()` (`'props'` only when `view=props`, else `'games'`).
  - `onView`: `router.replace(v === 'games' ? '/leans' : '/leans?view=props', { scroll: false })`, then set the shell's `<main>` `scrollTop = 0` (pass a ref, or `LeansShell` exposes `mainRef`).
  - `board = buildBoard(allEvaluated, kickoffs)`, where `kickoffs` = `Map(matchups.map(m => [m.id, m.kickoff.getTime()]))`. It replaces today's `sortProps(...).filter(isLean)`.
  - A dev-only `useEffect` logs `console.info('[leans] board', board.counts)` when `propsState === 'ready'`, keyed on the counts.
- Modify: `app/leans/page.tsx`: wrap `<LeansScreen />` in `<Suspense>` with a fallback that renders the shell height on `--bg-deep` (the Compare pattern). Check `npm run build` doesn't flag the "missing Suspense boundary with useSearchParams" error.
- Move to `_to-delete/2026-11-24-leans-reorg/`: `PropRow.tsx` **only if** `git grep -n "PropRow" -- app components lib` shows no other user. `propHref` / `circlePlayer` / `lastText` / `propPill` are exported from it, so move those that are still used into `components/leans/propLinks.ts` first, and update imports.
- Test: `lib/leans/__tests__/leansRender.test.ts` `describe('Leans list (/leans)')`. Update to the new props.
  - Games view: footer, game pill "Data leans UNDER 44.5", spread + "O/U 44.5" in the card centre, "N props ›" when the game has leaning props (absent at 0), no "Moneyline" text, no board.
  - Props view: board + record line + footer, no game cards.
  - Empty-week and loading notes still render.

- [ ] **Step 1:** Update the list render tests. Run `npx vitest run lib/leans/__tests__/leansRender.test.ts`. Expected: FAIL.
- [ ] **Step 2:** Implement the files above.
- [ ] **Step 3: Run** `npm run check && npm run test:run`. Expected: PASS, 0 lint errors.
- [ ] **Step 4: Run** `netstat -ano | findstr :4000` (stop dev if it's listening), then `npm run build`. Expected: build OK, `/leans` still listed as static (○).
- [ ] **Step 5: Commit** `feat(leans): Games | Props toggle in the header, ?view= in the URL, iPad 2-across`

### Task 6: Docs + hand-off

**Files:**
- Modify: `docs/design-system.md` §9.5 table.
  - Header (list) row = Games | Props toggle + WeekControl (★/gear on Home only).
  - List order row = per view.
  - New rows: Carousel card, Props board, Line block, Compact hit dots.
  - Storage row: `?view=` in the URL.
- Modify: `CHANGELOG.md` `[Unreleased]`:
  - `### Changed`: the Leans reorg bullet.
  - `### Fixed`: finals' spread line / moneyline + OUT players excluded.
  - Each with date, branch `feat/leans-reorg` and a `See:` link to the dev note.
- Create: `docs/devnotes/2026-11-24-leans-reorg.md`: why, key files, verification output, the "decisions after the prompt" table (link here, don't copy), open risks (Review Focus #4 on-device check; the full prop-card `HitDots` keep `--green`; game-screen props for OUT players still show, out of scope).
- Also in §9.5: the Game card row becomes the mockup card (Home card + lean pill · "N props ›").

- [ ] **Step 1:** Write the docs above.
- [ ] **Step 2: Run** `npm run check && npm run test:run`. Expected: PASS.
- [ ] **Step 3: Commit** `docs(leans): reorg dev note, changelog, design-system §9.5`
- [ ] **Step 4:** Reply to Kobe with the key snippets (each with a micro-learning + analogy), the counts the dev log printed on :4000, and copy-paste git lines (`git push -u origin feat/leans-reorg`, then `git checkout main` / `git merge --no-ff --no-edit feat/leans-reorg` / `git push`).

## Out of scope

- Ranking inside a tier by real strength (e.g. average margin vs the line).
- Excluding OUT players from the **game screen's** prop list (`GameView`). Raise it with Kobe as a follow-up.
