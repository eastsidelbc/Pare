# Handoff: native navigation

**Status (2026-12-15):** phase 0 + phase 1 shipped (Standings on document scroll, `PageShell`, `BackButton`). Kobe's device check in Safari: toolbar shrinks ✓. Follow-up shipped `e585e1b`: nav pill pinned on its own so iOS 26 Safari runs the page behind its toolbar (`docs/devnotes/2026-12-15-floating-nav-pill.md`); Kobe: "Smooth", wants the whole site like this. Still to check: home-screen app + iOS app (pill position) and iPad. Kobe confirmed Standings on device: **go for the whole plan**. Next: **phase 2** (navigation foundations + pushed screens + nav pill glass), then 3 Leaders → 4 My Team → 5 Leans → 1b + 6 Home → 7 Compare (order in `DECISIONS.md`).

**Done before this plan:**
- Audit `05-bottom-gap-audit` (branch `audit/bottom-gap`, unmerged).
- Test page `/debug/viewport` with fix toggles (live; link on About).
- PWA fill fix 2e2a45b (live; confirmed on device).
- Safari root cause found: the document never scrolls.
- 2026-12-15: plan reviewed against the code; navigation / data / overlay audit (`AUDIT.md`); scope widened to one navigation contract.

**Where things are:**
- **Worktree:** `C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap`. Use it for this work.
- **Main folder:** `C:\Users\Soy\Documents\Repos\Pare` has another session's uncommitted Leans work. **Don't switch or touch it.**
- **Findings:** `AUDIT.md` · **Plan:** `docs/plans/2026-12-15-native-scroll.md` · **Open questions:** `DECISIONS.md` → "Pending"

**Decisions:** all approved 2026-12-15 (`DECISIONS.md`). Home must return exactly where you left, with no replayed animations and no empty area on fast scrolls (phase 1b).

**Next steps:**
1. ~~Kobe answers the pending decisions~~ done.
2. ~~Phase 0: ADR, contract section in `design-system.md`, edit `CLAUDE.md:27` + `design-system.md:450`. Merge to `main` (docs only, no deploy).~~ done.
3. ~~Phase 1: Standings spike~~ built (`PageShell`, `BackButton`, CSS gate, WebKit e2e). Kobe checks on device → go / no-go.
4. Phase 1b: Home quick wins (own branch).
5. Phases 2–10 per the plan, one branch each.

**Resume prompt:** see `PROMPT.md` (two batches: A = phases 2–5, B = 6–7 + final review; one fresh subagent per phase).
