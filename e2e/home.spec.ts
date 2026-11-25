/**
 * Home — axe (0 serious / critical) on the first-launch picker and on the week list, plus the
 * matchup card's screen-reader name (WCAG 2.5.3; unit side: `lib/__tests__/matchupCardA11y.test.ts`,
 * `teamGridA11y.test.ts`). A fresh browser has no `pare:favorites`, so Home opens the
 * "Who do you root for?" screen first; "Skip for now" closes it, as a new visitor would.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function axeClean(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
}

const firstLaunch = (page: Page) => page.getByRole('dialog', { name: 'Pick your teams' });
/** Home's matchup cards: the accordion buttons that hold the card grid. */
const cards = (page: Page) => page.locator('button[aria-expanded]').filter({ has: page.locator('.grid') });

async function skipFirstLaunch(page: Page) {
  await page.goto('/');
  await expect(firstLaunch(page)).toBeVisible();
  await firstLaunch(page).getByRole('button', { name: 'Skip for now' }).click();
  await expect(firstLaunch(page)).toHaveCount(0);
}

test.describe('Home — accessibility', () => {
  test('first-launch picker: axe clean; team tiles named by what they show + the full name', async ({ page }) => {
    await page.goto('/');
    // Wait out the 0.25s fade-in: mid-fade, axe measures blended colours (a false contrast fail).
    await expect(firstLaunch(page)).toHaveCSS('opacity', '1');
    await axeClean(page);
    const dal = firstLaunch(page).getByRole('button', { name: /Dallas Cowboys/ });
    await expect(dal).not.toHaveAttribute('aria-label', /.*/);
    await expect(dal).toHaveAttribute('aria-pressed', 'false');
  });

  test('week list: axe clean', async ({ page }) => {
    await skipFirstLaunch(page);
    await expect(cards(page).first()).toBeVisible();
    await axeClean(page);
  });

  test('a matchup card names itself by what it shows, and still opens in place', async ({ page }) => {
    await skipFirstLaunch(page);
    const card = cards(page).first();
    await expect(card).toBeVisible();
    await expect(card).not.toHaveAttribute('aria-label', /.*/);
    await expect(card).toHaveAttribute('aria-expanded', 'false');
    await card.click();
    // Weeks load in around the current one, so the list can shift under the tap: assert that
    // a card opened (the accordion still works), not which one.
    const open = page.locator('button[aria-expanded="true"]').filter({ has: page.locator('.grid') });
    await expect(open).toHaveCount(1);
    await expect(open).not.toHaveAttribute('aria-label', /.*/);
  });
});
