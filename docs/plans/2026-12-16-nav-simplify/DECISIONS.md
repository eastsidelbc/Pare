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

## H. tap row look (2026-12-16)

Mockups (open in a browser; iPhone 393 px: resting, loading, after a load, error, week 1; iPad 834 px: first three):
[`h-mockup-a.html`](h-mockup-a.html) · [`h-mockup-b.html`](h-mockup-b.html) · [`h-mockup-c.html`](h-mockup-c.html).
Same behavior in all three: the row is the first thing in Home's week list; a tap adds the earlier week directly
**under** the row (above the weeks already there), so the row stays where your finger was and nothing above the
screen moves. The row then names the week before that. No row once week 1 is loaded.

- **A · Divider link.** "↑ WEEK 6" styled like a week divider, in `--subtext`, full-width 44px.
- **B · Glass capsule.** Centered 44px capsule on the header glass recipe (`--nav-bg` + `--glass-edge`, fully
  round), white 13px/700 "Week 6" with a gold-bright ↑. Same look as the Standings pill.
- **C · Dashed ghost card.** Full-width 56px card, dashed gold edge + 5% gold fill ("Pick your teams" recipe),
  "Show Week 6" + "Earlier games".

| Standard | A | B | C |
|---|---|---|---|
| 44pt target | ✓ full width × 44 | ✓ 44 tall, ≥ 168 wide | ✓ full width × 56 |
| 11pt min text | ✓ 13px | ✓ 13px | ✓ 14 / 11px |
| Text contrast (4.5:1) | ✓ `--subtext` 7.58, ↑ 12.24 | ✓ `--text` 18.65, ↑ 12.86, loading `--subtext` 7.97 | ✓ 16.19 / 6.92 |
| UI edge (3:1) | n/a (text only) | glass edge 1.35:1, same as every header capsule; the text label carries the control (no edge needed under WCAG 1.4.11) | ✓ dashed gold 3.73 |
| Design system | ✗ a label look on a control (§9 type roles: labels aren't tappable) | ✓ the glass-toggle recipe (§9.7), centered like a control | ✗ same recipe as "Pick your teams": two dashed gold cards stacked in the current week with no teams picked |
| Reduced motion | ✓ hairline sweep off | ✓ shimmer off | ✓ shimmer off |
| Long text at 393px | ✓ | ✓ "Week 18 didn’t load · Retry" ≈ 210 of 361 px | ✓ |
| Weight on screen | lightest, easy to miss | light, reads as a button | heaviest (56 + 10 px) |

**Recommendation: B.** It reads as a button without shouting, reuses a recipe the header already has, and loading /
error fit in the same capsule with no layout jump (min width 168 px, fixed 44 px height). A is too easy to read as a
heading; C competes with the "Pick your teams" prompt.

**Picked: B (Claude, one-shot run; Kobe can swap).** Loading = "Loading Week 6…" in `--subtext` with the skeleton
shimmer (off under reduced motion); error = "Week 6 didn’t load · Retry" (Retry gold-bright), tap again retries.
