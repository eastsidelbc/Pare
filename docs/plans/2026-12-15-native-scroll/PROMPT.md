# Resume prompt (paste into a fresh session)

Work in the worktree `C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap`. Don't touch the main `Pare` folder; it has another session's uncommitted work. Run `git fetch`, switch to `main`, pull, and branch off `origin/main` for each phase.

Read, in order:
1. `docs/plans/2026-12-15-native-scroll/HANDOFF.md` (where we are)
2. `docs/plans/2026-12-15-native-scroll.md` (the plan + the navigation contract; `docs/design-system.md` §10)
3. `docs/plans/2026-12-15-native-scroll/AUDIT.md` (findings with file:line)
4. `docs/devnotes/2026-12-15-native-scroll-standings.md` and `docs/devnotes/2026-12-15-floating-nav-pill.md` (what phase 1 built: `PageShell`, `BackButton`, the `html:has(.doc-scroll)` gate, the floating pill)

Status: Standings is on document scroll and Kobe confirmed it on device (Safari toolbar shrinks, page fills behind it, pill floats above). **Go for the whole plan (Kobe, 2026-12-15): "let's do the rest of the site".**

Do the next phase in HANDOFF.md, one phase per session: own branch off `origin/main` → build on the shared pieces (no page-local scroll fixes) → `npm run verify` → ship (merge, push, CI, deploy on the Mac) → Kobe checks on device. Order: phase 2 (navigation foundations + pushed screens + nav pill glass) → 3 Leaders → 4 My Team → 5 Leans → 1b + 6 Home → 7 Compare → 8 data / loading → 9 iOS app → 10 cleanup.
