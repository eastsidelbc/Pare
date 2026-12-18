/**
 * Compare pager — compare-audit phase 1 (docs/plans/2026-12-17-compare-audit.md).
 * Phone and iPad share one `SwipePager` (components/compare/SwipePager.tsx):
 * - phone: swipe left/right moves between comparisons, and the swipe sets the active one;
 * - iPad: swipe moves between pages of four, and lands active on that page's first comparison;
 * - iPad: the page follows the active comparison, so a deep link that adds a 5th opens page 2 (O2).
 *
 * Comparisons are seeded in `pare:comparisons` (lib/comparisons/persist.ts format) before the app
 * loads. Team names are real, so the validation pass leaves them alone once the stats arrive.
 */
import { expect, test, type Page } from '@playwright/test';

type Saved = { activeId: string; comparisons: Array<{ id: string; teamA: string; teamB: string }> };

const PAIRS: Array<[string, string]> = [
  ['Buffalo Bills', 'Baltimore Ravens'],
  ['Minnesota Vikings', 'Detroit Lions'],
  ['Green Bay Packers', 'Chicago Bears'],
  ['Dallas Cowboys', 'Philadelphia Eagles'],
  ['Miami Dolphins', 'New York Jets'],
];
const id = (i: number) => `cmp_pager_${i}`;

/** Seed `n` comparisons once per test (a sessionStorage flag stops re-seeding on later loads). */
async function seed(page: Page, n: number, active = 0) {
  const state = {
    version: 1,
    activeId: id(active),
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

/** The active comparison's id, from the persisted store (150ms debounce → poll). */
const activeId = (page: Page) =>
  page.evaluate(() => (JSON.parse(localStorage.getItem('pare:comparisons') ?? 'null') as Saved | null)?.activeId ?? null);

/** Left edge of a pager page on screen (0 = it's the page you see). */
const pageLeft = (page: Page, i: number) =>
  page.locator(`[data-swipe-pager] [data-page-index="${i}"]`).evaluate((el) => Math.round(el.getBoundingClientRect().left));

/**
 * A quick horizontal drag across the pager (pointer events, like a finger). It starts on a spot
 * with no control under it: framer-motion's track carries the control along with the mouse, so a
 * mouse drag that starts on a rank badge ends with a click on it and opens its menu (a finger's pan
 * never clicks; this is a mouse-only harness artifact).
 */
async function swipe(page: Page, dir: 'left' | 'right') {
  const box = await page.locator('[data-swipe-pager]').boundingBox();
  if (!box) throw new Error('pager not on screen');
  const from = dir === 'left' ? box.x + box.width * 0.75 : box.x + box.width * 0.25;
  const to = dir === 'left' ? box.x + box.width * 0.2 : box.x + box.width * 0.8;
  const y = await page.evaluate(
    ([x, top, bottom]) => {
      for (let y = top; y < bottom; y += 4) {
        const el = document.elementFromPoint(x, y);
        if (el?.closest('[data-swipe-pager]') && !el.closest('button, a, [role="button"], [role="listbox"]')) return y;
      }
      return top;
    },
    [from, box.y + 120, Math.min(box.y + box.height, page.viewportSize()!.height - 120)],
  );
  await page.mouse.move(from, y);
  await page.mouse.down();
  await page.mouse.move(to, y, { steps: 8 });
  await page.mouse.up();
}

const isPhone = (name: string) => name.startsWith('iphone');

test.describe('Compare pager (phone)', () => {
  test.beforeEach(({}, info) => test.skip(!isPhone(info.project.name), 'phone layout only'));

  test('swipe left → next comparison, swipe right → back; the page lands on screen', async ({ page }) => {
    await seed(page, 3);
    await page.goto('/compare');
    await expect(page.locator('[data-swipe-pager]')).toBeVisible();
    await expect.poll(() => pageLeft(page, 0)).toBe(0);

    await swipe(page, 'left');
    await expect.poll(() => activeId(page)).toBe(id(1));
    await expect.poll(() => pageLeft(page, 1)).toBe(0);
    await expect(page.getByRole('group', { name: 'Comparisons' }).locator('button[aria-current="true"]')).toContainText('MIN');
    // The landed page's new neighbor mounts in a transition after the slide; let it commit before the next drag
    // (under a loaded full run a drag that starts mid-commit was sometimes dropped).
    await expect.poll(() => page.locator('[data-swipe-pager] [data-page-index="2"]').evaluate((el) => el.childElementCount)).toBeGreaterThan(0);

    await swipe(page, 'right');
    await expect.poll(() => activeId(page)).toBe(id(0));
    await expect.poll(() => pageLeft(page, 0)).toBe(0);
  });

  test('a tab tap two pages away jumps straight there', async ({ page }) => {
    await seed(page, 3);
    await page.goto('/compare');
    await expect(page.locator('[data-swipe-pager]')).toBeVisible();
    await page.getByRole('group', { name: 'Comparisons' }).getByRole('button', { name: /^GB · CHI/ }).click();
    await expect.poll(() => activeId(page)).toBe(id(2));
    await expect.poll(() => pageLeft(page, 2)).toBe(0);
  });
});

test.describe('Compare pager (iPad 2×2)', () => {
  test.beforeEach(({}, info) => test.skip(isPhone(info.project.name), 'iPad layout only'));

  test('swipe left → page 2 and its first comparison is active; swipe right → page 1', async ({ page }) => {
    await seed(page, 5);
    await page.goto('/compare');
    await expect(page.locator('[data-swipe-pager]')).toBeVisible();
    await expect.poll(() => pageLeft(page, 0)).toBe(0);
    await expect(page.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');

    await swipe(page, 'left');
    await expect.poll(() => pageLeft(page, 1)).toBe(0);
    await expect.poll(() => activeId(page)).toBe(id(4));
    await expect(page.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');

    await swipe(page, 'right');
    await expect.poll(() => pageLeft(page, 0)).toBe(0);
    await expect.poll(() => activeId(page)).toBe(id(0));
  });

  test('a deep link that adds a 5th comparison opens page 2, where it is', async ({ page }) => {
    await seed(page, 4);
    await page.goto('/compare?away=KC&home=LV');
    await expect(page).toHaveURL(/\/compare$/);
    await expect.poll(() => activeId(page)).not.toBe(id(0));
    await expect.poll(() => pageLeft(page, 1)).toBe(0);
    await expect(page.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
  });
});
