# Nav simplify phase N: "Compare is full" notice on the deep link and Home's Open full

Date: 2026-12-16 · Branch `feat/nav-simplify-rest` · Plan: [`../plans/2026-12-16-nav-simplify.md`](../plans/2026-12-16-nav-simplify.md) (phase N)

## Why

At 8 comparisons (`APP_CONSTANTS.MAX_COMPARISONS`) two paths failed silently. Home's "Open full" ignored the `null`
from `addComparison` and still pushed `/compare`, so you landed on whatever tab was active. The Compare deep link
(`/compare?away=&home=`) did the same. My Team already showed a toast for this; Home and Compare didn't.

Found while building: on a **fresh page load** the deep link didn't even get `null`. `ComparisonsProvider` synced
`comparisonsRef` (the list `addComparison` checks the cap against) in a passive `useEffect`. On the hydrate render the
child's deep-link effect runs before the parent's, so the ref still held the 1-tab seed: `addComparison` returned an
id, the updater then refused the add (`addToCollection` cap), and Compare's `activeId` pointed at a tab that didn't
exist. The new e2e failed on exactly this before the fix (Home's path passed).

## What changed

- `lib/comparisons/notice.ts`: `MAX_COMPARISONS_NOTICE` moved here (`git mv` from `components/myteam/notice.ts`).
  One source for My Team, Home and Compare.
- `components/ui/StatusToast.tsx` (new): My Team's toast markup, lifted out unchanged (fixed pill above the nav,
  `role="status"`, 12px bold `--text` on `--card-deep-a`, tokens only). Portaled to `<body>` so Home's animated
  matchup rows (framer transforms) can't move or clip it. No motion, so nothing to switch off for reduced motion.
- `lib/hooks/useTimedNotice.ts` (new): the 2.2 s timer My Team had inline. `show(text)` again restarts it.
- `components/myteam/MyTeamScreen.tsx`: uses both (same text, same "Loading <league>…" line). No visible change.
- `components/schedule/MatchupAccordion.tsx`: "Open full" at the cap shows the toast and stays on Home (the plan's
  recommended option; no `?full=1` param). Under the cap: unchanged.
- `components/compare/CompareWorkspace.tsx`: the deep-link effect shows the toast when `addComparison` returns `null`.
  URL consumed as before (`router.replace('/compare')`).
- `components/ComparisonsProvider.tsx`: the `comparisonsRef` sync is a `useLayoutEffect` (runs before any child's
  passive effect). Internal only: same API, same signatures.

## Verification

- `npm run verify`: typecheck ✓ · lint ✓ · unit ✓ (1100 tests) · build ✓ · Playwright 363 passed / 47 skipped ·
  VERIFY PASSED.
- New e2e `e2e/compare-full.spec.ts` (iphone-393 + ipad-834): 8 blank tabs seeded in `pare:comparisons`, then
  (1) deep link `/compare?away=KC&home=BAL` → toast, URL back to `/compare`, still the same 8 tabs and active id, toast
  gone after 2.2 s; (2) Home → open a card → "Open full" → toast, still on `/`, still 8 tabs. Before the provider fix
  (1) failed on both projects.
- New unit `lib/comparisons/__tests__/notice.test.ts`: notice text, 2.2 s, `StatusToast` renders nothing on the server.
- Existing Compare / Home / My Team e2e pass unchanged (incl. My Team "Open in Compare … reuses the tab").
- `flash-probe.cjs` (guards phase P didn't regress; iPhone 14 Pro size, Chromium at 4× CPU slowdown). Wrong-spot frames:

| Return | Before (phase P, local prod build) Chromium / WebKit | After, local prod build Chromium / WebKit |
|---|---|---|
| Leaders (via Home) | 0 / 0 | **0 / 0** |
| Leans (via Leaders) | 0 / 0 | **0 / 0** |
| Home (via Leaders) | 0 / 0 | **0 / 0** |
| Fantasy (via Home, no username) | 0 / 0 | **0 / 0** |
| Leans list, browser Back | 0 / 0 | **0 / 0** |

## Open risks

- One other add path still goes quiet at 8, not in this phase's scope: the favorites quick menu's "Compare"
  (`TeamQuickMenu`, adds a half-blank tab then pushes `/compare` whatever `addComparison` returns). Same fix as Home
  would be a few lines. (Compare's "+" is already disabled at the cap, labelled "Maximum comparisons reached".)
- The toast is a fixed pill with `whitespace-nowrap`; at 393px the text fits (~290px), but a much longer message
  would run off the sides.
- Kobe's device check: 8 tabs → Home "Open full" and a shared Compare link (iPhone + iPad).
