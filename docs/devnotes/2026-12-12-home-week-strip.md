# 2026-12-12 — Home header: week strip + Standings pill

Branch: (set when committed)

## Why

The Home header packed title, ★, Standings icon, `‹ Week N ▾ ›` and the gear into one 52px row. The
Standings icon was an unlabeled glyph that read like a control, and "Week N" repeated what the list
dividers already say. Mockup round picked **Option C** (Standings pill in the pinned row, week strip
as a collapsing second row).

## What changed

- `components/schedule/WeekStrip.tsx` (new): 18 swipeable chips (week number + start date), active chip
  gold and auto-centered (not while the finger is on the strip), dot on the live NFL week, snap + edge fade.
- `components/schedule/WeekControl.tsx`: now just the `Weeks ▾` picker (dropdown unchanged). Removed `‹ ›`
  and the `onStep` prop.
- `components/schedule/ScheduleScreen.tsx`: header is two rows.
  - Row 1 (pinned): `Pare NFL`, **Standings** pill, ★, gear.
  - Row 2: strip + picker, an absolutely positioned overlay under row 1 (never part of the scroller's
    layout, so hiding it cannot shift the games or break prepend anchoring).
  - Collapse logic in the existing rAF `onScroll`: hide after 10px of scroll down, show after 10px up,
    always shown within 24px of the top. Programmatic scrolls (mount restore, initial snap, prepend
    anchor, Fix C, instant jump) re-anchor instead of toggling; chip/picker jumps reveal the strip.
  - `main` gets `scrollPaddingTop` and the inner top padding grows by the strip height.
- `app/globals.css`: `.week-strip-row` slide (transform/opacity, reduced-motion aware).
- `e2e/home.spec.ts`: header + strip tests.

## How it was verified

`tsc --noEmit` and `npm run verify`'s lint step: clean. Unit tests, build, e2e and screenshots were NOT run
(the session's shell is Linux and your `node_modules` has Windows binaries, so rollup won't load). Run on
your PC:

```
npm run verify -- e2e/home.spec.ts
```

Also eyeball at 393 and 834 widths: strip hides/returns, tapping a chip jumps and keeps the strip
visible, "Weeks ▾" opens the list, no flicker on a far jump (e.g. 14 → 3). If CSS looks stale in dev,
`npm run dev:clean`.
