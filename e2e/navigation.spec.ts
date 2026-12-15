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

test.describe('Standings on document scroll', () => {
  test('the window scrolls, not an inner box; the header stays on screen', async ({ page }) => {
    await shortScreen(page);
    await openStandings(page);

    const overflowY = await page.locator('main').evaluate((el) => getComputedStyle(el).overflowY);
    expect(overflowY).toBe('visible');
    const tall = await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight);
    expect(tall).toBe(true);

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

  test('switching the view goes back to the top', async ({ page }) => {
    await shortScreen(page);
    await openStandings(page);
    await page.evaluate(() => window.scrollTo(0, 300));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await page.getByRole('group', { name: 'Standings view' }).getByRole('button', { name: 'Conf' }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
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
      await page.setViewportSize({ width: page.viewportSize()?.width ?? 393, height: 400 });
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
});
