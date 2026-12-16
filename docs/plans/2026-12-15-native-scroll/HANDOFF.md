# Handoff: native navigation

**Status (2026-12-15): batch A done (phases 2–5); batch B: phase 6 (+ 1b) Home shipped.** Phase 6 = Home on `PageShell` (document scroll, sticky title row, the week strip hangs below it), `ScheduleProvider.scrollTopRef` removed (Home's spot = `usePlace`, the last page-local keeper is gone), cards fade up only in Home's first paint (C5), neighbor weeks loaded ahead (`lib/scheduleWeekCache.ts`) + the previous week added once scrolling settles (never cancels a fling / status-bar tap / tab-tap to top), tab tapped on its own pushed screen → its first screen at its spot (all tabs) (`docs/devnotes/2026-12-15-native-scroll-phase-6.md`). **Next: phase 7 Compare** (`PageShell` fit mode from `dvh`, tab memory, ambient pause on the window) → final review agent. Phase 5 = Leans list + game / prop / player on `PageShell` through a thin `LeansShell` column (document scroll, sticky header), `useKeepPlace` replaced by `usePlace` (staged in `_to-delete/2026-12-15-leans-keep-place/`; "Show all lines" via `PageShell`'s new `place` prop), per-view Games ⇄ Props spots on `window.scrollY`, open "N props" lists / line card / team compare kept via `useViewState` (`docs/devnotes/2026-12-15-native-scroll-phase-5.md`). Phase 4 = My Team (`docs/devnotes/2026-12-15-native-scroll-phase-4.md`). Phase 3 = Leaders (`docs/devnotes/2026-12-15-native-scroll-phase-3.md`). Phase 2 = route → tab map + tab memory + tab-tap rules, `usePlace`, `useViewState`, `useScrollLock`, pushed screens on `PageShell` + Back, glass nav pill (`docs/devnotes/2026-12-15-native-scroll-phase-2.md`). Earlier: Standings spike + floating pill (Kobe: "Smooth"). **Kobe checks batch A on device now:** home-screen app + iOS app (pill position), iPad, the glass pill (label contrast, scroll smoothness), tab return on Standings, Leaders, Fantasy and Leans, Leaders jump capsule while Safari's toolbar shrinks, Fantasy pills row under the header + iPad PINNED panel, Leans Back / tab return spots (list, carousel, game) and Games ⇄ Props. Next: **batch B** = phase 1b + 6 Home → 7 Compare → final review agent (`PROMPT.md`).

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
5. ~~Phase 3 Leaders~~ done → ~~4 My Team~~ done → ~~5 Leans~~ done (batch A done) → ~~1b + 6 Home~~ done. Next: **7 Compare** → final review (batch B); 8–10 after, one branch each.

**Notes for the next phases (from phase 2):**
- Use the shared pieces only: `PageShell` (`ready` while data loads), `PageTitle`, `BackButton` (fallback defaults to the tab root), `useViewState('<screen>:<control>', …)`, `useScrollLock` (already in `BottomSheet`).
- Tap-the-current-tab → scroll to top works on document-scroll pages only; each page gets it when it moves (Leaders has its e2e since phase 3; add one per tab root).
- Anything that measures "the top of the scroll area" reads the sticky header (its `<header>` rect, or the root's `scroll-padding-top` = `--header-h`), never a walk up to an `overflow: auto` parent (phase 3: `JumpNav`, `LeaderCard`).
- View state that changes the page's height (open cards, expanded rows) must be kept too, or the restored spot lands on different rows (phase 3 keeps Leaders' open cards).
- Leans is on `usePlace` (phase 5): pass `ready` while data loads and `place` (`extra` / `onRestore`) for state saved with the spot. Home moved too (phase 6): no page-local spot keeper is left; Compare is the only hand-written shell (phase 7).
- `usePlace` restores in a passive effect (after Next's jump to the top): a tab return may show the top for one frame on a slow phone. If Kobe sees it on device, the shared fix is `scroll={false}` on the nav's return links + a pre-paint restore in `usePlace` (phase 6 dev note).
- Anything that corrects the scroll while the page moves (Home's prepend anchor) waits until scrolling settles: setting the scroll mid-motion cancels a fling, the status-bar tap and the tab-tap scroll to top.
- Playwright's `click()` on a button inside the sticky header first "scrolls it into view" past the root's `scroll-padding-top`, moving the window (a finger tap doesn't). Tests that check a spot after tapping a header control tap at its bounding box instead (`e2e/leans.spec.ts` instant-toggle test). Keyboard focus on header controls may do the same in browsers: check in the final review.

**Resume prompt:** see `PROMPT.md` (two batches: A = phases 2–5, B = 6–7 + final review; one fresh subagent per phase).
