# Plan: App Store launch + app vs website split

Date: 2026-12-16 · Status: **direction approved by Kobe 2026-12-16; nothing built yet**
Builds on: iOS shell plan [`2026-10-08-ios-shell.md`](2026-10-08-ios-shell.md), runbook [`../../ios/README.md`](../../ios/README.md),
status [`../../ios/STATUS.md`](../../ios/STATUS.md), blockers in [`../devnotes/2026-10-08-ios-shell.md`](../devnotes/2026-10-08-ios-shell.md).

## Goal

Get Pare on the App Store as fast as it can be done right, then make the app the full Pare and the website the
basics, the way Sleeper treats its app. One codebase: the app is the WKWebView shell loading pare.gg, so web
deploys reach the app at once. Only shell (Swift) changes need a new build and review.

## Decisions (Kobe, 2026-12-16)

| # | Decision |
|---|---|
| D1 | App-first: every feature and fix should feel native in the app, and still run as smooth as possible in Safari (CLAUDE.md Standing rules). |
| D2 | **The app gets everything, the website gets the basics** (the Sleeper model). Split below. |
| D3 | **Teasers, not walls,** on the website for Leans and Fantasy: show a taste, then "See all in the Pare app". |
| D4 | **iPhone only for now** (iPad builds as part of the universal app). **Google Play later:** the "in the app" switch covers Android from day one. |
| D5 | **Home Screen widget right after launch** (not in 1.0). |

## The split

| Website (pare.gg): show what Pare is | App only: reasons to download and come back |
|---|---|
| This week's schedule + matchup notes | Full Compare workspace (up to 8 tabs) |
| One comparison at a time | Leans, game leans + props (website: teaser) |
| Standings, Leaders | Fantasy / My Team (website: teaser) |
| | Favorite teams |
| | Native: widget, push alerts, haptics, share sheet, swipe back |

How (to design in the build plan, needs an ADR, architecture change):
- One feature map in one file (like `config/teamIdentity.ts`): each feature = `app` or `both`.
- The gate reuses the existing pre-paint detector (`lib/platform.ts`, `<html data-app>`), renamed so it means
  "in the app" (iOS now, Android later). Static/ISR pages stay static (never `headers()`).
- On the website an app-only screen shows a "Get the Pare app" screen; teaser screens show a slice first.
- Safari's Smart App Banner (`apple-itunes-app` meta tag) once the app has its App Store ID.
- Deep links: a shared comparison link opens the app if it's installed (universal links, shell Phase W).

## Order

**Rule: don't trim the website until the app is approved and live.** Until then pare.gg keeps every feature.

1. **Enroll (Kobe, phone, now).** Apple Developer Program as an organization: Pare LLC, its D-U-N-S, jeremy@pare.gg,
   99 USD/year. Apple verifies the LLC (can take days).
2. **Prep while Apple verifies (Claude, no Mac needed):**
   - App Review notes: what Pare does that the website can't, test steps, "info only, no real-money betting".
   - Listing: name "Pare", subtitle "Head-to-Head Stats & Analytics" (locked), description, keywords (no "NFL"),
     support URL, privacy URL, category Sports, age rating (Leans shows odds: answer the gambling question honestly).
   - App Privacy answers matching `ios/Pare/PrivacyInfo.xcprivacy` (today: User ID = Sleeper username, linked,
     app functionality, no tracking), and `/privacy`.
   - Screenshot plan: which screens, at the sizes App Store Connect asks for (iPhone + iPad; check the current list there).
   - Never-ending animations check (device log flagged GPU animation floods): find any loop on a resting screen.
3. **App icon (Kobe):** 1024×1024 PNG. `AppIcon.appiconset` has no image yet. **Blocker.**
4. **One Mac session (Kobe + Claude Code on the Mac, `~/Pare-ios`):**
   - Phase S: Team = Pare LLC, bundle ID `gg.pare.app` (never on a Personal Team).
   - Shell matches the navigation contract: bounce on, edge swipe back on
     (`allowsBackForwardNavigationGestures`). The October shell turns both off.
   - Finish the H3 device checks (`ios/STATUS.md`), on the iPhone 14 Pro.
   - Archive → TestFlight on Kobe's own devices (internal: no beta review wait).
5. **Submit for review.** If it's rejected under 4.2, the fix is the widget (step 7), pulled forward.
6. **After approval:** build the split (feature map + gate + teasers + Smart App Banner), then trim pare.gg.
   Mockup round first for the teaser + "Get the app" screens.
7. **Right after launch:** Home Screen widget (next game / live score). Then push alerts (game final, lean graded:
   needs a small server piece + `/privacy` update). Live Activities later.
8. **Later:** Android app on Google Play, same shell idea, same feature map.

## Open (Kobe)

- External TestFlight testers before submitting (October plan) or straight to review after internal TestFlight
  (faster)? Claude recommends straight to review.
- Is the D-U-N-S number registered to Pare LLC (not Optimus Cash)?

## Risks

- **4.2 "just a website" rejection** (most likely). Answer: native extras + strong review notes now, widget next.
- **Leans and odds:** a higher age rating and a closer look at review. Keep "info only" copy (design-system §9.5).
- **Data licensing (5.2):** ESPN unofficial, Sleeper non-commercial. Fine while free; a licensed provider before ads/Pro.
- **Android users** get the website basics until the Google Play app ships (accepted, D4).
- **Live web changes reach the app without review.** Fine for fixes and polish; a feature that changes what the app
  is should still go through review.

## Build prompt

Not written yet. Written per step once Kobe says go.
