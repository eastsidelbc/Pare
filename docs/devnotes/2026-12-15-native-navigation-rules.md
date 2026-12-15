# 2026-12-15 · Native navigation rules (phase 0, docs only)

Branch `plan/native-scroll` · Plan `docs/plans/2026-12-15-native-scroll.md` · ADR `docs/adr/2026-12-15-native-navigation.md`

## Why
The audit (`docs/plans/2026-12-15-native-scroll/AUDIT.md`) traced Safari's never-shrinking toolbar, lost scroll spots and filters, missing back buttons and the copied page shells to one written rule: "only the content region scrolls, no full-page scroll, no bounce". Kobe approved replacing it with one navigation contract (`DECISIONS.md`). Rule changes come before code, so phase 0 is docs only.

## What changed
- `docs/adr/2026-12-15-native-navigation.md` — the decision, consequences, rejected alternatives.
- `docs/design-system.md` — new §10 "Navigation contract" (10 rules + how unmoved pages behave during rollout); §9 item 9 now points to §10 instead of "only content scrolls".
- `CLAUDE.md` Standing rules — the "App shell" line replaced in place by the contract summary.
- Plan, audit, decisions and handoff from `plan/native-scroll` land on `main` with this merge.

## Verification
Docs only: no app code, nothing to build or deploy. Checked no other repo doc still states the old rule (`CLAUDE.md`, `design-system.md`, `VISION.md`, `ios/README.md`).

## Open risks
- The vault brain doc may still state the old rule; not changed (Kobe's call).
- Until each page moves, the contract describes the target and the old inner-scroll shell is still live; the §10 footer and the CLAUDE.md line say so.
- Phase 1 (Standings spike) is the go / no-go for the whole plan.
