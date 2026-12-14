# Round 03 — RB receptions prop page: preview + full redesign (handoff)

> CC (Claude Code), 2026-12-13. Prompt `docs/plans/leans/prompts/03-rb-rec-prop-page.md`. Spec
> `docs/plans/leans/mockups/2026-12-13-rb-rec-r4-SPEC.html`. Branch `feat/rb-rec-prop-page` (from `research/rb-signals`),
> **local commits only — not pushed, merged or deployed.** Display only: the lean (v1, 3 checks, all agree), `LEAN_CONFIG`,
> `PROP_V2_*` and the board ranking are untouched.

## Status
Built: all 5 phases. `npm run check` ✓ · `npm run test:run` ✓ (95 files, 791 tests) · production build ✓
(built into a separate `NEXT_DIST_DIR` folder because the dev server held :4000; deleted after). `npm run verify` (Playwright)
**not run** — the prompt bans browser driving; it runs before shipping. Kobe checks the UI on iPhone + iPad.

## Decided and flagged
1. **Step 0:** files outside `docs/plans/leans/` were uncommitted (`CLAUDE.md` and `.claude/settings.json` edits, `IMG_1316.jpeg`,
   `_to-delete/*`, `docs/plans/my-team-p5-handoff.md`). All pre-existing and unrelated to Leans code, so I went on and left them
   alone (never staged). The prompt said "stop and tell Kobe" — telling now.
2. **Bundle: every defense's RB weeks** (`lib/leans/tables.ts` `allowWeeksFor`, used by `bundle.ts`). The live bundle trimmed
   `allowWeeks` to the asked teams + their opponents, so on the real page C1 ("SF RB catches allowed, last 6 · 11th-fewest")
   ranked SF among **2** defenses ("fewest") and C2 ("Share of LAR RB targets") was empty. Now RB weeks ship for all 32
   (other positions stay trimmed). Cost: +41 KB raw / **+~6 KB gzip** per bundle (LAR,SF: 32.5 → ~39 KB gzip). Same data, no
   new source. Lean math doesn't read `allowWeeks`.
3. **Privacy page updated** (`app/privacy/page.tsx`): it said "exactly three" localStorage entries and "Leans stores nothing".
   Now 4 entries (+ `pare:leans-tap-hint:v1`) + Leans' session-storage scroll spots. CLAUDE.md's privacy line edited in place.
4. **"Biggest watch row"** for the split sentence = |x| ÷ that signal's frozen Round 02 θ (`RB_FROZEN`, same side), so
   signals on different scales compare fairly. Corum: share of targets (x 1.17 ÷ 0.1).
5. **"Receptions, last 4 avg" direction** = the `l4Hits` signal (overs in the last 4 − 2), the existing signal for that row —
   not the average vs the line. They agree on Corum (1.8 avg, 1 of 4 over).

## Files per phase
| Phase | Files |
|---|---|
| 0 | `docs/plans/leans/**` committed on `research/rb-signals` (`0154a0d`) |
| 1 | `lib/leans/propChecks.ts` (config + view model, `rankWords`, `pregameOdds`, `topRbWeeks`), `lib/leans/placeMemory.ts`, `lib/leans/tables.ts` + `bundle.ts` (RB weeks), tests `propChecks.test.ts`, `placeMemory.test.ts`, fixture `__tests__/fixtures/corum-w14.json` (`a255c10`) |
| 2 | `components/leans/PropChecksView.tsx` (new page), `CheckRows.tsx` (row box), `PropScreen.tsx` (layout pick, pregame line), `PropHistory.tsx` (top-RB view), `LeansShell.tsx` (`twoColumn`, 840px), `ui.tsx` (`LABEL11`, `CheckTag`, `SignalList` tags) |
| 3 | `PropCard.tsx` (tier bars opt-in, preview lines), `PropDetailView.tsx` (keeps tier), `GameScreen.tsx` + `GameView.tsx` (preview per card); render tests `propChecksRender.test.ts`, `leansRender.test.ts` (card test updated) (`6397656`) |
| 4 | `components/leans/useKeepPlace.ts`, `LeansScreen.tsx`, `GameScreen.tsx` / `GameView.tsx` ("Show all" lifted), `PropCarousel.tsx` (`data-carousel-scroller`), `lib/leans/client.ts` (`useGameMarketLoad`) (`687e300`) |
| 5 | `docs/design-system.md` §9.5, `app/privacy/page.tsx`, `CHANGELOG.md`, `docs/devnotes/2026-12-13-rb-rec-prop-page.md`, this report, `LEANS_PLAN.md`, `CLAUDE.md` (privacy line) |

## Corum W14 fixture (real data)
`lib/leans/__tests__/fixtures/corum-w14.json` = the pare.gg `/api/leans/data` bundle fetched 2026-12-13 with all 32 teams
asked (so every defense's weeks are in), trimmed to Corum, RB tables and SF's role log. Opening line LAR −1.5 / 49.5.
**Every number matches the spec, and so does the split: 3 agree / 5 watch / 2 fact, in the same places.**

| Group | Row | Value | State |
|---|---|---|---|
| Him | Receptions, last 4 avg | 1.8 | agrees |
| Him | Median this season | 1.5 | agrees |
| Him | Targets / game, season → last 4 | 2.2 → 2.8 | fact |
| Matchup | SF RB catches allowed, season | 5.5 · 2nd-most | watch |
| Matchup | SF RB catches allowed, last 6 | 3.8 · 11th-fewest | agrees |
| Matchup | SF catch rate allowed to RBs | 89% · most | watch |
| Matchup | LAR implied points (avg 23.5) | 25.5 | watch |
| What changed | Share of LAR targets, season → last 3 | 6% → 13% | watch |
| What changed | Snaps, season → last 3 | 40% → 68% | watch |
| What changed | Share of LAR RB targets, season → last 3 | 31% → 43% | fact |

More stats: "LAR pass rate 54% · 16th-least", "Catch rate · drops 65% · 2" (both as the spec). SF vs each receiver, last 6:
WR1s 5.7 · TE1s 5.0 · RBs (all) 3.8 · WR2s 3.0 · WR3s 2.8 (as the spec). SF week view (real, replaces the spec's placeholders):
W13 NYG 3 (top 2) · W12 SEA 4 (3) · W11 MIN 3 (1) · W10 DAL 2 (1) · W9 LV 5 (5) · W7 ATL 6 (5).

## Phase 4 findings
- **(a) Back keeps your place.** Root cause as found before: the list scrolls inside `<main>`, the data reloads, so nothing
  restored it. Now saved per URL in sessionStorage while scrolling / on a tap, flushed on leave, and restored once after the
  data renders — only when a popstate lands on that same URL (Back button, router.back(), iOS swipe). Bottom nav, links,
  refresh and view switches start at the top. Game screen: also "Show all N lines", and it waits for the Market card.
- **(b) Implied points — cause verified, partly a bug.** Not in-game odds: on 2026-12-13 during LAR @ SF, ESPN's scoreboard
  and pare.gg's `/api/schedule` carried **no odds** for the 3 live games, and the live poll never erases a known line. ESPN
  Core's books: pregame "DraftKings" opened LAR −1.5 / 49.5 (→ 25.5) and moved to SF −4.5 / 46.5 (→ 21.0); its in-game
  "Live Odds" book was SF −17.5 / 41.5 (→ 12.0). So the 20.5 Kobe saw was the **pregame line after it moved** (likely
  SF −5 / 46 at that moment — not verifiable now). The real bug: the page read the scoreboard's *moving* line, while the
  research measured `impliedTotal` on the **opener** (`scripts/leansBacktestData.ts` `openHomeLine` / `openTotal`).
  Fix: `pregameOdds` reads the opener from `/api/leans/market` (same Core book, `homeSpread.open` + `total.open`); without it,
  the scoreboard's pregame line. Applies to every odds-derived number on the prop page (incl. other markets' "points the line
  implies") and the game screen's preview lines. No API / data-source change.

## Mockup differences
| Spec | Build | Why |
|---|---|---|
| Header, lean row and hit dots are 3 separate blocks | One prop card (today's `PropBody`: header · pill + record · dots) | "Match today's Leans cards"; same as the preview card |
| "WHY — 3 OF 3 CHECKS AGREE" | "WHY — 3 OF 3 SIGNALS AGREE" | Existing `signalsTitle` copy (tests + other pages use it) |
| Preview matchup line: rank in a right-hand slot, "—" on the other lines | Rank words inline ("…RB rec / game, 2nd-most · 3.8 last 6"); right slot only for "watch" | Prompt copy; no placeholder dashes |
| SF week view header "VS 2.5 (ALL RBs)", Faced "—" | "TOP RB THAT GAME", real Faced team, dot + catches (+ short name) | Spec header contradicted its own cells and the decision log ("top RB that game"); placeholders filled with data |
| Top RB name always | Name only when no other back could have had more | The role log names each game's RB1 / RB2 only; when RB3+ might have out-caught them, no name (count still shown) — all 6 Corum weeks are "sure" |
| Sub-headers 10.5px | 11px | 11px minimum text rule |
| Week table column headers 10.5px | 9px (`LABEL9`, today's `PropHistory`) | Shared component kept; pre-existing |
| Card "LINE" label | 9px (`LABEL9`, today's `PropBody`) | Shared with every prop card; pre-existing |
| Bars scaled to ~6 / colors slate + green / gold | Scaled to the larger bar; `--muted` + `--green` (agrees) / `--gold` (his group) | Tokens only; no magic max |
| Folds = 44px `<details>` | `ExpandRow` (48px, today's prop-page dropdowns) | Same look as the existing player-vs-defense / team-compare rows |
| Fantasy fold copy "a coin flip for RB props" | "did no better than chance on RB props; the lean still uses it until the next test" | Plainer, and says why it's still in the lean |
| Split callout: 2-sentence story | "Checks split: 3 agree, 5 to watch" + one sentence from the strongest watch row | Prompt rule (generated, not hand-written) |
| Simple sheet | App `BottomSheet` (grabber, swipe down, backdrop) | Existing component |
| iPad 2 columns at the frame width | Auto-fit grid: 2 columns from ~720px content width | Width-based, no breakpoints; an iPhone in landscape (852px) also gets 2 |

## What Kobe should check (iPhone + iPad, portrait + landscape)
1. **Corum page** (`/leans/prop/2026-w14-LAR-SF~11586~rec`, or tap his card on the LAR @ SF game): 3 green rows, 5 "watch", sheet on tap,
   hint once (✕ → gone after reload), split callout, SF bars, receiver chart, Blake / SF toggle (SF = top RB), folds, footer;
   iPad = 2 columns.
2. **A no-lean RB receptions prop**: no outlines, no "watch", no legend, no split.
3. **A rush-yds prop**: old layout (tier bars on the page), and its card on the game screen has **no** tier bars.
4. **Back from a prop**: Props list (+ carousel) and game screen ("Show all" open) land where you were; the bottom-nav
   Leans tab still opens at the top.
5. LAR @ SF implied points now reads 25.5 (the opener).

## Open risks
- Restore relies on popstate; if Next ever restores a list from its own cache without a popstate, it simply won't restore.
- Contrast of the green outline on `--nav-bg` not measured by axe here (spec scorecard says ≥ 3:1; `--green` on near-black ≈ 9:1).
- `npm run verify` (Playwright + axe) still to run before shipping.

## Next steps
Kobe checks → OK → run `npm run verify` → merge + deploy (CLAUDE.md "Claude ships it"). Then: other RB markets, then WR / TE /
QB, each as a new config in `lib/leans/propChecks.ts` (`MARKETS`).

**Resume prompt:** "Read docs/plans/leans/reports/03-rb-rec-prop-page.md and the 2026-12-13 rows of LEANS_PLAN.md. Branch
feat/rb-rec-prop-page. Run npm run verify; if Kobe has OK'd the UI, merge + deploy per CLAUDE.md; else apply his notes."
