# Decisions: native navigation

## Made

- **2026-12-14 · PWA bottom strip:** fixed with `html { height: 100lvh }` in standalone only (shipped 2e2a45b). Kobe confirmed "PWA app fills".
- **2026-12-15 · Direction:** Kobe wants "as natural and most native as possible: clean up instead of adding". Native document scroll, planned.
- **2026-12-15 · No load-everything splash.** Kobe proposed loading all data at launch behind an indicator. Claude pushed back: slower first screen, battery and data, stale by the time you look, more ESPN calls, and it doesn't fix the scroll spot; native tab apps load a tab once and keep it in memory. Kobe: "your way is better". → Keep each tab's data for the session, skeleton on first visit, idle warm-up after the first screen. (Plan rule 7–8, phase 8.)
- **2026-12-15 · Scope widened:** Kobe: "a lot of code is stacked on other code with logic and behavior conflicting… there should be a whole global rule." → Audit (`AUDIT.md`) + one navigation contract (plan). **Still not approval to build.**

- **2026-12-15 · All 14 recommendations below approved** ("Approve recs, Standings first"). Order: phase 0 (ADR + rules) → phase 1 Standings spike. Each later phase still gets Kobe's device check.
- **2026-12-15 · Which bar shrinks:** Safari's toolbar only, for now. **Later:** experiment with Pare's nav pill shrinking on scroll like the iOS 26 Swift tab bar (plan "Later").
- **2026-12-15 · Home return:** land **exactly where you left** (same week, spot, open game), instantly, no reload look. Kobe sees cards animate in again and a dark "has to load" area on fast scrolls: "everything should be seamless, load fast" → AUDIT C5, C6, plan phase 1b.

- **2026-12-15 · Platforms + WebKit tests:** native and smooth on the iOS app, iOS Safari, the PWA and other browsers (Kobe rejected the wording "browser first"). Kobe OK'd Playwright WebKit: downloaded on the Windows box (WebKit 27.2, Playwright 1.64.0, launch checked). A `webkit` project for `e2e/navigation.spec.ts` is added in phase 1.

- **2026-12-15 · Spike go:** Kobe checked Standings on device ("standings works, let's do the rest of the site"). Plan approved through phase 10.
- **2026-12-15 · Floating pill:** the nav pill is pinned on its own (no full-width bottom bar) so iOS 26 Safari runs the page behind its toolbar (`docs/devnotes/2026-12-15-floating-nav-pill.md`). Kobe: "Smooth".
- **2026-12-15 · Order (Claude's call, flagged):** phase 1b (Home quick wins) moves next to phase 6 (Home), so the pages that fill the screen come first; Kobe asked for the rest of the site.

- **2026-12-15 · Nav glass:** Kobe wants to see more of the page through the nav pill. Picked Claude's rec: ~75% tint + 12px blur on the pill only (not the header capsules), built in phase 2. Risks: label contrast over bright rows, blur cost while scrolling.

- **2026-12-15 · Two batches (exception to "one phase per session"):** Kobe doesn't want to `/clear` between every phase. Claude can't run `/clear`, so a coordinator session runs each phase in a fresh subagent (clean context). Batch A = phases 2–5, batch B = 6–7 + a final review agent; Kobe checks on device after each batch. Claude flagged: no device check between phases (phase 1's Safari strip was found only on device), Home is the riskiest, subagents cost more. Kobe chose it. Prompts: `PROMPT.md`.

## Approved 2026-12-15 (kept for the record; Claude's recommendation shown)

1. **Rule change + ADR.** Replace "only the content region scrolls, no full-page scroll, no bounce" (`CLAUDE.md:27`, `design-system.md:450`) with the navigation contract; ADR `docs/adr/2026-12-15-native-navigation.md`. **Rec: yes.** Blocker: architecture change.
2. **Spike page.** **Rec: Standings** (least scroll code; also tests the back button).
3. **Compare.** **Rec: stays fit-screen on phone and iPad.** Cost: Safari keeps the black bar on Compare.
4. **Scroll spot on tab switch.** **Rec: kept on every tab.** Changes Leans, which today goes to the top on a tab tap.
5. **Tap the tab you're on.** **Rec: first screen of the tab, then scroll to top** (iOS standard).
6. **Tab remembers its last screen** (e.g. a Leans game). **Rec: yes.**
7. **Pushed screens belong to a tab + back button everywhere** (Standings, Your Teams, About, Privacy → Home). **Rec: yes.**
8. **View state kept per screen for the session** (Standings view, Leaders fantasy mode, My Team filter). **Rec: yes, in memory; URL only where sharing matters.**
9. **Bounce.** **Rec: native bounce on web and in the iOS app.**
10. **iOS app swipe back** (`allowsBackForwardNavigationGestures = true`). **Rec: yes.** App Store expectation.
11. **Shared `PageShell` component.** **Rec: yes** (architecture: one shell instead of 9 copies).
12. **Rollout gate.** **Rec: CSS `html:has(.doc-scroll)`** instead of a JS class (no flash).
13. **PWA top blur** (black-translucent status bar). **Rec: leave it**; `black` changes the PWA height and risks the bottom strip again.
14. **Test page `/debug/viewport` removal.** **Rec: in cleanup** (needed to measure the spike).
