# Nav simplify follow-ups: quick-menu "Compare is full", unused CSS out, iOS app bounce on

Date: 2026-12-16 · Branch `fix/nav-followups` · Follows the nav-simplify ship (`3a40545`), plan
[`../plans/2026-12-16-nav-simplify.md`](../plans/2026-12-16-nav-simplify.md). Kobe took the recommendations from the
final report (2026-12-16): keep tap-row look B, fix the quick menu at 8 tabs, move the unused CSS, iOS bounce on and
swipe back off for now.

## What changed

- **Team quick menu at 8 tabs** (`components/favorites/TeamQuickMenu.tsx`): "Compare BUF vs…" used to push `/compare`
  whatever `addComparison` returned, so at the cap it opened Compare on some other tab. Now it closes the sheet, stays
  on the page and shows the shared "Compare is full (8 tabs) — close one first" toast (`StatusToast` +
  `useTimedNotice` + `MAX_COMPARISONS_NOTICE`, same as Home's "Open full" and the Compare deep link, phase N).
- **Unused CSS** → `_to-delete/2026-12-16-unused-css/`: `@utility safe-area-padding`, `.motion-reduce`,
  `@keyframes fadeIn` + `.animate-fadeIn`, `.tab-glow`, `.leans-search` (zero users in `app/` `components/` `lib/`
  `utils/` `config/`, grep). Listed in the phase 10 dev note.
- **iOS app bounce on** (`ios/Pare/WebView.swift`): `scrollView.bounces` / `alwaysBounceVertical` = `true`. Pages
  scroll the document now, so rubber-band matches Safari; Compare keeps its frame still with CSS
  (`overscroll-behavior-y: none`, phase 10). Swipe back stays **off**: WebKit's swipe walks browser history across tabs,
  not the per-tab stack the header Back uses. Kobe tries it before turning it on.
- `docs/devnotes/2026-12-16-nav-p-spot-before-paint.md`: pare.gg after numbers (`3a40545`): 0 wrong frames on every
  row, Chromium + WebKit.

## Verification

- `e2e/compare-full.spec.ts`: new test, 8 tabs seeded → Standings → Splits → team row → "Compare … vs…" → toast, URL
  stays `/standings`, still the same 8 tabs.
- `npm run verify` (full tier: `app/globals.css` is shared): see the ship message.
- **iOS not built here:** the Swift change needs an Xcode build on the Mac (`~/Pare-ios`) and a device check (bounce
  on every tab, Compare's frame stays still, header and nav stay put). It doesn't touch pare.gg.

## Open risks

- Bounce on short pages (`alwaysBounceVertical`) drags the sticky header with the page in WebKit, like Safari does.
  If it feels wrong in the app, set `alwaysBounceVertical = false` (bounce only when the page is taller than the screen).
