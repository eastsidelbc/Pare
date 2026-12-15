# Resume prompts: native navigation

Decided 2026-12-15 (Kobe): phases 2–7 run in **two batches**. One coordinator session per batch;
each phase runs in its **own fresh subagent** (clean context = the `/clear` between phases). Kobe
checks on device after each batch. This is a deliberate exception to "one phase per session"
(`DECISIONS.md`).

## Coordinator (the session Kobe starts)

1. Work in the worktree `C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap`. Never touch the main
   `Pare` folder (another session's uncommitted work). `git fetch`, `git switch main`, `git pull --ff-only`.
2. Read only `docs/plans/2026-12-15-native-scroll/HANDOFF.md` (stay lean: the subagents read the rest).
3. For each phase of the batch, in order: spawn **one** fresh `general-purpose` agent (Agent tool,
   foreground, not a fork) with the **Phase agent brief** below, filling in the phase number. Wait for
   it. Read its report and `HANDOFF.md`. Continue only if the report says shipped + health shows the
   new commit. Otherwise stop the batch and tell Kobe (what failed, where, the agent's suggestion).
4. Between phases, send Kobe one line: phase N shipped (commit, what to look at on the phone).
5. At the end of the batch: one short summary for Kobe (per phase: commit, what changed, what to
   check on iPhone Safari / home-screen app / iOS app / iPad), then stop. Kobe checks on device.

**Batch A:** phase 2 (navigation foundations + pushed screens + nav pill glass) → 3 Leaders → 4 My Team → 5 Leans.
**Batch B:** phase 6 Home (includes 1b: no replayed card animations, neighbor weeks preloaded) → 7 Compare → **final review agent** (brief below).

## Phase agent brief (paste into each subagent, fill in N)

> You are doing phase N of Pare's native-navigation plan, alone, in a fresh context. Worktree:
> `C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap` (never the main `Pare` folder). Follow the
> repo `CLAUDE.md` and `~/.claude/CLAUDE.md` rules.
> Read: `docs/plans/2026-12-15-native-scroll/HANDOFF.md`, the plan `docs/plans/2026-12-15-native-scroll.md`
> (phase N + the navigation contract; also `docs/design-system.md` §10), `AUDIT.md` (file:line
> findings), `DECISIONS.md`, and the dev notes `docs/devnotes/2026-12-15-native-scroll-standings.md` +
> `docs/devnotes/2026-12-15-floating-nav-pill.md` (shared pieces: `PageShell`, `BackButton`, the
> `html:has(.doc-scroll)` gate, the floating pill).
> Do: branch off `origin/main` → build phase N on the shared pieces (no page-local scroll fixes;
> end with less scroll/nav code than you started; dead code → `_to-delete/<date>-<what>/`) → grow
> `e2e/navigation.spec.ts` for this phase (Chromium + WebKit projects) + unit tests → `npm run verify`
> until every step is ✓ → CHANGELOG bullet + dev note `docs/devnotes/YYYY-MM-DD-native-scroll-phase-N.md`
> → update `HANDOFF.md` (status, next phase) → ship per `CLAUDE.md` "Claude ships it" (pull main,
> merge `--no-ff --no-edit`, push, wait for CI green over `ssh mac-mini`, deploy on the Mac, confirm
> `/api/health` shows the new commit).
> **Stop without shipping** and report if: verify fails and you can't fix it cleanly, CI is red, a merge
> conflict, deploy refuses or rolls back, the phase needs a decision the plan doesn't cover, or it would
> touch the data layer / hook signatures / ranking math (phase 8 territory).
> Report back in ≤ 15 lines: shipped yes/no, commit, verify summary, what changed for the user, what
> Kobe should check on device, open risks.

## Final review agent brief (end of batch B)

> Fresh review of Pare's native-navigation phases 1–7 in `C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap`
> (main, pulled). Read `HANDOFF.md`, the plan + contract (`docs/design-system.md` §10), and the phase dev
> notes. Check every page against each contract rule (document scroll except Compare, sticky header +
> `--header-h`, Back on pushed screens, tab memory + tab-tap rules, kept spot and view state, scroll
> lock in sheets, nothing fixed spanning the bottom edge). Run `npm run verify` once. Report, don't
> fix: gaps by severity with file:line, leftover dead code for phase 10, docs that went stale.

## Single phase (fallback, one phase per session)

Same as the phase agent brief, run directly in the session for the next phase in `HANDOFF.md`.

## After batch B

Phase 8 (data + loading) needs Kobe's OK first (data layer). Phase 9 (iOS app) runs on the Mac.
Phase 10 (cleanup) last. One session each.
