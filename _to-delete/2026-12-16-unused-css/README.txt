Unused CSS from app/globals.css (2026-12-16, branch fix/nav-followups): @utility safe-area-padding,
.motion-reduce, @keyframes fadeIn + .animate-fadeIn, .tab-glow, .leans-search. No class used them (grep over
app/ components/ lib/ utils/ config/). Listed in docs/devnotes/2026-12-16-nav-10-cleanup.md; Kobe OK'd moving them.
Restore: paste back into app/globals.css. Kobe deletes this folder manually.
