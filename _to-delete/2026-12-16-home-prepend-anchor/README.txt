ScheduleScreen.tsx / ScheduleProvider.tsx — Home before nav-simplify phase H: earlier weeks were added on scroll-up
near the top (arm -> wait until scrolling settles -> measure -> prepend -> set the scroll -> correct again when a
skeleton week grew into cards, "Fix C"). Replaced by the "↑ Week N−1" tap row (components/schedule/EarlierWeekRow.tsx,
ScheduleProvider.loadEarlierWeek). See docs/devnotes/2026-12-16-nav-h-home-tap-row.md. Safe to delete.
