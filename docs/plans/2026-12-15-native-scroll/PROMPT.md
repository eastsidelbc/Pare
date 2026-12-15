# Resume prompt (paste into a fresh session)

Work in the worktree `C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap`. Don't touch the main `Pare` folder; it has another session's uncommitted work. Run `git fetch` and check out branch `plan/native-scroll`.

Read, in order:
1. `docs/plans/2026-12-15-native-scroll/AUDIT.md` (findings)
2. `docs/plans/2026-12-15-native-scroll.md` (the plan + the navigation contract)
3. `docs/plans/2026-12-15-native-scroll/DECISIONS.md` (open questions)
4. `docs/plans/2026-12-15-native-scroll/HANDOFF.md`

Goal: make Pare move like a native tab app on pare.gg, the PWA and the iOS app: document scroll (Safari toolbar collapses, screen fills), and one navigation contract (tabs keep spot, filters and data; every pushed screen has a back button; shared pieces instead of per-page logic). Remove workarounds instead of adding them.

First, ask me the pending decisions in DECISIONS.md, starting with #1 (the rule change and ADR). Change no app code until I answer. After that: phase 0 (ADR + rules, docs only), then the phase 1 Standings spike on a new branch off origin/main, then `npm run verify`, then ship. I check on device.
