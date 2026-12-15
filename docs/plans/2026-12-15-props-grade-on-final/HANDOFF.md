# Handoff — props grade on final

**Status (2026-12-15): done — committed on `fix/props-grade-on-final`, `npm run verify` ✓. Kobe okayed shipping
from screenshots (week 14: 48/48 rows graded, record 31–17). Merge → push → CI → Mac deploy run from Kobe's
command box (this session's auto mode blocks git merge / push / ssh).**

- D4 answered: no provisional label.
- D2 changed by Kobe: a game grades once final AND 3h30 past kickoff (stateless — no wait after a deploy).
  Checked on dev with real data: week 14 graded on the first request.
- Plan §4: the client memo expires (10 min); the hook only fetched on mount → re-ask on return added.
- Dev note: `docs/devnotes/2026-12-15-props-grade-on-final.md` · CHANGELOG `[Unreleased]` → Changed.

**Next steps**
1. Ship (merge → push → CI green → Mac deploy) and confirm `/api/health` shows the new commit.
2. On the next game day: `curl.exe -s "https://pare.gg/api/leans/data?teams=<AWAY>,<HOME>"` ~30 min after a
   final → `live.teams` lists both; their props show chips.

**Resume prompt:** "Ship `fix/props-grade-on-final` (plan docs/plans/2026-12-15-props-grade-on-final.md, HANDOFF
in its folder) — Kobe checked the UI." Or, after shipping: "Game-day check of props-grade-on-final".
