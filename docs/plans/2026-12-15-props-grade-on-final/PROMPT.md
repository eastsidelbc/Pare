# Resume prompt (paste into a fresh session)

Build the plan `docs/plans/2026-12-15-props-grade-on-final.md` (decisions in
`docs/plans/2026-12-15-props-grade-on-final/DECISIONS.md`, status in `HANDOFF.md` there).

Goal: Leans props get graded (Hit / Miss / Push / DNP + the week's Props record) about 30–40 min
after their game ends, instead of waiting for ESPN's Tuesday week flip.

Before coding:
1. Read CLAUDE.md, the plan, and DECISIONS.md.
2. Ask Kobe D4 (a "provisional" label until Tuesday, or none). If he picks a label → one quick
   mockup round first.
3. Create branch `fix/props-grade-on-final` from `main`.

Then build sections 1–6 of the plan, add the tests listed, run `npm run verify` until all ✓,
write CHANGELOG + dev note + DATA_SOURCES §7 update, set HANDOFF.md to done, and wait for Kobe's
UI check before shipping.
