# Resume prompts: Compare audit

## The audit (done 2026-12-17)

Read CLAUDE.md, docs/design-system.md §10, docs/devnotes/2026-12-15-native-scroll-phase-7.md and
docs/devnotes/2026-12-16-nav-followups.md. Compare audit + plan, worktree C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap,
new branch off origin/main. Approved by Kobe 2026-12-16: move Compare to document scroll so iOS Safari's toolbar
collapses like every other tab. HARD CONSTRAINT: keep the multi-page pager (phone swipe, iPad pages). (1) Design how the
window scrolls while the pager still swipes sideways, with mockup rounds at iPhone 393 + iPad 834, a scorecard and a
recommendation. (2) Optimize Compare: renders/memo, bundle, data fetches, dead code, duplicate layout paths. No code
changes until Kobe picks.

## Phase 1 (done 2026-12-17, branch `feat/compare-pager`)

```
Read docs/plans/2026-12-17-compare-audit.md and docs/plans/2026-12-17-compare-audit/DECISIONS.md (Kobe's answers).
Worktree C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap, new branch off origin/main. Build phase 1 only: one shared
SwipePager for phone + iPad (O1, no visible change), shared usePaneHandlers (O3), iPad page follows the active
comparison (O2). Still fit mode. Add e2e (swipe phone + iPad, deep link to a 5th comparison on iPad), npm run verify,
CHANGELOG bullet + dev note, then stop.
```

## Next: phase 2 (after Kobe answers C1–C3 in DECISIONS.md and okays phase 1)

```
Read docs/plans/2026-12-17-compare-audit.md, docs/plans/2026-12-17-compare-audit/DECISIONS.md (Kobe's answers) and
HANDOFF.md, plus docs/devnotes/2026-12-17-compare-pager.md. Worktree C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap,
new branch off origin/main (phase 1 merged). Build phase 2 only: Compare on PageShell document mode, tab bar into the
sticky header (C1), each page keeps its own spot in SwipePager (C2), iPad dots in the header (C3), delete the fit
scaffolding (O4), contract §10 rules 1 + 10, ADR addendum, CLAUDE.md navigation line. Rewrite the e2e "Compare fits the
screen (phase 7)" suite; frame probe for the landing swap. npm run verify, CHANGELOG bullet + dev note, then stop.
```
