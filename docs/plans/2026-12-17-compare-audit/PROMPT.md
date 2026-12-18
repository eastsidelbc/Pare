# Resume prompts: Compare audit

Phase 1 shipped 2026-12-17 (`3c2ad33`, branch `feat/compare-pager`). Picks are in `DECISIONS.md` → **H1 + S-A + D3,
C5 all**. Where the plan still says S-B or D1, `DECISIONS.md` wins: no per-page spot map, no neighbor shift, dots
stay after the grid.

## One-shot batch: phase 2 → phase 3 → final review (the prompt Kobe pastes)

```
Read docs/plans/2026-12-17-compare-audit/HANDOFF.md and run the "Coordinator" steps in
docs/plans/2026-12-17-compare-audit/PROMPT.md: phase 2, then phase 3, then the final review, each in its own fresh
subagent, each verified and shipped before the next. Stop and tell me if anything fails.
```

## Coordinator (the session Kobe starts)

1. Worktree `C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap` only, never the main `Pare` folder (another
   session's uncommitted work). `git fetch origin`.
2. Read only `HANDOFF.md` (stay lean: the agents read the rest).
3. For phase 2, then phase 3: spawn **one** fresh `general-purpose` agent (Agent tool, foreground, not a fork) with
   the **Phase agent brief** below, N filled in. Read its report + `HANDOFF.md`. Continue only if it says shipped and
   `/api/health` shows its commit; otherwise stop and tell Kobe (what failed, where, the agent's suggestion).
4. Between phases: one line to Kobe (phase N shipped, commit, what to look at).
5. Then the **Final review agent**. Its Critical/Important findings: one fix agent (same phase brief, "phase = review
   fixes"), shipped the same way. Minors → listed for Kobe.
6. End: short summary per phase (commit, what changed, what to check on iPhone Safari / home-screen app / iOS app /
   iPad), the CHANGELOG bullets + dev note paths, then stop.

## Phase agent brief (fill in N)

> You are doing phase N of Pare's Compare audit, alone, in a fresh context. Worktree
> `C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap` (never the main `Pare` folder). Follow the repo `CLAUDE.md`
> and `~/.claude/CLAUDE.md`. Rule for every call: native + fast on Safari, no "min-maxing" — when Safari can't do
> something, accept it and say so; don't add code to beat it. End with less scroll code than you started.
> Read: `docs/plans/2026-12-17-compare-audit/HANDOFF.md`, the plan `docs/plans/2026-12-17-compare-audit.md` (Part 1
> mechanics, Part 2 findings, build plan phase N), `DECISIONS.md` (**wins over the plan**), `docs/design-system.md`
> §10, dev note `docs/devnotes/2026-12-17-compare-pager.md` (the shared `SwipePager`, `usePaneHandlers`, `pager.ts`).
>
> **Phase 2 (document scroll, H1 + S-A + D3):** Compare on `PageShell` document mode; `CompareTicker` + `CompareTabBar`
> both in the sticky header (phone). `SwipePager`: the active page is in flow and alone sets the page height; neighbors
> `height: 0`, content overflowing, cut by the wrapper's `overflow: clip` (not hidden); wrapper `min-height:
> calc(100svh - var(--header-h))`. One window scroll for all pages (S-A): no spot map, no transforms, no `scrollTo` on
> landing — the browser clamps. iPad: same pager, pages of four, dots stay after the grid (D3). Delete the fit
> scaffolding (O4: PageShell fit mode, `usePlace`/`place.ts` pane spots, BottomNav `[data-scroll-pane]` loop, the
> `html:has([data-shell='fit'])` bounce rule, MobileCompareLayout `full` scroller, BlankComparePicker + CompareQuadrants
> scroll boxes) → `_to-delete/<date>-<what>/` where a whole file goes. Tap Compare on Compare → window top; tab return
> → window spot (usePlace, like every tab). Ambient pause keeps working (window scroll listener). Docs: contract §10
> rules 1 + 10 (Compare's exception gone), ADR `docs/adr/2026-12-15-native-navigation.md` addendum, the CLAUDE.md
> navigation line (edit in place, no new lines). e2e: rewrite "Compare fits the screen (phase 7)" in
> `e2e/navigation.spec.ts` to "Compare scrolls the window and keeps the pager" (window scrolls, header sticks, swipe
> still works, tap Compare → top, tab return → spot, no fit bounce rule); keep `e2e/compare-pager.spec.ts` green.
>
> **Phase 3 (cleanup, C5 all):** O5 dead `ComparePane` props (`isMobile`, `isLoadingOffense`, `isLoadingDefense`) +
> the extra `useIsMobile()` · O6 44 pt targets (tab chip ×, "+", iPad dots, iPad remove tab) + tab chips as `button`
> with keyboard · O7 tip text 11 px · O8 metric sheet mounted on first open, kept after · O9 dev logs out
> (`CompareWorkspace` render log, `useRanking` `RANKING_DEBUG`) · O10 error state on the existing error-card pattern,
> retry = refetch (no new design). Don't touch ranking / display-mode / bar math or hook signatures beyond O5.
>
> Do: branch off `origin/main` → build → tests (unit + e2e for what changed) → full `npm run verify` until every step
> is ✓ → CHANGELOG bullet + dev note `docs/devnotes/YYYY-MM-DD-compare-phase-N.md` → update `HANDOFF.md` (status,
> next) → ship per the "Claude ships it" rule: from the worktree `git fetch origin` → `git switch --detach origin/main`
> → `git merge --no-ff --no-edit <branch>` → `git push origin HEAD:main` → `ssh mac-mini`, Node 24 PATH, `cd ~/Pare &&
> git pull --ff-only && npm run deploy < /dev/null` → confirm `/api/health` shows the new commit. No CI wait.
> **Stop without shipping** and report if: verify fails and you can't fix it cleanly, a merge conflict, deploy refuses
> or rolls back, or the phase needs a decision `DECISIONS.md` doesn't cover.
> Report in ≤ 15 lines: shipped yes/no, commit, verify summary, what changed for the user, what Kobe checks on device,
> open risks, platform limits accepted (not worked around).

## Final review agent brief

> Fresh review of Compare-audit phases 1–3 in `C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap` (main, pulled).
> Read `HANDOFF.md`, `DECISIONS.md`, the plan, contract §10, the phase dev notes. Check: Compare follows every
> contract rule (document scroll, sticky header + `--header-h`, tab memory + tab-tap, spot on return, scroll lock in
> sheets), the pager still swipes on phone + iPad, no fit-mode leftovers (`grep` `data-scroll-pane`, `data-pane-key`,
> `mode="fit"`, `panes`), 44 pt / 11 pt / contrast, any workaround that fights Safari instead of accepting it. Run
> `npm run verify` once. Report, don't fix: findings by severity with file:line, stale docs.
