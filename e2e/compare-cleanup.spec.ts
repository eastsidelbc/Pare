/**
 * Compare cleanup — compare-audit phase 3 (docs/plans/2026-12-17-compare-audit.md, O6–O8, O10).
 * - O6: every tab-row control (tab, ×, "+") and the iPad page dots / remove tab answer taps in a
 *   44 pt box; tabs are real buttons, so the keyboard works.
 * - O7: the tip is 11 px.
 * - O8: the metric sheet still opens, closes and opens again (it's mounted on the first open).
 * - O10: a stats failure shows the shared error card; "Try again" refetches without a reload.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';

const id = (i: number) => `cmp_cleanup_${i}`;
const PAIRS: Array<[string, string]> = [
  ['Buffalo Bills', 'Baltimore Ravens'],
  ['Minnesota Vikings', 'Detroit Lions'],
  ['Green Bay Packers', 'Chicago Bears'],
  ['Dallas Cowboys', 'Philadelphia Eagles'],
  ['Miami Dolphins', 'New York Jets'],
];

async function seed(page: Page, n: number) {
  const state = {
    version: 1,
    activeId: id(0),
    comparisons: PAIRS.slice(0, n).map(([teamA, teamB], i) => ({
      id: id(i),
      teamA,
      teamB,
      settings: { offenseMetrics: [], defenseMetrics: [] },
    })),
  };
  await page.addInitScript((json) => {
    if (sessionStorage.getItem('e2e:seeded')) return;
    localStorage.setItem('pare:comparisons', json);
    sessionStorage.setItem('e2e:seeded', '1');
  }, JSON.stringify(state));
}

const activeId = (page: Page) =>
  page.evaluate(() => (JSON.parse(localStorage.getItem('pare:comparisons') ?? 'null') as { activeId: string } | null)?.activeId ?? null);

/** True when a tap 21 px above / below / left / right of the control's center still lands on it. */
async function hits44(el: Locator): Promise<boolean> {
  return el.evaluate((node) => {
    const r = node.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    return [
      [cx, cy - 21],
      [cx, cy + 21],
      [cx - 21, cy],
      [cx + 21, cy],
    ].every(([x, y]) => {
      const hit = document.elementFromPoint(x, y);
      return hit !== null && (hit === node || node.contains(hit));
    });
  });
}

const isPhone = (name: string) => name.startsWith('iphone');

test.describe('Compare cleanup (phone)', () => {
  test.beforeEach(({}, info) => test.skip(!isPhone(info.project.name), 'phone layout only'));

  test('tab row: 44 pt targets, tabs are buttons that work from the keyboard', async ({ page }) => {
    await seed(page, 2);
    await page.goto('/compare');
    const tabs = page.getByRole('tablist', { name: 'Comparisons' });
    await expect(tabs).toBeVisible();

    const second = tabs.getByRole('tab', { name: /^MIN · DET/ });
    expect(await second.evaluate((el) => el.tagName)).toBe('BUTTON');
    await second.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => activeId(page)).toBe(id(1));
    await expect(second).toHaveAttribute('aria-selected', 'true');

    expect(await hits44(tabs.getByRole('tab', { name: /^BUF · BAL/ }))).toBe(true);
    expect(await hits44(page.getByRole('button', { name: 'Close BUF · BAL comparison' }))).toBe(true);
    expect(await hits44(page.getByRole('button', { name: 'Add comparison' }))).toBe(true);
  });

  test('tip text is 11 px', async ({ page }) => {
    await seed(page, 1);
    await page.goto('/compare');
    const tip = page.getByText('Tap team names to change teams', { exact: false }).first();
    await expect(tip).toBeAttached();
    expect(await tip.evaluate((el) => getComputedStyle(el).fontSize)).toBe('11px');
  });

  test('metric sheet opens, closes and opens again', async ({ page }) => {
    await seed(page, 1);
    await page.goto('/compare');
    const open = page.getByRole('button', { name: 'Choose offense stats' }).first();
    const sheet = page.getByRole('dialog', { name: 'Offense stats' });
    await expect(open).toBeVisible();
    await expect(sheet).toHaveCount(0);
    for (let i = 0; i < 2; i++) {
      await open.click();
      await expect(sheet).toBeVisible();
      await sheet.getByRole('button', { name: 'Done' }).click();
      await expect(sheet).toHaveCount(0);
    }
  });
});

test.describe('Compare cleanup (iPad 2×2)', () => {
  test.beforeEach(({}, info) => test.skip(isPhone(info.project.name), 'iPad layout only'));

  test('page dots are 44 × 44; the remove tab is 44 tall', async ({ page }) => {
    await seed(page, 5);
    await page.goto('/compare');
    for (const name of ['Page 1', 'Page 2']) {
      const box = await page.getByRole('button', { name }).boundingBox();
      expect(box?.width).toBe(44);
      expect(box?.height).toBe(44);
    }
    const remove = await page.getByRole('button', { name: 'Remove comparison' }).first().boundingBox();
    expect(remove?.height).toBe(44);
  });
});

test('stats fail → shared error card; Try again refetches without a reload', async ({ page }) => {
  await seed(page, 1);
  await page.route('**/api/nfl-2025/offense', (route) => route.fulfill({ status: 500, body: 'down' }));
  await page.goto('/compare');
  // Filter: Next's route announcer is an alert too.
  const card = page.getByRole('alert').filter({ hasText: 'Something went wrong' });
  await expect(card).toContainText('Something went wrong');
  await expect(card).toContainText("Couldn't load team stats");

  await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
  await page.unroute('**/api/nfl-2025/offense');
  await card.getByRole('button', { name: 'Try again' }).click();
  await expect(card).toHaveCount(0);
  await expect(page.locator('[data-swipe-pager]')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);
});
