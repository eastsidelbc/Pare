/**
 * Compare at its tab cap (8, `APP_CONSTANTS.MAX_COMPARISONS`) — nav-simplify phase N
 * (docs/plans/2026-12-16-nav-simplify.md). The Compare deep link and Home's "Open full" used to
 * fail silently at 8; now both show the "Compare is full" toast (the one My Team uses) and add
 * no 9th tab. Home stays on Home.
 *
 * 8 blank tabs are seeded in `pare:comparisons` (lib/comparisons/persist.ts format) before the
 * app loads. Blank tabs never match a real pair, so neither path can dedupe to an existing tab.
 */
import { expect, test, type Page } from '@playwright/test';

const FULL = 'Compare is full (8 tabs) — close one first';
const IDS = Array.from({ length: 8 }, (_, i) => `cmp_e2e_${i}`);

type Saved = { activeId: string; comparisons: Array<{ id: string; teamA: string; teamB: string }> };

/** Seed once per test (the init script runs on every load; a sessionStorage flag stops re-seeding). */
async function seedFull(page: Page) {
  const state = {
    version: 1,
    activeId: IDS[0],
    comparisons: IDS.map((id) => ({ id, teamA: '', teamB: '', settings: { offenseMetrics: [], defenseMetrics: [] } })),
  };
  await page.addInitScript((json) => {
    if (sessionStorage.getItem('e2e:seeded')) return;
    localStorage.setItem('pare:comparisons', json);
    sessionStorage.setItem('e2e:seeded', '1');
  }, JSON.stringify(state));
}

const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('pare:comparisons') ?? 'null') as Saved | null);
const toast = (page: Page) => page.getByRole('status').filter({ hasText: FULL });

async function expectStillEight(page: Page) {
  const s = await saved(page);
  expect(s?.comparisons.map((c) => c.id)).toEqual(IDS);
  expect(IDS).toContain(s?.activeId);
}

test('8 tabs open → Compare deep link shows the toast, adds no 9th tab, URL consumed', async ({ page }) => {
  await seedFull(page);
  await page.goto('/compare?away=KC&home=BAL');
  await expect(toast(page)).toBeVisible();
  await page.waitForURL((u) => u.pathname === '/compare' && u.search === '');
  await expectStillEight(page);
  // 2.2 s, then it goes.
  await expect(toast(page)).toHaveCount(0);
  await expectStillEight(page);
});

test('8 tabs open → Home "Open full" shows the toast and stays on Home', async ({ page }) => {
  await seedFull(page);
  await page.goto('/');
  const picker = page.getByRole('dialog', { name: 'Pick your teams' });
  await expect(picker).toBeVisible();
  await picker.getByRole('button', { name: 'Skip for now' }).click();
  await expect(picker).toHaveCount(0);

  const cards = page.locator('button[aria-expanded]').filter({ has: page.locator('.grid') });
  await expect(cards.first()).toBeVisible();
  await cards.first().click();
  const openFull = page.getByRole('button', { name: /Open full/ });
  await expect(openFull).toHaveCount(1);
  await openFull.click();

  await expect(toast(page)).toBeVisible();
  // Toast gone after 2.2 s — long past when a push to /compare would have landed.
  await expect(toast(page)).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/');
  await expectStillEight(page);
});

test('8 tabs open → team quick menu "Compare … vs…" shows the toast and stays put', async ({ page }) => {
  await seedFull(page);
  await page.goto('/standings');
  const picker = page.getByRole('dialog', { name: 'Pick your teams' });
  if (await picker.isVisible()) await picker.getByRole('button', { name: 'Skip for now' }).click();

  await page.getByRole('group', { name: 'Standings view' }).getByRole('button', { name: 'Splits' }).click();
  const row = page.getByRole('button', { name: /Open team menu$/ }).first();
  await expect(row).toBeVisible();
  await row.click();
  await page.getByRole('button', { name: /^Compare [A-Z]+ vs/ }).click();

  await expect(toast(page)).toBeVisible();
  await expect(toast(page)).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/standings');
  await expectStillEight(page);
});
