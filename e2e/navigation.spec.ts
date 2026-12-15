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
