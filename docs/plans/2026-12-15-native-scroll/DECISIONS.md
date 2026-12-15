# Decisions: native page scroll

## Made

- **2026-12-14 · PWA bottom strip:** fixed with `html { height: 100lvh }` in standalone only (shipped 2e2a45b). Kobe confirmed "PWA app fills".
- **2026-12-15 · Direction:** Kobe wants "as natural and most native as possible: clean up instead of adding". Claude recommended native document scroll and Kobe agreed to plan it. **This is not yet approval to build.**

## Pending (ask Kobe at the start of the next session)

1. **Change the CLAUDE.md app-shell rule** ("only content scrolls, no full-page scroll, no bounce") to native document scroll, and record it as an ADR? This is a blocker: an architecture change.
2. **Spike on Standings first** (recommended), or another page?
3. **Compare swipe pager:** keep it as the one fit-screen page, or make it scroll too? Recommendation: keep it fit-screen.
4. **Tab switch scroll spot:** keep today's per-page memory (Home and Leans keep their spot) or start at the top? Recommendation: keep today's behavior.
5. **Top blur in the PWA** (black-translucent status bar): leave it, or test `black`? Never answered.
6. **Test page removal** (`/debug/viewport`): during cleanup (phase 3), or now?
