# Claude Code prompt — Leans tab reorg (B layout + V3 line blocks)

**Where to run:** a fresh `main` (Mac mini `~/Pare`, or soypc after `git pull`). The soypc copy was last fetched Oct 23.
**Design reference:** canvas "Pare Leans Reorg", page **Final · V3** (iPhone + iPad). https://claude.ai/artifact/X9gdCcf7EBQRfBjyqG81ve#page-r5

---

## Prompt (copy everything below this line)

Read `CLAUDE.md`, `docs/design-system.md` (§9.5 LeanPill and §9 rule 7 glass toggles) and `app/globals.css` `:root` first. Then **plan in plan mode** (save the plan to `docs/plans/2026-11-24-leans-reorg.md`; this prompt and `DECISIONS.md` live in `docs/plans/2026-11-24-leans-reorg/`), wait for my OK, and build on a new branch `feat/leans-reorg`.

**Visual spec:** open `docs/plans/2026-11-24-leans-reorg/mockups.html` and the PNGs next to it (`iphone-games`, `iphone-props`, `iphone-props-over`, `iphone-props-under`, `ipad-games`, `ipad-props`). Match them. The data in them is fixture data (Week 11), so take spacing, sizes, colors and order from them, not the numbers.

### Goal
The Leans list (`components/leans/LeansListView.tsx`) dumps ~44 prop rows, sorted alphabetically, above the games. Reorganize it into a **Games | Props** toggle with a strongest-first props board, using the "B + V3" design.

### 1. Header
- In `LeansHeader.tsx`, replace the "Pare LEANS" title with a two-option **Games | Props** toggle. Reuse the existing `ViewToggle` / glass-capsule + `ActivePill` recipe (gold sliding pill, same as Standings / Leaders). Each option must be a **44pt hit target**.
- Keep `WeekControl` on the right. Drop the ★ and the gear **from the Leans header only**. They stay on Home, and there isn't room for all four at 393px.
- Store the view in the URL (`?view=games|props`, default `games`) so Back and refresh keep it.

### 2. Games view
- A **"STRONGEST · 4 OF LAST 4"** horizontal carousel (scroll-snap, 16px gutter) at the top. It shows only props where hits = games = `LEAN_CONFIG.lastN`, ordered by kickoff. Hide the section if there are none.
- **Carousel card** (~168px wide):
  - top row: direction tag (↑ OVER / ↓ UNDER) and a gold "4/4"
  - player name
  - the line, big (22px / 800 weight), with the stat label
  - game ("NYJ @ LAC") and hit dots
  - border and a 160° gradient tinted with the direction color
  - tapping the card opens the prop detail (`propHref`)
- Then the existing day groups of `GameCard`, unchanged except for the fixes in §4.

### 3. Props view (the ranked board)
- **Over / Under filter row:** three 44pt buttons (All N · ↑ Over N · ↓ Under N). Under them, a 6px split bar showing the Over vs Under share.
- **Two tiers, each its own card:**
  - "STRONGEST · 4 OF LAST 4": gold label, gold-tinted border plus a soft gold shadow
  - "SOLID · 3 OF LAST 4": neutral
  - Only leaning props (over/under) appear. Hide an empty tier.
- **Sort:**
  - tier = hit fraction (hits ÷ games), highest first
  - then hits
  - then kickoff
  - then player name
  - Number the rows 1…N continuously across both tiers.
- **Row (64px, the whole row links to the prop detail):**
  - rank number: #1–3 gold, the rest `#8b93a3`
  - position letter in its position color + player name (truncate; `shortPlayerName` when longer than 15)
  - second line: 4 hit dots + "4/4" (gold when perfect, else `--subtext`) + "· NYJ @ LAC"
  - right side, a 92px **line block** tinted with the direction color:
    - arrow + OVER/UNDER (11px / 800)
    - the line (17px / 800, white)
    - stat short label (10px)
- **Hit dots:** extend the existing `HitDots.tsx` rather than making a new one. Use 7px dots, filled = the direction color, empty = `--matchup-track`. When perfect, add a soft glow in the direction color.
- Keep the past-results line (`LEANS_RECORD.props`) under the board, then `LeansFooter`.

### 4. Bug fixes (ship in the same branch)
1. **Stray "0" in the game lean badge** ("Data leans BUF 0"). Almost certainly a `{count && …}` that renders `0`. Find it in `GameCard` / `LeanPill` and use `count > 0 ? … : null`.
2. **Moneyline column always shows "—"**. Remove the column from the Leans game card (spread + total only) until a moneyline source exists.
3. **Props for players who are OUT still get leans** (Brock Bowers / Dalton Kincaid showed the red "O" tag). Check the `InjuryTag` type in `lib/myteam/types`. Exclude props whose player is Out (and IR, if the type has it) from the carousel, the board and the counts. Questionable/Doubtful stay, showing their tag.

### 5. Colors — needs a design-system amendment (do this first)
§9.5 says a lean is always `--gold`. This design adds direction colors, so first write a small amendment to `docs/design-system.md` (like the My Team §9.4 one), then add tokens to `:root`:
- `--lean-over: #34d399`, `--lean-over-bg: rgba(52,211,153,0.14)`, `--lean-over-edge: rgba(52,211,153,0.5)`
- `--lean-under: #fb7185`, `--lean-under-bg: rgba(251,113,133,0.14)`, `--lean-under-edge: rgba(251,113,133,0.5)`

Rules:
- Gold still means "4 of 4" (tier label, the "4/4" text, the top-3 ranks).
- Green and red mean direction only.
- Direction is **never shown by color alone**: always arrow + word.
- Measured contrast: green 7.6:1 and red 5.8:1 on their tinted fills. Keep ≥ 4.5:1.

Use the tokens, never hard-coded hex values in components.

### 6. iPad / width
Lay out by width only (no device detection), using the house `CardGrid` / CSS grid rules:
- ≥ 768px: games 2-across
- the two tiers side by side (`align-items: start`)
- Over/Under filter capped at 520px wide
- content gutters 24px

### 7. Checks (cheap only — no browser screenshots, I check the UI myself)
- `npm run check` (tsc + eslint) and `npm run test:run` pass.
- Add a unit test for the sort and for the tier split: perfect first, ties by kickoff.
- Add a unit test for the OUT exclusion.
- Add a unit test that the lean badge never renders a bare `0`.
- Log counts once per load: carousel N, Strongest N, Solid N, Over N, Under N, excluded-OUT N. Strongest + Solid must equal Over + Under, and both must equal the leaning props left after the OUT exclusion.

### 8. Write-up
- Add a dev note in `docs/devnotes/` and an `[Unreleased]` entry in `CHANGELOG.md`.
- In your reply, show the key code snippets for each change, each with a short **"micro learning"** explanation and a small analogy (I'm learning to code).
- Give me the git commands as copy-paste lines (no editor, no pager, `--no-edit` where needed).

### Out of scope (later)
A real strength score to rank inside a tier (e.g. average margin vs the line, from the matchup data). Right now everything inside a tier ties on hit rate.
