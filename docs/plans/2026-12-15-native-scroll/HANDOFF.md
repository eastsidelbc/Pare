# Handoff: native page scroll

**Status (2026-12-15):** plan written, nothing built. The branch `plan/native-scroll` (docs only) is pushed and not merged.

**Done before this plan:**
- Audit `05-bottom-gap-audit` (branch `audit/bottom-gap`, unmerged).
- Test page `/debug/viewport` with fix toggles (live; link on About).
- PWA fill fix 2e2a45b (live; confirmed on device).
- Safari root cause found: the document never scrolls.

**Where things are:**
- **Worktree:** `C:\Users\Soy\Documents\Repos\Pare-audit-bottom-gap`. Use it for this work.
- **Main folder:** `C:\Users\Soy\Documents\Repos\Pare` has another session's uncommitted Leans work. **Don't switch or touch it.**
- **Plan:** `docs/plans/2026-12-15-native-scroll.md`
- **Open questions:** `DECISIONS.md` → "Pending"

**Next steps:**
1. Get Kobe's answers to the pending decisions, especially #1 (the rule change and ADR).
2. Write the ADR and update the CLAUDE.md app-shell line.
3. New branch off `origin/main` → phase 1 spike on Standings → `npm run verify` → ship → Kobe checks on device.
4. Then roll out one page at a time, then cleanup (plan §Approach).

**Resume prompt:** see `PROMPT.md`.
