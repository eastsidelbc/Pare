# Decisions: Compare audit

Plan: [`../2026-12-17-compare-audit.md`](../2026-12-17-compare-audit.md) · Mockups: [`mockup-phone.html`](mockup-phone.html)
(iPhone 393) · [`mockup-ipad.html`](mockup-ipad.html) (iPad 834). Open them in a browser.

## Decided (carried over, not re-opened)

- **Compare moves to document scroll** so iOS Safari's toolbar collapses (Kobe, 2026-12-16). Reverses
  native-scroll DECISIONS #3. Root cause confirmed: Safari only; the home-screen app is fine.
- **The pager stays:** swipe between comparisons on phone, between pages of four on iPad (hard constraint).
- **Compare keeps each pane's spot** (Kobe, 2026-12-16, nav-simplify).

## To pick (recommendation first)

**C1. Header: what sticks when the page scrolls?**
- **H1 · tip + tabs both stick (recommended).** Looks identical to today at rest; the tab bar just moves into the
  sticky header. Smallest change.
- **H2 · tabs stick, the tip scrolls away.** +40 px of stats while scrolled. The tip moves under the tabs (a look
  change). Easy follow-up later if you want it.

**C2. Page spot while swiping**
- **S-B · each page keeps its own spot (recommended).** Matches your 2026-12-16 call. ~40 lines: a spot map plus one
  shift on the neighbor while it's on screen. Device risk: a one-frame flicker if the landing swap is late (measured
  with a frame probe in the build).
- **S-A · one spot for every page.** You land on the same section of the next matchup. ~0 code, but jumps when the
  next page is shorter, and it reopens the 2026-12-16 call. Fallback only if S-B misbehaves on a device.

**C3. iPad page dots** (today: under the grid, 7 px, below 44 pt)
- **D1 · in the sticky header row, right side, 44 × 44 each (recommended).** Always visible, covers nothing.
- **D2 · glass capsule floating above the nav pill** (iOS home-screen style). Covers cards; needs more nav reserve.
- **D3 · after the grid, in the flow.** Zero code; you only see them at the end of the page.

**C4. Build order:** one shared `SwipePager` first (phase 1, no visible change, fixes O2 + O3), then the scroll move
(phase 2), then cleanup (phase 3). **Rec: yes.** The other order builds the new scroll model twice (phone + iPad).

**C5. Cleanup scope (phase 3):** O5 dead props, O6 44 pt targets + keyboard chips, O7 tip text 11 px, O8 metric sheet
mounted on first open, O9 dev logs out, O10 error state. **Rec: all six.** O11–O13 skipped unless profiled (O12
touches display-mode code: your OK needed).

## Answered

Kobe, 2026-12-17: "go wherever order you would like", with the rule that Pare runs native and fast on Safari, iPad
needs no extras, and no "min-maxing" (if Safari can't do something, accept it rather than add code to beat it). So the
zero-code native options win over the plan's original recommendations:

- **C1 = H1** (tip + tabs both stick: they move into PageShell's sticky header). Unchanged.
- **C2 = S-A** (one window scroll for every page; a swipe shows the next comparison at the same scrollY, the browser
  clamps when it's shorter). **Reverses the 2026-12-16 "Compare keeps each pane's spot" call** — deliberate: S-B's
  per-page spot map + neighbor transform (~40 lines, a frame-flicker risk) is exactly the extra code Kobe ruled out.
  The window spot itself is still kept on tab return (usePlace, like every tab).
- **C3 = D3** (dots stay after the grid, in the flow). Zero code. They become 44 pt in phase 3 (O6, a standard, not an extra).
- **C4 = yes** (phase 1 pager first: done, branch `feat/compare-pager`).
- **C5 = all six** (O5–O10). O10 keeps it simple: reuse the existing error-card pattern, no new design round.
- Safari keeping its toolbar collapsed after a programmatic scroll = platform behavior, reported, not worked around.
- **Batch exception (2026-12-17):** Kobe wants phases 2 + 3 in one go. A coordinator session runs each phase in a fresh
  subagent (clean context = the `/clear` between phases), each verified and shipped before the next (`PROMPT.md`).
- **Footer kept on Compare — agent's call, Kobe to confirm** (review fixes, 2026-12-17). Phase 2 put Compare on the
  one `PageShell`, footer included (hidden in the iOS app). The pager's minimum height now subtracts `<main>`'s nav
  padding (`--nav-reserve` + 16), so a short comparison scrolls only the footer on the web and nothing in the app
  (it used to scroll ~100–145 px of empty space). Keeping the footer = one shell for every page; dropping it on
  Compare would be a per-page exception. Dev note: `docs/devnotes/2026-12-17-compare-review-fixes.md`.
- **Device check (Kobe, 2026-12-17):** footer on Compare **confirmed** (keep). PG / L4 / TOT → **one switch per
  comparison**, a row under the team names, driving Offense + Defense together (picked from three mockups: under the
  names / Offense header only / global in the sticky header); full 44 × 44 zones in its own row. Minors: "do what's
  recommended" → fixed "New" chip width, iPad inactive dot contrast, sub-11 px text (blank picker, week pills, team
  selector); **accepted** iPad remove tab 22 wide (no room) and the WebKit swipe e2e skip. Dev note:
  `docs/devnotes/2026-12-17-compare-device-check.md`.
- **Toggle placement, revised (Kobe, 2026-12-17, after seeing the row):** PG / L4 / TOT goes back inside the cards,
  centered in **both** headers (between the label and STATS), the two copies in sync (one mode per comparison). Headers
  grow 28 → 44 px to keep full 44 × 44 zones. Dev note: `docs/devnotes/2026-12-17-compare-toggle-in-cards.md`.
- **Toggle size (Kobe, 2026-12-17):** "way smaller… the original size, but centered", no pill, active bolder. Headers
  back to 28 px; 44 × 44 zones kept by running each zone down over the first row's stat name (not tappable), not by
  a taller header. Dev note: `docs/devnotes/2026-12-17-compare-toggle-slim.md`.
