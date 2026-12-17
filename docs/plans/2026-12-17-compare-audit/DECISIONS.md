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

_(Kobe fills in.)_
