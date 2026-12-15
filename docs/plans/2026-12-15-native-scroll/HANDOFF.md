# Handoff: native navigation

**Status (2026-12-15):** phases 0, 1, 2, 3 and **4** shipped. Phase 4 = My Team on `PageShell` + `PageTitle` (document scroll), filter row sticky at `--header-h`, iPad PINNED panel at `--header-h` + 56px with its list capped from `100dvh`, league sheet `80dvh`, position filter + open rows + pins via `useViewState('myteam:…')`, `MyTeamShell` staged in `_to-delete/` (`docs/devnotes/2026-12-15-native-scroll-phase-4.md`). Phase 3 = Leaders on `PageShell` (document scroll), `JumpNav` on the window (rule in `currentSection.ts`), card collapse via `scroll-padding-top`, fantasy mode + open cards via `useViewState`, spot via `PageShell`, tap Leaders on Leaders → top (`docs/devnotes/2026-12-15-native-scroll-phase-3.md`). Phase 2 = route → tab map + tab memory + tab-tap rules, `usePlace`, `useViewState`, `useScrollLock`, pushed screens on `PageShell` + Back, glass nav pill (`docs/devnotes/2026-12-15-native-scroll-phase-2.md`). Earlier: Standings spike + floating pill (Kobe: "Smooth"). Still to check on device: home-screen app + iOS app (pill position), iPad, the glass pill (label contrast, scroll smoothness), tab return on Standings, Leaders and Fantasy, Leaders jump capsule while Safari's toolbar shrinks, Fantasy pills row under the header + iPad PINNED panel. Next: **phase 5 Leans** (list + game / prop / player on `PageShell` + `usePlace`, replacing `useKeepPlace`; tab remembers the screen; carousel spot kept), then 1b + 6 Home → 7 Compare (order in `DECISIONS.md`).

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
5. ~~Phase 3 Leaders~~ done → ~~4 My Team~~ done → 5 Leans (batch A), then 1b + 6 Home → 7 Compare (batch B); 8–10 after, one branch each.

**Notes for the next phases (from phase 2):**
- Use the shared pieces only: `PageShell` (`ready` while data loads), `PageTitle`, `BackButton` (fallback defaults to the tab root), `useViewState('<screen>:<control>', …)`, `useScrollLock` (already in `BottomSheet`).
- Tap-the-current-tab → scroll to top works on document-scroll pages only; each page gets it when it moves (Leaders has its e2e since phase 3; add one per tab root).
- Anything that measures "the top of the scroll area" reads the sticky header (its `<header>` rect, or the root's `scroll-padding-top` = `--header-h`), never a walk up to an `overflow: auto` parent (phase 3: `JumpNav`, `LeaderCard`).
- View state that changes the page's height (open cards, expanded rows) must be kept too, or the restored spot lands on different rows (phase 3 keeps Leaders' open cards).
- Leans' `useKeepPlace` already reads the shared return mark (`lib/navigation/place.ts`); phase 5 swaps it for `usePlace` (pass `extra` / `onRestore` for "Show all lines").

**Resume prompt:** see `PROMPT.md` (two batches: A = phases 2–5, B = 6–7 + final review; one fresh subagent per phase).
