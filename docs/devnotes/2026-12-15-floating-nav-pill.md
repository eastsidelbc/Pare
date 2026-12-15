# Floating nav pill: the page runs behind Safari's toolbar

Date: 2026-12-15 · Branch: `fix/floating-nav-pill` · Tests that found it: [`2026-12-15-nonav-safari-test.md`](2026-12-15-nonav-safari-test.md) · Plan: [`../plans/2026-12-15-native-scroll.md`](../plans/2026-12-15-native-scroll.md)

## Why

After native-scroll phase 1, Safari's toolbar shrank on Standings, but iOS 26 Safari kept a solid dark strip under it, so the page never filled the screen the way apple.com does. `?nonav=1` proved the bottom nav was the cause; `?navfloat=1` proved a pill pinned on its own fixes it with CSS only (readings in the test note). Kobe approved making it permanent and wants the whole site to behave this way.

## What changed

- `components/BottomNav.tsx`: the `<nav>` capsule is the fixed element (`fixed inset-x-0 mx-auto w-max`, `bottom: var(--nav-bottom)`); the full-width click-through holder on `bottom: 0` is gone. Same look and position.
- Test switches removed: inline script in `app/layout.tsx`, rules in `app/globals.css`, `components/debug/NavFloatReadout.tsx` (staged in `_to-delete/2026-12-15-navfloat-readout/`), their e2e tests.
- `e2e/navigation.spec.ts`: guard test: nothing fixed / sticky spans ≥ 80% width within 10px of the bottom edge, and the pill floats ≥ 10px above it.
- `docs/design-system.md` Nav row: "pinned on its own, never inside a full-width bar on the bottom edge".

## Scope

- The nav change applies to every page now.
- The page filling behind Safari's toolbar only happens on pages that scroll the document: Standings today. Leaders, My Team, Leans, Home move in plan phases 3–6; Compare stays fit-screen (plan decision 3).

## Verified

- `npm run verify` (2026-12-15): typecheck, lint, unit, build, 151 browser tests (Chromium + WebKit navigation spec incl. the new guard) ✓.
- Device: Kobe confirmed the behavior in Safari with `?navfloat=1`. Still to check after deploy: home-screen app and iOS app (no Safari toolbar there; pill should sit where it always did).

## Open risks

- Safari's rules for this are community-measured, not documented by Apple; a future iOS could change them. The e2e guard keeps us from reintroducing a full-width bottom bar.
