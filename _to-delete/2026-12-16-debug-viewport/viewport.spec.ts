/**
 * TEMPORARY — /debug/viewport screen-fit test (bottom-bar audit 05). Delete with the page.
 * Checks the page renders its 8 bars + readings, that the pinned bar (F) reaches the bottom
 * edge, and that About links to it.
 */
import { expect, test } from '@playwright/test';

test('screen-fit test: 8 bars, readings, F reaches the bottom edge', async ({ page }) => {
  await page.goto('/debug/viewport');
  const root = page.getByTestId('viewport-test');
  await expect(root.locator('[data-bar]')).toHaveCount(8);
  await expect(page.getByRole('region', { name: 'Screen readings' })).toContainText('innerWidth × innerHeight');
  const bottom = await root.locator('[data-bar="F"]').evaluate((el) => Math.round(el.getBoundingClientRect().bottom));
  const vh = await page.evaluate(() => window.innerHeight);
  expect(bottom).toBe(vh);
});

test('screen-fit test: fix toggles set <html> height and Off puts it back', async ({ page }) => {
  await page.goto('/debug/viewport');
  const group = page.getByRole('group', { name: 'Candidate fix' });
  const htmlHeight = () => page.evaluate(() => document.documentElement.style.height);
  await group.getByRole('button', { name: '1 · 100lvh' }).click();
  await expect.poll(htmlHeight).toBe('100lvh');
  await group.getByRole('button', { name: '2 · 100%+top' }).click();
  await expect.poll(htmlHeight).toContain('safe-area-inset-top');
  await group.getByRole('button', { name: 'Off' }).click();
  await expect.poll(htmlHeight).toBe('');
  await expect(group.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
});

test('About links to the screen-fit test', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('link', { name: 'Screen-fit test (temporary)' })).toHaveAttribute('href', '/debug/viewport');
});
