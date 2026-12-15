# Handoff — props grade on final

**Status (2026-12-15): shipped.** Merge `123e289` on `main`, live on pare.gg in release `a7972e4`
(deploy 15:30 CT). Prod check: `/api/leans/data?teams=PIT,JAX` → `live.week` 14, 30 teams graded.

- D4 answered: no provisional label.
- D2 changed by Kobe: a game grades once final AND 3h30 past kickoff (stateless — no wait after a deploy).
  Checked on dev with real data: week 14 graded on the first request.
- Plan §4: the client memo expires (10 min); the hook only fetched on mount → re-ask on return added.
- Dev note: `docs/devnotes/2026-12-15-props-grade-on-final.md` · CHANGELOG `[Unreleased]` → Changed.

**Next steps**
1. On the next game day: `curl.exe -s "https://pare.gg/api/leans/data?teams=<AWAY>,<HOME>"` ~30 min after a
   final → `live.teams` lists both; their props show chips.

**Resume prompt:** "Ship `fix/props-grade-on-final` (plan docs/plans/2026-12-15-props-grade-on-final.md, HANDOFF
in its folder) — Kobe checked the UI." Or, after shipping: "Game-day check of props-grade-on-final".
