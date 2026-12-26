# CLAUDE.md — Pare (repo technical reference)

> **Master brain doc lives in the vault:** `D:\Programs\Obsidian\Vault\Me\Projects\Pare\CLAUDE.md`
> — read it FIRST every session (identity, hard rules, current focus, protected files, paths).
> This file = technical reference for AI agents working inside the repo. Lean rewrite adopted
> 2026-10-02, synced with every dev note from 2026-10-01 → 2026-10-02.
>
> **Current state authority:** `CHANGELOG.md` (not this file). Deep references stay separate:
> `docs/design-system.md` (UI rules), `DATA_SOURCES.md` (ESPN/Sleeper endpoints — how we use them),
> `docs/data-catalog.md` (every ESPN/Sleeper endpoint + field, used vs unused — check here before adding a stat),
> `VISION.md` (product), `ios/README.md` (iOS runbook).

---

## What Pare is

NFL team head-to-head stat comparison app — "Sleeper-tier" quality bar, live at **https://pare.gg**.

- **Web:** Next.js 15.5 (App Router, Turbopack) + React 19 + TypeScript + **Tailwind v4** — production, port 4000
- **iOS:** minimal SwiftUI + WKWebView shell loading pare.gg — branch `feat/ios-shell` (see `ios/README.md`, ADR `docs/adr/2026-10-08-ios-shell-v1.md`)
- **Signature visual:** theScore-style proportional inward bars
- **Audience:** everyday NFL fans first (later: bettors → fantasy → stat nerds)

## Standing rules (always apply)

- **Dark mode only. Mobile-first** — design at ~393px (iPhone 14 Pro, not Pro Max); tablet (iPad Pro 11") is an enhanced layout. No desktop priority. Width-based CSS only — no JS device detection for layout.
- **App-first (Kobe's rule):** the goal is the App Store app (`ios/` shell). Every feature and fix must feel as native as possible in the iOS app, and run as smooth and native as possible in Safari too — each in its own environment, neither one traded away for the other. Prefer what the platform does natively (the shell's bridge: swipe back, bounce, haptics, share sheet, status-bar tap) over rebuilding it in JS. A fix that only helps Safari's own chrome (toolbar, PWA quirks) gets flagged before building: is it worth it, and does it leave the app untouched?
- **Navigation contract** (`docs/design-system.md` §10, ADR `docs/adr/2026-12-15-native-navigation.md`): the document scrolls on every page, Compare included (native bounce on), sticky header, fixed bottom nav. Every route belongs to a tab; tabs keep their last screen, spot, filters and data for the session; every pushed screen has a back button. Every page is on `PageShell` (Compare: tip + tabs in the sticky header, `SwipePager` pages share one window spot).
- **TypeScript strict, no `any`.** Typed props. Hooks hold logic; components render.
- **Design tokens only** — rules in `docs/design-system.md`, values in `app/globals.css :root`. Never hardcode a color/radius/shadow in a component. `npm run check` (so verify and the deploy) fails on raw Tailwind palette classes (`bg-slate-700`, …) in `app/` + `components/` (`scripts/check-tokens.mjs`).
- **Surgical over rebuild** — scoped, atomic changes; don't refactor unrelated code.
- **Don't touch the data layer, ranking / display-mode / bar math, or hook signatures** unless the task says so.
- **When Kobe reports an issue:** confirm the root cause with him first; edit code only after his go-ahead.
- **Cursor agents: no browser driving / screenshots to self-verify** — Kobe checks the UI himself. Cheap checks only (see Verification).

## Speak up before you build (applies to every request)

If anything Kobe asks for goes against standard practice or what an experienced pro would do, **stop and say so before implementing**. Never silently do it his way, and never silently "fix" it your way.

- **Flag format (short):** what's off-standard → why it matters (concrete risk) → recommended alternative → tradeoff → ask "my recommendation or your way?" and wait.
- **Loudness:** *Blocker* (security, data loss, licensing, breaks features, irreversible) → never proceed without his OK. *Strong* (readability, accessibility, performance, maintainability) → flag + recommend, wait. *Note* (minor judgment call) → one line, continue.
- **Check every area:** code quality + existing patterns · architecture (no over/under-engineering, one source of truth) · security (no secrets in code, validation, least privilege) · performance (phone battery/CPU, bundle, network) · UI/UX (readability — e.g. outlined text only at 20px+ — contrast, 44pt touch targets, reduced motion, design-system consistency) · licensing (logos, fonts, data APIs) · deploy/ops risk.
- **Tone:** always blunt, always with the reason. A pushback means there is a better way — offer alternatives with pros and cons.
- **If he insists:** give the pros and cons once more and double-check he is sure, then do it and record the decision + reason (comment, dev note, or CHANGELOG) so it reads as deliberate.
- **Own misses:** if you knew and didn't say, say so plainly and fix it. Don't guess — verify (code, docs, tests) before claiming.
- **Answers:** concise; copy-paste commands (PowerShell 5: one per line, no `&&`); surgical fixes; code changes come with the key snippet + a short micro-learning + a small analogy.

## How Kobe works (standing rules, added 2026-12-12)

- **Caveman mode (always on):** terse, bullets, short sentences, no fluff, no filler or preamble. Answer first, reasons in a few words. Still show the snippet + micro-learning + analogy for code changes, just short.
- **Autonomy: decide and flag.** Make reasonable calls, list every assumption at the top of the work, keep going. **Always confirm first, even after "go":** adding a dependency · deleting or moving files (beyond staging in `_to-delete/`) · architecture changes. Flag any paid service or recurring cost before using it.
- **Unverified = say so.** If you can't verify something, say it and name the source. Never state a guess as fact.
- **Plan before code** for any new feature: `docs/plans/YYYY-MM-DD-<name>.md` + folder `docs/plans/YYYY-MM-DD-<name>/` (`PROMPT.md`, `DECISIONS.md`, mockups). UI work gets mockup rounds first (real iPhone + iPad sizes, scorecard vs standards, recommendation, decision log); Kobe picks, then build.
- **Close out every feature** with three docs: a handoff (`HANDOFF.md` in the plan's folder: status, next steps, resume prompt for a fresh session), the devnote, and the CHANGELOG bullet.
- **Definition of done:** works on iPhone + iPad (portrait and landscape) · loading / empty / error states handled, incl. long text · meets standards (44pt targets, 11pt min text, WCAG 4.5:1 text and 3:1 large text/UI) · docs updated · the self-check for its tier green (Verification, below). Kobe checks the UI visually himself.
- **Secrets:** before the first commit in any repo, confirm `.gitignore` covers `.env` and key files. Before every commit, scan the staged files and warn Kobe if anything looks like a secret, token, or real personal ID.

## Data (ESPN + Sleeper — no CSV)

All live from free public APIs — **no** CSV/PFR layer (removed 2026-10-01). Endpoints + gotchas: `DATA_SOURCES.md`.

- **Schedule + live scores:** ESPN scoreboard (`lib/espnScoreboard.ts` mapper, `lib/schedule.ts`). Betting line kept for any game state; closing-odds fallback cached 6h. Live scores + box scores go through our proxy `/api/live/scoreboard` + `/api/live/summary` (`lib/espnLive.ts`: shared memory cache, last-good on ESPN failure, plain JSON — never gzip in a route, Next ≥ 15.5.29 strips the header: `docs/devnotes/2026-11-26-live-double-gzip.md`) — the browser never calls ESPN (ADR `docs/adr/2026-10-12-live-scores-proxy.md`).
- **Offense stats:** ESPN team statistics (`lib/espnStats.ts`). Yards are NET (`netPassingYards`/`netTotalYards`) so offense matches defense-allowed.
- **Defense:** points allowed via ESPN standings; yards + opponent 3rd-down % aggregated from final-game box scores (`lib/espnStats.ts`).
- **Last 4 (Compare `PG | L4 | TOT`):** `/api/nfl-2025/last4` sums each team's last 4 games played from the box-score game log (`lib/last4.ts`, `DATA_SOURCES.md` §8); rows carry `g` = games in the window so the per-game transform gives averages and ranks are among all 32 teams' last 4.
- **Standings:** `lib/standings.ts` (ESPN official tiebreak order).
- **Leaders:** ESPN byathlete (`lib/leaders.ts`); **fantasy (QB/RB/WR/TE/K/D-ST):** Sleeper (`lib/fantasy.ts`) — the ~20MB player map is fetched `no-store`, trimmed, and held in `unstable_cache` (24h).
- **Fantasy points (Home box score + Leaders) = "Pare points"** = Sleeper `pts_ppr` + 3 per yardage-bonus flag (`parePoints`, `lib/fantasyPoints.ts`) — the number the Sleeper app shows (Dak W5 = 17.64). Never compute fantasy points from yards/TDs ourselves.
- **Leans (`/leans`):** lines from the scoreboard (`MatchupOdds.spreadLine` / `.moneyline`), leans computed client-side by `lib/leans/*` from `/api/leans/data` (team logs + Sleeper PPR FPA + player week lines; `DATA_SOURCES.md` §7). Lean rule = 3 signals, all must agree; every threshold in `lib/leans/config.ts`. Prop engine v2 (14 stat/position signals, `lib/leans/propSignals.ts` + `tables.ts` + `roles.ts`; backtest `scripts/leans-backtest-v2.ts`, pre-registered, 2024 tune → one 2025 grade) found no overall edge, so it ships as **info rows only** on the prop screen ("Matchup data", `lib/leans/matchupData.ts`; ADR `docs/adr/2026-10-23-prop-engine-v2.md`) — never a lean. Research v3 (`lib/leans/research/*`, `scripts/prop-search.ts`): 14M-rule search vs a 200-shuffle bar → frozen finalists (`lib/leans/research/finalists.ts`), 2026 holdout failed on 10 bets → paper-trade each finished week with `--paper 2026 <week>` (log `docs/devnotes/2026-10-23-prop-search-v3/paper-trade-2026.md`); never re-tune the finalists. Prop lines come from the book feed (ESPN Core `propBets`, `/api/leans/props`, `lib/leans/propLines.ts` + `autoProps.ts`; typing retired 2026-10-23); the Props board (`/leans?view=props`, `lib/leans/board.ts`: Strongest 4-of-4 · Solid 3-of-4, Out / IR excluded) shows their measured record (`lib/leans/record.ts`, from `npm run backtest:leans`). Game screen also has a Market card (`/api/leans/market`). Copy rules + footer: design-system §9.5 (enforced by `lib/__tests__/leansCopy.test.ts`).
- **Metrics:** `lib/metricsConfig.ts`. `availableInOffense/Defense` = only fields ESPN actually fills (AVAILABILITY CONVENTION comment; keep in sync with `espnStats.ts`). Defense exposes only *allowed* metrics (lower = better) — `useBarCalculation` swaps defense values on that assumption. Since 2026-10-23: 33 offense / 20 defense metrics (defense extras from the `/900` opponent split, `DEFENSE_OPPONENT_FIELDS`); L4 sums most of them from box scores too (red-zone TD %, passer rating, explosive plays stay "—" in L4).
- **Licensing:** ESPN is unofficial/undocumented; Sleeper is non-commercial only. Licensed data provider required **before** any monetization (ads/Pro tier).

### Freshness (self-hosted, verified 2026-10-02 — see `docs/devnotes/2026-10-02-data-freshness.md`)

| Data | Refresh | Lag after ESPN |
|---|---|---|
| Live score / clock / final | browser polls `/api/live/scoreboard` every **5s** (`LIVE_POLL_MS`, never two requests at once) while a game is live **or** 10 min before → 3h after kickoff (`lib/liveWindow.ts`); server memory cache **10s** live / ≤5 min idle, never past the next live window (`scoreboardTtlMs`); the app sends **plain JSON** (`next start` doesn't compress route handlers, measured 2026-11-26) and **Cloudflare** compresses to the browser (gzip/br/zstd); poll fails 3× in a row → one `console.warn` + the current week re-fetched every 60s via `/api/schedule` until it recovers (`lib/liveHealth.ts`) | ~5–15s (poll down: ≤~5 min) |
| Standings | `no-store` + `force-dynamic` (ESPN ≈0.19s of a 0.22s TTFB — no cache needed); 5s timeout → last-good copy on ESPN failure; open tab re-fetches on return after 60s (`useRefreshOnReturn`) | instant |
| Home schedule + `/api/schedule` | fetch cache 5 min (`LIVE_REVALIDATE_SECONDS`); a loaded week >5 min old is re-fetched (week ±1) on scroll-into-view / app foreground (`ScheduleProvider.refreshStaleWeeks`) | ≤5 min after you look |
| Compare offense/defense + W-L on Compare | route ISR + fetch cache 10 min (`REVALIDATE_SECONDS`) | ≤10 min |
| Final box scores (yards-allowed) | per-game `unstable_cache` 24h | new finals next refresh |
| Compare **L4** rows (`/api/nfl-2025/last4`) | route ISR 10 min over the 24h per-game box scores; client prefetches on idle, re-fetches on return after 10 min (`Last4StatsProvider`) | ≤10 min after a final |
| Leaderboards (+ rookies, fantasy) | page ISR **5 min** (`revalidate = 300`); board rows / rookie scans / Sleeper stats in `unstable_cache` 30 min over **no-store** fetches with timeouts (5s / 10s / 8s); failed or empty → previous cached copy, then in-memory last-good; Sleeper player map 24h (never caches `{}`); open tab re-fetches on return after 10 min | ≤~40 min worst case |

- **One timer per data type.** The offense/defense routes' in-memory copy is a *last-good backup* only (served on ESPN failure) — never in front of ISR.
- **Never nest** `unstable_cache` / cached `fetch` inside `unstable_cache` — Next silently bypasses nested caches.
- **A fetch timeout is ignored when Next refreshes a stale *cached* fetch during ISR** (`signal` dropped, `patch-fetch.js`) — a hung upstream then freezes regeneration until restart. For upstreams that can hang, use `unstable_cache` around a `no-store` fetch + `AbortSignal.timeout` and throw on empty (Leaders pattern, `docs/devnotes/2026-10-06-leaders-neon-frame-rookies.md`).
- **Never judge prod freshness against `npm run dev`** (dev doesn't cache). Compare prod to prod: `curl.exe -sI https://pare.gg/<path>` → `cache-control`, `x-nextjs-cache`. Self-hosted ISR serves the old copy on the first hit after the window ("reload twice").
- Route-file `export const revalidate` must be a literal — keep `600` in sync with `REVALIDATE_SECONDS`.
- Planned: on-demand `revalidatePath()` endpoint pinged when a game goes final (stats within ~1–2 min).

## Architecture

- **Routes:** `/` schedule home (weekly matchups, accordion inline mini-compare, "Open full" → promotes to a Compare tab) · `/compare` workspace · `/leans` (lines + data leans, `/leans/[gameId]`, `/leans/prop/[propId]`, `/leans/player/[playerId]`) · `/leaderboards` · `/myteam` · `/standings` (pushed screen of Home — Home header Standings pill). Persistent bottom nav (floating glass pill): **Home · Compare · Leans · Leaders · Fantasy** (`components/BottomNav.tsx` ITEMS; route → tab map, tab memory and tap rules in `lib/navigation/tabs.ts`).
- **State:** a small React-context store, not props-from-page (ADR `docs/adr/2026-09-14-comparisons-store.md`):
  - `lib/comparisons/store.ts` + `components/ComparisonsProvider.tsx` — `comparisons[]` + `activeId`, capped at `MAX_COMPARISONS` (8), persisted to `localStorage` (`lib/comparisons/persist.ts`, key `pare:comparisons`). No duplicates — opening an open matchup switches to its tab.
  - `components/schedule/ScheduleProvider.tsx` — mounted in `app/layout.tsx` (survives Home↔Compare): loaded weeks (+ the neighbor weeks loaded ahead, `lib/scheduleWeekCache.ts`), active week, shared NFL stats, accordion. Seeded server-side. Home's spot is `usePlace` (PageShell), like every page.
- **Compare layout (one compact component family):** `components/compare/*` + `components/mobile/Compact*` / `MobileCompareLayout` (`variant`: `full` | `inline` | `quadrant`). Phone `<768px` → swipeable single pane + tab bar; tablet/desktop → `CompareQuadrants` 2×2 (pages of 4). The old desktop stack (`OffensePanel`/`DefensePanel`/`DynamicComparisonRow`/`TeamDropdown`) is **retired**.
- **Hooks:** `useNflStats`, `useRanking`, `useDisplayMode`, `useBarCalculation`, `useLiveScores`, `useGameSummary`, `useIsMobile`. (`useTheme` retired.)
- **Client-side ranking only** — `useRanking` (tie tolerance `0.001`, `T-12th`); ordinals via `utils/ordinal.ts` (single source).
- **Single sources:** team abbr aliasing `lib/teams.ts` (`WSH→WAS`, `JAC→JAX`, `LA→LAR`), stat types `lib/types.ts`, API in-memory backup helper `lib/apiCache.ts`, `cn()` in `lib/utils.ts`.
- **Card grids:** always `components/ui/CardGrid.tsx` (`auto-fit`, `minCard` floor, `maxCols` cap — Standings 4, Leaders 5). No per-page breakpoints.
- **Rank badges:** top 5 gold, bottom 5 red, 6–27 slate (`--badge-*` sub-palette is intentional).
- **Errors:** Next `app/error.tsx` + `app/global-error.tsx` (`ErrorBoundary` retired); the shared block is `components/ui/ErrorCard.tsx` (also Compare's stats error, retry = refetch). `global-error.tsx` keeps literal hex — CSS vars don't load there.

### theScore bar math

```ts
const teamAPercentage = (teamAValue / (teamAValue + teamBValue)) * 100;
const teamBPercentage = (teamBValue / (teamAValue + teamBValue)) * 100;
```

Bars grow inward and meet at the exact ratio; elite-vs-poor matchups get up to 3.0x amplification in `useBarCalculation`.

## UI stack

- **Tailwind v4.3** CSS-first: `app/globals.css` starts `@import 'tailwindcss'` + `@config '../tailwind.config.js'` (compat mode); custom classes are `@utility` blocks; PostCSS = `@tailwindcss/postcss`.
- Tokens mapped in `tailwind.config.js`: `bg-bg/surface/card`, `border-border`, `text-text/subtext/muted`, `bg-gold/gold-bright/green/fire/red/blue`, `shadow-card/pop`. Tints via `color-mix(in srgb, var(--gold) N%, transparent)`.
- **CVA + clsx + tailwind-merge** (`cn()`); components hand-built on Radix / `@floating-ui/react`. **No shadcn CLI.**
- Motion: **framer-motion** (only animation lib; `@number-flow/react` removed 2026-10-03 — stat numbers are plain text). Effects **play on change, then settle** — no infinite loops on a resting screen (design-system §9.8). Respect `prefers-reduced-motion`.
- Pending (see latest dev notes): radius remap (`rounded-lg`=14 / `rounded-xl`=20), quadrant card-in-card fix, dropdown keyboard nav + focus trap, full `@theme` port.

## Hard guardrails (never violate)

- Production-tested — **no architecture refactors without explicit approval** (record real decisions as ADRs in `docs/adr/`).
- Hook-based logic only; client-side ranking only; one source of truth per concern (above).
- Data layer is abstracted (`lib/espnStats`, `lib/fantasy`, …) — provider swaps stay inside it.
- iOS: **WKWebView wrapper now, native later.** `ios/Pare.xcodeproj` is the source of truth (no generator) — project settings change **in the Xcode UI only**, never by hand in `project.pbxproj`. Sources go in the synchronized folder `ios/Pare/` (any file there builds). HTTPS only (ATS, no exceptions). Runbook: `ios/README.md`.
- Dead code goes to `_to-delete/<date>-<what>/` (excluded in `tsconfig.json`; Kobe deletes manually) — never silently removed.

## Verification (token-thrifty)

- **Quality gate: `npm run verify`** (`scripts/verify.mjs`, Windows box only) = typecheck → lint (+ design-token guard) → vitest → production build into `.next-verify` → `next start` on **:3100** + Playwright (iPhone 393 + iPad 834, axe on Leans; 4 workers, ~2 min). Never touches :4000 or `.next`, so it's safe while dev runs; cleans up the server + folder. After every feature or fix: add tests, run the self-check, show the summary; not done until every step is ✓. **A ship = the self-check for its tier, then push + deploy right away. Nothing else: no waiting on CI, no green check (Kobe's rule, 2026-12-16).** Any extra gate only if Kobe agrees it's truly needed. No extra local prod builds or probes: measure on pare.gg after the deploy. `npm run verify -- e2e/leans.spec.ts` passes args to Playwright. Never on the Mac mini (Playwright there is banned).
- **Self-check tiers (Kobe's rule, 2026-12-16)** — say which tier ran in the ship message:
  - **Default — one screen's UI:** `npm run verify -- <specs for the screens touched>` (e.g. `e2e/home.spec.ts`). Typecheck, lint + token guard, unit tests and build still run in full; only Playwright is narrowed.
  - **Full `npm run verify`:** shared code (nav, layout, providers, `app/globals.css`, `components/ui`), anything touching more than one screen, and always a `next` / `react` bump.
  - **Logic / wording / copy only (no markup or CSS change):** `npm run check` + `npm run test:run`, no Playwright.
  - Unsure which tier → the bigger one.
- **Any `next` / `react` bump must pass `npm run verify` on a prod build, including the API contract e2e (`e2e/api-contract.spec.ts`: every GET `/api/*` body is JSON after HTTP decoding), before deploy.** Unit tests call route handlers directly and can't see what Next does to the response (the 15.5.29 bump broke live scores for a week, 2026-11-26).
- `npm run check` (tsc + eslint + design-token guard) · `npm run test:run` (Vitest, pure logic) · `npm run build` · curl + jq (offense/defense APIs must return **32** rows) · `/api/health` shows the deployed `commit` + `builtAt`.
- CI (`.github/workflows/ci.yml`), two jobs side by side: `check` (`npm ci` → `npm run check` → design-token guard → `npm run test:run`) and `e2e` (Playwright on a prod build, Chromium, 2 workers). It still runs on GitHub on every push, but it is **not part of shipping**: nobody waits for it or watches it.

## Docs ritual

- Conventional Commits (`feat:` / `fix:` / `refactor:` / `perf:` / `chore:` / `docs:`).
- **Every feature or fix** → `CHANGELOG.md` (repo root) `[Unreleased]` bullet + dev note `docs/devnotes/YYYY-MM-DD-<task>.md` (rationale; link, don't duplicate), committed with the work. `docs/plans/` = plans only — never dev notes. (Same rule in `~/.claude/CLAUDE.md` for every project.)
- Stale or wrong docs get corrected immediately.
- **This file = current truth only (Kobe's rule, 2026-12-12).** No history, no "was / removed / added on <date>" notes, no changelog lines — that goes in CHANGELOG + devnotes. A line that became false: edit it in place or delete it. **Never add a new line or section unless Kobe asks.**
- Session start: read the vault brain doc + this file, skim `CHANGELOG.md` `[Unreleased]` and today's dev notes, propose a short plan before coding.

## Commands

```bash
npm run dev            # dev (Turbopack, port 4000)
npm run dev:clean      # dev, nuking .next/.turbo/node_modules/.cache first (fixes Windows ENOENT)
npm run build          # production build
npm run check          # tsc --noEmit && eslint   (gate before committing)
npm run test:run       # vitest
npm run verify         # quality gate: types, lint, unit, build (.next-verify), Playwright on :3100
npm run smoke:live -- <week> [seconds]   # game day: pare.gg vs ESPN, exit 1 if lag > 15s or a body isn't JSON (Mac-safe)
npm run clean          # wipe .next etc. (run before a prod build)
```

**Dev server = always port 4000 (Kobe's rule, 2026-10-23).** Never start a second dev server on
another port (4001…). To show code from another folder, git worktree or branch: stop whatever holds
:4000 first, then `npm run dev` from that folder. On Windows, stopping the task leaves node holding
the port, so find it (`netstat -ano | findstr :4000`), run `taskkill /PID <pid> /T /F`, and check the
port is free. Restart the dev server whenever needed (stale code, a crash, a switched branch). Then
tell Kobe which folder/branch :4000 is serving. Never run `npm run build` while dev is running.

**Deploy (since 2026-11-18, `scripts/deploy.sh`):** push to GitHub `main`, then right away on the M1 Mac mini (no CI step):

```bash
cd ~/Pare && npm run deploy                 # builds GitHub main in its own folder, flips, health-checks
npm run deploy -- --dry-run                 # everything except the switch (safe anytime)
npm run deploy -- --rollback                # back to the previous release in seconds
pm2 logs pare                               # watch for ESPN 429/403
```

- Releases live in `~/pare-releases/<time>-<sha>/` (git worktrees); `~/pare-current` points at the live one and is
  pm2 `pare`'s cwd (`ecosystem.config.cjs`). It keeps the live release + 1 previous. `node_modules` is APFS-cloned
  when `package-lock.json` didn't change, else a fresh `npm ci`. History: `~/pare-releases/deploy-history.log`.
- It refuses when < 3 GB of disk is free or when another deploy is running. It never asks GitHub about CI; its own
  check + unit + build on the exact commit and the health checks are its safety.
  If the new build doesn't answer `/api/health` with its commit (127.0.0.1 and pare.gg), it flips back automatically.
- `~/Pare` is the git checkout only (and leans-lab's home); building there no longer touches the live site.
- **Never run `npm run dev` or Playwright on the Mac mini.** :4000 is production behind the tunnel, so a dev server
  there would be public.
- pm2 on this host is shared: name the app (`pm2 reload pare`), never `all` / `resurrect` / `kill` / `update`.

**Claude ships it, not Kobe (Kobe's standing rule — includes the Mac deploy over SSH, after he says "okay" on a feature he has checked).** When a feature or fix is done and its tier's self-check
(Verification) passed, Claude runs the git + deploy commands itself. Don't hand Kobe command boxes for this.
1. **PC:** commit on the branch (never secrets or `.claude/settings.local.json`; the committed `.claude/settings.json` denies only `git reset --hard` so every session can ship) → from a worktree (never switch the main
   folder — another session's uncommitted work lives there): `git fetch origin` → `git switch --detach origin/main` →
   `git merge --no-ff --no-edit <branch>` → `git push origin HEAD:main`.
2. **Mac, right away** (`ssh mac-mini`, Node 24 + Homebrew: `export PATH="$HOME/.nvm/versions/node/v24.22.3/bin:/opt/homebrew/bin:$PATH"`):
   `cd ~/Pare && git pull --ff-only && npm run deploy < /dev/null`, then confirm `/api/health` shows the new commit.
   If the change doesn't touch what pare.gg runs (scripts, tests, docs only): pull, skip the deploy.
3. Report what shipped: commit, health, which self-check tier ran, and any smoke/JSON check. Don't wait for or check CI.

**Stop and ask Kobe** when the self-check fails, there's a merge conflict, or deploy refuses or rolls back. Same when
the change is a `next`/`react` bump, a data-layer swap, or anything the deploy checks can't see. Every other Mac rule
above still applies. If the permission check blocks a command, say which one and give Kobe that box instead.
Something broke on pare.gg after a ship → `npm run deploy -- --rollback` on the Mac (seconds), then tell Kobe.

**Leans lab (Mac mini, weekly, since 2026-10-23):** defined in `ecosystem.config.cjs` (runs in `~/Pare`, Node 24; starting it runs the job right away); originally `pm2 start scripts/leans-lab.sh --name leans-lab --cron-restart "0 6 * * 2" --no-autorestart` then `pm2 save`. Tuesdays 06:00 it grades last week (champion = the live lean, challengers = frozen rules), re-learns, freezes ≤ 3 new challengers. Read `.cache/leans-lab/2026/scoreboard.md`; a "READY" rule goes live only after Kobe says yes. Manual run: `sh scripts/leans-lab.sh`. Pre-registration: `docs/plans/2026-10-23-leans-lab/preregistration.md`.

**Prop price log (Mac mini):** pm2 `leans-price-log` (`ecosystem.config.cjs`, runs in `~/Pare`, cron `0 11,14,18 * * 0,1,2,4,6` Central, no autorestart — "stopped" between runs is normal). Logs ESPN's current regular-season week + next (opening + current pregame prop lines; idempotent, stops reading current at kickoff) to `.cache/leans-price-log/<season>/w<week>.jsonl`. Manual run: `sh scripts/leans-price-log.sh`; one week: `npx vite-node --config vitest.config.ts scripts/leans-price-log.ts <season> <week> [--dry-run]`.

**iOS (Mac mini only, in `~/Pare-ios` — never `~/Pare`):** `open ios/Pare.xcodeproj` (build/run) · terminal build: `xcodebuild -project ios/Pare.xcodeproj -scheme Pare -destination "id=<UDID>" build` (UDIDs: `xcrun simctl list devices available`).

## Environment gotchas

- **PowerShell 5.x rejects `&&`** — one command per line.
- **Git commands for Kobe must never open an editor (vim) or pager** — he copy-pastes and expects them to finish. Merge: `git merge --no-ff --no-edit <branch>` (add `-m "..."` only for a custom message; `-m` alone still opens vim). Commit: always `-m`. Amend/revert: `--no-edit`. Pull: `git pull --no-edit`. After resolving a merge conflict: `git commit --no-edit` (not `git merge --continue`). Never `git rebase -i` or `git add -p`. Logs/diffs: `git --no-pager log --oneline -10`.
- **`git grep` exclude pathspec unsupported** — scope instead: `git grep -n "x" -- app components lib utils`.
- **Windows `.next` ENOENT (`_buildManifest.js.tmp.*`)** — OneDrive syncing `Documents\`. `npm run dev:clean`; durable fix = move the repo out of OneDrive.
- **Pushing `.github/workflows/*`** needs a GitHub PAT with the `workflow` scope.
- **Cloudflare isn't caching the app** (`cf-cache-status: DYNAMIC`); restarting `pare-tunnel` never affects data freshness.
- **Claude via `repos` MCP is filesystem-only** (read/write/edit, no shell) — Kobe/Cursor run npm/git/build. Cloud sandboxes can't reach ESPN or pare.gg reliably — verify data on Kobe's machines.

## Key facts

| Fact | Value |
|---|---|
| Prod URL | https://pare.gg (Cloudflare Tunnel → Mac mini :4000) |
| Repo | github.com/eastsidelbc/Pare (`main`) |
| Dev port | 4000 |
| Data sources | ESPN (schedule/stats/standings/leaders) + Sleeper (fantasy) |
| Bundle ID | `gg.pare.app.dev` (Personal Team) → `gg.pare.app` under Pare LLC in Phase S. Never put `gg.pare.app` on a Personal Team — rule + reason in `ios/README.md` |
| Max comparisons | 8 (`APP_CONSTANTS.MAX_COMPARISONS`) |
| Special rows filtered | `Avg Team`, `League Total`, `Avg Tm/G`, `Avg/TmG` |
| Tie notation / tolerance | `T-12th` / `0.001` |
| Data freshness | live ~5–15s · standings instant · schedule 5 min · stats 10 min · leaders ≤~40 min |
| Logos vs names | **One global switch: change one word**, `default` in `config/teamIdentity.ts` (`'logo'` ⇄ `'name'`), on a branch from fresh `origin/main`. Never edit components to switch. One screen different → `overrides`. Every new team logo goes through `<TeamIdentity>`, never a direct `<img>` (guard: `lib/__tests__/teamIdentityGuard.test.ts`). Must be `'name'` before ads/Pro (trademarks) |
| In-app detector | `lib/platform.ts` — inline head script sets `<html data-app="ios">` when the UA contains `Pare-iOS` (`AppConfig.uaToken` in `ios/Pare/AppConfig.swift` — keep equal to `IOS_APP_UA_TOKEN`). CSS: `[data-app="ios"] …`; client: `isInIosApp()`. Never `headers()` (keeps pages static/ISR). Hides `.site-footer`; reuse for the logo switch. Page → app messages: `postToApp({ type })` (typed, returns false in a browser); today only `openSettings`, sent by the Home header gear (`components/schedule/SettingsGearButton.tsx`, a /about link on the web) |
| Privacy policy | Privacy policy at `/privacy` (`app/privacy/page.tsx`) — update it **BEFORE** adding accounts, analytics, ads, or any data collection (and when the browser starts loading a new third-party domain). Today: localStorage `pare:favorites` + `pare:comparisons` + `pare:myteam` (Sleeper username + ids) + `pare:leans-tap-hint:v1` (Leans prop-page tip closed) + `pare:leans-market-tip:v1` (Leans Market explainer closed) (the retired `pare:leans-props:v1` is deleted on the next Leans visit); scroll spots kept in memory only (no storage); no own cookies; browser contacts only pare.gg for sports data (`/api/live/*`); Sleeper is server-only (username → our API → Sleeper, memory caches only — since 2026-10-23 also the league's matchups, member team names, transactions and the platform trending list) |
| TODO before App Store | Live scores + box scores through our own API: **done** 2026-10-12 (`/api/live/*`, ADR `docs/adr/2026-10-12-live-scores-proxy.md`; /privacy updated). In-app privacy link: done — Home gear → native Settings sheet, 2026-10-12. |
| Service worker | `public/sw.js` = kill switch (clears `pare-*` caches + unregisters old installs, 2026-10-06); `NEXT_PUBLIC_ENABLE_SW` off on pare.gg |

## End Session → Vault Brain

When Kobe says "end session":
1. Ask ONE question: "What do you want to work on next session?" Wait for the answer.
2. Write ONE summary to the Obsidian vault (outside this repo — confirm the write if prompted):
   `/mnt/d/Programs/Obsidian/Vault/Me/Projects/Pare/session-summaries/YYYY-MM-DD-session.md`
   (`/mnt/d/...` in WSL = `D:\...` in Windows. On the Mac mini the vault isn't present — update repo `CHANGELOG.md` there and file the vault summary from the Windows box.)
3. Format:
```
[SESSION COMPLETE] — [YYYY-MM-DD]
BUILT:      [what was done]
BUGS FIXED: [list or none]
DECISIONS:  [list or none]
COMMITS:    [suggested git messages]
NEXT SESSION:
Goal:       [what Kobe said he wants next]
First step: [exact first action]
Read first: [files to load at session start]
```
Repo `CHANGELOG.md` = technical state. Vault summary = cross-project brain. Do both.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
