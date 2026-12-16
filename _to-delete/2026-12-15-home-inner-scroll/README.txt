ScheduleScreen.tsx.old — Home before native-scroll phase 6: its own fixed-height shell (--app-h), the inner scroll <main>
(onScroll, touch-action, overscroll-behavior: contain, scroll-padding-top) and the restore from ScheduleProvider.scrollTopRef.
Replaced by PageShell (document scroll) + the shared usePlace spot keeper (2026-12-15).
See docs/devnotes/2026-12-15-native-scroll-phase-6.md. Safe to delete.
