# Nav simplify phase H: Home's "↑ Week N−1" tap row replaces the scroll-up prepend

Date: 2026-12-16 · Branch `feat/nav-simplify-rest` · Plan: [`../plans/2026-12-16-nav-simplify.md`](../plans/2026-12-16-nav-simplify.md) (phase H, "Every path" rows "Home prepend anchor" + "Home week strip") · Decision: [`DECISIONS.md`](../plans/2026-12-16-nav-simplify/DECISIONS.md) D2 = tap row, "H. tap row look" = B

## Why

Home added the previous week on its own when you scrolled up near the top. That put content **above** the screen,
so the scroll had to be corrected by hand (Safari has no scroll anchoring): arm on scroll-up → wait until scrolling
settles (140 ms, so a fling / status-bar tap / tab-tap to top isn't cancelled) → measure → prepend → set the scroll
→ correct again when a skeleton week grew into real cards. The riskiest code on Home. Kobe picked D2: a tap row
instead. The earlier week goes in under the row, where your eyes already are, so nothing needs anchoring.

## Mockups (one-shot round, Claude picked)

`docs/plans/2026-12-16-nav-simplify/h-mockup-a.html` (Divider link), `h-mockup-b.html` (Glass capsule),
`h-mockup-c.html` (Dashed ghost card). Each shows iPhone 393 px (resting, loading, after a load, error, week 1) and
iPad 834 px (first three). Scorecard + why B: `DECISIONS.md` "H. tap row look". Kobe can ask for another look.

## What changed

- **`components/schedule/EarlierWeekRow.tsx`** (new): the row. A centered 44 px glass capsule (`--nav-bg` +
  `--glass-edge`, like the Standings pill), white 13px/700 "Week 6" with a gold-bright ↑. Screen-reader name "Show
  Week 6" (a real `<button>`). Loading = same capsule, "Loading Week 6…" in `--subtext` with the skeleton shimmer
  (off under reduced motion), `aria-busy`; fixed 44 px height and 168 px min width, so no layout jump. Error = "Week
  6 didn’t load · Retry", tap again retries. The status belongs to one week, so after a load the row starts fresh on
  the week before.
- **`ScheduleProvider`**: new `loadEarlierWeek()` (replaces `prependWeek` in the context). Week loaded ahead (the
  usual case, the provider already prefetches `min − 1` on idle) → added in the same tap, no loading state. Else
  fetch, then add it ready (no skeleton, so nothing above the row grows later). Rejects on failure (the row's
  retry). Ignores the result if the window was reset meanwhile. The internal `prependWeek` stays for a chip / picker
  jump to `min − 1` (skeleton at once so the jump has a target).
- **`ScheduleScreen`**: deleted the prepend arm (`prependArmedRef`, `scrollingUp`), the settle timer (`SETTLE_MS`,
  `settleTimer`, `prependIfArmed`), the anchor (`anchorRef`, `prevMinRef`, the `[min]` layout effect, `scrollToY`) and
  the skeleton re-anchor ("Fix C": `postSkeletonScrollHeightRef`, `prevMinStatusRef`, the `[minWeekStatus]` layout
  effect), plus the jump's "drop a pending prepend" lines. 430 → 370 lines (83 removed, 23 added incl. the row
  mount and comments). Kept: week strip hide / return, append below, jump-to-week, the initial snap, neighbor-week
  prefetch, `usePlace` tab returns (P), first-paint fade (C5).
- Net, honestly: the scroll/anchor math is gone (~70 lines), but the row is a new 87-line file (20 of them comments,
  3 states, a11y) and the provider action is ~25 lines. So Home's code is about the same size; what's gone is the
  code that fought the browser (timers, scroll writes, a second correction).
- Old files staged in `_to-delete/2026-12-16-home-prepend-anchor/` (`ScheduleScreen.tsx`, `ScheduleProvider.tsx` as
  they were before this phase).

## Verification

- `npm run verify`: typecheck ✓ · lint ✓ · unit ✓ (1100 tests) · build ✓ · Playwright 387 passed / 47 skipped ·
  VERIFY PASSED. (The 12 new Home runs passed with none skipped: 3 new tests × Chromium + WebKit × phone + iPad.)
- Tests (`e2e/navigation.spec.ts`, "Home on document scroll (phase 6)", Chromium + WebKit, phone + iPad):
  - **Changed: "tapping Home while on Home scrolls to the top".** Its comment and check allowed "the week above may
    be added and the scroll anchored" on arrival at the top, which is the old auto-prepend (wrong by D2). Now: the
    scroll ends at 0, the row sits just below the strip, and the first week is unchanged (nothing auto-added).
  - **New:** the row names `min − 1`; a tap adds that week under the row (above the old first week, real cards, no
    skeleton), the row then names the week before; every frame from the tap on, the window stays at 0 and the row
    within 1 px of where it was tapped (no scroll correction, WebKit included).
  - **New:** loading / error / retry with `/api/schedule` mocked for the second earlier week: 500 → "Week n didn’t load
    · Retry", no section added; slow answer → `aria-busy`, "Loading Week n…", same spot, still 44 px tall; then the
    week is added and the row moves on.
  - **New:** after a chip jump to Week 1, the list starts at Week 1 and there is no row.
  - No test asserted auto-prepend on scroll-up directly (none in `e2e/home.spec.ts`), so no coverage was deleted.
    `home.spec.ts` is unchanged (its axe check on the week list now includes the row). P's tab-return test ("another
    tab and back → same spot…") passes unchanged.
- `flash-probe.cjs` (iPhone 14 Pro size; Chromium at 4× CPU slowdown). Wrong-spot frames:

| Return | Before (phase A, local prod build) Chromium / WebKit | After, local prod build Chromium / WebKit |
|---|---|---|
| Leaders (via Home) | 0 / 0 | **0 / 0** |
| Leans (via Leaders) | 0 / 0 | **0 / 0** |
| Home (via Leaders) | 0 / 0 | **0 / 0** |
| Fantasy (via Home, no username) | 0 / 0 | **0 / 0** |
| Leans list, browser Back | 0 / 0 | **0 / 0** |

## Open risks

- **Tap while scrolled down past the row:** not possible (the row is at the top). But if the week wasn't loaded
  ahead and you scroll down during the "Loading…" second, the week is then added above you. Chrome anchors that
  natively; Safari doesn't (no `overflow-anchor`), so the view shifts down by the week's height once. Rare (the week
  is normally prefetched, so the tap is instant). Platform limit, not worked around (Kobe's bar, DECISIONS).
- One tap to see two weeks back (was a scroll). The week strip and picker still jump anywhere.
- Cold launch still paints the server HTML at the top (now the row + week N−1) until hydration snaps to this week, as
  before.
- Device check (Kobe): row look on iPhone + iPad portrait / landscape; tap feels instant; Safari toolbar + status-bar
  tap to top land on the row; VoiceOver reads "Show Week n".
