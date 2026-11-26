/plan AUDIT ONLY: Home live scores are lagging and finished games lost their box score / summary / Game details

MODE
Audit and root-cause only. Do NOT change app code. Kobe's rule: confirm the root cause first, then wait for his go-ahead before any edit. Allowed writes: the audit report, evidence files, and throwaway probe scripts, all under docs/plans/ (below).

WHAT KOBE SAW (Thu 2026-11-26, Thanksgiving)
1. Live scores are "way behind". CHI @ DET today: the real game was FINAL, and Pare still showed about 2:00 left.
2. On Home, finished games no longer show what they used to when you open the card: the stat sheet (PostGameBox player lines + Sleeper PPR), the summary/headline, and the "Game details" block (team stats, quarters, scoring-play timeline, win-prob line).
Check whether this happens on every surface (pare.gg in a phone browser, the iOS app, the installed PWA) or only some.

THE PROMISE THESE FEATURES WERE BUILT TO (from the dev notes; treat it as the spec)
- Live: phone polls /api/live/scoreboard every 5s inside the live window, server copy lives 10s, gzip, in-flight guard. Worst case ≈15s behind ESPN (LIVE_POLL_MS + LIVE_TTL_MS ≤ 15_000, enforced by a test). Last-good STALE + backoff on ESPN failure.
- Live card: clock + down & distance lines (situation) while state === 'in'.
- Finished game: PostGameBox (top player lines, Sleeper pts_ppr gold number, headline) + collapsed "Game details" button under it (GameExtras from /api/live/summary: 11 team-stat rows, quarters, scoring plays, win prob, defenders, kickers, venue).

READ FIRST (in this order, build the "then vs now" picture before touching anything)
- CLAUDE.md, DATA_SOURCES.md §6
- docs/devnotes: 2026-09-14-schedule-card-scores-odds, 2026-10-03-home-neon-frame, 2026-10-04-standings-freshness, 2026-10-06-schedule-odds-freshness, 2026-10-12-live-scores-proxy, 2026-10-12-live-freshness, 2026-10-12-home-sleeper-ppr, 2026-10-23-game-details, 2026-10-23-live-situation, 2026-11-18-deploy-script, 2026-11-18-security-phase2-node24, 2026-11-19-security-phase3-headers, 2026-11-19-security-phase3-rate-limit, 2026-11-19-security-phase3-errors-health, 2026-11-24-leans-reorg, 2026-11-24-home-matchup-label
- docs/plans: 2026-10-12-live-scores-proxy.md, 2026-10-12-live-freshness.md, check-datacatalog-md-and-come-vivid-bunny.md (data rollout), docs/adr/2026-10-12-live-scores-proxy.md
- Code: lib/liveWindow.ts, lib/hooks/useLiveScores.ts, lib/hooks/useGameSummary.ts, lib/liveClient.ts, lib/espnLive.ts, lib/apiCache.ts (createLiveCache, createCallBudget), lib/espnScoreboard.ts, lib/gameSummary.ts, lib/gameExtras.ts, app/api/live/scoreboard/route.ts, app/api/live/summary/route.ts, components/schedule/ScheduleProvider.tsx, MatchupCard.tsx, PostGameBox.tsx, GameDetails.tsx, middleware.ts, lib/rateLimit.ts, next.config.ts, the service worker (public/sw.js or wherever it lives + where it's registered and NEXT_PUBLIC_ENABLE_SW)
- git log --no-pager --oneline -60 and git log --no-pager -p --since=2026-10-23 -- components/schedule lib/hooks lib/espnLive.ts lib/liveWindow.ts lib/apiCache.ts middleware.ts next.config.ts app/api/live

HYPOTHESES TO PROVE OR KILL (each gets PASS/FAIL + the command output that proves it; add any you find)
H1 Shared ESPN call budget starved. Every route that spends the createCallBudget in lib/espnLive.ts (or any other shared ESPN budget) — list them. Newer routes since 10-23 (leans market/data, prop engine, player game log, leaders boards, standings splits, last4, odds fallback) may burn the budget on game day → scoreboard goes STALE/backoff and summary fails. Count calls per minute per route on a busy page load.
H2 Cloudflare edge caching /api/live/*. Curl pare.gg (not localhost) and record cf-cache-status, age, cache-control, x-pare-cache. Idle-window responses carry long s-maxage (minutes); if the edge keeps one across kickoff or the final, everyone sees an old game. Check for any Cache Rule / rate-limit rule added in security phase 4.
H3 Service worker serving cached /api/live/*. Is the SW enabled in prod? Do its routes match /api/live/* (the old PWA strategy was 30 min fresh / 6 h stale for stats)? Does the iOS WKWebView or installed PWA keep an old SW?
H4 Client poll not running or stuck. shouldPollLive on a Thursday-afternoon holiday kickoff; where useLiveScores is mounted now; the in-flight guard — prove it's cleared in finally on timeout/abort/error, or one hung request freezes the poll forever; hidden-tab/refocus behavior in WKWebView.
H5 Our own rate limiter. middleware.ts now covers /api/:path*. Is /api/live/scoreboard in the general tier and /api/live/summary in the 60/min upstream tier? Many devices behind one home IP (phone, iPad, Shield, iOS app) or Cloudflare carrier IPs. What does the client do on a 429 — swallow it and freeze?
H6 ESPN itself (403/429/timeouts) → last-good forever. pm2 logs + X-Pare-Cache: STALE on prod. Is backoff capped and does it recover?
H7 Merge layer drops updates. ScheduleProvider differsLive / patchLiveMatchups after the live-situation change: can a state change (in → post) or a score/clock change be judged "no change" and skipped?
H8 Final-game box missing. (a) Curl /api/live/summary?event=<today's CHI/DET id> and one older final (last week) on prod and on a local prod build: status, keys (byAbbr, headline, extras), size, x-pare-cache. (b) Did the 11-24 MatchupCard changes (mode="link", aria-label removal, accordion) or leans-reorg stop rendering PostGameBox / GameDetails on Home? (c) Is the box hidden because the card still thinks the game is live (H1–H7 upstream)? Separate "today's game only" from "every final".
H9 Prod isn't the code we think. /api/health commit vs origin/main; ~/pare-releases/deploy-history.log; Node 24 + release-folder deploy (in-memory caches, cwd, env such as NEXT_PUBLIC_* baked at build time).

MEASUREMENT (machine-only, no browser)
- Throwaway probe in docs/plans/2026-11-26-live-audit/lag-probe.mjs: every 5s for 3 min, fetch pare.gg /api/live/scoreboard AND ESPN's scoreboard directly; per live game log clock, period, state, score from both + our headers. Output a table: avg / worst lag in seconds, and how many ticks Pare was a different state than ESPN. Save raw output to lag-probe.json. Today still has later Thanksgiving games — run it while one is live. If nothing is live when you run, say so and fall back to fixture + fake-clock tests that replay a final.
- If you can't reach the Mac mini's pm2 logs from this machine, don't guess: put a Mac command box in the report for Kobe to run and paste back.

OUTPUT
- Report: docs/plans/2026-11-26-live-audit.md
  1. Then vs now table: each feature above → what the dev notes promised → what prod does today (with evidence).
  2. Hypotheses H1–H9 (+ new ones): PASS/FAIL, evidence, confidence.
  3. Root cause(s) in plain words, ranked. Say clearly if symptom 2 is caused by symptom 1.
  4. Fix plan (NOT built): phases, files, why, and a ready-to-paste /goal per phase with machine-checkable done-conditions, a regression test for each root cause (e.g. "final within 15s of ESPN", "summary renders on every final"), commit per phase.
- Evidence (curl outputs, header dumps, probe results): docs/plans/2026-11-26-live-audit/
- Commit only the docs ("docs(plans): live + game details audit"), local only. Then stop and wait.

RULES
Follow CLAUDE.md. No app-code edits. No browser screenshots or browser automation. Keep ESPN calls polite (the probe is ≤1 req/5s). No push, no merge, no deploy. If code contradicts the dev notes, the code is the truth — report the drift instead of guessing.

FINAL REPORT (in chat)
Top root cause in 2–3 lines; the then-vs-now table; the key snippet that proves the bug with a short micro-learning + small analogy; the proposed fix order; a Mac command box (cd ~/Pare first; pm2 logs pare --lines 200 --nostream; tail ~/pare-releases/deploy-history.log; curl -s https://pare.gg/api/health) if you still need Mac evidence; a PowerShell box (one command per line, no &&) only if Kobe needs to run something on the PC.
