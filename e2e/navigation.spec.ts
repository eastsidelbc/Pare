/**
 * Navigation contract (docs/design-system.md §10, plan docs/plans/2026-12-15-native-scroll.md).
 * Grows one page per phase. Runs on Chromium (iphone-393, ipad-834) and, locally, on WebKit
 * (iOS Safari's engine) via the *-webkit projects in playwright.config.ts.
 *
 * Phase 1: Standings scrolls the document (not a box inside it), keeps its header on screen,
 * ends clear of the bottom nav, and has a working Back.
 * Phase 2: About / Privacy / Your Teams / 404 on PageShell + Back; pushed screens light their
 * tab; tab memory + tab-tap rules; spot and view kept on return; one scroll lock; glass pill.
 * Phase 3: Leaders (jump capsule on the window, fantasy mode + open cards kept).
 * Phase 4: My Team (sticky filter row + PINNED panel under the header; filter, open rows kept).
 * Phase 5: Leans list + game / prop / player (spot + carousel spot on Back and tab return, the tab
 * remembers a pushed screen, tap Leans → top). Live data: skips when ESPN gives too little.
 * Phase 6: Home (window scroll, spot + open game kept on tab return and from its pushed screens, no
 * replayed card fade, neighbor weeks loaded ahead, jumps land below the week strip, tap Home → top).
 * Phase 7 + compare-audit phase 2: Compare scrolls the window like every page (tip + tabs stick,
 * the pager still swipes, one window spot for every page), a deep link is consumed so the tab
 * returns to the comparison you were on, tap Compare → top, the window's scroll pauses the ambient
 * effects (phone and iPad).
 * Nav-simplify P: every frame of a tab return is on the spot (no flash of the top), and browser
 * Back from a Leans game lands on the list's spot with its data kept.
 */
import { expect, test, type Page } from '@playwright/test';
import { mockApi, seedLinked } from './fixtures/myteam';

/** A short screen, so every view is taller than the viewport on phone and iPad. */
async function shortScreen(page: Page) {
  const vp = page.viewportSize();
  if (vp) await page.setViewportSize({ width: vp.width, height: 560 });
}

async function openStandings(page: Page) {
  await page.goto('/standings');
  await expect(page.getByRole('group', { name: 'Standings view' })).toBeVisible();
}

const nav = (page: Page) => page.getByRole('navigation', { name: 'Primary' });
const scrollY = (page: Page) => page.evaluate(() => window.scrollY);
const atBottom = (page: Page) =>
  page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    return window.scrollY;
  });

/** The gold outline (ActivePill) inside a control. */
const NAV_PILL = 'nav[aria-label="Primary"] span.pointer-events-none.absolute';
const pillIn = (label: string) => `[aria-label="${label}"] span.pointer-events-none.absolute`;

/** Records the outline's top + left every frame until stopped (survives client navigations). */
const startPillSampling = (page: Page, selector: string) =>
  page.evaluate((sel) => {
    const w = window as unknown as { __pill: { top: number; left: number }[]; __pillOn: boolean };
    w.__pill = [];
    w.__pillOn = true;
    const tick = () => {
      document.querySelectorAll(sel).forEach((el) => {
        const r = el.getBoundingClientRect();
        w.__pill.push({ top: r.top, left: r.left });
      });
      if (w.__pillOn) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, selector);
const stopPillSampling = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __pill: { top: number; left: number }[]; __pillOn: boolean };
    w.__pillOn = false;
    return w.__pill;
  });
/** The outline stayed on its row and slid there (passed through spots between the two items). */
function expectSideways(samples: { top: number; left: number }[]) {
  expect(samples.length).toBeGreaterThan(10);
  const tops = samples.map((s) => s.top);
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(1);
  expect(new Set(samples.map((s) => Math.round(s.left))).size).toBeGreaterThan(3);
}

test.describe('Standings on document scroll', () => {
  test('the window scrolls, not an inner box; the header stays on screen', async ({ page }) => {
    await shortScreen(page);
    await openStandings(page);

    const overflowY = await page.locator('main').evaluate((el) => getComputedStyle(el).overflowY);
    expect(overflowY).toBe('visible');
    const tall = await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight);
    expect(tall).toBe(true);
    // No locked body, no rollout gate: the document scrolls and bounces natively (rule 10).
    const root = await page.evaluate(() => ({
      body: getComputedStyle(document.body).overflowY,
      // null where the engine has no overscroll-behavior (Playwright's WebKit build on Windows).
      bounce: CSS.supports('overscroll-behavior-y', 'auto') ? getComputedStyle(document.documentElement).overscrollBehaviorY : null,
    }));
    expect(root.body).not.toBe('hidden');
    if (root.bounce !== null) expect(root.bounce).toBe('auto');

    await page.evaluate(() => window.scrollTo(0, 400));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    const headerTop = await page.locator('header').first().evaluate((el) => el.getBoundingClientRect().top);
    expect(headerTop).toBe(0);
    // --header-h is published for jump targets (set after hydration).
    await expect
      .poll(() => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0))
      .toBeGreaterThan(40);
  });

  test('the last content ends above the bottom nav', async ({ page }) => {
    await shortScreen(page);
    await openStandings(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const navTop = await page.getByRole('navigation', { name: 'Primary' }).evaluate((el) => el.getBoundingClientRect().top);
    const lastBottom = await page.locator('main section').last().evaluate((el) => el.getBoundingClientRect().bottom);
    expect(lastBottom).toBeLessThanOrEqual(navTop);
  });

  test('keyboard focus on a header control doesn’t move the page', async ({ page }) => {
    // Review Strong 1: the root's scroll-padding-top made Chromium scroll the window up on each Tab
    // into the sticky header. Jump targets clear the header with their own scroll-margin-top.
    await shortScreen(page);
    await openStandings(page);
    const y = await atBottom(page);
    expect(y).toBeGreaterThan(100);
    await page.getByRole('button', { name: 'Back' }).focus();
    await page.getByRole('group', { name: 'Standings view' }).getByRole('button', { name: 'Conf' }).focus();
    await page.waitForTimeout(200);
    expect(await scrollY(page)).toBe(y);
  });

  test('switching the view goes back to the top', async ({ page }) => {
    await shortScreen(page);
    await openStandings(page);
    await page.evaluate(() => window.scrollTo(0, 300));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await page.getByRole('group', { name: 'Standings view' }).getByRole('button', { name: 'Conf' }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('the view capsule’s outline slides sideways while the switch scrolls the window to the top', async ({ page }) => {
    await shortScreen(page);
    await openStandings(page);
    await page.evaluate(() => window.scrollTo(0, 300));
    await expect.poll(() => scrollY(page)).toBeGreaterThan(0);
    const conf = page.getByRole('group', { name: 'Standings view' }).getByRole('button', { name: 'Conf' });
    const box = await conf.boundingBox();
    if (!box) throw new Error('no box');
    await startPillSampling(page, pillIn('Standings view'));
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); // a finger tap, no scroll-into-view
    await expect.poll(() => scrollY(page)).toBe(0);
    await page.waitForTimeout(900);
    expectSideways(await stopPillSampling(page));
  });

  test('Back from Home returns Home; Back on a shared link goes Home, never out of Pare', async ({ page }) => {
    await page.goto('/');
    // A new visitor sees the first-launch picker first (e2e/home.spec.ts).
    const firstLaunch = page.getByRole('dialog', { name: 'Pick your teams' });
    await firstLaunch.getByRole('button', { name: 'Skip for now' }).click();
    await expect(firstLaunch).toHaveCount(0);
    await page.locator('a[href="/standings"]').first().click();
    await expect(page).toHaveURL(/\/standings$/);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page).toHaveURL(/\/$/);

    await openStandings(page);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});

// iOS 26 Safari paints a solid strip under its toolbar when a fixed element touches the bottom
// edge and spans most of the width (dev note 2026-12-15-nonav-safari-test). Keep the bottom free.
test('nothing fixed spans the bottom edge (Safari can run the page behind its toolbar)', async ({ page }) => {
  await openStandings(page);
  const offenders = await page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    return [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((el) => {
        const cs = getComputedStyle(el);
        if (cs.position !== 'fixed' && cs.position !== 'sticky') return false;
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        const r = el.getBoundingClientRect();
        return r.width >= vw * 0.8 && r.bottom >= vh - 10 && r.top < vh;
      })
      .map((el) => el.outerHTML.slice(0, 120));
  });
  expect(offenders).toEqual([]);
  // The pill itself floats off the edge.
  const gap = await page
    .getByRole('navigation', { name: 'Primary' })
    .evaluate((el) => window.innerHeight - el.getBoundingClientRect().bottom);
  expect(gap).toBeGreaterThanOrEqual(10);
});

test.describe('Pushed screens on PageShell (phase 2)', () => {
  for (const path of ['/about', '/privacy', '/teams', '/no-such-page']) {
    test(`${path}: the window scrolls, sticky header with Back, Home lit in the nav`, async ({ page }) => {
      // 320 tall: About (the shortest, one paragraph less since phase 10) still runs past the screen.
      await page.setViewportSize({ width: page.viewportSize()?.width ?? 393, height: 320 });
      await page.goto(path);
      await expect(page.getByRole('button', { name: 'Back' })).toBeVisible();
      await expect(nav(page).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
      const overflowY = await page.locator('main').evaluate((el) => getComputedStyle(el).overflowY);
      expect(overflowY).toBe('visible');
      const y = await atBottom(page);
      expect(y).toBeGreaterThan(0);
      const headerTop = await page.locator('header').first().evaluate((el) => el.getBoundingClientRect().top);
      expect(headerTop).toBe(0);
    });
  }

  test('Back on a shared link to a pushed screen goes to the tab’s first screen', async ({ page }) => {
    await page.goto('/teams');
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('Back returns to the previous screen at its spot', async ({ page }) => {
    await shortScreen(page);
    await openStandings(page);
    const y = await atBottom(page);
    expect(y).toBeGreaterThan(100);
    await page.locator('footer').getByRole('link', { name: 'About' }).first().click();
    await expect(page).toHaveURL(/\/about$/);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page).toHaveURL(/\/standings$/);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(y - 5);
  });
});

test.describe('Tab bar rules (phase 2)', () => {
  test('a pushed screen lights its tab', async ({ page }) => {
    await openStandings(page);
    await expect(nav(page).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    await page.goto('/leans/prop/nope');
    await expect(nav(page).getByRole('link', { name: 'Leans' })).toHaveAttribute('aria-current', 'page');
  });

  test('another tab and back → the tab’s last screen, same spot, same view', async ({ page }) => {
    await shortScreen(page);
    await openStandings(page);
    await page.getByRole('group', { name: 'Standings view' }).getByRole('button', { name: 'Conf' }).click();
    await page.evaluate(() => window.scrollTo(0, 250));
    await expect.poll(() => scrollY(page)).toBeGreaterThan(200);
    const y = await scrollY(page);

    await nav(page).getByRole('link', { name: 'Compare' }).click();
    await expect(page).toHaveURL(/\/compare/);
    // Home's tab button now leads back to Standings, its last screen.
    await expect(nav(page).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/standings');
    await nav(page).getByRole('link', { name: 'Home' }).click();
    await expect(page).toHaveURL(/\/standings$/);
    await expect(page.getByRole('group', { name: 'Standings view' }).getByRole('button', { name: 'Conf' })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => scrollY(page)).toBeGreaterThan(y - 5);
    expect(await scrollY(page)).toBeLessThan(y + 5);
  });

  test('the tab you are on, from a pushed screen → its first screen', async ({ page }) => {
    await openStandings(page);
    await expect(nav(page).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    await nav(page).getByRole('link', { name: 'Home' }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('a fresh visit starts at the top', async ({ page }) => {
    await shortScreen(page);
    await openStandings(page);
    expect(await atBottom(page)).toBeGreaterThan(100);
    // Home tab from its pushed screen → Home; then the Standings pill (a link, not Back): fresh → top.
    await nav(page).getByRole('link', { name: 'Home' }).click();
    await expect(page).toHaveURL(/\/$/);
    const firstLaunch = page.getByRole('dialog', { name: 'Pick your teams' });
    await firstLaunch.getByRole('button', { name: 'Skip for now' }).click();
    await expect(firstLaunch).toHaveCount(0);
    await page.locator('a[href="/standings"]').first().click();
    await expect(page).toHaveURL(/\/standings$/);
    await expect(page.getByRole('group', { name: 'Standings view' })).toBeVisible();
    expect(await scrollY(page)).toBe(0);
  });

  test('the gold outline slides sideways only, even when the switch changes the window scroll', async ({ page }) => {
    // Kobe on device: the outline jumped up and down on a switch to Home. The nav is fixed, so a
    // scroll change between the two screens must not read as a vertical move.
    await shortScreen(page);
    await openStandings(page);
    expect(await atBottom(page)).toBeGreaterThan(100);
    await page.waitForTimeout(300); // the spot is saved once scrolling settles

    // Scrolled screen (Standings, Home tab) → Compare (the window at 0).
    await startPillSampling(page, NAV_PILL);
    await nav(page).getByRole('link', { name: 'Compare' }).click();
    await expect(page).toHaveURL(/\/compare/);
    await page.waitForTimeout(900);
    expectSideways(await stopPillSampling(page));

    // And back: Home → Standings, its spot restored (the window scrolls down again).
    await startPillSampling(page, NAV_PILL);
    await nav(page).getByRole('link', { name: 'Home' }).click();
    await expect(page).toHaveURL(/\/standings$/);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(100);
    await page.waitForTimeout(900);
    expectSideways(await stopPillSampling(page));
  });

  test('the nav pill is glass: see-through tint + blur', async ({ page }) => {
    await openStandings(page);
    const look = await nav(page).evaluate((el) => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, blur: cs.backdropFilter || cs.getPropertyValue('-webkit-backdrop-filter') };
    });
    expect(look.bg).toBe('rgba(3, 4, 8, 0.75)');
    expect(look.blur).toContain('blur(12px)');
  });
});

test('an open overlay locks the page behind it; closing it unlocks', async ({ page }) => {
  await page.goto('/');
  const firstLaunch = page.getByRole('dialog', { name: 'Pick your teams' });
  await expect(firstLaunch).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('hidden');
  await firstLaunch.getByRole('button', { name: 'Skip for now' }).click();
  await expect(firstLaunch).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('');
});

test.describe('Leaders on document scroll (phase 3)', () => {
  const jump = (page: Page) => page.getByRole('navigation', { name: 'Jump to section' });
  const headerBottom = (page: Page) => page.locator('header').first().evaluate((el) => el.getBoundingClientRect().bottom);

  /** Opens Leaders; skips when ESPN gave no boards (the page is then too short to scroll). */
  async function openLeaders(page: Page) {
    await page.goto('/leaderboards');
    await expect(jump(page)).toBeVisible();
    test.skip((await page.locator('main section').count()) < 3, 'no leaderboard data');
  }

  test('the window scrolls, the header stays on screen, the last section clears the nav', async ({ page }) => {
    await shortScreen(page);
    await openLeaders(page);
    const overflowY = await page.locator('main').evaluate((el) => getComputedStyle(el).overflowY);
    expect(overflowY).toBe('visible');
    expect(await atBottom(page)).toBeGreaterThan(0);
    expect(await page.locator('header').first().evaluate((el) => el.getBoundingClientRect().top)).toBe(0);
    const navTop = await nav(page).evaluate((el) => el.getBoundingClientRect().top);
    const lastBottom = await page.locator('main section').last().evaluate((el) => el.getBoundingClientRect().bottom);
    expect(lastBottom).toBeLessThanOrEqual(navTop);
    await expect(nav(page).getByRole('link', { name: 'Leaders' })).toHaveAttribute('aria-current', 'page');
  });

  test('a jump lands the section below the sticky header and lights it; scrolling moves the light', async ({ page }) => {
    await shortScreen(page);
    await openLeaders(page);
    await jump(page).getByRole('link', { name: 'Jump to Defense' }).click();
    await expect.poll(() => scrollY(page)).toBeGreaterThan(0);
    await expect(jump(page).getByRole('link', { name: 'Jump to Defense' })).toHaveAttribute('aria-current', 'location');
    const sectionTop = await page.locator('#lb-def').evaluate((el) => el.getBoundingClientRect().top);
    expect(sectionTop).toBeGreaterThanOrEqual((await headerBottom(page)) - 1);

    // Scrolling by hand (a key / touch / wheel unlocks the tap) back to the top lights the first
    // section again. (Mobile WebKit in Playwright has no mouse wheel, so a key stands in.)
    await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
      window.scrollTo(0, 0);
    });
    await expect.poll(() => scrollY(page)).toBe(0);
    await expect(jump(page).getByRole('link').first()).toHaveAttribute('aria-current', 'location');
  });

  test('another tab and back → same spot, same fantasy mode, same open card', async ({ page }) => {
    await shortScreen(page);
    await openLeaders(page);
    const ppg = page.getByRole('group', { name: 'Fantasy points' }).getByRole('button', { name: 'Points per game' });
    const hasFantasy = (await ppg.count()) > 0;
    if (hasFantasy) await ppg.click();
    const more = page.locator('#lb-off').getByRole('button', { name: /show all/ }).first();
    const hasMore = (await more.count()) > 0;
    if (hasMore) await more.click();

    await page.evaluate(() => window.scrollTo(0, 600));
    await expect.poll(() => scrollY(page)).toBeGreaterThan(500);
    const y = await scrollY(page);

    await nav(page).getByRole('link', { name: 'Compare' }).click();
    await expect(page).toHaveURL(/\/compare/);
    await nav(page).getByRole('link', { name: 'Leaders' }).click();
    await expect(page).toHaveURL(/\/leaderboards$/);
    if (hasFantasy) await expect(ppg).toHaveAttribute('aria-pressed', 'true');
    if (hasMore) await expect(page.locator('#lb-off').getByRole('button', { name: /show top 5/ }).first()).toBeVisible();
    await expect.poll(() => scrollY(page)).toBeGreaterThan(y - 5);
    expect(await scrollY(page)).toBeLessThan(y + 5);
  });

  test('tapping Leaders while on Leaders scrolls to the top', async ({ page }) => {
    await shortScreen(page);
    await openLeaders(page);
    expect(await atBottom(page)).toBeGreaterThan(100);
    await nav(page).getByRole('link', { name: 'Leaders' }).click();
    await expect.poll(() => scrollY(page)).toBe(0);
    await expect(page).toHaveURL(/\/leaderboards$/);
  });

  test('closing a long card that scrolled under the header brings its top back below the header', async ({ page }) => {
    await shortScreen(page);
    await openLeaders(page);
    const card = page.locator('#lb-off h3').first().locator('..');
    const more = card.getByRole('button', { name: /show all/ });
    test.skip((await more.count()) === 0, 'board has 5 rows or fewer');
    await more.click();
    const less = card.getByRole('button', { name: /show top 5/ });
    await less.scrollIntoViewIfNeeded();
    expect(await card.evaluate((el) => el.getBoundingClientRect().top)).toBeLessThan(await headerBottom(page));
    await less.click();
    await expect.poll(() => card.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual((await headerBottom(page)) - 1);
  });
});

test.describe('My Team on document scroll (phase 4)', () => {
  const filterRow = (page: Page) => page.locator('[data-filter-row]');
  const headerBottom = (page: Page) => page.locator('header').first().evaluate((el) => el.getBoundingClientRect().bottom);
  const firstRow = (page: Page) => page.locator('li[data-player] button[aria-expanded]').first();

  /** A linked device (mocked Sleeper API, synthetic league) on its roster. */
  async function openMyTeam(page: Page) {
    await mockApi(page);
    await seedLinked(page);
    await page.goto('/myteam');
    await expect(page.locator('[data-state="roster"]')).toBeVisible();
  }

  test('the window scrolls, the header stays on screen, the roster clears the nav, Fantasy lit', async ({ page }) => {
    await shortScreen(page);
    await openMyTeam(page);
    const overflowY = await page.locator('main').evaluate((el) => getComputedStyle(el).overflowY);
    expect(overflowY).toBe('visible');
    expect(await atBottom(page)).toBeGreaterThan(0);
    expect(await page.locator('header').first().evaluate((el) => el.getBoundingClientRect().top)).toBe(0);
    const navTop = await nav(page).evaluate((el) => el.getBoundingClientRect().top);
    const contentBottom = await page.locator('main > div').first().evaluate((el) => el.getBoundingClientRect().bottom);
    expect(contentBottom).toBeLessThanOrEqual(navTop);
    await expect(nav(page).getByRole('link', { name: 'Fantasy' })).toHaveAttribute('aria-current', 'page');
  });

  test('the filter row sticks just under the header; on iPad the PINNED panel sticks under the row', async ({ page }) => {
    await shortScreen(page);
    await openMyTeam(page);
    await page.evaluate(() => window.scrollTo(0, 600));
    await expect.poll(() => scrollY(page)).toBeGreaterThan(0);
    const rowTop = await filterRow(page).evaluate((el) => el.getBoundingClientRect().top);
    expect(Math.abs(rowTop - (await headerBottom(page)))).toBeLessThanOrEqual(1);

    if ((page.viewportSize()?.width ?? 0) >= 768) {
      const rowBottom = await filterRow(page).evaluate((el) => el.getBoundingClientRect().bottom);
      const panel = page.locator('aside[aria-label="Pinned players"] > div');
      const top = await panel.evaluate((el) => el.getBoundingClientRect().top);
      expect(top).toBeGreaterThanOrEqual(rowBottom - 1);
      expect(top).toBeLessThan(rowBottom + 20);
    }
  });

  test('another tab and back → same spot, same position filter, same open row', async ({ page }) => {
    await shortScreen(page);
    await openMyTeam(page);
    const wr = page.getByRole('group', { name: 'Filter by position' }).getByRole('button', { name: /^WR,/ });
    await wr.click();
    await expect(wr).toHaveAttribute('aria-pressed', 'true');
    await firstRow(page).click();
    await expect(firstRow(page)).toHaveAttribute('aria-expanded', 'true');
    const y = await atBottom(page);
    expect(y).toBeGreaterThan(100);

    await nav(page).getByRole('link', { name: 'Compare' }).click();
    await expect(page).toHaveURL(/\/compare/);
    await nav(page).getByRole('link', { name: 'Fantasy' }).click();
    await expect(page).toHaveURL(/\/myteam$/);
    await expect(wr).toHaveAttribute('aria-pressed', 'true');
    await expect(firstRow(page)).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => scrollY(page)).toBeGreaterThan(y - 5);
    expect(await scrollY(page)).toBeLessThan(y + 5);
  });

  test('tapping Fantasy while on Fantasy scrolls to the top', async ({ page }) => {
    await shortScreen(page);
    await openMyTeam(page);
    expect(await atBottom(page)).toBeGreaterThan(100);
    await nav(page).getByRole('link', { name: 'Fantasy' }).click();
    await expect.poll(() => scrollY(page)).toBe(0);
    await expect(page).toHaveURL(/\/myteam$/);
  });

  test('the league sheet locks the page behind it and fits the screen', async ({ page }) => {
    await openMyTeam(page);
    await page.locator('[data-league-capsule]').click();
    const sheet = page.getByRole('dialog', { name: 'Your leagues' });
    await expect(sheet).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    const h = await sheet.evaluate((el) => el.getBoundingClientRect().height);
    expect(h).toBeLessThanOrEqual((page.viewportSize()?.height ?? 0) * 0.8 + 1);
  });
});

test.describe('Leans on document scroll (phase 5)', () => {
  const toggle = (page: Page, name: 'Games' | 'Props') => page.getByRole('group', { name: 'Leans view' }).getByRole('button', { name, exact: true });
  const cards = (page: Page) => page.locator('.leans-frame-card');
  const leansTab = (page: Page) => nav(page).getByRole('link', { name: 'Leans' });

  /** Opens a Leans list URL and waits until games, prop lines and the bundle are in. */
  async function openLeans(page: Page, path = '/leans') {
    await page.goto(path);
    await expect(page.locator('.leans-frame-card, [data-tier], [data-board-note], :text("No games this week")').first()).toBeVisible();
    await expect(page.locator('[data-carousel-skeleton]')).toHaveCount(0);
  }

  /** Away to Compare and back through the Leans tab. */
  async function viaCompare(page: Page, expected: RegExp) {
    await nav(page).getByRole('link', { name: 'Compare' }).click();
    await expect(page).toHaveURL(/\/compare/);
    await leansTab(page).click();
    await expect(page).toHaveURL(expected);
  }

  test('the list scrolls the window, the header stays on screen, the list clears the nav, Leans lit', async ({ page }) => {
    await shortScreen(page);
    await openLeans(page);
    test.skip((await cards(page).count()) < 2, 'no games this week');
    const overflowY = await page.locator('main').evaluate((el) => getComputedStyle(el).overflowY);
    expect(overflowY).toBe('visible');
    expect(await atBottom(page)).toBeGreaterThan(0);
    expect(await page.locator('header').first().evaluate((el) => el.getBoundingClientRect().top)).toBe(0);
    const navTop = await nav(page).evaluate((el) => el.getBoundingClientRect().top);
    const listBottom = await page.locator('main > div').first().evaluate((el) => el.getBoundingClientRect().bottom);
    expect(listBottom).toBeLessThanOrEqual(navTop);
    await expect(leansTab(page)).toHaveAttribute('aria-current', 'page');
  });

  test('Back from a game lands on the list at its spot, carousel spot too', async ({ page }) => {
    await shortScreen(page);
    await openLeans(page);
    test.skip((await cards(page).count()) < 3, 'too few games this week');
    const carousel = page.locator('[data-carousel-scroller]');
    const slides = (await carousel.count()) > 0 && (await carousel.evaluate((el) => el.scrollWidth > el.clientWidth + 100));
    if (slides) {
      await carousel.evaluate((el) => { el.scrollLeft = 100; });
      await expect.poll(() => carousel.evaluate((el) => el.scrollLeft)).toBeGreaterThan(50);
    }
    const left = slides ? await carousel.evaluate((el) => el.scrollLeft) : 0;
    const card = cards(page).nth(2);
    await card.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect.poll(() => scrollY(page)).toBeGreaterThan(0);
    const y = await scrollY(page);

    await card.click();
    await expect(page).toHaveURL(/\/leans\/\d{4}-w/);
    await expect(leansTab(page)).toHaveAttribute('aria-current', 'page');
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page).toHaveURL(/\/leans$/);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(y - 5);
    expect(await scrollY(page)).toBeLessThan(y + 5);
    if (slides) await expect.poll(() => carousel.evaluate((el) => el.scrollLeft)).toBeGreaterThan(left - 5);
  });

  test('another tab and back → the Props view, same spot', async ({ page }) => {
    await shortScreen(page);
    await openLeans(page, '/leans?view=props');
    await expect(toggle(page, 'Props')).toHaveAttribute('aria-pressed', 'true');
    const bottom = await atBottom(page);
    test.skip(bottom < 150, 'the Props board is too short to scroll');
    await page.evaluate(() => window.scrollTo({ top: 120, behavior: 'instant' }));
    await expect.poll(() => scrollY(page)).toBe(120);

    await nav(page).getByRole('link', { name: 'Compare' }).click();
    await expect(page).toHaveURL(/\/compare/);
    await expect(leansTab(page)).toHaveAttribute('href', '/leans?view=props');
    await leansTab(page).click();
    await expect(page).toHaveURL(/\/leans\?view=props$/);
    await expect(toggle(page, 'Props')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => scrollY(page)).toBeGreaterThan(115);
    expect(await scrollY(page)).toBeLessThan(125);
  });

  test('the tab remembers a game screen at its spot; tapping Leans there → the list; again → top', async ({ page }) => {
    await shortScreen(page);
    await openLeans(page);
    test.skip((await cards(page).count()) < 1, 'no games this week');
    await cards(page).first().click();
    await expect(page).toHaveURL(/\/leans\/\d{4}-w/);
    const gamePath = new URL(page.url()).pathname;
    await expect(page.getByRole('button', { name: 'Back' })).toBeVisible();
    // The game screen is long once its lines are in: wait for the page to grow, then scroll.
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeGreaterThan(200);
    await page.evaluate(() => window.scrollTo({ top: 200, behavior: 'instant' }));
    await expect.poll(() => scrollY(page)).toBe(200);
    expect(await page.locator('header').first().evaluate((el) => el.getBoundingClientRect().top)).toBe(0);

    await viaCompare(page, new RegExp(`${gamePath}$`));
    await expect.poll(() => scrollY(page)).toBeGreaterThan(195);
    expect(await scrollY(page)).toBeLessThan(205);

    // The tab you're on, from a pushed screen → its first screen; on it → the top.
    await leansTab(page).click();
    await expect(page).toHaveURL(/\/leans$/);
    await expect(cards(page).first()).toBeVisible();
    expect(await atBottom(page)).toBeGreaterThan(100);
    await leansTab(page).click();
    await expect.poll(() => scrollY(page)).toBe(0);
    await expect(page).toHaveURL(/\/leans$/);
  });

  test('a prop screen scrolls the window with a sticky Back header, Leans lit', async ({ page }) => {
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 393, height: 480 });
    await openLeans(page, '/leans?view=props');
    const row = page.locator('[data-tier] a[data-rank]').first();
    test.skip((await row.count()) === 0, 'no leaning props this week');
    await row.click();
    await expect(page).toHaveURL(/\/leans\/prop\//);
    await expect(page.getByRole('button', { name: 'Back' })).toBeVisible();
    await expect(leansTab(page)).toHaveAttribute('aria-current', 'page');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeGreaterThan(100);
    expect(await atBottom(page)).toBeGreaterThan(0);
    expect(await page.locator('header').first().evaluate((el) => el.getBoundingClientRect().top)).toBe(0);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page).toHaveURL(/\/leans\?view=props$/);
  });

  test('Back on a game the Leans tab reopened goes up to the list, not to the other tab', async ({ page }) => {
    // Kobe's call (2026-12-15 review): each tab has its own stack, like iOS.
    await openLeans(page);
    test.skip((await cards(page).count()) < 1, 'no games this week');
    await cards(page).first().click();
    await expect(page).toHaveURL(/\/leans\/\d{4}-w/);
    await nav(page).getByRole('link', { name: 'Leaders' }).click();
    await expect(page).toHaveURL(/\/leaderboards$/);
    await leansTab(page).click();
    await expect(page).toHaveURL(/\/leans\/\d{4}-w/);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page).toHaveURL(/\/leans$/);
    await expect(leansTab(page)).toHaveAttribute('aria-current', 'page');
  });

  test('a prop screen keeps its open rows on a tab return (so the spot lands on the same rows)', async ({ page }) => {
    // Review Strong 4: the rows lived in plain useState and came back closed.
    await openLeans(page, '/leans?view=props');
    const row = page.locator('[data-tier] a[data-rank]').first();
    test.skip((await row.count()) === 0, 'no leaning props this week');
    await row.click();
    await expect(page).toHaveURL(/\/leans\/prop\//);
    const propPath = new URL(page.url()).pathname;
    const toggles = page.locator('main [data-expand] > button[aria-expanded]');
    await expect(toggles.first()).toBeVisible();
    const n = await toggles.count();
    for (let i = 0; i < n; i++) {
      await toggles.nth(i).click();
      await expect(toggles.nth(i)).toHaveAttribute('aria-expanded', 'true');
    }
    await viaCompare(page, new RegExp(`${propPath}$`));
    await expect(toggles).toHaveCount(n);
    for (let i = 0; i < n; i++) await expect(toggles.nth(i)).toHaveAttribute('aria-expanded', 'true');
  });

  test('Games → Props → a prop → tap Leans → back on Props, not Games', async ({ page }) => {
    // Review Strong 3: the view switch only replaces the query, so the tab's first screen kept
    // its Games URL and the tap landed there.
    await openLeans(page);
    const box = await toggle(page, 'Props').boundingBox();
    if (!box) throw new Error('no box');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page).toHaveURL(/\/leans\?view=props$/);
    const row = page.locator('[data-tier] a[data-rank]').first();
    await expect(page.locator('[data-tier], [data-board-note]').first()).toBeVisible();
    test.skip((await row.count()) === 0, 'no leaning props this week');
    await row.click();
    await expect(page).toHaveURL(/\/leans\/prop\//);
    await expect(leansTab(page)).toHaveAttribute('href', '/leans?view=props');
    await leansTab(page).click();
    await expect(page).toHaveURL(/\/leans\?view=props$/);
    await expect(toggle(page, 'Props')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('Home on document scroll (phase 6)', () => {
  const homeTab = (page: Page) => nav(page).getByRole('link', { name: 'Home' });
  const homeCards = (page: Page) => page.locator('section[data-week] button[aria-expanded]');
  const openCard = (page: Page) => page.locator('section[data-week] button[aria-expanded="true"]');

  test.beforeEach(async ({ page }) => {
    // A returning visitor: no first-launch picker over Home.
    await page.addInitScript(() => {
      window.localStorage.setItem('pare:favorites', JSON.stringify({ version: 1, teams: [], pin: true, glow: true, onboarded: true }));
    });
  });

  /** Home is hydrated (the server HTML shows cards before the snap to this week runs). */
  const hydrated = (page: Page) =>
    expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--header-h'))).not.toBe('');

  /** Opens Home; skips when ESPN gave too few games to scroll. */
  async function openHome(page: Page) {
    await page.goto('/');
    await expect(homeCards(page).first()).toBeVisible();
    await hydrated(page);
    test.skip((await homeCards(page).count()) < 6, 'too few games loaded');
  }

  /** The week's divider top minus the week strip's bottom (px). */
  const dividerGap = (page: Page, week: number) =>
    page.evaluate((w) => {
      const divider = document.querySelector(`[data-week-divider="${w}"]`);
      const strip = document.querySelector('.week-strip-row');
      if (!divider || !strip) return -999;
      return divider.getBoundingClientRect().top - strip.getBoundingClientRect().bottom;
    }, week);

  /** The "↑ Week N−1" tap row (nav-simplify H). */
  const earlierRow = (page: Page) => page.locator('button[data-earlier-week]');
  /** The tap row's top minus the week strip's bottom (px). */
  const earlierRowGap = (page: Page) =>
    page.evaluate(() => {
      const row = document.querySelector('button[data-earlier-week]');
      const strip = document.querySelector('.week-strip-row');
      if (!row || !strip) return -999;
      return row.getBoundingClientRect().top - strip.getBoundingClientRect().bottom;
    });
  /** Samples window.scrollY + the tap row's top every frame until stopped. */
  const startRowSampling = (page: Page) =>
    page.evaluate(() => {
      const w = window as unknown as { __rows: { y: number; top: number | null }[]; __rowsOn: boolean };
      w.__rows = [];
      w.__rowsOn = true;
      const tick = () => {
        if (!w.__rowsOn) return;
        const row = document.querySelector('button[data-earlier-week]');
        w.__rows.push({ y: window.scrollY, top: row ? row.getBoundingClientRect().top : null });
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  const stopRowSampling = (page: Page) =>
    page.evaluate(() => {
      const w = window as unknown as { __rows: { y: number; top: number | null }[]; __rowsOn: boolean };
      w.__rowsOn = false;
      return w.__rows;
    });

  /** Taps a header control where a finger would (Playwright's click() first scrolls it "into view"). */
  async function tapAt(page: Page, loc: ReturnType<Page['locator']>) {
    const box = await loc.boundingBox();
    if (!box) throw new Error('no box');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }

  /** Counts Home cards that start a fade-in (inline opacity 0) from now on, across client navigations. */
  async function watchFades(page: Page) {
    await page.evaluate(() => {
      const w = window as unknown as { __fades: number; __fadeObs?: MutationObserver };
      w.__fades = 0;
      w.__fadeObs?.disconnect();
      const check = (el: Element) => {
        if (el instanceof HTMLElement && el.style.opacity === '0' && el.closest('section[data-week]') && el.querySelector('button[aria-expanded]')) w.__fades++;
      };
      w.__fadeObs = new MutationObserver((ms) => {
        for (const m of ms) {
          if (m.type === 'attributes') check(m.target as Element);
          m.addedNodes.forEach((n) => {
            if (!(n instanceof Element)) return;
            check(n);
            n.querySelectorAll('*').forEach(check);
          });
        }
      });
      w.__fadeObs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] });
    });
  }
  const fades = (page: Page) => page.evaluate(() => (window as unknown as { __fades: number }).__fades);

  test('the window scrolls, the header stays on screen, the list clears the nav, Home lit', async ({ page }) => {
    await openHome(page);
    const overflowY = await page.locator('main').evaluate((el) => getComputedStyle(el).overflowY);
    expect(overflowY).toBe('visible');
    expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true);
    // The first visit lands on this week (week N-1 is loaded above it).
    expect(await scrollY(page)).toBeGreaterThan(0);
    expect(await atBottom(page)).toBeGreaterThan(0);
    expect(await page.locator('header').first().evaluate((el) => el.getBoundingClientRect().top)).toBe(0);
    // Reaching the end adds the next week, so keep going until the season's end stops the list growing.
    const navTop = await nav(page).evaluate((el) => el.getBoundingClientRect().top);
    await expect
      .poll(
        async () => {
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          return page.locator('main > div').first().evaluate((el) => el.getBoundingClientRect().bottom);
        },
        { timeout: 30_000 },
      )
      .toBeLessThanOrEqual(navTop);
    await expect(homeTab(page)).toHaveAttribute('aria-current', 'page');
  });

  test('another tab and back → same spot, same open game, and the cards don’t fade in again', async ({ page }) => {
    await shortScreen(page);
    // Start elsewhere: the first Home visit of the session fades its cards in once.
    await openStandings(page);
    await watchFades(page);
    await homeTab(page).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(homeCards(page).first()).toBeVisible();
    test.skip((await homeCards(page).count()) < 6, 'too few games loaded');
    await expect.poll(() => fades(page)).toBeGreaterThan(0);
    await page.waitForTimeout(800); // let the fade finish

    const card = homeCards(page).nth(3);
    await card.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await card.click();
    await expect(openCard(page)).toHaveCount(1);
    const openText = await openCard(page).innerText();
    await page.evaluate(() => window.scrollBy({ top: 150, behavior: 'instant' }));
    await page.waitForTimeout(300); // the spot is saved once scrolling settles
    const y = await scrollY(page);

    await watchFades(page);
    await nav(page).getByRole('link', { name: 'Compare' }).click();
    await expect(page).toHaveURL(/\/compare/);
    await homeTab(page).click();
    await expect(page).toHaveURL(/\/$/);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(y - 5);
    expect(await scrollY(page)).toBeLessThan(y + 5);
    await expect(openCard(page)).toHaveCount(1);
    expect(await openCard(page).innerText()).toBe(openText);
    expect(await fades(page)).toBe(0);
  });

  test('Home tapped on Standings (its pushed screen) → Home at its spot', async ({ page }) => {
    await shortScreen(page);
    await openHome(page);
    await page.evaluate(() => window.scrollBy({ top: 400, behavior: 'instant' }));
    await page.waitForTimeout(300);
    const y = await scrollY(page);
    await tapAt(page, page.getByRole('link', { name: 'Standings' }));
    await expect(page).toHaveURL(/\/standings$/);
    await expect(homeTab(page)).toHaveAttribute('href', '/');
    await homeTab(page).click();
    await expect(page).toHaveURL(/\/$/);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(y - 5);
    expect(await scrollY(page)).toBeLessThan(y + 5);
  });

  test('tapping Home while on Home scrolls to the top', async ({ page }) => {
    await shortScreen(page);
    await openHome(page);
    const first = Number(await page.locator('section[data-week]').first().getAttribute('data-week'));
    expect(await atBottom(page)).toBeGreaterThan(100);
    await homeTab(page).click();
    // The top of the list: the "↑ Week N−1" row just below the strip (week 1 first: its divider).
    // Nothing is added on the way up any more (nav-simplify D2), so the scroll ends at 0.
    await expect.poll(() => scrollY(page)).toBe(0);
    if (first > 1) {
      expect(await earlierRowGap(page)).toBeGreaterThanOrEqual(0);
      expect(await earlierRowGap(page)).toBeLessThan(40);
    } else {
      expect(await dividerGap(page, first)).toBeLessThan(40);
    }
    expect(Number(await page.locator('section[data-week]').first().getAttribute('data-week'))).toBe(first);
    await expect(page).toHaveURL(/\/$/);
  });

  // Nav-simplify H (D2, Kobe 2026-12-16): earlier weeks load from a "↑ Week N−1" tap row at the
  // top of the list, not on scroll-up with the scroll anchored. The week goes in UNDER the row,
  // so the row (and everything above it) stays put: no scroll correction, Safari included.
  test('the "↑ Week N−1" row: a tap adds that week under it, the row names the week before, nothing jumps', async ({ page }) => {
    await shortScreen(page);
    await openHome(page);
    const first = Number(await page.locator('section[data-week]').first().getAttribute('data-week'));
    test.skip(first <= 1, 'week 1 is loaded: no earlier week');
    await expect(earlierRow(page)).toHaveAccessibleName(`Show Week ${first - 1}`);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(200);
    expect(await earlierRowGap(page)).toBeGreaterThanOrEqual(0);
    expect(await earlierRowGap(page)).toBeLessThan(40);
    const rowTop = await earlierRow(page).evaluate((el) => el.getBoundingClientRect().top);
    await startRowSampling(page);
    await tapAt(page, earlierRow(page));

    const added = page.locator(`section[data-week="${first - 1}"]`);
    await expect(added).toHaveCount(1);
    if (first - 1 > 1) await expect(earlierRow(page)).toHaveAccessibleName(`Show Week ${first - 2}`);
    else await expect(earlierRow(page)).toHaveCount(0);
    // Added under the row (or in its place, once week 1 is in), above the week that was first;
    // real cards (loaded ahead, or loaded before it's added).
    const addedTop = await added.evaluate((el) => el.getBoundingClientRect().top);
    const oldTop = await page.locator(`section[data-week="${first}"]`).evaluate((el) => el.getBoundingClientRect().top);
    expect(addedTop).toBeGreaterThanOrEqual(rowTop - 1);
    if (first - 1 > 1) expect(addedTop).toBeGreaterThanOrEqual(rowTop + 44 - 1);
    expect(oldTop).toBeGreaterThan(addedTop);
    expect(await added.locator('.skeleton').count()).toBe(0);
    // Every frame from the tap on: the window at 0, the row where the finger was.
    const samples = await stopRowSampling(page);
    expect(samples.length).toBeGreaterThan(0);
    for (const s of samples) {
      expect(s.y).toBe(0);
      if (s.top !== null) expect(Math.abs(s.top - rowTop)).toBeLessThanOrEqual(1);
    }
  });

  test('the row shows loading in place, an error offers a retry, and the retry adds the week', async ({ page }) => {
    await shortScreen(page);
    await openHome(page);
    const first = Number(await page.locator('section[data-week]').first().getAttribute('data-week'));
    test.skip(first < 3, 'needs two earlier weeks');
    // The second earlier week fails, then answers slowly (it isn't loaded ahead, so the row waits).
    const target = first - 2;
    let mode: 'fail' | 'slow' = 'fail';
    await page.route(new RegExp(`/api/schedule\\?week=${target}$`), async (route) => {
      if (mode === 'fail') return route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"upstream"}' });
      await new Promise((r) => setTimeout(r, 1500));
      return route.continue();
    });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await tapAt(page, earlierRow(page)); // week first-1 (loaded ahead / fetched normally)
    await expect(page.locator(`section[data-week="${first - 1}"]`)).toHaveCount(1);
    await expect(earlierRow(page)).toHaveAccessibleName(`Show Week ${target}`);

    await tapAt(page, earlierRow(page));
    await expect(earlierRow(page)).toHaveText(`Week ${target} didn’t load · Retry`);
    await expect(page.locator(`section[data-week="${target}"]`)).toHaveCount(0);

    mode = 'slow';
    const before = await earlierRow(page).boundingBox();
    await tapAt(page, earlierRow(page));
    await expect(earlierRow(page)).toHaveAttribute('aria-busy', 'true');
    await expect(earlierRow(page)).toHaveText(`Loading Week ${target}…`);
    const loading = await earlierRow(page).boundingBox();
    expect(loading?.y).toBe(before?.y);
    expect(loading?.height).toBe(44);
    await expect(page.locator(`section[data-week="${target}"]`)).toHaveCount(1, { timeout: 15_000 });
    if (target > 1) await expect(earlierRow(page)).toHaveAccessibleName(`Show Week ${target - 1}`);
    else await expect(earlierRow(page)).toHaveCount(0);
  });

  test('no row once week 1 is the first week loaded', async ({ page }) => {
    await shortScreen(page);
    await openHome(page);
    const chip = page.getByRole('group', { name: 'Weeks' }).getByRole('button', { name: /^Week 1\b/ });
    await chip.evaluate((el) => el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' }));
    await tapAt(page, chip);
    await expect(page.locator('section[data-week="1"]')).toHaveCount(1);
    await expect(page.locator('section[data-week]').first()).toHaveAttribute('data-week', '1');
    await expect(earlierRow(page)).toHaveCount(0);
  });

  test('neighbor weeks load ahead: a fast scroll to the end finds real cards, no skeletons', async ({ page }) => {
    const fetched = new Set<number>();
    page.on('response', (r) => {
      const m = /\/api\/schedule\?week=(\d+)/.exec(r.url());
      if (m && r.ok()) fetched.add(Number(m[1]));
    });
    await openHome(page);
    await page.waitForTimeout(1500); // Home keeps one week ready below on its own; let that settle
    const last = Number(await page.locator('section[data-week]').last().getAttribute('data-week'));
    test.skip(last >= 18, 'no week after the last one loaded');
    // Loaded in the background, before any scroll.
    await expect.poll(() => fetched.has(last + 1), { timeout: 20_000 }).toBe(true);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const next = page.locator(`section[data-week="${last + 1}"]`);
    await expect(next).toHaveCount(1);
    expect(await next.locator('.skeleton').count()).toBe(0);
  });

  test('a week chip jumps the week’s divider to just below the week strip', async ({ page }) => {
    await shortScreen(page);
    await openHome(page);
    const first = Number(await page.locator('section[data-week]').first().getAttribute('data-week'));
    const chip = page.getByRole('group', { name: 'Weeks' }).getByRole('button', { name: new RegExp(`^Week ${first}\\b`) });
    await chip.evaluate((el) => el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' }));
    await tapAt(page, chip);
    await expect.poll(() => dividerGap(page, first)).toBeGreaterThanOrEqual(0);
    expect(await dividerGap(page, first)).toBeLessThan(40);
  });

  test('opening the Weeks picker scrolls only the list to the current week, never the page', async ({ page }) => {
    // Review Strong 2: scrollIntoView on the current week also scrolled the window.
    await shortScreen(page);
    await openHome(page);
    // Down, then a little up: the week strip (hidden on the way down) shows again.
    await page.evaluate(() => window.scrollBy({ top: 400, behavior: 'instant' }));
    await page.waitForTimeout(150);
    await page.evaluate(() => window.scrollBy({ top: -100, behavior: 'instant' }));
    const strip = page.locator('.week-strip-row');
    await expect(strip).toHaveAttribute('data-hidden', 'false');
    await page.waitForTimeout(400);
    const y = await scrollY(page);
    await tapAt(page, strip.locator('button[aria-haspopup="listbox"]'));
    const list = page.getByRole('listbox', { name: 'Choose a week' });
    await expect(list).toBeVisible();
    await page.waitForTimeout(200);
    expect(await scrollY(page)).toBe(y);
    const inView = await list.evaluate((el) => {
      const cur = el.querySelector('[aria-selected="true"]');
      if (!cur) return false;
      const a = el.getBoundingClientRect();
      const b = cur.getBoundingClientRect();
      return b.top >= a.top && b.bottom <= a.bottom;
    });
    expect(inView).toBe(true);
  });
});

test.describe('Compare scrolls the window and keeps the pager (compare-audit phase 2)', () => {
  const compareTab = (page: Page) => nav(page).getByRole('link', { name: 'Compare' });
  const pager = (page: Page) => page.locator('[data-swipe-pager]');

  type Saved = { activeId: string; comparisons: Array<{ id: string; teamA: string; teamB: string }> };
  /** The active comparison's pair, from the persisted store (150ms debounce → poll). */
  const activePair = (page: Page) =>
    page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('pare:comparisons') ?? 'null') as Saved | null;
      const a = s?.comparisons.find((c) => c.id === s.activeId);
      return a ? `${a.teamA} / ${a.teamB}` : null;
    });

  async function openCompare(page: Page, url = '/compare') {
    await page.goto(url);
    await expect(pager(page)).toBeVisible();
  }

  /** Waits until the page is taller than the screen; skips when it isn't (data didn't load). */
  async function scrollable(page: Page) {
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight), { timeout: 10_000 })
      .toBeGreaterThan(100)
      .catch(() => test.skip(true, 'page too short to scroll'));
  }

  test('the window scrolls; tip + tabs stick in the header; the last card clears the pill; Compare lit; no fit bounce rule', async ({ page }, info) => {
    await shortScreen(page);
    await openCompare(page);
    await scrollable(page);
    const header = page.locator('header').first();
    if (info.project.name.startsWith('iphone')) {
      await expect(header.getByRole('tablist', { name: 'Comparisons' })).toBeVisible();
    }
    expect(await page.evaluate(() => (window.scrollTo(0, 300), window.scrollY))).toBeGreaterThan(100);
    expect((await header.boundingBox())?.y).toBe(0);

    await atBottom(page);
    const m = await page.evaluate(() => {
      const active = [...document.querySelectorAll<HTMLElement>('[data-swipe-pager] [data-page-index]')].find((el) => el.offsetHeight > 0);
      return {
        pageBottom: active?.getBoundingClientRect().bottom ?? Infinity,
        navTop: document.querySelector('nav[aria-label="Primary"]')!.getBoundingClientRect().top,
        // null where the engine has no overscroll-behavior (Playwright's WebKit build on Windows).
        bounce: CSS.supports('overscroll-behavior-y', 'none') ? getComputedStyle(document.documentElement).overscrollBehaviorY : null,
      };
    });
    expect(m.pageBottom).toBeLessThanOrEqual(m.navTop + 1);
    // Native bounce like every page (contract rule 10): the fit-mode `none` rule is gone.
    if (m.bounce !== null) expect(m.bounce).not.toBe('none');
    await expect(compareTab(page)).toHaveAttribute('aria-current', 'page');
  });

  test('a swipe still changes the comparison; the window keeps its one spot (S-A)', async ({ page }, info) => {
    test.skip(!info.project.name.startsWith('iphone'), 'phone pager (iPad pages: e2e/compare-pager.spec.ts)');
    // Playwright's WebKit build (Windows) doesn't move framer-motion's drag with the mouse: same on the
    // phase-1 code, a harness limit. Chromium runs it; real Safari = Kobe's device check.
    test.skip(info.project.name.endsWith('-webkit'), 'mouse drag not driven in Playwright WebKit');
    await shortScreen(page);
    await openCompare(page, '/compare?away=BUF&home=BAL');
    await expect.poll(() => activePair(page)).toBe('Buffalo Bills / Baltimore Ravens');
    await openCompare(page, '/compare?away=KC&home=DET');
    await expect.poll(() => activePair(page)).toBe('Kansas City Chiefs / Detroit Lions');
    await scrollable(page);
    const y = await page.evaluate(() => (window.scrollTo(0, 120), window.scrollY));
    expect(y).toBeGreaterThan(50);
    // The page on screen (the in-flow one) has landed: a cold load springs to the restored comparison.
    await expect
      .poll(() =>
        page.evaluate(() => {
          const active = [...document.querySelectorAll<HTMLElement>('[data-swipe-pager] [data-page-index]')].find((el) => el.offsetHeight > 0);
          return active ? Math.round(active.getBoundingClientRect().left) : null;
        }),
      )
      .toBe(0);

    const box = await pager(page).boundingBox();
    const vh = page.viewportSize()!.height;
    if (!box) throw new Error('pager not on screen');
    await page.mouse.move(box.x + box.width * 0.25, vh / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.8, vh / 2, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => activePair(page)).not.toBe('Kansas City Chiefs / Detroit Lions');
    // No scrollTo on landing: the same spot, or clamped when the new page is shorter.
    expect(await scrollY(page)).toBeLessThanOrEqual(y);
    expect((await page.locator('header').first().boundingBox())?.y).toBe(0);
  });

  test('a deep link opens its matchup once; the tab then returns to the comparison you were on', async ({ page }, info) => {
    await openCompare(page, '/compare?away=BUF&home=BAL');
    await expect(page).toHaveURL(/\/compare$/);
    await expect.poll(() => activePair(page)).toBe('Buffalo Bills / Baltimore Ravens');
    await openCompare(page, '/compare?away=KC&home=DET');
    await expect.poll(() => activePair(page)).toBe('Kansas City Chiefs / Detroit Lions');

    // Phone: switch to the first matchup on the tab row (the iPad 2×2 has no active tab to tap).
    const phone = info.project.name.startsWith('iphone');
    if (phone) {
      await page.getByRole('tablist', { name: 'Comparisons' }).getByRole('tab', { name: /^BUF · BAL/ }).click();
      await expect.poll(() => activePair(page)).toBe('Buffalo Bills / Baltimore Ravens');
    }
    await nav(page).getByRole('link', { name: 'Leaders' }).click();
    await expect(page).toHaveURL(/\/leaderboards$/);
    await expect(compareTab(page)).toHaveAttribute('href', '/compare');
    await compareTab(page).click();
    await expect(page).toHaveURL(/\/compare$/);
    await expect(pager(page)).toBeVisible();
    await page.waitForTimeout(300); // past the store's persist debounce
    expect(await activePair(page)).toBe(phone ? 'Buffalo Bills / Baltimore Ravens' : 'Kansas City Chiefs / Detroit Lions');
  });

  test('no back chevron: Compare is a tab, the nav is the way out', async ({ page }) => {
    await openCompare(page);
    await expect(page.locator('header').first().getByRole('link')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Back to schedule' })).toHaveCount(0);
  });

  test('another tab and back → the window at its spot', async ({ page }) => {
    await shortScreen(page);
    await openCompare(page);
    await scrollable(page);
    const spot = await page.evaluate(() => {
      window.scrollTo(0, Math.round((document.documentElement.scrollHeight - window.innerHeight) * 0.6));
      return window.scrollY;
    });
    await page.waitForTimeout(300); // the spot is saved once scrolling settles
    await nav(page).getByRole('link', { name: 'Leaders' }).click();
    await expect(page).toHaveURL(/\/leaderboards$/);
    await compareTab(page).click();
    await expect(page).toHaveURL(/\/compare$/);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(spot - 5);
    expect(await scrollY(page)).toBeLessThan(spot + 5);
  });

  test('tapping Compare while on Compare scrolls the window to the top', async ({ page }) => {
    await shortScreen(page);
    await openCompare(page);
    await scrollable(page);
    expect(await atBottom(page)).toBeGreaterThan(50);
    await compareTab(page).click();
    await expect.poll(() => scrollY(page)).toBe(0);
    await expect(page).toHaveURL(/\/compare$/);
  });

  test('scrolling the page pauses the ambient effects (phone pager and iPad 2×2)', async ({ page }) => {
    await shortScreen(page);
    await openCompare(page);
    await scrollable(page);
    // Read the gate inside the same scroll event, right after Compare's own window listener ran.
    const fx = await page.evaluate(
      () =>
        new Promise<string | undefined>((resolve) => {
          window.addEventListener('scroll', () => resolve(document.documentElement.dataset.fx), { capture: true, once: true });
          window.scrollTo(0, 200);
          setTimeout(() => resolve('no scroll'), 1000);
        }),
    );
    expect(fx).toBe('paused');
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.fx ?? null)).toBeNull();
  });
});

test.describe('Tab returns land on the spot before paint (nav-simplify P)', () => {
  // Same method as docs/plans/2026-12-16-nav-simplify/flash-probe.cjs: sample window.scrollY every
  // frame from the tap on; every frame on the new screen must be on the spot (±40px). Before phase P
  // Next jumped to the top first and usePlace restored after paint: 1–2 frames at the top.
  const tab = (page: Page, name: string) => nav(page).getByRole('link', { name, exact: true });

  test.beforeEach(async ({ page }) => {
    // A returning visitor: no first-launch picker over Home.
    await page.addInitScript(() => {
      window.localStorage.setItem('pare:favorites', JSON.stringify({ version: 1, teams: [], pin: true, glow: true, onboarded: true }));
    });
  });

  /** Scrolls to `y` (or as far as the page goes); skips when the page is too short to tell. */
  async function scrollTo(page: Page, y: number) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
    await page.waitForTimeout(300);
    const at = await scrollY(page);
    test.skip(at < 150, 'page too short to scroll');
    return at;
  }

  /** Runs `act` (the return) and checks every sampled frame on the screen it lands on. */
  async function expectEveryFrameOnSpot(page: Page, target: number, url: RegExp, act: () => Promise<void>) {
    await page.evaluate(() => {
      const w = window as unknown as { __spot: { y: number; path: string }[]; __spotOn: boolean };
      w.__spot = [];
      w.__spotOn = true;
      const tick = () => {
        w.__spot.push({ y: Math.round(window.scrollY), path: location.pathname });
        if (w.__spotOn) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await act();
    await expect(page).toHaveURL(url);
    await page.waitForTimeout(800);
    const frames = await page.evaluate(() => {
      const w = window as unknown as { __spot: { y: number; path: string }[]; __spotOn: boolean };
      w.__spotOn = false;
      return w.__spot;
    });
    const path = frames[frames.length - 1]?.path;
    const landed = frames.filter((f) => f.path === path);
    expect(landed.length).toBeGreaterThan(5);
    expect(landed.filter((f) => Math.abs(f.y - target) > 40).map((f) => f.y), `target ${target}`).toEqual([]);
  }

  test('Leaders (via Home)', async ({ page }) => {
    await page.goto('/leaderboards');
    await expect(page.getByRole('navigation', { name: 'Jump to section' })).toBeVisible();
    const y = await scrollTo(page, 2500);
    await tab(page, 'Home').click();
    await expect(page).toHaveURL(/\/$/);
    await page.waitForTimeout(500);
    await expectEveryFrameOnSpot(page, y, /\/leaderboards$/, () => tab(page, 'Leaders').click());
  });

  test('Leans (via Leaders)', async ({ page }) => {
    await page.goto('/leans');
    await expect(page.locator('.leans-frame-card, [data-tier], [data-board-note], :text("No games this week")').first()).toBeVisible();
    await expect(page.locator('[data-carousel-skeleton]')).toHaveCount(0);
    const y = await scrollTo(page, 1200);
    await tab(page, 'Leaders').click();
    await expect(page).toHaveURL(/\/leaderboards$/);
    await page.waitForTimeout(500);
    await expectEveryFrameOnSpot(page, y, /\/leans$/, () => tab(page, 'Leans').click());
  });

  test('Home (via Leaders)', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('section[data-week] button[aria-expanded]').first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--header-h'))).not.toBe('');
    await page.waitForTimeout(500); // the first visit's snap to this week
    const y = await scrollTo(page, 1500);
    await tab(page, 'Leaders').click();
    await expect(page).toHaveURL(/\/leaderboards$/);
    await page.waitForTimeout(500);
    await expectEveryFrameOnSpot(page, y, /\/$/, () => tab(page, 'Home').click());
  });

  test('Fantasy (via Home, no username)', async ({ page }) => {
    await shortScreen(page);
    await page.goto('/myteam');
    await expect(page.locator('[data-state="onboarding-entry"]')).toBeVisible();
    const y = await scrollTo(page, 300);
    await tab(page, 'Home').click();
    await expect(page).toHaveURL(/\/$/);
    await page.waitForTimeout(500);
    await expectEveryFrameOnSpot(page, y, /\/myteam$/, () => tab(page, 'Fantasy').click());
  });

  test('Leans list → game → browser Back: on the spot, data kept', async ({ page }) => {
    await page.goto('/leans');
    const cards = page.locator('.leans-frame-card');
    await expect(page.locator('.leans-frame-card, [data-tier], [data-board-note], :text("No games this week")').first()).toBeVisible();
    await expect(page.locator('[data-carousel-skeleton]')).toHaveCount(0);
    test.skip((await cards.count()) < 3, 'too few games this week');
    const y = await scrollTo(page, 900);
    await page.locator('a[href^="/leans/"]').first().evaluate((el: HTMLElement) => el.click());
    await expect(page).toHaveURL(/\/leans\/./);
    await page.waitForTimeout(1000);
    await expectEveryFrameOnSpot(page, y, /\/leans$/, async () => { await page.goBack(); });
    await expect(page.locator('[data-carousel-skeleton]')).toHaveCount(0);
    await expect(cards.first()).toBeVisible();
  });
});

/**
 * Nav-simplify A: one always-mounted outline per control, moved by a CSS transition. These guard the
 * cases the old unmount handoff never had to: the first paint, a resize, and reduced motion.
 */
test.describe('ActivePill (one pill per control)', () => {
  const STANDINGS = '[aria-label="Standings view"]';
  /** Largest gap (px) between a control's outline and its active item, on any edge. */
  const outlineGap = (page: Page, control: string, activeItem: string) =>
    page.evaluate(
      ([c, a]) => {
        const pill = document.querySelector(`${c} > span.pointer-events-none.absolute`);
        const item = document.querySelector(`${c} > ${a}`);
        if (!pill || !item) return Infinity; // not hydrated yet
        const p = pill.getBoundingClientRect();
        const i = item.getBoundingClientRect();
        return Math.max(Math.abs(p.left - i.left), Math.abs(p.top - i.top), Math.abs(p.width - i.width), Math.abs(p.height - i.height));
      },
      [control, activeItem],
    );

  test('first paint: the outline shows on the active item, never slides in from the corner', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __firstPaint: number[] };
      w.__firstPaint = [];
      const controls: [string, string][] = [
        ['nav[aria-label="Primary"]', '[aria-current="page"]'],
        ['[aria-label="Standings view"]', '[aria-pressed="true"]'],
      ];
      const tick = () => {
        for (const [c, a] of controls) {
          const pill = document.querySelector<HTMLElement>(`${c} > span.pointer-events-none.absolute`);
          const item = document.querySelector(`${c} > ${a}`);
          if (!pill || !item || getComputedStyle(pill).visibility !== 'visible') continue;
          const p = pill.getBoundingClientRect();
          const i = item.getBoundingClientRect();
          // Left + top only: a late web font can change a width for one sampled (not painted) frame.
          w.__firstPaint.push(Math.max(Math.abs(p.left - i.left), Math.abs(p.top - i.top)));
        }
        if (performance.now() < 4000) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await openStandings(page);
    await page.waitForTimeout(1500);
    const gaps = await page.evaluate(() => (window as unknown as { __firstPaint: number[] }).__firstPaint);
    expect(gaps.length).toBeGreaterThan(10);
    expect(Math.max(...gaps)).toBeLessThan(1);
  });

  test('the control growing (font load, rotation) re-places the outline on its item', async ({ page }) => {
    await openStandings(page);
    await expect.poll(() => outlineGap(page, STANDINGS, '[aria-pressed="true"]')).toBeLessThan(1);
    // Widen the active item → the capsule grows → the outline follows without a tap.
    await page.locator(`${STANDINGS} > [aria-pressed="true"]`).evaluate((el: HTMLElement) => {
      el.style.paddingInline = '24px';
    });
    await expect.poll(() => outlineGap(page, STANDINGS, '[aria-pressed="true"]')).toBeLessThan(1);
  });

  test('reduced motion: a switch puts the outline on the new item at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openStandings(page);
    await expect.poll(() => outlineGap(page, STANDINGS, '[aria-pressed="true"]')).toBeLessThan(1);
    const gap = await page.evaluate(async (c) => {
      const conf = [...document.querySelectorAll<HTMLElement>(`${c} > button`)].find((b) => b.textContent?.includes('Conf'))!;
      conf.click();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const p = document.querySelector(`${c} > span.pointer-events-none.absolute`)!.getBoundingClientRect();
      const i = conf.getBoundingClientRect();
      return Math.max(Math.abs(p.left - i.left), Math.abs(p.width - i.width));
    }, STANDINGS);
    expect(gap).toBeLessThan(1);
  });
});
