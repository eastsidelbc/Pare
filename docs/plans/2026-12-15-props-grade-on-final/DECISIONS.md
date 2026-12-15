# Decisions — props grade on final

| # | Decision | Status | Why / alternatives |
|---|---|---|---|
| D0 | Grade current-week props from **Sleeper** week lines (same feed as the Home box score), not the ESPN box score + `athleteMatch`. | Proposed by Claude, Kobe said "perfect" 2026-12-15 | Sleeper is already the grading source for completed weeks → same numbers before and after Tuesday. ESPN route = new id-mapping path. |
| D1 | Separate `bundle.live` field, **not** appended to `players[].games`. | Proposed | Keeps partial weeks out of hit rates, ranks, FPA, role tables, and the player page. Alternative (append to games) risks look-ahead anywhere a consumer doesn't cut by week. |
| D2 | ~~A game counts once `post` **and** seen final ≥ 20 min (server memory).~~ → **`post` AND ≥ 3h30 past kickoff (stateless).** | **Changed by Kobe, 2026-12-15** — "open the app → final games already graded, no matter what". | Memory clock only ran when someone opened Leans and reset on every deploy. 3h30 ≈ 25 min after a normal (~3h05) game; OT / delayed games grade at the final (Tuesday re-grades). |
| D3 | Leans-only Sleeper cache keyed by the settled game ids. | Proposed | The shared in-progress cache (30 min) can hold Q4 lines after the final. |
| D4 | **No** "provisional" label on early results. | **Kobe, 2026-12-15** | Picked the recommendation: corrections that flip a result are rare; a label would add noise to every row all week. No mockup round needed. |
| D5 | Open tab refresh after 10 min on return, no polling. Built inside `useLeansBundle` with `isDataStale` + visibility / `pageshow` (not `useRefreshOnReturn` itself — it calls `router.refresh()`, server pages only; Leans fetches client-side). | Built 2026-12-15 | Matches Standings / Leaders. No loops on a resting screen (§9.8). |
