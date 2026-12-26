# Pare Design System

> Living source of truth for how Pare looks. Dark-mode only, mobile-first.
> Supersedes `styleguide.md` (which drifted — see §7). Last codified: 2026-10-01.

---

## 0. The one principle: make the right thing the easy thing

The tokens already exist in `app/globals.css`. The problem isn't the tokens — it's that
nothing *forces* components to use them, so half of them hardcode the values instead.
Every rule below exists to make using a token easier than not using one. Think of it like
a kitchen: the tokens are labeled jars on one shelf; right now people keep buying duplicate
spices because the shelf isn't at arm's reach. We're moving the shelf to arm's reach.

**`app/globals.css` `:root` is the ONLY place a color/radius/shadow value is allowed to be
written as a literal.** Everywhere else references it. If you're typing a `#hex`, an
`rgba(...)`, or a `slate-900` in a component, that's a bug.

---

## 1. Tokens (names + meaning — values live in globals.css)

**Surfaces — an elevation ladder, low → high:**
`--bg` (page) → `--surface` (a raised region) → `--card` (a thing sitting on a surface).
Rule: **a container is exactly ONE rung above its children — never the same rung.** A `--card`
inside a `--card` is the bug you spotted in the quadrant ("too many lines"): two identical
surfaces separated only by a border that carries no information. Like framing a photo, then
putting that frame inside an identical frame.

**Border:** `--border`. Used **only where elevation or a gap can't separate two things.**
Prefer a gap. Two cards side by side? Space between them, no borders facing each other.

**Accents:** `--gold` is THE primary accent (active, rankings, emphasis). `--gold-bright` is
for high-emphasis only (a filled #1 badge). Pick one per context and stick to it — today the
app mixes both as the "active tint" and they're different colors.
Team bars: Team A = `--green`, Team B = `--fire`. Never `green-500`/`#22c55e`/`orange-500`.
Status: `--red` (live/loss), `--blue` (info), `--green` (win).

**Text:** `--text` (primary) → `--subtext` (secondary) → `--muted` (tertiary/disabled).
`text-white` is NOT `--text` (#f1f5f9) — stop using `text-white` for body text.

**Radius scale:** `--radius-sm` 6 (chips) · `--radius-md` 10 (buttons/badges) ·
`--radius-lg` 14 (cards) · `--radius-xl` 20 (sheets/floating panels). **There is no 12px.**
Tailwind's `rounded-xl` is 12px — do not use it for cards; cards are `--radius-lg` (14).

**Shadows:** `--shadow-card` (resting cards) · `--shadow-pop` (floating/overlays). No ad-hoc
`shadow-2xl shadow-black/50`.

**My Team scoped families (Fantasy + Leans tabs — §9 rule 3 and its Leans amendment, §9.4, §9.5; added 2026-10-07, Leans 2026-10-14).** Values live in
`app/globals.css :root` only; listed here so the meaning is reviewable.

| Token | Value | Meaning |
|---|---|---|
| `--matchup-1` | `#E15957` | Avoid (ranks 1–5) |
| `--matchup-2` | `#E07E2F` | Tough (6–12) |
| `--matchup-3` | `#B0AAA3` | Avg (13–20) |
| `--matchup-4` | `#B4D35C` | Good (21–27) |
| `--matchup-5` | `#81FDA0` | Great (28–32) |
| `--matchup-bye` | `#5b6680` | Bye — dashed outline, empty bars |
| `--matchup-track` | `#2a3450` | Unfilled meter bar |
| `--pos-qb` / `--pos-qb-bg` | `#F9A8D4` / `rgba(244,114,182,0.18)` | QB circle |
| `--pos-rb` / `--pos-rb-bg` | `#5EEAD4` / `rgba(45,212,191,0.18)` | RB circle |
| `--pos-wr` / `--pos-wr-bg` | `#93C5FD` / `rgba(96,165,250,0.18)` | WR circle |
| `--pos-te` / `--pos-te-bg` | `#C4B5FD` / `rgba(167,139,250,0.20)` | TE circle |
| `--pos-other` / `--pos-other-bg` | `#CBD5E1` / `rgba(148,163,184,0.18)` | K, DEF (not mocked — neutral; the label carries it) |
| `--inj-q` · `--inj-d` · `--inj-o` · `--inj-ir` | `#FCD34D` · `#FB923C` · `#F87171` · `#F87171` | Injury badge fill; badge text `--bg-deep` |

Measured: luminance rises steadily 1→5 (0.24 / 0.31 / 0.41 / 0.57 / 0.78), so the ramp reads in
grayscale. Contrast vs the `#12151d` deep card 4.97 / 6.21 / 7.86 / 10.71 / 14.22; vs `--matchup-track`
3.39 / 4.24 / 5.36 / 7.31 / 9.71. Guarded by `lib/__tests__/matchupContrast.test.ts` (each step ≥3:1 vs
the deep card and the track, label text ≥4.5:1, luminance strictly rising).

**Spacing:** stay on a 2/4/6/8/10/12 rhythm. Don't mix Tailwind half-steps (`py-1.5`) with
raw inline `marginLeft: 6` in the same component.

---

## 2. Current drift (2026-10-01 audit — representative sample of 8 components)

Ranked by how pervasive. Fix order mirrors this.

1. **Token values hardcoded as literals** (most pervasive — 6/8 files). Examples:
   - `CompactComparisonRow.tsx`: bar gradients `#16a34a→#22c55e` (= `--green`) and
     `#ff6b35→#ea580c` (= `--fire`) written as literals.
   - `BottomNav.tsx` + `DivisionTable.tsx`: `rgba(245,200,66,…)` (= `--gold-bright`) as the
     active tint; `LeaderCard.tsx`: `rgba(212,168,67,…)` (= `--gold`). **Two different golds**
     doing the same job across files.
2. **Raw Tailwind palette as surfaces/text/borders.** Worst offender: **`TeamDropdown.tsx`** —
   styled entirely in `bg-slate-900/95`, `border-slate-700/50`, `text-slate-300/500`,
   `bg-green-500/20`, `border-l-orange-400`, with **zero tokens**. (`green-500` IS `--green`;
   `orange-500` ≈ `--fire`.) Also `text-white` for stat values in `CompactComparisonRow.tsx`;
   `divide-white/5` / `bg-white/5` for dividers/tracks instead of `--border`.
3. **Off-ladder surfaces + ad-hoc shadows.** `TeamDropdown.tsx` `bg-slate-900/95` (#0f172a —
   not on the ladder) with `shadow-2xl shadow-black/50` instead of `--shadow-pop`.
4. **Radius inconsistency.** Cards disagree: `CompactPanel.tsx`, `DivisionTable.tsx`,
   `LeaderCard.tsx` use `rounded-xl` (12px); only `MatchupCard.tsx` uses `var(--radius-lg)`
   (14px). `TeamDropdown.tsx` uses `rounded-lg` (8px — off scale entirely).
5. **Accent inconsistency.** Two golds (above); team accents as palette classes in
   `TeamDropdown.tsx`; stale doc-comments in `CompactPanel`/`CompactComparisonRow` claim
   "purple accents" that don't exist in the code.
6. **Spacing micro-drift.** `LeaderCard.tsx` mixes `py-1.5`/`pl-1.5` with inline
   `marginRight: 2` / `marginLeft: 6`.

**Already clean — copy these:** `MatchupCard.tsx` (exemplary — tokens for every
color/radius/shadow), `BottomNav.tsx` (one stray gold literal), `DivisionTable.tsx` (one stray
gold literal), `CardGrid.tsx` (pure layout, no color).

**Aside:** `@react-spring/web` is a dependency but no sampled component imports it (all use
`framer-motion`). Verify repo-wide; if truly unused, drop it — one animation library.

---

## 3. The highest-leverage fix: put the tokens IN Tailwind

Right now `tailwind.config.js` only maps `background`/`foreground`. Map the whole token set,
and the correct classes become the *easy* ones (`bg-card`, `text-subtext`, `border-border`,
`rounded-lg` = 14). Drift stops being convenient.

```js
// tailwind.config.js → theme.extend
colors: {
  bg: 'var(--bg)',
  surface: 'var(--surface)',
  card: 'var(--card)',
  border: 'var(--border)',
  gold: 'var(--gold)',
  'gold-bright': 'var(--gold-bright)',
  green: 'var(--green)',
  fire: 'var(--fire)',
  red: 'var(--red)',
  blue: 'var(--blue)',
  text: 'var(--text)',
  subtext: 'var(--subtext)',
  muted: 'var(--muted)',
},
borderRadius: {
  sm: 'var(--radius-sm)',  // 6
  md: 'var(--radius-md)',  // 10
  lg: 'var(--radius-lg)',  // 14  ← note: Tailwind's default lg is 8; this re-maps it on purpose
  xl: 'var(--radius-xl)',  // 20  ← and xl was 12; now 20
},
boxShadow: {
  card: 'var(--shadow-card)',
  pop:  'var(--shadow-pop)',
},
```

Micro-learning / the catch: re-mapping `borderRadius.lg`/`xl` changes what existing
`rounded-lg`/`rounded-xl` classes render. That's intentional (it drags everything onto the
scale) but it IS a visual shift — do it as one commit and eyeball the screens. After this,
`rounded-xl` cards become 20px; you likely want `rounded-lg` (14) for cards instead.

---

## 4. Component recipes (the canonical patterns)

- **Card** (a thing on a surface): `bg-card border border-border rounded-lg shadow-card`.
  One border max. If it holds sub-cards, the parent drops to `bg-surface` (or transparent) so
  the children are the only `--card`s.
- **Panel group in a frame** (the quadrant lesson): the frame is `bg-transparent` or
  `bg-surface` with **no border**; the panels inside are the `--card`s; separate them with a
  `gap`, not borders. Controls that "attach" to a frame need a visible frame edge — if the
  frame is transparent, a close affordance becomes a floating corner button, not a tab.
- **Pill / badge:** `rounded-md`, `--gold`/`--gold-bright` tint for active, `--muted` for rest.
- **Button:** `rounded-md`; primary = gold, ghost = `--muted` text on transparent.
- **Dropdown / popover / dialog / tabs / tooltip:** don't hand-roll (click-outside, focus,
  escape, aria). Use Radix primitives (§6) themed with tokens.

---

## 5. Migration order (when you say go — surgical, screen by screen)

1. **Wire tokens into Tailwind (§3)** — the foundation; everything else gets easier after.
2. **`TeamDropdown.tsx`** — biggest offender; rebuild on Radix + tokens (kills the most drift
   in one file).
3. **Literals → `var(--…)`**: `CompactComparisonRow` bar gradients → `--green`/`--fire`;
   the gold tints in `BottomNav`/`DivisionTable`/`LeaderCard` → one gold token.
4. **Radius pass**: cards → `rounded-lg` (14) everywhere; retire `rounded-xl` on cards.
5. **`text-white` → `text-text`**, `divide-white/5` → `divide-border`.
6. **Reconcile `styleguide.md`** (§7) or delete it in favor of this doc.

---

## 6. Tooling & libraries (recommended, stack-aware)

You already run Tailwind v3 + Radix (`react-dropdown-menu`, `react-select`) + framer-motion +
lucide. Build ON that, don't replace it.

- **`class-variance-authority` (CVA) + `tailwind-merge` + `clsx`** — the core trio for a
  Tailwind design system. CVA = a recipe card: define a `<Surface>` / `<Button>` once with
  its `variant`/`size`/`elevation` options, and every instance is guaranteed consistent and
  typed. `tailwind-merge` stops conflicting classes from fighting; `clsx` composes them.
  *This is the thing that makes "codify" real in code.* (Alt: `tailwind-variants` — same idea,
  nicer slot API; pick one.)
- **shadcn/ui** — not a dependency; a library of accessible components you **copy into the
  repo** (built on Radix + Tailwind + CVA) and own. Perfect for a vibe coder: you get a
  correct `Dialog`/`DropdownMenu`/`Tabs`/`Tooltip`/`Button`, then re-skin with your tokens.
  Use it as the component layer — especially to replace the hand-rolled `TeamDropdown` /
  `RankingDropdown`.
- **Radix primitives** — standardize ALL interactive bits on Radix (add `@radix-ui/react-dialog`,
  `-popover`, `-tabs`, `-tooltip` as needed). You get keyboard nav, focus trapping, and ARIA
  for free — the stuff hand-rolled dropdowns get wrong.
- **Enforcement (cheap, token-thrifty):** a CI grep that fails on raw palette classes / hex in
  `components/` + `app/` (e.g. ripgrep for `(bg|text|border)-(slate|gray|zinc|green|orange|purple)-` and `#[0-9a-fA-F]{6}`). Or `eslint-plugin-tailwindcss` for class hygiene. Keeps drift
  from creeping back after you clean it.

**Skip for now (overkill for a solo hobby project):** Style Dictionary (token build pipeline —
your `globals.css` + Tailwind map is enough), Storybook (heavy to maintain solo). If you want
a visual reference, add a single `/design` route in the app that renders swatches + every
component state — zero new deps, and it doubles as a QA page.

---

## 7. Fix the system's own bugs first (`styleguide.md` drift)

`styleguide.md` is the ancestor of this drift and must be reconciled or retired:
- It defines `--gold: #f5c842` — but `globals.css` says `--gold` is `#d4a843` and `#f5c842` is
  `--gold-bright`. Components copied the wrong gold. **Decide which gold is "primary" and make
  one authoritative.**
- It specs card `border-radius: 12px` — the token scale has no 12; cards should be 14
  (`--radius-lg`).

Recommendation: let **this file** be the source of truth, update `globals.css` usage to match,
and replace `styleguide.md` with a one-line pointer here (or stage it to `_to-delete/`).

---

## 8. Neon Frame — the Compare look (Round 5 "R", 2026-10-02)

The approved redesign direction. Live on **Compare only** for now; written as a template so
it can be promoted app-wide later (swap `--bg` → `--bg-deep`, `--card` → deep card gradient).
Mockups: the "Pare Compare Redesign" canvas (rounds 1–5; R = the pick, nav = Round 4 K).

**Surface ladder (tokens — change the look in `globals.css`, never in components):**
`--nav-bg` (darkest, so the nav separates) < `--bg-deep` page (#0a0d14 deep navy-slate) <
`--card-deep-*` cards (one step lighter, so they read as objects). Chosen as option "C" in the
Background ladder study (2026-10-03) over near-black #030409: easier on the eyes, no OLED
black-smear when scrolling, nav no longer melts into the page; glows lose only a little punch.
Team-color contrast is computed against this background (`COMPARE_BG` in `lib/teamColors.ts`).

**Surfaces:** page `--bg-deep`. Cards = 2px frame whose border fades
team A color → `--frame-mid` → team B color, with each team's glow (34px, 34%) spilling off its side;
inside, a `--card-deep-a → --card-deep-mid → --card-deep-b` gradient. Row dividers `--hairline`.

**Team colors (not tokens — brand data):** `lib/teamColors.ts`. Rules: (1) lift dark colors to
≥3:1 on `--bg-deep`; (2) clash → right side swaps to its alt, then left, then both;
(3) fallback to `--green` / `--fire`. Every 32×32 matchup is unit-tested to stay distinct.

**Team identity = wordmarks** (hero stays on names even when logos are on — §9 rule 4): city + record small caps, nickname in
Inter 900 outlined (`-webkit-text-stroke`) in the team's line color with a soft glow.
Component: `components/compare/MatchupHero.tsx`.

**The split-capsule bar** (`components/ui/SplitCapsuleBar.tsx`): two see-through neon tubes
meeting at the exact `useBarCalculation` ratio, a short flush white divider, leader glows
brighter. Numbers are all white (`--text`) — the trailing team is never greyed out.

**Rank tiers** (`lib/rankTier.ts`, one definition):

| Rank | Bar | Badge |
|---|---|---|
| #1 | gold ring + gold sparks + fast team-color breathe — **loops** (see below) | filled gold |
| #2–5 | soft team-color breathe only (gold is #1's alone) | gold tint |
| #6–27 | plain | slate |
| #28–31 | plain | red outline (static) |
| #32 | plain | solid red "ember" glow (`effects` prop) |

**Motion budget:** widths spring via framer-motion; glows are opacity-only CSS keyframes
(`pare-*` in globals.css); blur layers only on top-5 sides; everything stops under
`prefers-reduced-motion`. Effects are opt-in on `RankBadge` so Standings stay static.
**Play on change, then settle** (perf Pass 2, 2026-10-03): every tier effect runs a short, finite
burst when it mounts — first load, team swap, PG/TOT (`SplitCapsuleBar` `effectKey`, `RankBadge`
keyed by team) — then holds a still state. The aura stays invisible while the bar slides (0.5s
delay) so its blur isn't redrawn every spring frame.
**Exception — #1 bar + Power Surge loop (Kobe's call, 2026-10-23):** the #1 aura keeps breathing
and its sparks keep rising after the intro; they carry `.pare-fx-loop`, which pauses them while the
card is off screen (`data-fx-off`, CompactPanel's observer) and while the user swipes/scrolls
(`<html data-fx="paused">`, `lib/ambientFx.ts`). Every other tier effect still settles. New
looping effects must use the same gate — never an ungated `infinite`.
**GPU layers (perf Pass 4, from the iPhone Web Inspector recording):** every animated effect
class carries `will-change` (aura/ember → opacity, sparks → transform + opacity) so a fading glow
redraws only itself — un-layered, Safari repainted the whole card area ~7×/s for the whole effect
window. The #32 ember pulses an `::after` layer's opacity (box-shadow never animates). The
bar meeting-point divider is static (opacity 0.9).
Comparison tab pills: every pill is washed in its two teams' colors — 22% active, 14% inactive.

**Nav (Round 4 K; glass since 2026-12-15):** glass capsule — `--nav-pill-bg` (`rgba(3,4,8,0.75)`, so the
page shows through) + `--nav-pill-blur` (`blur(12px)`, + `-webkit-`), like Safari's glass buttons. Pill
only: header capsules keep the 94% `--nav-bg`. (Perf Pass 4 had dropped the blur when the tint was 94% and
the blur invisible; at 75% it shows — watch scroll smoothness on iPhone.) The active tab is a sliding gold neon outline
(`--gold-bright` border + glow). Sizing: `--nav-pill-h` / `--nav-bottom` / `--nav-reserve` — since My Team P4 (2026-10-07) the
nav is **N3** (5 stacked tabs, 58px pill; recipe in §9.4 "Nav"). **Position (2026-11-26):** like the iOS 26
native floating tab bar, the pill sits 21pt from the screen edge, inside the home-indicator zone —
`--nav-bottom: max(12px, min(21px, env(safe-area-inset-bottom)))` (was safe area + 12 = 46pt on iPhone 14 Pro).
Anything that must clear the nav uses `calc(var(--nav-reserve) + Npx)` — never add `env(safe-area-inset-bottom)`
on top (it's already inside). Bottom sheets that cover the nav keep their own safe-area padding. The nav is one instance of the
shared **glass toggle** recipe (§9 rule 7) — `ActivePill`.

**Density rule:** on an iPhone 14 Pro in app mode (393×759 usable) Offense **and** Defense
(5 + 5 default metrics) fit without scrolling. Re-check with any change to row/hero height.

**Menus & pickers (`components/ui/neonMenu.ts`):** team picker and rank list share one look —
deep gradient card, `--frame-mid` edge, `--hairline` rows, gold-bright small-caps header,
dimmed deep backdrop (plain dim, **no backdrop-filter blur** — a full-screen blur over animating
cards re-blurs every frame on iPhone). Rows are **40px** (`MENU_ROW_H`), fading up with a
CSS stagger (`.pare-row-in`). Height follows the screen: Floating UI
`size()` with `MENU_VIEWPORT_PADDING` (bottom keeps clear of the nav) — ~12–16 rows on a
14 Pro, ~24–26 on an iPad. Current row = 2px gold-bright edge + 8% gold tint.

**TeamMark (`components/ui/TeamMark.tsx`):** 2–3 letter abbreviation in the wordmark voice
(Inter 900, team-color outline + glow, fixed width so lists align). Replaces logo artwork in
lists/pickers. Unknown teams (League Average) → muted. Color = `getTeamPalette()` (lifted, no
clash logic — single team).

**Empty / add states:** dashed gold-bright outline + `AddMark` (gold neon "+" ring) for the
blank-comparison slots (no text — the "+" says it) and the tablet "Add comparison" cell; a filled
slot wears the team-color frame + TeamMark + nickname wordmark. "VS" = small gold italic 900.
Below the slots, `WeekMatchupPills`: this week's games as pills (`AWAY vs HOME` in plain
white 13px/700 text, two-team-color wash like the tab pills; second line = kickoff "Sun 1:00 PM",
live clock in red, or "Final"; 44px tall) — one tap fills both teams.

**Type roles (one family — Inter — styled by role):** *Display* (team wordmarks) = outlined 900,
**20px and up only** — outlines thinner than the letter counters are hard to read at small sizes.
*Controls* (nav, pills, buttons, list names) = solid 600–700, ~12–14px. *Labels* ("POINTS",
"OFFENSE", "WEEK 5") = small uppercase, tracked, subtext/gold. *Numbers* = solid 800, tabular.

**Power Surge (`components/ui/StormCrackle.tsx`, rules in `lib/powerSurge.ts`):** a team ranked
**top 5 in ≥ 3 of a card's metrics** gets a storm-crackle effect on its half of that card
(Offense and Defense judged separately; ranks = the row badges, same per-game/total data).
Chosen option "B·9": faint plasma web always on + edge arcs flaring at random (0.5–1.1 s on,
1.5–3.5 s off), Subtle intensity, team color, CSS mask fading to the middle. One canvas per
powered half; **loops while seen** (Kobe, 2026-10-23 — replaced Pass 2's 4 s play-then-stop).
Cost control: one shared rAF for all storms, joined only while the canvas is on screen; 30 fps
for the first 4 s, then 20 fps; skips frames on a hidden tab or mid-swipe/scroll
(`lib/ambientFx.ts`); glow faked with wide faint strokes (no `shadowBlur`), node glows from one
pre-rendered sprite. Reduced motion → still glow.

> **Compare metric picker (2026-10-23, Wave B3):** STATS button in the 28px panel header (10/800 .14em `--subtext`,
> sliders icon, `pare-hit44`) → `BottomSheet` "Offense stats" / "Defense stats (allowed)": category labels 10/800
> uppercase `--muted`, rows in a `--nav-bg` box with hairlines, 44px, 20px checkbox (gold-bright ring + 18% fill when on),
> name 13/700 + description 10.5/600 subtext; no max (limit of 8 removed same day) — a "Select all" checkbox row (13/800) sits above
> the first category; unticking it resets to the defaults; at least 1 always stays picked. `components/compare/MetricPickerSheet.tsx`.

## 9. Global rules — Neon Frame app-wide (written 2026-10-03, Compare finished)

Compare is the reference screen. Every other tab (Home, Standings, Leaders, and anything new)
follows these rules. Where a pattern isn't decided yet it says **TBD (mockup first)** — those get
designed with side-by-side mockups before code, then written here.

**1. Surfaces (one ladder, tokens only).** Nav `--nav-bg` (darkest) < page `--bg-deep` < cards
`--card-deep-*` gradient < raised/pressed states. Components never hardcode a surface color.
Migration: a tab switches its page from `--bg` → `--bg-deep` and its cards from `--card` →
the deep card recipe (§8). The old `--bg` (#0a0e1a) is already within a hair of `--bg-deep`, so
the page change is low-risk; the visible change is the cards. When every tab is migrated, the
old `--bg / --surface / --card` values get pointed at the deep tokens and retired.

**2. Type roles (one family: Inter).**
- *Display* — team wordmarks / big names: outlined 900, **20px and up only**.
- *Controls* — nav, buttons, pills, list names: solid 600–700, ~12–14px, white (gold when active).
- *Labels* — section/stat labels: ~9–11px, uppercase, tracked .14–.26em, `--subtext` (gold for a
  section header that acts as a title).
- *Numbers* — solid 800, `tabular-nums`, white. Never grey-out a "losing" stat (Compare). Exception:
  a **final game score** — the loser dims to `--muted` (§9.1), like every scoreboard.

**3. Accent.** `--gold-bright` = interactive/UI accent only (active nav, active toggle, "+", ×,
headers like "WEEK 5", current-row marker). Team colors = identity only (never for UI state).
Red = live / bad rank. Don't introduce new accent colors.
**Amendment (My Team P4, 2026-10-07):** team colors stay identity-only. Three NEW scoped color
families are allowed, **only inside My Team** (§9.4): (a) `--matchup-*` for matchup quality (meter,
week cells, start/sit); (b) `--pos-*` for the position circle; (c) `--inj-*` for the injury badge.
Each is **always paired with text** (tier word + rank, position letters, injury letter) — never color
alone. `--matchup-1` (Avoid) sits near RankBadge red and `--red` (live): they're kept apart by shape
(5-bar meter vs badge vs 6px live dot + clock text).
**Amendment (Leans, 2026-10-14):** the same scoped families are also allowed **inside the Leans tab** (§9.5):
`--matchup-*` on the matchup meter / tier bars / week cells, `--pos-*` on the position circle, `--inj-*` on the
injury badge — **always with the tier word + rank ("Great #30") or the position / injury letters**, never color
alone. Team colors stay identity-only (Leans' last-4 bars are neutral `--subtext`). No new colors: the lean
pill is `--gold` (emphasis — it is *not* tappable) and `--gold-bright` stays for things you tap; a hit dot is
`--green` (its "win" meaning), a miss a hollow `--muted` ring.
**Amendment (Leans direction colors, 2026-11-24 — Kobe's call; replaces the 2026-10-23 "Leans arrows" one):**
over / under is a **direction pair**, `--lean-over` `#34d399` (green) and `--lean-under` `#fb7185` (red), with
`-bg` (14% fill) and `-edge` (50% border) tints. Used **only inside the Leans tab** for direction: the prop line
arrow (`PropLine`, filled ▲ / ▼), the Props-board line blocks and filter buttons, the carousel cards, and the board's
compact hit dots. Rules: (1) **never color alone** — always an arrow + the word OVER / UNDER (or the arrow image
labelled "over" / "under" beside the number, so a screen reader hears "over 85.5"); (2) **gold still means
"4 of last 4"** (tier label, the "4/4" text, ranks #1–3) and the lean pill stays `--gold`; (3) this is a scoped
exception to "red = live / bad rank" — elsewhere red keeps that meaning; (4) the full-size prop-card hit dots keep
`--green` = hit (their "win" meaning). Measured contrast on the 14% tint over `--card-deep-mid`: green **7.58:1**,
red **5.76:1** (≥ 4.5:1). Game totals keep "O/U 44.5" (that's a number, not a side).

**4. Team identity — logos OR names, behind one switch** (`config/teamIdentity.ts`, 2026-10-06).
Every team mark renders through `components/ui/TeamIdentity.tsx`: `default` = `'logo'` | `'name'`
plus per-surface `overrides` (`home`, `compareMenus`, `comparePills`, `compareHero`, `standings`,
`leaders`, `teamMenu`, `favorites`, `myTeam`). To switch, change `default` only, never a component;
nothing else may draw a team logo (`lib/__tests__/teamIdentityGuard.test.ts` fails if it does). Logo mode = logo only (no abbreviation) — except Standings: logo + its team-color abbreviation (`withName`, wider TEAM column floor 92px only in logo mode) — local SVG in a fixed box sized to the old
slot, `alt` = full team name (empty when the row already announces it); near-black / navy logos
(`DARK_LOGOS`) get the `--logo-halo` light edge. **Name mode = the pre-logo markup, untouched**
(TeamIdentity returns its children): big context → nickname wordmark (§8 Hero, which stays on
names via `compareHero: 'name'`); small context → plain abbreviation (white text) or `TeamMark` at
sizes where its outline is readable; team color carried by a wash, frame, or the mark — not by
tinting body text. **Licensing: NFL logos are trademarks — `default` MUST be `'name'` before any
ads / Pro tier.** Logos on today = accepted risk while the app is pre-monetization (Kobe,
2026-10-06). Not on the switch (always text): blank-compare slots,
Compare tab chips, the "Compare KC vs…" button text, Leans screens.

**5. Where team color + glow is allowed.** Single-matchup cards (Compare cards, a game card that
pairs two teams): team-color frame + side glows. **Busy lists/tables (32 teams): color on the
team mark only, rows stay neutral** — no frames or glows per row.

**6. Card types.**
- *Matchup card* (two teams): Neon Frame recipe (§8). Home game cards = **"Frame Row"** (§9.1 below).
- *List / table card* (Standings divisions, Leaders lists): deep card surface, `--hairline`
  row dividers, no team frames. Standings row = **§9.2**, Leaders row = **§9.3**.
- *Menus / dropdowns*: `components/ui/neonMenu.ts` (40px rows, screen-height).
- *Bottom sheets*: always `components/ui/BottomSheet.tsx` (backdrop + spring slide-up, `--radius-xl`
  top corners). Close = backdrop tap, a button, or **swipe down** (past 25% of the height or a
  quick flick). `grab="sheet"` for short sheets; `grab="header"` when the body scrolls, so only
  the grabber + header drag and the list keeps native scroll.

**7. Page chrome.** Bottom nav as in §8. Page header = **"H1 · Inline"** (Home, 2026-10-03): 52px
bar on `--bg-deep` with a `--hairline` bottom edge; "Pare" (20px/900) + gold-bright "NFL" label on
the left; controls on the right in a glass capsule (`--nav-bg` + `--glass-edge`, fully round,
36px buttons) with the active value in gold-bright. Its dropdown uses `neonMenu.ts` (gold header,
40px hairline rows, current row = gold edge).
**Glass toggle (one recipe — bottom nav + every header capsule: Standings view, Fantasy TOT/PPG,
Leaders jump nav; 2026-10-06):** capsule `--nav-bg` + `--glass-edge`, fully round (headers: 36px,
items 30px drawn + `.pare-hit44` 44px tap; nav: `--nav-pill-h`). Active item = **sliding gold pill**
`components/ui/ActivePill.tsx` + `.pare-pill` (1.5px `--gold-bright` border, 8% gold fill, static 0 0 12px 35% glow;
one pill per control, always mounted as the control's first child, moved onto the `data-pill-on` item with a
.34s CSS transition on transform + size, placed inside the control — never page coordinates, so a switch that
moves the window can't throw it up or down; first paint + resize jump without the slide; reduced motion → instant) + label
gold-bright 700. Inactive = `--glass-off` 500 (4.70:1 on `--nav-bg`; `--muted` was 4.2 — fails AA at
11–12px), no glow. The nav pill swaps in its own `--nav-pill-off` (`#8a91a0`): over the thinner 75% tint
`--glass-off` drops to ~3.3:1 on a bright row (a blurred row 75% gold-bright); `--nav-pill-off` stays ≥ 4.5:1 there. Label color fades `.2s`. Styles live in `components/ui/glassControl.tsx`
(`glassColor`, `glassCapsule`, `GlassLabel` — reserves the bold width so 500↔700 never shifts
neighbours). Font size stays per control (nav 11px stacked under an 18px icon — §9.4 Nav; headers 11.5px, jump 11px + .06em). Each
control has its own pill, so a pill never flies between controls. Not on this recipe: Home week stepper
(no on/off state), Compare tab chips (team-color wash, closable), FirstLaunch AFC/NFC.
Section headers = **"D1 · Gold rule"**: gold-bright
10px/800 uppercase label tracked .2em, then a `--hairline` rule; a "WEEK n" divider is the same in
white 13px/900.

**8. Motion & effects.** Effects carry meaning (rank tier, Power Surge) — no decoration-only
animation. Opacity/transform only, ~30 fps canvases paused off-screen, everything has a
`prefers-reduced-motion` still state. Effects are opt-in props so dense screens stay calm.
**Effects play on change, then settle** — a short finite burst, then a still state; never an
infinite loop on a resting screen (small status signals like the live-game dot are the exception,
and so are the Compare #1 bar + Power Surge — Kobe's call 2026-10-23 — which pause off screen and
mid-gesture via `.pare-fx-loop` / `lib/ambientFx.ts`).
No full-screen `backdrop-filter` blur over content that animates (use a plain dim), and no blur
behind a surface that's nearly opaque anyway. Animated elements get `will-change` for the property
they animate; never animate `box-shadow`, `filter` or size on a glow — fade an extra layer instead.

**9. Layout & touch.** Mobile-first at 393px; iPad is an enhanced layout. Touch targets ≥ 44px
tall where possible. Scrolling + navigation: §10 (the document scrolls, Compare included).
**Sideways-scrolling rows fade at the edge that has more** (My Team position pills, Home week
strip; recipe = `components/myteam/FilterRow.tsx`): hidden scrollbar, 28px alpha mask (`black` →
`transparent`, no color) on the edge with more items past it — right at the start, left at the
end, both mid-way, **none when everything fits** — re-measured on scroll + resize. A tapped item
`scrollIntoView`s fully into view. No hard clip, no arrow buttons.

**10. Process.** New tab = (1) mockup rounds side by side, (2) Kobe picks, (3) write the picked
recipe into this section, (4) build with tokens, (5) gate + phone/iPad screenshots. Anything that
goes against these rules or standard practice gets flagged before building (CLAUDE.md).

### 9.1 Home game card — "Frame Row" (Home Round 2 pick, 2026-10-03)

Picked on the "Pare Home Redesign" mockup board: **A · Frame Row + H1 header + D1 day labels**, with
dials **G1 subtle glow · C2 standard color · N3 solid name · 24px**. Component:
`components/schedule/MatchupCard.tsx` (`MatchupCardSkeleton.tsx` matches its footprint).

| Part | Recipe |
|---|---|
| Frame | 1.5px, `line` color team A → `--frame-mid` → team B, radius `--radius-lg`; colors from `getMatchupPalettes()` (same lift + clash swap as Compare) |
| Glow (G1) | subtle side glow only: 14px blur at 25% per team. Compare's 34px / 34% is for one card — on a 16-card list it bleeds through the gaps |
| Surface | deep card gradient `--card-deep-a → mid → b`, 64px min row, 9×12px padding |
| Team | abbreviation **solid** in the team's `line` color, Inter 900, **24px** (every team ≥ 3:1 large-text contrast on `--card-deep-a`, unit-tested). Below: nickname 10px/600 `--subtext` + record `--muted` |
| Layout | grid `team 1fr · score 36px · center 64px · score 36px · team 1fr` — fixed, symmetric score slots |
| Center | pre: kickoff time 12px/700 white · network label · odds 9px `--muted` on two lines (spread / O/U) so it never overflows 64px · live: red pulsing dot (`.pare-live-dot`) + clock 11px/700 red · final: "FINAL" label + the same two-line odds |
| Scores | 20px/800, tabular, inboard of each team. Final: winner white, loser `--muted` (no arrow — too noisy) (same size/weight, ≈ 3.7:1 — still readable). Live and ties: both white (the lead can flip) |
| Open | gold-bright 1.5px ring + soft gold glow; the inline peek below is the Compare inline pane |
| Matchup notes | upcoming + live games only, inside the frame under the team row (`MatchupNotes.tsx`): 1px `--hairline` divider, 9×12px padding. Text 12px/600 `--text`, team nickname in its `line` color (700), rank bold (800). Combo / best-vs-best label 11px/800 uppercase `--gold-bright` on its own line. Closed = first note + "+N ▾" pill (22px, 11px/800 `--subtext`, `--text` 7% tint, ≥ 44×44 invisible hit area `.pare-hit44-pill`); open = all notes (max 3) + value line 11px/500 `--subtext`, away left / home right. With notes the team row is the button and the pill its own button (no nesting); ring shows when the peek or the notes are open. No notes → no row. Copy rules: facts only (`lib/__tests__/matchupNotesCopy.test.ts`) |
| Motion | tap scale 0.985; live-dot opacity pulse only; reduced motion → static dot |

Outlined abbreviations at 24px also passed the 20px rule (all 32 fit; widest, WAS, ≈ 59px in a
≥ 85px cell), but solid was picked for scan speed — it's what most sports apps use for team text.

### 9.2 Standings — "C · Compact + seeds", R2 Standards-fixed (picked 2026-10-04)

Picked on the "Pare Standings Redesign" board: Round 1 **C** (compact rows + playoff seeds) with
**A's ESPN columns**, **L2** gold leader tint, **T2**, header **Hc**; Round 2 **V5 Dense** + V6 quiet
points; Round 3 **R2 · Standards-fixed** (same look, every text-contrast check passing).
Components: `components/standings/` — `StandingsScreen` (header + view state), `StandingsRow`
(shared row recipe), `DivisionTable`, `ConferenceTable`, `PlayoffPicture`. Logic: `lib/standingsViews.ts`.

| Part | Recipe |
|---|---|
| Header | Sticky on `PageShell` (§10): ‹ `BackButton` (pushed screen of Home) + H1 Inline (52px) + glass toggle **Division / Conf / Playoffs** (`--nav-bg` + `--glass-edge` capsule, 36px; buttons 30px drawn, **44px hit area** via `.pare-hit44`; glass toggle recipe §9 rule 7 — sliding gold pill `'standings-view'`, 11.5px, `--glass-off` 500 → gold-bright 700) |
| Card | deep gradient, 1px `--hairline` border, radius `--radius-lg`; title 10px/800 uppercase .18em, white, conference prefix `--subtext` (no gold on card titles — gold stays on the D1 labels) |
| Columns | TEAM · W · L · (T) · PCT · PF · PA · STRK (ESPN / NFL.com set). Grid `minmax(64px,1.25fr) .5fr .5fr (.42fr) minmax(38px,1.1fr) .85fr .85fr .9fr`, 4px gap, 8px side padding — PCT's 38px floor keeps "1.000" whole at the 281px iPad card |
| Column headers | 24px row, 10px/700, .06em, `--subtext` |
| Row | **32px** (dense, read-only), hairline divider. Not tappable — if rows ever open a team page they must reach 44px (or a 44px hit area on the team cell) |
| Team | seed chip + abbreviation 13px/900 in `getListTeamColor(abbr)` — the `line` color lifted toward white only as far as needed for **4.5:1** on the card and on the leader tint (unit-tested, all 32) |
| Seed chip | 18px, radius 5, 10px/800. 1–4 division winner = filled `--seed-chip`, white; 5–7 wild card = 1px `--seed-edge` outline, `--subtext`; 8–16 = blank (Division) or plain `--subtext` number (Conf / hunt). Seeds = ESPN `playoffSeed` |
| Numbers | 12px/700 white, tabular. PF / PA = `--subtext` 600 (secondary). Losing streak = `--subtext`. **Never `--muted` for small text** (3.7:1 fails AA; it's for 20px+ or decoration) |
| Leader | Division view only: row 1 gets `--leader-tint` (gold-bright 8%) |
| T column | hidden until any team in the league has a tie (`leagueHasTies`), then shown on every card — never per card |
| Views | **Division** = CardGrid 270–340, maxCols 4 (one conference per row on iPad landscape). **Conf** = 16 teams by seed + dashed "Playoff line" after 7. **Playoffs** = "If the season ended today": seeds 1–7 (BYE / DIV / WC tags), Wild Card round 7@2 · 6@3 · 5@4 (44px rows), in the hunt 8–10. Conf / Playoffs = CardGrid 300–560, maxCols 2 |
| Motion | one sliding pill on the view toggle (transform spring on change, then still; reduced motion → instant). Nothing else (the old 32-row fade-in stagger was removed). View switch scrolls content to top |

Standards scorecard (R2): header hit area 44px ✓ · smallest text 10px (headers / chips — below Apple's
11pt, accepted for dense column labels) · lowest small-text contrast 6.06:1 ✓ · worst team abbr ≥ 4.5:1 ✓ ·
no clipping at 281px with or without T ✓.

> **Splits view (2026-10-23, Wave B4):** 4th glass toggle option "Splits"; per division a `ListCard` with the same 32px
> row recipe: TEAM (abbr only) · HOME · ROAD · DIV · CONF · GB (subtext) · DIFF (subtext when negative); `CardGrid`
> min 300 / max 420 / 4 cols. Clinch letter (10/800 subtext, e = muted) after the abbreviation in every view.

### 9.3 Leaders — R3 "edge-to-edge" + Rookies (final pick 2026-10-06)

History: "Pare Rookie Leaders" Round 3 option 1 "Standings match" (2026-10-04, built in `786cdf6`), then
the "Pare Leaders Redesign v2" canvas R3 pick (2026-10-06): 2 across on iPhone, rows pushed to the card
edges with short names, plain Fantasy header, 44px expand button, header jump capsule.
Components: `app/leaderboards/page.tsx` (header), `components/leaderboards/JumpNav.tsx`, `components/leaderboards/LeaderCard.tsx`,
`FantasyBoards.tsx`, `grid.ts`, `RefreshOnReturn.tsx`. Names: `lib/playerName.ts`. Data: `lib/leaders.ts`, `lib/fantasy.ts`.

| Part | Recipe |
|---|---|
| Header | `PageShell` sticky header (document scroll, §10) + `PageTitle` (`gutter="tight"`) — H1 Inline (52px, `--bg-deep`, hairline bottom): "Pare" + gold-bright "LEADERS" + glass **jump capsule** FAN · OFF · DEF · ST · R (Standings capsule: `--nav-bg` + `--glass-edge`, 36px; links 30px drawn, ≥30px wide, `.pare-hit44`, 11px .06em, glass toggle recipe §9 rule 7 (`--glass-off` 500 → gold-bright 700), full `aria-label` "Jump to Rookies"). Plain anchors → `#lb-fan/off/def/st/rookies`; the window scrolls and the target lands 8px below the sticky header (the sections' `scroll-margin-top: calc(var(--header-h) + 8px)`, `BELOW_HEADER`). **You-are-here:** the section just under the header wears the sliding gold pill (`ActivePill`), following you as you scroll — it slides only when the section changes, never per scroll frame; a tapped link stays lit until you scroll by hand, so a short section can't flip the pill twice (`components/leaderboards/JumpNav.tsx`, rAF-throttled passive window scroll; rule in `currentSection.ts`; at the bottom the last section wins). R shows only when the Rookies block renders and stays lit through all rookie sections |
| Page | `--bg-deep`, **12px side gutter** (`px-3`) on header + content |
| Page order | Fantasy → Offense → Defense → Special Teams → **ROOKIES** divider → Rookie Offense → Rookie Defense → Rookie Special Teams |
| Division strip | **Removed 2026-12-12** — standings live on Home (header Standings pill → `/standings`); component staged in `_to-delete/2026-12-12-leaders-division-strip/` |
| Section labels | D1 · Gold rule (`SectionLabel`). Fantasy = plain "FANTASY" label (not sticky, no position switcher — all 6 boards show) + TOT / PPG glass toggle on the right (30px drawn, 44px tap, glass toggle recipe — sliding gold pill `ActivePill`); the mode is kept for the session (`useViewState('leaders:fantasy')`, §10 rule 6) |
| Rookies divider | white 13px/900 .14em "ROOKIES" + `--subtext` "{season} CLASS" + hairline (Home "WEEK n" voice) |
| Card | §9.2 list card: deep gradient, 1px `--hairline`, `--radius-lg`. Title 11px/800 .14em uppercase white, padding 10/6/8/7. No logos, no headshots |
| Row | **32px**, hairline top. Grid `14px · 30px · 1fr · auto`, column-gap 4px, padding **0 6px 0 3px** (numbers close to both card edges). Rank 11px/700 `--subtext`, **right-aligned** tabular (#1: gold-bright 800). Team abbr 11px/900 `getListTeamColor(normalizeTeamAbbr(abbr))`, centered in its 30px slot. Name 12px/600 white, **short form** "J. Smith-Njigba" (`shortPlayerName`: keeps "C.J.", "DK"; full name in `title`), ellipsis if still long. Value 12px/800 white tabular. #1 row `--leader-tint` |
| Expand | top 5 → all (≤25). **A tap anywhere on the card toggles it** (`cursor-pointer`, `select-none`); the real **44px footer `<button>`** "All 25 ⌄" / "Show top 5 ⌃" (12px/700 `--subtext`) stays the accessible control (`aria-expanded`, keyboard) — the card div gets no role/tabIndex. An open card **keeps its width and only grows down** (iPhone + iPad; `align-items: start` keeps row-mates short). On collapse, if the card's top has scrolled under the sticky header it scrolls back to just below it (`block: 'nearest'` + `scroll-padding-top`); expand never scrolls. Open cards are kept for the session (`useViewState`), so a return lands at the same spot. No animation |
| Grid | `LEADER_GRID`: CardGrid min 170 · max 300 · maxCols 5 · gap 8 → 2 across iPhone 393, 4 iPad portrait, 5 landscape. CardGrid now enforces `maxCols` in the track minimum, uses `auto-fill` (short sections keep the same card width) and `align-items: start` (an open card doesn't stretch its row-mates) |
| Rookie data | Sleeper `years_exp === 0` matched to ESPN by id or normalized name + team (`lib/rookieMatch.ts`); each rookie board scans ESPN's top 300; empty rookie boards hide |
| Motion | two sliding pills (jump capsule, TOT/PPG) — transform spring on change, then still; reduced motion → instant. 0 running animations at rest |

Standards: touch targets — expand 44px, toggle + jump links 44px tap area ✓ · inactive toggle/jump labels `--glass-off` 4.70:1 ✓ · smallest text 10px only on the shared D1
section labels (Standings exception); rows/titles/links ≥ 11px ✓ · contrast: white 16.5:1, `--subtext` 7.1:1 (6.1 on the
leader tint), gold-bright 11.4:1, team abbr ≥ 4.5:1 ✓ · WCAG 2.5.8 24px ✓ · names truncate only past ~13 chars on iPhone.

### 9.4 My Team — Fantasy tab (P4 picks, signed off 2026-10-07)

Picked on the "Pare My Team" canvas (R9 final prototype). Plan: `docs/plans/my-team-fantasy.md`
(P4 picks). Route `/myteam`; components `components/myteam/*`; pure logic `lib/myteam/*`
(`viewModel.ts`, `rating.ts` `TIER_CUTOFFS`, `startSit.ts`).

**Principle:** My Team **assists** the user's fantasy app with information; it does not compete with
it. It adds what the league app doesn't show (matchup quality, the why, look-ahead, start/sit by
matchup) and never duplicates what the league app owns (big live team totals, lineup/roster
management, opponent scoreboards).

| Part | Recipe |
|---|---|
| Header | Sticky on `PageShell` (document scroll, §10) + `PageTitle` — H1 Inline: "Pare" + gold-bright **FANTASY** label + gold **league capsule** on the right (36px drawn / 44px hit, `--nav-bg` + `--glass-edge`, league name gold-bright, chevron) → bottom sheet **"Your leagues"** (`BottomSheet`): 64px rows — name 15/800 + format line (e.g. "Dynasty · PPR · Superflex · 10 teams"), gold check on the current one; footer "Sleeper · {username}" + "Change username" (restarts onboarding). iPad: sheet max 560px, centred. Switching: "Loading {league}…" pill + the list dims ~0.75s |
| Week bar | Above the sticky pills: "WEEK n" (white 13px/900, .08em) + date range "Oct 1 – Oct 5" (11px/600 `--subtext`). Nothing on the right (the window toggle moved to the sticky filter row, 2026-10-23) |
| Window control | `WindowControl`, **pinned right in the sticky filter row** so it stays in reach while scrolling: **Season \| Last 4** glass toggle (`ActivePill`) + **ⓘ** (44px) → a note card under it (260px, `--radius-md`, `--shadow-pop`), **one idea per line**: "**Season** = every game this defense has played." / "**Last 4** = its last 4 games played (byes skipped)." / "Ranks and colors switch with it." + "Showing: Season" |
| Filter row | **Sticky** just under the page header (`top: var(--header-h)`, hairline bottom). The position filter, open rows and pins are kept for the session (`useViewState('myteam:…')`, §10 rule 6); a different league starts fresh. Position pills with counts side by side ("QB 3"): 30px drawn / **44px hit**, padding 0 9, gap 5, 12px label + 11px count, gold-bright active ring. **No IR/Taxi pill** — that section is always open; K / DEF pills only when the league has them. When the pills are wider than the row they **scroll sideways inside their own row** (hidden scrollbar) and the row **fades at the edge with more pills past it** (alpha mask, 28px; right at the start, left at the end, both mid-way; **no fade when everything fits**). A tapped pill scrolls fully into view. **Pinned right: the window control** (Season \| Last 4 + ⓘ). "Expand all / Collapse all" was removed 2026-10-23 (Kobe), so rows open and close one at a time |
| Sections | **STARTERS · BENCH · IR / TAXI** — IR / TAXI is **always open** (never collapsed). Gold-rule labels 11px/800/.18em; one deep list card per section (`--radius-lg`), `--hairline` rows |
| Row | min-height **62**, padding 8×12, gap 10. **Position circle** 38px (11/900 `--pos-*` text on `--pos-*-bg`; a FLEX / SFLX starter shows "FLEX" / "SFLX" and the real position moves to line 2 as "RB · "); **injury badge on the bottom-RIGHT corner** (right −6, bottom −4, 20×17, `--inj-*` fill, `--bg-deep` text, 2px ring). **Name column**: name 14/700 (+ 18px IR / TAXI tag in the reserve section; iPad: gold pin icon when pinned) · line 2 11/600 `--subtext`: team abbr in team color · opponent ("vs LV" / "@ LV") · kickoff (game week: live dot + "Q3 8:12" / "Final" — P6) · **micro-bar under line 2**: 5 segments 18×4, gap 3, tier fill, bye = dashed `--matchup-bye`. [game week only, P6: 46px points column] · **Meter column, 60px, right-aligned**: 5 bars (7px wide, 4→20px in even steps, gap 2; tier n fills n in `--matchup-n`, the rest `--matchup-track`) **above** the label "Good #27" (11/800, tier color). Bye = transparent dashed bars + "Bye" |
| Expand | Tap a row → it **expands in place** (several can be open; no sheet, no long-press, no swipe); the row header takes a 5% gold tint and the detail sits in a hairline-bordered box (margin 0 12 14, padding 12, gap 12, `--radius-md`) on the build's **dark** surfaces. **Hero = one line**: the pts/g number (26/800 tabular, **tier-colored**) + "PPR pts/g LV allows to QBs · #27 of 32" (12/600 `--subtext`) — no window text (it's on the toggle). **Why-stats**: one bordered box (`--radius-md`, near-black `--nav-bg`), 36px rows, label "{stat} **/ game**" ("Pass yds / game", "INT made / game", "Sacks made / game"; **K red-zone rate: "Red-zone trips / drive"** — it's a per-drive rate), value 13/800, rank 11/700 `--subtext` min-width 28 as **"#28" / "T-14"** (never "28th"); **no footnote**. **Week cells**: "W6" (11/700 `--subtext`) **above** each 36px cell (`--radius-sm`); the cell shows opp ("@SEA" away, "BUF" home) over rank ("#11") — **no tier word**; **solid tier-colored cell (`--matchup-n` fill + border) with dark `--bg` text** (opp 11/800, rank 11/800 — dark text because white fails contrast on the bright tier colors; since 2026-10-23); bye = dashed outline + "BYE"; unrated = `--nav-bg` + hairline. Then (phone) **"Start / Sit"** — lucide `ArrowUpDown` swap icon + "Start / Sit" 14/800 left, hint right 11/700 `--subtext` **"vs 1 other QB" / "vs 2 other QBs"** (singular/plural), gold chevron — **above** "Open in Compare · KC vs LV" (48px, `--radius-md`). iPad: the action pair is **"Pin to side" / "Unpin" + "Compare"**; pinning collapses the row |
| Start / Sit | The button area of the **same card** slides (translateX, ~0.34s; none under reduced motion); the metrics above stay. Shows ‹ Back + "START / SIT · RBS", 44px chips of my other players at that position — the likely swap pre-picked (starter → first bench player at that position; bench / IR / taxi → first starter) — both players' week cells for **this week + the next 4** stacked under one week header (this week's label in `--gold-bright` — you're setting this week's lineup; since 2026-10-23), "This week, easier matchup: X", "W8–W12: X (n good weeks vs m)" (good weeks counted over those same 5 cells), "Matchup only (PPR pts/g allowed to RBs) — not a projection." The easier side gets a gold border. Logic: `lib/myteam/startSit.ts` (pure, tested) |
| iPad (QE) | List left; **PINNED** panel right (340px portrait / 440px landscape), sticky under the header + filter row (`--header-h` + 56px), its card list capped from `100dvh`: pin icon + "PINNED" + count + "Clear all"; empty = dashed gold card "Pin players to keep them here". Pins stack in order; a pinned card (gold edge, 35% → 60% when open) starts short (34px circle, name, line 2, 64px meter, ✕ 44px, next-5 cells with the week inside, chevron hint) and opens on a tap anywhere to show the hero ("· #27", 22px), why-stats (34px rows) and Open in Compare (44px) |
| Onboarding | **Inline** on the My Team screen: header + week bar + a **setup card** where the roster goes + 4 ghost rows ("Your starters, bench and IR / Taxi show up here."). Card: "Link your fantasy league" + one line of value · "Sleeper username" input (48px, 16px text, edge `--seed-edge`, `--radius-md`) · **Continue** (gold-ring glass button) · lock line "Read-only — Pare can't change your lineup. Your username is saved on this device and only used to load your leagues." States in the same card: not found / bad characters (inline red line + red field edge, `role=alert`) · loading (shimmer skeleton, no spinner) · pick a league (64px rows, format + "In season" chip; skipped when there's only one) · no leagues ("Check again" + "Use another username") · pre-draft ("{league} hasn't drafted yet" + Check again) · can't reach Sleeper ("Try again"). Keyboard: Continue stays visible (`visualViewport` handler). iPad: card max 560px |
| Game day (P6) | Layout reserved now: points column beside the meter (the meter is never hidden), small starters total in the STARTERS header (`aria-live="polite"`), bench points shown, Pare's `.pare-live-dot`. **No total card** |
| Nav (all pages) | Floating **glass** capsule (`--nav-pill-bg` 75% + `--nav-pill-blur` 12px; inactive labels `--nav-pill-off`), **pinned on its own** (never inside a full-width bar on the bottom edge: iOS 26 Safari then paints a solid strip under its toolbar; e2e guard in `e2e/navigation.spec.ts`), **5 tabs**, icon (18) stacked over an 11px label, items **66×48**, gap 2, padding 5 → `--nav-pill-h` **58**, 21pt above the screen edge (`--nav-bottom`), footprint `--nav-reserve` (pill + gap + 8); sliding gold ring (`ActivePill`). Tabs: Home · Compare · **Leans** (lucide `Scale`, since 2026-10-14 — §9.5) · Leaders · **Fantasy** (lucide `Shirt`). Tab taps + the lit tab follow §10 rules 2–3 (route → tab map `lib/navigation/tabs.ts`). Standings is a pushed screen of Home, opened from a labeled **Standings pill** (`ListOrdered` + text, 36px drawn, `--nav-bg` + `--glass-edge`) in the pinned Home title row (Home header is two rows: pinned title row + a week strip that hides on scroll down / returns on scroll up, `ScheduleScreen` + `WeekStrip`; Home is on `PageShell`, the strip hangs below the sticky header and each week's `scroll-margin-top` lands a jump just below it). Home cards fade up only in Home's first paint of the session, never on a return or a week loaded as you scroll (§9.8) |
| Radii · motion | Radii 6 / 10 / 14 / 20 only. 0 animations at rest; reduced motion = no slides / flashes, live dot steady |

Shipped: P5 `dc93658`, mockup fix pass `b84a91d` (source of truth `docs/design/my-team-p4/Final*.dc.html`,
after screenshots in `docs/design/my-team-p4/after/`) + follow-up (no IR/Taxi pill, pill-row fade, 3-line ⓘ note).
Color rule for the fix pass (Kobe): keep the build's darker surfaces and the tier-colored hero number; everything else
follows the mockup. Week cells were dark (tier-colored edge + text) until 2026-10-23, when Kobe switched them to solid
tier fills with dark text.

Data attributes kept for machine checks: `data-tier="great|good|avg|tough|avoid"` on every meter,
`data-bye="true"` on bye meters, `data-injury="Q|D|O|IR"` on injury badges, `data-state` on each
state root.

### 9.5 Leans — the Leans tab (Leans DECISIONS, built 2026-10-14)

> **Market card (2026-10-23, Wave B1):** under Game lines on the game screen — `LeansLabel` "Market" + a `LIST_CARD` holding one `WHY_BOX` of ≥44px rows (label 12/600 subtext, nowrap · value 13/800 white, right-aligned, may stack · sub 10.5/600 muted): Spread (home) open → current + "Moved N toward X", Total + "Up/Down N", Win chance (no-vig), Key numbers, Weather, Venue. Footnote says these are market facts, not a Pare lean. `components/leans/MarketCard.tsx`.

Picked on the "Matchups & Betting R1" boards: **A2** (own tab) + **G2** game screen + **B1** player vs defense
+ **B2** props. Spec: `docs/plans/2026-10-14-leans-tab/DECISIONS.md` + the boards in that folder; plan
`docs/plans/2026-10-14-leans-tab.md` (incl. the "Mockup differences" table). Components `components/leans/*`,
pure logic `lib/leans/*` (thresholds: `lib/leans/config.ts` only).

**Principle:** Leans reads the data next to a line; it never places, recommends or promises a bet. Words
allowed: "Data leans OVER / UNDER / <TEAM>", "lean", "No lean", "Not enough games yet", "edge", "matchup".
Never: lock, guarantee(d), sure thing, free money, can't lose, bet now — and no sportsbook names or logos
(`lib/__tests__/leansCopy.test.ts` fails the build on any). Every Leans screen ends with
`21+ · Info only, not betting advice · Gambling problem? 1-800-GAMBLER` (`LeansFooter`, 10/600 `--subtext`).

| Part | Recipe |
|---|---|
| Header (list) | **Leans reorg (2026-11-24):** 68px row — big **Games | Props** glass toggle (`ViewToggle size="lg"`: 52px capsule, two 44px buttons, 14px labels, sliding `ActivePill`; fills the row on phone, fixed 360px from 768px) · WeekControl right. ★ and gear are on Home only. "Pare Leans" stays as an sr-only h1. The view and the board filter live in the URL (`?view=props&side=over|under`, default Games / All — `lib/leans/url.ts`), so Back, refresh and shared links keep them. Pushed screens' ‹ Back goes back only past the visit's first Leans page, else to `/leans?view=props` (never out of Pare). Every Leans screen is on `PageShell` (via `LeansShell`): the document scrolls, this row is the sticky header (hairline on the list); Games ⇄ Props keeps each view's spot for the visit |
| Header (pushed screens) | 44px title row: ‹ back (44) · centred 13/800 "ATL @ LV" + `--subtext` " · Week 7" |
| List order | **Games:** "STRONGEST · 4 OF LAST 4" carousel → day groups (gold 11/700 .18em labels) of game cards (`CardGrid` 340–500px, 2-across from 768px) → footer. **Props:** filter + split bar → Strongest and Solid tiers (side by side from 768px) → record line (10.5/600 `--subtext`) → footer. Gutter 16px, 24px from 768px; list column up to 1040px (pushed screens stay 600px). Mockups: `docs/plans/2026-11-24-leans-reorg/` |
| Carousel card | 168px, scroll-snap, bleeds to the screen edge; radius 14, padding 12, 1px `--lean-*-edge` + `linear-gradient(160deg, --lean-*-bg, --card-deep-b 60%)`: ↑ OVER / ↓ UNDER tag + gold "4/4" · name 14/700 · line 22/800 + stat 12/600 · game 11px + compact dots. Tap → prop detail. Only props that hit in 4 of last 4, by kickoff; hidden when none |
| Props board | Filter: 3 × 44px buttons (radius 10, 13/800) "All N · ↑ Over N · ↓ Under N" — active = text + 1.5px border in its own color (gold-bright / `--lean-over` / `--lean-under`) on its tint; inactive `--subtext` on `--card-deep-mid` + `--matchup-track` edge; capped 520px. 6px split bar (over share green, rest red, `--hairline` track). Tiers: header (`h2`, 11/700 .18em label from `tierLabel` ↔ "N props") over a `--card-deep-mid` card, radius 14 — Strongest = gold 45% border + soft gold glow, Solid = `--matchup-track` border; empty tier hidden; both empty → quiet note. Rows 64px, grid `22px 1fr 92px`: rank 12/800 (#1–3 `--gold`, else `--subtext`) · position letter 11/800 `--pos-*` + name 14/700 (+ Q/D tag) over compact dots + "4/4" (gold when perfect) + "· NYJ @ LAC" · line block. Numbered 1…N across both tiers of the filtered view. Out / IR players never appear (`lib/leans/board.ts`) — except on a graded week when the player played that week (the tag is today's) |
| Line block | 92 × 52, radius 10, `--lean-*-bg` + 1px `--lean-*-edge`: ↑ OVER (11/800 .5px, `--lean-*`) · line 17/800 white · stat 10/600 `--subtext` (`PROP_STAT_TINY`). Anytime TD: "YES" / "NO" (no arrow) · "TD" · "anytime" (`lineDisplay`) |
| Results (past weeks, 2026-12-06) | Plan `docs/plans/2026-12-03-leans-results.md`, mockups (option A) on the "Leans results — mockups to pick" canvas. **Result block** (`components/leans/ResultBlock.tsx`) replaces the line block on a graded row, same 92 × 52 radius 10: mark 11/800 .5px (✓ HIT `--gold` · ✕ MISS / PUSH / DNP `--subtext`) · actual stat 17/800 (`--text`; `--subtext` on a miss / DNP; "2 TD"; "—" didn't play) · 10/600 `--subtext` line with the lean's arrow in its direction color ("↑ o85.5 rec yd", "YES · anytime"). Hit = 60% gold edge + 12% gold fill; miss = `--matchup-track` edge; push / DNP = dashed. A miss / DNP dims the name to `--subtext`. **Never green / red for hit / miss** — they're over / under in Leans; the icon + word carry it. Ranking never changes with results. Carousel corner: "✓ 112" / "✕ 41" / PUSH / DNP instead of "4/4". **Week record card** (`WeekRecordCard.tsx`): 2 boxes in one `--card-deep-mid` card, radius 14, `--matchup-track` edge, `--hairline` divider, capped 520px — 10/700 .18em gold label ("Week 12 · Game leans" / "Props"), 22/800 hits–misses ("3–1", "—" not graded), 11/600 `--subtext` sub ("spread · total · ML" / "1 push · 1 didn't play"). Top of both views once anything is graded, always Game leans left · Props right, drawn once above the Games | Props switch so a toggle never moves or rebuilds it. No %, no units. **Game card**: a 26px chip after the lean pill grades the line the pill shows — hit = solid `--gold` + `--bg-deep` text "✓ 51", miss = `--matchup-track` outline "✕ lost by 4", push dashed. **Prop screen**: `PropResultBar` above the card (44px mark, "FINAL · HIT" label, 26/800 stat + unit, right: ↑ OVER 85.5 + "cleared by 26.5"), then LABEL9 "Before kickoff · the lean"; no lean → "FINAL" + stat + "No lean on this line" (never a grade Pare didn't call). Game leans grade when each game is final; props ~30–40 min after it (Sleeper lines, `bundle.live`), re-graded on the final lines after the Tuesday flip, no provisional label; props box sub "after each game ends" while none is graded; live games ungraded |
| Game card | Home's **Frame Row** (§9.1) — `MatchupCard` itself (`mode="link"`: no accordion semantics), spread + O/U in its centre as on Home — inside one 1.5px frame with a **48px row**: lean pill · gold-bright 13/600 "N props ›" (the game's leaning props; hidden at 0) → Props tab. Card tap → game screen (the 3 checks live there). No lines row since 2026-11-24 |
| Lean pill | 26px, radius 10, 11.5/800, `--gold` text + 60% outline + 12% fill, arrow icon for OVER/UNDER; big = 32px / 13px. "No lean" / "Not enough games yet" = `--subtext` text + 35% `--subtext` outline, no fill |
| Game screen order | MatchupHero (lg, **names not tappable** — `interactive={false}`) → "Sun, Oct 25 · 3:05 PM · CBS" 11/600 → glass button "⇄ Compare these teams ▾" (36px, gold-bright 12/700; open = "Hide team stats ▴") → Offense + Defense in place (`ComparePane inline showHero={false}`) → Game lines → PROPS → footer |
| Game lines card | Neon Frame (§8): 2px team frame, radius 20, both 34px glows. Header 28px "GAME LINES" 11/800 .22em + "One line per game ⓘ". Rows Spread · Total · Moneyline: 9px label, 15/800 line, pill right, reason 11/600 `--subtext` (bold = white 800). Tap → opens in place (gold-bright 4% tint, ▴): last-4 cells (34px team column + 4 dark `--nav-bg` cells, radius 6, ✓ = on the lean side) + "Why — 3 of 3 signals agree" + the checks. One row open at a time |
| Signal list ("the 3 checks") | Always shown, always 3. Label 9px ("Why — 3 of 3 signals agree" / "Why no lean — signals split (1 of 3)"), then the near-black why box: 36px rows, ✓ `--green` / ✕ `--muted` (14px column), 12/600 `--subtext`, numbers white 800 |
| Prop card | Deep list card (§9.2), padding 12, gap 12: position circle (38, `--pos-*`, injury badge) + name 14/700 + "ATL · @ LV · Rush yds" · "LINE" + 17/800 "▲85.5" (green ▲ over / red ▼ under, `PropLine`) → big pill + "Over in **3 of last 4** · 4 of 6 this season" → hit dots → why-stats box. **No fantasy tier bars on any card** (Round 03, 2026-12-13). Every market Pare builds has a checks config since Round 04 (2026-12-14) and shows the **Round 04 look** instead (next rows): header (prop page: weather strip on top) → over / under split (no lean + Data only) → top row (lean pill / "No lean" / "Data only" chip) → game-log bars → **4 preview lines** (him · matchup · what changed · key; line 1 = "Blake averages **1.8** rec, last 4 · **1.4** season") with right-side row icons. Tap → prop detail |
| Prop checks (prop page + preview, Round 03 — RB receptions first; Round 04 every position) | Spec `docs/plans/leans/mockups/2026-12-13-rb-rec-r4-SPEC.html` (Round 03) + `docs/plans/leans/mockups/2026-12-13-prop-gallery-all-positions.html` (Round 04, round 2); one config per market in `lib/leans/propChecks/{rb,wr,te,qb}.ts`, shared types + helpers in `core.ts`, registry `index.ts` (no config = today's prop detail). **Check row** (`components/leans/CheckRows.tsx`): rows of a group share one `WHY_BOX` (`CheckStack`: radius 10, hairline, `--nav-bg`) with `--hairline` dividers and no gaps (dense, like the old why-stats list); page rows 44px (buttons), preview rows 36px; label 12/600 `--subtext` (numbers white 800) · value 13/800 · a **row icon** on the right (next row). No green outline and no "watch" word since Round 04. Never color alone (sr-only "Agrees with the lean." / the word). **Rank words**: counted from the nearer end — defenses (#1 = allows the least) top half "Nth-fewest", bottom half "Nth-most" (#31 of 32 → "2nd-most", #32 → "most"); team pass rate (#1 = most pass-heavy) "Nth-most" / "Nth-least"; never "#31" on these rows. **Page order** — left: prop card (header · pill + record · hit dots) → 11/800 .12em label "Why — 3 of 3 signals agree" + the v1 checks in a card (the fantasy tier tagged "failed Round 02": 11/700 `--gold`, 45% gold border, radius 6) → "RB receptions checks" + legend (11/600) + one-time hint (gold-bright 10% tint, ✕ 44px; localStorage `pare:leans-tap-hint:v1`) + one card with gold-bright 11/800 sub-headers HIM / MATCHUP / WHAT CHANGED → split callout card ("Checks split: 3 agree, 5 to watch" 13/800 + one 12/600 sentence; only with a lean and ≥ 1 watch). Right: "{OPP} vs all RBs" season vs last 6 bars + "{OPP} vs each receiver" bars (10px tracks, radius 6, `--matchup-track`; agrees / his group = `--green` / `--gold`, others `--muted`; value 13/800 + rank words) → week by week → folds (`ExpandRow`: Fantasy matchup tier "failed Round 02" · More stats · player vs defense · team compare · How Pare makes a lean) → footer. **Tap a row → `BottomSheet`** (title 14/800 gold-bright, 13/600 text, 44px "Got it"); no (i) buttons. **Wide:** `repeat(auto-fit, minmax(min(100%, 354px), 1fr))` → 2 columns from ~720px content width (iPad), 1 on phones; this screen's column widens to 840px (`LeansShell twoColumn`) |
| Prop checks · Round 04 shared look (2026-12-14) | Plan `docs/plans/leans/prompts/04-all-positions.md`, decisions `docs/plans/leans/PROP_PROPOSALS.md` (DECIDED blocks). **Display only** — the lean is still v1 (3 checks, all agree). Each row is a CLAIM (points a way) or a FACT (never). **Row icons** (plan `docs/plans/2026-12-14-prop-row-arrows.md`: 18px circle (mark 9/900) at the row's right end, after the value; 14% tint fill + 50% tint edge of its color; sr-only words on every one): lean props — green ✓ `--green` = agrees, grey ⚠ `--subtext` = watch (points against the lean); "Data only" and no-lean props — green ▲ `--green` / red ▼ `--red` = which way it points (TD: toward scoring / against; INT: toward an INT / against); facts = none. Legend above the checks uses the same colors. **Line text**: lean → arrow + line (as before); no lean / Data only → "O/U X"; TD / INT → "O/U 0.5". **Over / under split** (no lean + Data only, never with a lean): a `--nav-bg` box (radius 10, `--hairline` edge, padding 10) right under the header — 13/800 "▲ Over 71%" `--green` left · "Under 29% ▼" `--red` right (TD: "Toward scoring" / "Against") · 8px bar (green / red, 2px gap, `--matchup-track`) · 11/600 `--subtext` caption "5 of 7 data points point over · not tested" (tie: "Split evenly: …"; none: "No data points point either way · not tested", no bar). One vote per idea (rows on the same idea vote once), facts never count, never "leans". Green = over, red = under (Kobe's call, same as the line arrow); arrow shape + word always carry it too. **Weather strip** (`WeatherStrip.tsx`, pregame only — hidden once the game starts; once per game: top of the game screen above the lines card (`framed`: own `LIST_CARD`, padding 10×12) + top line of the prop page card; **not** on the game screen's prop previews, and the Market card has no weather row): 11/600 `--subtext`, numbers `--text` 800, stroke icons, `--hairline` underline — outdoor: line 1 pin + **stadium** + "Forecast" (right), line 2 "Gusts **14 mph** · **51°** · **49%** rain" (ESPN summary `gameInfo.weather`; ESPN gives gusts, no steady wind) or "Indoors · **Ford Field**" (Core venue `indoor`, plus `COVERED_VENUE_IDS` in `lib/leans/weather.ts` for fixed-roof stadiums ESPN calls outdoor — SoFi); a fact, no arrow, never moves a lean (no weather history to test). **"Data only" chip** (`LeanPill` big, the "No lean" style: `--subtext` text + outline, no fill) for: every anytime TD, QB INTs (never a lean), RB rush attempts, every QB passing prop; TD / INT top row = "Data only · Book X% · Scored in Y%" ("Threw an INT in Y%"), Book % hidden when the line is unpriced (the whole 2026 feed today). **Game-log bars** (`GameLogBars.tsx`, card + page; replace the hit dots on checks props): his last 6, one bar per game (46px max, ≤ 26px wide, radius 6 6 0 0), value 11.5/800 on top, "W13" 11/700 below, 1.5px dashed `--gold-bright` line at the prop line with its number; green = a hit on the lean's side, no lean → green = went over, else `--muted`; TD / INT = count bars vs 0.5; sr text per bar. **Market card** (`PropMarketCard.tsx`, page only, after the bars): "MARKET ⓘ" label-button + one `LIST_CARD`: BOOK SAYS (implied % of the shown side's pregame price; hidden unpriced) · HIS RATE (season, that side) · LINE MOVE (opened → now; frozen at kickoff; one-way TD = price move) · alt-line ladder (his rate at the line ± one step, line props only; the current line has a `--gold-bright` edge, radius 10) · TD: "2+ TDs: Book X%" when posted + priced. Gold explainer strip (gold-bright 10% tint, ✕ 44px) shown until closed — localStorage `pare:leans-market-tip:v1`, try/catch; "MARKET ⓘ" reopens it for the visit. **Charts** (`ChecksCharts.tsx`): matchup bars carry a white league-average tick on the track. **Week by week** (`ChecksWeeks.tsx`): his view W · Opp · <stat> (dot) + the config's columns; the defense's view W · Faced · allowed (+ extra allowed columns, e.g. "RB car · RB yds", "TE yds · TE YAC") · who that game (header may read the facts: "WR2 that game"). **393px rule:** every column `minmax(0, …fr)`; a his table with 7+ columns goes **dense** — 11px cells, 6px side padding, headers sentence case with no tracking (wrap at spaces), each extra column weighted by its longest text (0.8–1.6fr) — so no sideways scroll and no cell spills (e2e checks it on a live game). **Rank words** read "tied …" when defenses share the value ("tied fewest") |
| Hit dots | Markets without a checks config only (Round 04: every built market uses the game-log bars above). Grid of 6 (last 6 games): 12px dot (hit `--green` + 6px glow, miss 2px `--muted` ring) · value 11/800 · "W3" 10/700 `--subtext`. **Compact** (board rows, carousel): last 4 only, 7px, gap 3, hit = direction color, miss `--matchup-track`, glow in the direction color when all 4 hit; oldest → newest |
| Tier bars | My Team meter in a row: 5 bars 7px wide, 4→20px, tier n fills n in `--matchup-n` + "Great #30" 11/800 tier color + reason. Only on the prop detail of markets without a checks config and in the RB checks page's "Fantasy matchup tier" fold — never on a prop card (Round 03). (Pickers use `MatchupMeter` itself, stacked) |
| Sheets | `BottomSheet` (grab="header"): header 44px, gold-bright 11/800 .2em title + ✕ 44. **Pick a player**: 44px search, RESULTS, "In this game · ATL @ LV" rows (52px, circle, short name, team · pos, `MatchupMeter`). **Add a prop line**: player + Change · stat chips (32px drawn / 44 tap, glass recipe) · 48px line field (16px text, `--seed-edge`) + Over | Under glass toggle (`leans-side`) · live hit dots · 48px gold-ring "Save & check the data" · "Pare never sees your sportsbook. The line stays on this device." · footer |
| Prop detail | Prop card + the 3 checks (+ the no-lean reason) in one card; Edit line / Remove (48px, radius 10) and "ⓘ How Pare makes a lean" (44px, gold-bright) below. The player row links to the player screen |
| Matchup data (prop detail) | Under the signal list, inside the prop card (prop engine v2 as **info only**, Kobe 2026-10-23 — never a lean): `LABEL9` "Matchup data · info only" → the defense-vs-role sentence ("vs WR1s, last 5: SF allowed **6.2** receptions · over 5.5 in **2 of 5**") over `HitDots` → the similar-defenses sentence ("vs the stingiest D's at RB rush yds (SF is #3): over 75.5 in **1 of 4**") over `HitDots` → receiving props only: "SF vs each receiver · receptions / game" why-box (WR1 / WR2 / WR3 / TE1 / RB1, last ≤ 6, his role bold) → facts why-box (allowed / game + rank, efficiency allowed + rank, his share + snaps season → last 3, median, implied team points, team pass rate + rank). Each part hides without data. No projections, no P(over) (`components/leans/MatchupData.tsx`, `lib/leans/matchupData.ts`). Since 2026-10-23 (research v3) the facts box also carries depth + efficiency rows (aDOT, air-yards share, catch rate · drops, YAC / catch, 1st downs / target, red-zone targets / carries · share; the defense's aDOT, YAC / catch and red-zone looks allowed, ranked) |
| Week by week (prop detail) | Last part of Matchup data (`components/leans/PropHistory.tsx`): `LABEL9` "Week by week" + a two-option glass toggle (`ViewToggle`: player first name \| opponent abbr). His view: why-box table, newest first, 32px rows — W · Opp · <stat> with an 8px dot (filled `--green` = cleared tonight's line on the side shown, hollow `--muted` ring = didn't; the number always beside it) · Tgt (Car for rushing) · Share · Snap · aDOT (RZ for rushing). Defense view: W · Faced · <stat> allowed to his position · his role's player that week (dot + value + short name). RB receptions (Round 03): the defense's last 6 games · "RB rec" (all backs) · **"Top RB that game"** (dot vs tonight's line + value; short name only when no other back could have had more — the role log names RB1 / RB2 only). `—` where data is missing |
| Prop dropdowns (prop detail) | Under the prop card, before "How Pare makes a lean" (`components/leans/ExpandRow.tsx`, 2026-10-23): 48px rows (`--radius-md`, `--frame-mid` border, `--card-deep-a`, 14/800 title + 11/700 `--subtext` note + gold-bright chevron that turns 180°), closed by default. "<Player> vs <OPP>" → `PlayerVsDefenseView embedded` (no header card / props link / footer). "<AWAY> vs <HOME> · team compare" → the inline `ComparePane` (bled to the screen edge, same as the game screen) |
| Player vs defense | Header card (circle, 20/800 name, "ATL · RB · Week 7 @ LV · Sun 3:05 PM") → "WEEK 7 Oct 22 – Oct 26" + Season | Last 4 (`WindowToggle`) → card: `MatchupMeter` + bold "LV allows the 3rd-most RB pts" / 22px tier-colored pts/g + "PPR pts/g to RBs · #30 of 32" → why-stats → last-4 bars (**neutral `--subtext` gradient**, max 44px wide, radius 6 6 2 2) → "Next 5 weeks" `WeekCells` → 48px "+ Check a prop line for Bijan ›". Season game log (`components/leans/GameLog.tsx`) has a Stats \| Usage glass toggle: Stats = W · Opp · Rush · Rec · Rec yd · TD; Usage = W · Opp · Tgt · Car · Share · Snap · aDOT · RZ (2026-10-23) |
| Storage | Prop lines come from the book feed (`/api/leans/props`); the old `pare:leans-props:v1` key is removed on the next Leans visit. Since Round 03: localStorage `pare:leans-tap-hint:v1` (the prop page's tip was closed), since Round 04 `pare:leans-market-tip:v1` (the Market explainer was closed), and the shared in-memory spot (§10 rule 5: Back or a tab return keeps the list / game / prop / player scroll spot and the carousel spot — `usePlace` through `LeansShell` → `PageShell`). Height-changing view state is kept for the session (`useViewState`): a game card's open "N props" list, the game screen's open line card, team compare, props tab, open prop rows and the TD long-shots toggle. Every read / write in try/catch. Typed-line sheets retired to `_to-delete/2026-10-23-typed-props/`. List: the Props board (props that lean, all games) + the measured record line (10.5/600 `--subtext` — `--muted` failed axe contrast, 2026-11-24). Game (Round 07): Pare Leans (tested, gold-edged rows) → Likely to score · not tested → Props in QB / RB / WR / TE / TD tabs (sticky under the title bar; TD long shots behind "Show N long shots", 44px, gold-bright). Each prop = `PropRow`: closed row (record in its side's color · last-6 dots, over filled / under ring · grey "⚠ Mixed") opens in place (no counts; bars green over / red under · 4 checks · Other lines · "Full prop page"). Section headers never wrap (note truncates). Prop card label "Line" (was "Your line") |
| Radii · targets · motion | 6 / 10 / 14 / 20 only; 44px targets (`.pare-hit44` on 30–32px chips); the only motion is the glass-toggle pill slide and the ▾ rotate. 0 animations at rest |


---

## 10. Navigation contract — how every page scrolls and navigates (adopted 2026-12-15)

Pare is **a scrolling site with nav bars**: it uses the platform's own scrolling and adds code only
where the platform can't help (data that renders after load, remembering each tab). It must feel
native in the iOS app, iOS Safari, the home-screen app (PWA) and other browsers. Why + alternatives:
ADR `docs/adr/2026-12-15-native-navigation.md`. Rollout (page by page): plan
`docs/plans/2026-12-15-native-scroll.md`. **Every phase ends with less scroll/nav code than it
started with; a page-local fix is a red flag.**

1. **One scroller: the document.** Pages grow to their content and the window scrolls. Headers are
   `position: sticky; top: 0` with the safe-area pad and set `--header-h`; jump targets clear it with
   their own `scroll-margin-top: calc(var(--header-h) + …)` (never a root `scroll-padding-top`:
   Chromium then scrolls the page whenever focus lands in the header). The bottom nav stays `position: fixed`. Content
   ends with `padding-bottom: calc(var(--nav-reserve) + 16px)`. Horizontal carousels keep their own
   `scrollLeft`. **No exceptions — Compare too** (phone pager and iPad 2×2): its tip and (phone)
   comparison tabs ride in the sticky header; in `SwipePager` the page on screen is in flow and alone
   sets the height, the neighbors are `height: 0` and cut by the wrapper's `overflow: clip`. One
   window spot for every page: a swipe shows the next comparison at the same scrollY (the browser
   clamps when it's shorter).
2. **Every route belongs to one tab** (one route → tab map). Pushed screens light up their tab:
   Leans game / prop / player → Leans; Standings, Your Teams, About, Privacy → Home.
3. **Tab tap.** Another tab → that tab's last screen, at its last spot. The tab you're on, on a
   pushed screen → the tab's first screen, at its spot and in its last view (Leans Props stays
   Props; like iOS popping to the root). The tab
   you're on, already on its first screen → scroll to top (instant under reduced motion).
4. **Pushed screens** always have a back button in the header (`BackButton`). Each tab has its own
   stack, like iOS: Back = real history back when you came from a screen in the same tab; from
   another tab (tab memory reopened the screen) or a link → up inside the tab (the screen's parent,
   else the tab's first screen in its last view, at its spot). Never out of the app. Tab roots
   (Compare included) have no Back. The iOS app allows edge swipe
   back.
5. **Scroll spot** is kept per screen URL in memory for the session (this page load). A tab return
   (and Back going up inside a tab) navigates with `scroll: false` and lands on the spot **before
   paint** once the screen's data has rendered (kept data renders at once); not ready yet → the
   top first, the spot when ready. Back / forward is the browser's own restore (the carousel comes
   back with it). A fresh visit (a link to a new screen) starts at the top.
6. **View state** (toggles, filters, sub-tabs) is kept per screen for the session. Shareable state
   goes in the URL; the rest in memory.
7. **Data** is kept in app memory for the session once loaded and shown instantly on return, then
   refreshed in the background when older than the freshness table (`CLAUDE.md`). After the first
   screen paints, other tabs warm up when the phone is idle. Never load everything up front.
8. **Loading:** a tap always changes the screen at once — the tab's skeleton on a first visit, kept
   data after that. No blank or frozen taps.
9. **Overlays and sheets** lock the page behind them with one shared hook (`useScrollLock`) while
   open, and close with their own control or a swipe down.
10. **Edges:** native bounce on, on every page (Compare included). Safari's pull-to-refresh is
    allowed (it's the browser's); the PWA has none.

**Shared pieces** (pages use these, never their own copy): `PageShell` (shell + `usePlace` spot,
`components/navigation/`), `PageTitle` (H1 Inline row), `BackButton` (fallback = the tab's first
screen), route → tab map + tab memory (`lib/navigation/tabs.ts`, used by `BottomNav`), `usePlace`
(`lib/navigation/usePlace.ts` + `place.ts`), `useViewState` (rule 6, `lib/navigation/viewState.ts`),
`useScrollLock` (rule 9, `lib/navigation/scrollLock.ts`).

**Every page is on `PageShell`** (one mode), so the document scrolls everywhere: no locked
`body`, no rollout gate, no JS height (`--app-h`); shells size from `dvh` (Compare's `SwipePager` uses `svh` on
purpose: a `dvh` minimum would resize the page while Safari's toolbar collapses). No per-page root rules.
The home-screen app keeps `overscroll-behavior-y: contain` (no
pull-to-refresh) and the standalone `100lvh` root (`app/globals.css`, until a device retest says
it can go).
