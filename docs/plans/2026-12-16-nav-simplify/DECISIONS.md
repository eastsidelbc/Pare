# Decisions: navigation simplification

Plan: [`../2026-12-16-nav-simplify.md`](../2026-12-16-nav-simplify.md)

## Answered (Kobe, 2026-12-16): all three recommendations

- **D1 = keep the spot, fixed** (phases K + P).
- **D2 = tap row** ("↑ Week N−1"), mockup round first (phase H).
- **D3 = yes**, phase K may change the data hooks' initial state.
- **Bar for "native" (Kobe):** not Sleeper-app level. In iOS Safari, do the best that stays natural. When something left over is a platform limit (Safari toolbar, no scroll anchoring, WebKit quirks), report it as a platform issue; don't add workarounds for it.

## Options as asked

**D1. Tab returns: keep the spot (fixed) or drop it?**
- **Keep, fixed (recommended).** Kept data (K) + `scroll={false}` + restore before paint (P) puts you on the spot in
  the first frame, so nothing fights the browser. That's how native tab bars and Instagram-style apps behave. Cost:
  `usePlace` stays at ~90 lines (from 221).
- **Drop.** A tab tap always opens at the top. Back still keeps your place (the browser does that). Deletes `usePlace`
  except Back's fallback. But Leaders/Home lose your place on every tab switch, which breaks contract rule 3 (another
  tab → its last spot).

**D2. Home: earlier weeks load on scroll-up (today) or on a tap row?**
- **Tap row (recommended).** A "Week N−1" row at the top; tap loads that week above it. Your eyes are already at the
  top, so nothing needs anchoring. Deletes arm/settle/anchor/skeleton re-anchor (~70 lines, the riskiest Home code).
  Cost: one tap to see last week (the week strip still jumps anywhere). Mockup round first.
- **Keep scroll-up auto-load.** No UX change. Keeps the anchor math. Safari has no `overflow-anchor`, so it stays ours.

**D3. Phase K touches data hooks** (initial state only; no fetch, cache, timer or signature change). OK to build?

## Decided (carried over, not re-opened)

- Compare keeps each pane's spot (Kobe, 2026-12-16).
- Back = iOS per-tab stacks via `arrivals` (Kobe, 2026-12-16).
- Standings stays `force-dynamic` (instant standings, freshness table).
- Next 16 `<Activity>` = later, own plan (`next`/`react` bump).
