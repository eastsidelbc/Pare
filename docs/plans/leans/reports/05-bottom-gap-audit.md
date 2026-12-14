# 05 — Bottom gap audit (report)

- Branch: `audit/bottom-gap` (worktree `..\Pare-audit-bottom-gap`, off `origin/main` @ `f885652`)
- Method: code reading + grep only. No browser, no device, no app code changed.
- Date: 2026-12-13

## TL;DR

- **The code does not explain it.** The Leans game page (`/leans/[gameId]`) uses the **same shell** as the Leans list, and that shell is a copy of the one on Home, Leaders, Fantasy, Standings, About and Privacy. All of them have the same height, the same scroll box and the same bottom padding.
- So the difference has to come from **runtime** (the measured height) or **content** (what's on screen at the bottom). It can't come from layout. Three ranked hypotheses below; one 1-minute device check settles it.
- **No fix should ship until that check is done.** That follows the "confirm the root cause before editing" rule.

## Repro matrix (from code)

All shells: outer `div.flex.flex-col.overflow-hidden`, `height: var(--app-h, 100dvh)`, `background: var(--bg-deep)`; inner `<main class="flex-1 min-h-0 overflow-y-auto">`, `paddingBottom: calc(var(--nav-reserve) + 16px)`. Root layout wraps all of them; `BottomNav` is `position: fixed` and mounted once (`app/layout.tsx`).

| Route | Shell (file:line) | Scroll container | Bottom padding | Bar expected from code? |
|---|---|---|---|---|
| `/` Home | `components/schedule/ScheduleScreen.tsx:321` | inner `<main>` (`:397`) | `--nav-reserve + 16` (`:404`) | No (same as game page) |
| `/compare` | `components/compare/CompareWorkspace.tsx:306` | pager cell → `MobileCompareLayout` inner div | `--nav-reserve + 6` (`components/mobile/MobileCompareLayout.tsx:96`) | **Yes, by design**: fit-screen, content stops above the nav |
| `/leans` list | `components/leans/LeansShell.tsx:45` | inner `<main>` (`:47`) | `--nav-reserve + 16` (`:53`) | No |
| `/leans/[gameId]` game | **same** `LeansShell.tsx:45` (via `components/leans/GameScreen.tsx:89`) | same | same | No (Kobe: fills to the bottom) |
| `/leans/prop/[propId]` | `LeansShell.tsx:45` (via `PropScreen.tsx:153`) | same | same | No |
| `/leans/player/[playerId]` | `LeansShell.tsx:45` (via `PlayerScreen.tsx:69`) | same | same | No |
| `/leaderboards` | `app/leaderboards/page.tsx:67` | inner `<main>` (`:91`) | `--nav-reserve + 16` (`:96`) | No |
| `/myteam` Fantasy | `components/myteam/MyTeamShell.tsx:21` | inner `<main>` | `--nav-reserve + 16` (`:43`) | No |
| `/standings` | `components/standings/StandingsScreen.tsx:86` | inner `<main>` | `--nav-reserve + 16` (`:113`) | No |
| `/about`, `/privacy` | `app/about/page.tsx:18`, `app/privacy/page.tsx:32` | inner `<main>` | `--nav-reserve + 16` | No |

## Checklist findings

1. **Route/layout tree.** One root layout (`app/layout.tsx`); only `/myteam` adds its own `layout.tsx`. The game page is **not** outside the shared shell. It renders `LeansShell` like every Leans screen.
2. **Bottom nav spacing.** Single source: `--nav-reserve = --nav-pill-h (58) + --nav-bottom (12–21) + 8` ≈ 87px on iPhone 14 Pro (`app/globals.css:149-151`). Pages add `+16` → ≈103px of empty `--bg-deep` at the **end** of each scroll. It isn't applied twice anywhere, and nothing extra goes on the game page.
3. **Height units.** No `100vh`/`h-screen` on html/body/main. Every shell uses `var(--app-h, 100dvh)`; `--app-h` = `window.innerHeight`, set by an inline `<head>` script and updated only on `resize` / `orientationchange` (`app/layout.tsx:116-125`). One legacy `min-h-screen-dynamic` (100dvh) exists in the Compare empty branch (`CompareWorkspace.tsx:267`).
4. **Background colors.** html/body = `--bg #0a0e1a`; shells = `--bg-deep #0a0d14`; nav capsule = `--nav-bg rgba(3,4,8,.94)` (near black, but only the pill). A strip of html/body under a short shell would be `#0a0e1a`, which is almost the same as the shell, so it would **not** read as a black bar. A truly black bar points to something outside the page: the native view or Safari's chrome (see H1).
5. **Viewport + safe area.** `viewportFit: 'cover'`, `themeColor: '#0a0e1a'` (`app/layout.tsx:63-72`), `apple-mobile-web-app-status-bar-style: black-translucent`. Manifest `background_color`/`theme_color` = `#0f172a` (slate, off-token: a mismatch, not this bug).
6. **iOS shell.** `ios/Pare/WebView.swift:27-40`: `WKWebView(frame: .zero)`, not opaque, bg / scroll bg / under-page bg all `BgDeep`, `contentInsetAdjustmentBehavior = .never`, no bounce. `ios/Pare/PareApp.swift:54-56`: `Color(.bgDeep).ignoresSafeArea()` under `PareWebView(...).ignoresSafeArea()`. Native color = `BgDeep`, not black, so in the app the native view can't produce a *black* bar. If one shows, it is part of the web page.
7. **Scroll container.** Every tab page and the game page scroll inside an inner `<main>`; the document never scrolls (`body { overflow: hidden }`, `globals.css:234`). No page scrolls the document, so the "I see more" difference is **not** a document-vs-inner-box split.

## Root cause: hypotheses (ranked, unconfirmed)

**H1: `--app-h` is stale/short at launch (most likely if the bar is ~30–50px and truly black).**
`app/layout.tsx:116-125` reads `window.innerHeight` once in `<head>`, then only on `resize`/`orientationchange`. Known iOS behaviors can leave it short of the real screen: a home-screen PWA launched with `black-translucent` can report a short `innerHeight` before first layout, and the iOS app creates the web view with `frame: .zero` and starts loading before SwiftUI sizes it (`WebView.swift:27,51`). If no later `resize` fires, every shell is cut short by the same amount and the strip below it shows. Why the game page could look fine: any later event that fires `resize` (rotation, a sheet, keyboard, iOS re-layout) fixes `--app-h` for the rest of the session. So "game page fine, others not" may really be "fine after X, short before X", not a per-route difference.

**H2: it's the end-of-scroll reserve, seen on pages Kobe scrolled to the end (or with little content).**
≈103px of empty `--bg-deep` sits under the last card on every tab (`--nav-reserve + 16`). The game page is long, so mid-scroll its cards run all the way to the screen edge under the floating pill. Short or end-of-list views (Fantasy empty states, Standings end, Leans list with few games) show the empty reserve, which reads as "cut short".

**H3: Compare specifically.** Compare is a deliberate fit-screen layout: its content stops `--nav-reserve + 6` above the bottom and never scrolls under the nav (`MobileCompareLayout.tsx:90-96`, `CompareWorkspace.tsx:306-309`). That gives a permanent strip on Compare by design.

## How to confirm (1 minute, Kobe on iPhone)

Pick one:
- **Screenshots:** Home at the top + the game page at the top, same session, back to back. Then force-quit, reopen, and screenshot Home again. If the bar's height matches on every page and disappears after some action → H1. If it only shows at the end of lists → H2.
- **Web Inspector** (Mac mini + cable, Safari → Develop → iPhone → pare.gg; the iOS app is inspectable in DEBUG builds). In the console on Home, then on the game page:
  `[innerHeight, screen.height, getComputedStyle(document.documentElement).getPropertyValue('--app-h')]`
  If `--app-h` < `innerHeight` (or < `screen.height` in the app/PWA) → H1 confirmed.
- **And tell me which surface:** the iOS app, Safari, or the home-screen icon (PWA).

## Proposed fix (NOT applied, waits for confirmation)

**If H1 (one shared place: `app/layout.tsx`).** Re-measure on every event that can change the real height, not just `resize`:

```diff
             (function () {
               var setH = function () {
                 document.documentElement.style.setProperty('--app-h', window.innerHeight + 'px');
               };
               setH();
               window.addEventListener('resize', setH);
               window.addEventListener('orientationchange', setH);
+              window.addEventListener('pageshow', setH);   // back/forward cache + PWA resume
+              window.addEventListener('load', setH);       // after first real layout
+              if (window.visualViewport) window.visualViewport.addEventListener('resize', setH);
+              requestAnimationFrame(function () { requestAnimationFrame(setH); }); // post-layout re-read
             })();
```

Alternative (also one place, more robust, slightly bigger): stop depending on JS timing by making the shell height come from the viewport box itself. `html, body { height: 100% }` + `--app-h: 100%` fallback. Needs device testing because of the original reason `--app-h` exists (the 100dvh clipping in standalone).

**If H2 (design choice).** Lower the trailing reserve (e.g. `--nav-reserve` instead of `+16`) or accept it as is. The reserve exists so the last card isn't hidden under the pill. Kobe's call.

**If H3 (Compare only).** By design; changing it means letting Compare cards scroll under the nav. That's a separate design task.

### Risks of the H1 fix
- **iPad / landscape:** more re-measures; harmless (same value), and `orientationchange` was already there.
- **Keyboard (My Team onboarding):** `visualViewport` resize *shrinks* with the keyboard. `innerHeight` usually doesn't on iOS, but if it does, the shell shrinks while typing. Onboarding already scrolls on `visualViewport` (`components/myteam/Onboarding.tsx:90`). **Check this one on the device.**
- **PWA / iOS shell:** the main targets; should only help.
- **Short pages:** no change.

## Kobe's checklist (after a fix)

iPhone 14 Pro **and** iPad Pro 11, portrait + landscape, in the iOS app, Safari, and PWA if you use it:
- Cold launch → Home: no strip under the content at the top of the list.
- Leans list → game → Back: same bottom on all three.
- Leaders, Fantasy, Standings, About: content runs under the nav pill mid-scroll.
- Compare: unchanged (fit-screen).
- Fantasy onboarding with the keyboard open: the Continue button is still reachable.
- Rotate the iPad twice: no strip appears or sticks.

## Open questions for Kobe

1. Which surface showed it: iOS app, Safari, or home-screen PWA?
2. Is the bar the same height on every page, and does it ever go away by itself (after rotating, opening a sheet, etc.)?
3. Were you at the top of those pages or scrolled to the end?

## Side notes (not this bug)

- `public/manifest.json` `background_color`/`theme_color` = `#0f172a` (slate) vs. token `--bg` `#0a0e1a`: off-token, could flash slate on PWA launch.
- `IMG_1316.jpeg` (untracked, main repo root) is a pear logo sketch, not a screenshot of this bug.
