# Handoff: native navigation

**Status (2026-12-15):** phases 0, 1 and **2** shipped. Phase 2 = route → tab map + tab memory + tab-tap rules (`lib/navigation/tabs.ts`, `BottomNav`), `usePlace` in `PageShell`, `useViewState`, `useScrollLock` in the 4 overlays, About / Privacy / Your Teams / error / 404 on `PageShell` + Back, glass nav pill (`docs/devnotes/2026-12-15-native-scroll-phase-2.md`). Earlier: Standings spike + floating pill (`e585e1b`, Kobe: "Smooth"). Still to check on device: home-screen app + iOS app (pill position), iPad, the glass pill (label contrast, scroll smoothness), tab return on Standings. Next: **phase 3 Leaders** (document scroll, `JumpNav` on the window, fantasy mode via `useViewState`, spot via `PageShell`), then 4 My Team → 5 Leans → 1b + 6 Home → 7 Compare (order in `DECISIONS.md`).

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
3. ~~Phase 1: Standings spike~~ done (Kobe: go).
4. ~~Phase 2: navigation foundations + pushed screens + glass pill~~ done.
5. Phase 3 Leaders → 4 My Team → 5 Leans (batch A), then 1b + 6 Home → 7 Compare (batch B); 8–10 after, one branch each.

**Notes for the next phases (from phase 2):**
- Use the shared pieces only: `PageShell` (`ready` while data loads), `PageTitle`, `BackButton` (fallback defaults to the tab root), `useViewState('<screen>:<control>', …)`, `useScrollLock` (already in `BottomSheet`).
- Tap-the-current-tab → scroll to top works on document-scroll pages only; each page gets it when it moves (add an e2e for it in phase 3 — Leaders is the first tab root on document scroll).
- Leans' `useKeepPlace` already reads the shared return mark (`lib/navigation/place.ts`); phase 5 swaps it for `usePlace` (pass `extra` / `onRestore` for "Show all lines").

**Resume prompt:** see `PROMPT.md` (two batches: A = phases 2–5, B = 6–7 + final review; one fresh subagent per phase).
