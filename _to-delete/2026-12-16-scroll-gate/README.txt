Nav-simplify phase 10 (cleanup). Every page is on PageShell now, so the rollout pieces are no longer needed:
- globals-removed.css: the `html:has(.doc-scroll)` rollout gate, the locked `body { overflow: hidden }`, the root
  `overscroll-behavior-y: none` ("the page must NEVER scroll") and an empty stale `body {}` rule. Their live parts were
  folded into the base rules (html/body background = --bg-deep; PWA `overscroll-behavior-y: contain` on html for
  every page). Compare keeps one root rule: `html:has([data-shell='fit']) { overscroll-behavior-y: none }`.
- layout-app-h-script.tsx.txt: the inline head script that set `--app-h` = window.innerHeight. Its last users
  (FirstLaunch, FavoritesSheet) now use `100dvh` / `88dvh`, which they already fell back to: in the PWA the
  value read "(unset)" anyway (docs/devnotes/2026-12-13-viewport-test.md).
See docs/devnotes/2026-12-16-nav-10-cleanup.md. Safe to delete.
