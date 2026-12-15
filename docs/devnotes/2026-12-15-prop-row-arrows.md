# Prop cards: right-side arrows, over / under split, weather strip + scheduled price log (2026-12-15)

Branch `ui/prop-row-arrows`. Plan: `docs/plans/2026-12-14-prop-row-arrows.md` (decisions + handoff in its folder).
Mockup: canvas "Prop cards: weather on top, over/under split, right-side arrows" — Kobe picked **A + weather**.

## Why

Kobe, before Round 05 research: the grey corner ▲ / ▼ badges were easy to miss and didn't say which way the
data leaned overall on no-lean props (JAX RB receptions, anytime TDs). He wanted colored arrows on the right,
an over / under % with the tally, and the game's weather on the card.

## What changed

- **Row icons** — `components/leans/CheckRows.tsx`: `CornerBadge` → `RowIcon`, an 18px tinted circle after the
  value. Rows dense (Kobe's mockup comments): `CheckStack` = one `WHY_BOX` per group, hairline dividers, no gaps;
  page rows 44px (buttons), preview rows 36px. ▲ `--green` / ▼ `--red` (no lean + Data only), ✓ `--green` / ⚠ `--subtext` (lean). sr-only words kept.
  Prop page legend colors match (`PropChecksView.tsx`).
- **Split** — `lib/leans/propChecks/core.ts`: `Tally` gains `total` + `upPct`; caption `tallyText()`
  ("5 of 7 data points point over · not tested", "Split evenly: …", "No data points point either way · …").
  Votes unchanged (one per idea, facts never count). `PropCard.tsx` `TallySplit` renders it under the header.
- **Weather** — `lib/leans/weather.ts` (`weatherFact`: pregame only, indoor first, rounded) +
  `components/leans/WeatherStrip.tsx`; passed from `GameView.tsx` (every card) and `PropScreen.tsx` →
  `PropChecksView` / `PropDetailView` → `PropBody`.
  - Outdoor shows the stadium on line 1 (Kobe, after the mockup), weather on line 2.
  - ESPN's forecast has gusts, no steady wind → "Gusts N mph" (the mockup's "Wind" dropped).
  - Indoors: the site summary has no roof flag and dome games have no forecast, so `marketServer.ts` reads
    Core `venues/{id}.indoor` once per stadium per server process (successes only, capped 64). Failure → strip
    shows the forecast if any, else nothing. `market.ts` venue gains `indoor`.
- **Price log scheduled** — `scripts/leans-price-log.ts --current` (ESPN's current regular-season week + next;
  exits 0 off-season), wrapper `scripts/leans-price-log.sh`, pm2 app `leans-price-log` in `ecosystem.config.cjs`
  (`0 11,14,18 * * 0,1,2,4,6`, Mac Central time, `autorestart: false`).
- **Tunnel config** — `ecosystem.config.cjs` `pare-tunnel` now matches what the Mac has run since the
  2026-11-20 rotation (dashboard tunnel, `--token-file`); it was an uncommitted edit on the Mac. Path only, no secret.
- Docs: `docs/design-system.md` §9.5 (prop card + Round 04 rows), `docs/data-catalog.md` (Core venues indoor,
  `gameInfo.venue.id`).

## Verified

- `tsc`, eslint, vitest (tally %, tie / zero wording, split render + colors, weather fact + strip, market venue).
- `--current --dry-run` on the PC: picked 2026 weeks 14 + 15 (ESPN numbering), rows counted per game, nothing written.
- `npm run verify` — see the commit / final report.

## Risks

- Green / red on an untested split can read as "bet this". Kobe's call; caption says "not tested" and the
  split never appears beside a lean (DECISIONS #2–3).
- Game screen repeats the same weather on every card of that game (DECISIONS #8).
- Price log: ~15 runs / week × 2 weeks of props from ESPN Core; idempotent, 4 games at a time, 429 backoff.
