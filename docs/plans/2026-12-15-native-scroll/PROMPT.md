# Resume prompt (paste into a fresh session)

Work in the worktree `C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap`. Don't touch the main `Pare` folder; it has another session's uncommitted work. Run `git fetch` and check out branch `plan/native-scroll`.

Read, in order:
1. `docs/plans/2026-12-15-native-scroll.md` (the plan)
2. `docs/plans/2026-12-15-native-scroll/DECISIONS.md` (open questions)
3. `docs/plans/2026-12-15-native-scroll/HANDOFF.md`

Goal: make Pare behave like a native page (Safari toolbar collapses, the screen fills, PWA and iOS shell still fill). Do it by switching from the locked app shell to native document scroll, removing workarounds instead of adding them.

First, ask me the pending decisions in DECISIONS.md, starting with #1 (the rule change and ADR). Change no app code until I answer. After that: ADR, then the Standings spike on a new branch off origin/main, then `npm run verify`, then ship. I check on device.
