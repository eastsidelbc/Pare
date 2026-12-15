/**
 * Navigation contract (docs/design-system.md §10, plan docs/plans/2026-12-15-native-scroll.md).
 * Grows one page per phase. Runs on Chromium (iphone-393, ipad-834) and, locally, on WebKit
 * (iOS Safari's engine) via the *-webkit projects in playwright.config.ts.
 *
 * Phase 1: Standings scrolls the document (not a box inside it), keeps its header on screen,
 * ends clear of the bottom nav, and has a working Back.
 */
import { expect, test, type Page } from '@playwright/test';

/** A short screen, so every view is taller than the viewport on phone and iPad. */
async function shortScreen(page: Page) {
  const vp = page.viewportSize();
  if (vp) await page.setViewportSize({ width: vp.width, height: 560 });
}

async function openStandings(page: Page) {
  await page.goto('/standings');
  await expect(page.getByRole('group', { name: 'Standings view' })).toBeVisible();
}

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

// TEMPORARY (Safari bottom-strip test): `?nonav=1` hides the bottom nav. Delete with the switch.
test('?nonav=1 hides the bottom nav (temporary Safari test)', async ({ page }) => {
  await page.goto('/standings?nonav=1');
  await expect(page.getByRole('group', { name: 'Standings view' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();
});

// TEMPORARY (Safari bottom-strip test): `?navfloat=1` pins the pill itself and shows a readout.
test('?navfloat=1 pins the pill off the bottom edge and shows the readout (temporary Safari test)', async ({ page }) => {
  await page.goto('/standings?navfloat=1');
  const nav = page.getByRole('navigation', { name: 'Primary' });
  await expect(nav).toBeVisible();
  await expect(page.getByRole('region', { name: 'Nav float readings' })).toContainText('safe-area bottom');
  const pos = await nav.evaluate((el) => getComputedStyle(el).position);
  expect(pos).toBe('fixed');
  const holderPos = await page.locator('.bottom-nav').evaluate((el) => getComputedStyle(el).position);
  expect(holderPos).toBe('static');
  // Still clickable: Home tab works.
  await nav.getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/(\?.*)?$/);
});
