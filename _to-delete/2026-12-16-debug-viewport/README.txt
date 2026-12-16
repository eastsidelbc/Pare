Nav-simplify phase 10 (cleanup): the TEMPORARY /debug/viewport screen-fit test (bottom-bar audit 05) —
page.tsx (was app/debug/viewport/page.tsx), ViewportTest.tsx (was components/debug/), viewport.spec.ts (was e2e/),
about-link.tsx.txt (its link on /about). It found the PWA bottom-strip cause; the fix (standalone `100lvh` root) is
still in app/globals.css. If a device retest of that block is ever needed, restore these 4 pieces (git mv back).
See docs/devnotes/2026-12-13-viewport-test.md and docs/devnotes/2026-12-16-nav-10-cleanup.md. Safe to delete.
