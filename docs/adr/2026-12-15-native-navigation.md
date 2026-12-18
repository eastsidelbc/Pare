# ADR: Native navigation (the document scrolls, one navigation contract)

## Date
2026-12-15

## Status
Accepted (2026-12-15, Kobe: "Approve recs, Standings first"). Rollout is phase by phase: plan `docs/plans/2026-12-15-native-scroll.md`.

## Context
Pare is built as a locked box: `body { overflow: hidden }` + `overscroll-behavior-y: none` (`app/globals.css`), and every page scrolls its own inner `<main>`. The audit (`docs/plans/2026-12-15-native-scroll/AUDIT.md`) found what that costs:

- iOS Safari only shrinks its toolbar when the **document** scrolls, so it never shrinks and a black bar sits behind it (A1).
- The page shell is copied 9 times, all sized from a JS-set `--app-h` (A2, A3).
- Each tab keeps (or loses) its scroll spot and filters its own way (B4, B5). Tab taps follow no rule (B3).
- Standings / About / Privacy have no back button, and the iOS app has swipe-back off, so you can get stuck (B1, B2).
- Six "keep the data" mechanisms with five timers, and no loading screens (C1, C2).

The old rule ("only the content region scrolls, no full-page scroll, no bounce", `CLAUDE.md` + `docs/design-system.md`) caused most of this. A rule change needs an ADR.

## Decision
The document scrolls, and every page follows one written **navigation contract** (`docs/design-system.md` §10): one scroller, every route belongs to a tab, fixed tab-tap rules, a back button on every pushed screen, scroll spot + view state + data kept per screen for the session, shared overlay scroll lock, native bounce. **Compare is the one exception:** it stays a fit-screen page (phone and iPad). *(Superseded 2026-12-17: Compare scrolls the document too — see the Addendum below.)*

## Consequences
- Safari's toolbar shrinks and Pare fills the screen. Back, momentum, bounce, status-bar tap to top all come from the platform.
- Shared pieces replace per-page code: `PageShell`, `BackButton`, route → tab map + tab memory, `usePlace`, `useScrollLock`, later one kept-data helper. Each phase must end with less scroll/nav code than it started with.
- Rollout is gradual: a CSS gate (`html:has(.doc-scroll) body { overflow: visible }`) lets moved pages scroll the document while unmoved pages keep the inner box. The gate, `body { overflow: hidden }` and the `--app-h` script are removed in cleanup.
- Once the document scrolls, sheets need a real scroll lock (iOS Safari is the hard case). Sticky elements and jump targets need one `--header-h` + `scroll-padding-top`.
- Next's own jump to top on push (`layout-router.js`) means a restore must run after it.
- Compare keeps the black bar behind Safari's toolbar. Accepted; revisit after the rollout. *(Fixed 2026-12-17 by the Addendum below.)*
- Playwright gets a WebKit project for the navigation tests (Chromium alone isn't Safari's engine). The device check stays the final word.

## Alternatives Considered
- **Keep the locked shell, patch per page** — no wide change, but Safari's toolbar can never shrink, and the per-page fixes keep conflicting. Rejected: it's what caused the audit findings.
- **Load all data at launch behind a splash** (Kobe's idea) — slower first screen, battery and data cost, stale by the time you look, more ESPN calls, and it doesn't fix the scroll spot. Rejected; native tab apps load a tab once and keep it.
- **JS class as the rollout gate** — would flash the old layout before hydration. Rejected for the CSS `:has()` gate.
- **Compare on document scroll too** — its panes and the iPad 2×2 are fit-screen by design. Kept as the exception. *(Reversed 2026-12-17 — see the Addendum below.)*

## Addendum (2026-12-17): Compare joins the document scroll
Compare's exception is gone (Kobe, 2026-12-16: iOS Safari's toolbar never collapsed on the fit-screen
page; picks in `docs/plans/2026-12-17-compare-audit/DECISIONS.md`). Compare is on `PageShell` like every
page: the tip and (phone) comparison tabs ride in the sticky header (H1); the shared `SwipePager` keeps
the swipe (phone: comparisons, iPad: pages of four) with the page on screen in flow and its neighbors
`height: 0`, cut by `overflow: clip`; one window spot for every page (S-A, reverses "Compare keeps each
pane's spot": a per-page spot map + neighbor shift was extra code for Safari to fight); iPad dots after
the grid (D3). Removed: `PageShell` fit mode, `usePlace` pane spots, the BottomNav pane loop and the
`html:has([data-shell='fit'])` bounce rule. Accepted platform behavior: Safari keeps its toolbar
collapsed after a programmatic scroll (tap Compare → top, a tab return) until you scroll up.
Plan: `docs/plans/2026-12-17-compare-audit.md` · Dev note: `docs/devnotes/2026-12-17-compare-phase-2.md`.

## Links
- Plan: `docs/plans/2026-12-15-native-scroll.md` · Audit: `docs/plans/2026-12-15-native-scroll/AUDIT.md` · Decisions: `docs/plans/2026-12-15-native-scroll/DECISIONS.md`
- Rules: `docs/design-system.md` §10 (contract), `CLAUDE.md` → Standing rules → App shell
- Dev Note: `docs/devnotes/2026-12-15-native-navigation-rules.md`
