CompareWorkspace.tsx.old — Compare before native-scroll phase 7: its own fixed-height shell (height: var(--app-h, 100dvh)),
a hand-written safe-area title row, a separate error-state page, the phone pager cells as a second (never-scrolling)
overflow-y-auto box, and the ambient pause bound to the phone pager only (iPad panes never paused it).
Replaced by PageShell mode="fit" (100dvh) + the ambient pause on the window (2026-12-15).
See docs/devnotes/2026-12-15-native-scroll-phase-7.md. Safe to delete.
