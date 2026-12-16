/**
 * Home — axe (0 serious / critical) on the first-launch picker and on the week list, plus the
 * matchup card's screen-reader name (WCAG 2.5.3; unit side: `lib/__tests__/matchupCardA11y.test.ts`,
 * `teamGridA11y.test.ts`). A fresh browser has no `pare:favorites`, so Home opens the
 * "Who do you root for?" screen first; "Skip for now" closes it, as a new visitor would.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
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

  test('matchup notes "+N" pill: own button, 44pt hit area, opens the notes only (not the peek); axe clean open', async ({ page }) => {
    await skipFirstLaunch(page);
    await expect(cards(page).first()).toBeVisible();
    // Notes depend on live data (upcoming games with 2+ facts) — skip in a week that has none.
    const pills = page.getByRole('button', { name: /^Show \d+ more notes$/ });
    const found = await pills.first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
    test.skip(!found, 'no upcoming game with 2+ matchup notes in the loaded weeks');

    const controls = await pills.first().getAttribute('aria-controls');
    const pill = page.locator(`button[aria-controls="${controls}"]`);
    await pill.scrollIntoViewIfNeeded();
    // Invisible hit area ≥ 44 × 44 around the 22px pill (Apple HIG): a point 20px below the
    // pill's centre still lands on it.
    const hit = await pill.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const on = (dx: number, dy: number) => document.elementFromPoint(x + dx, y + dy)?.closest('button') === el;
      return { h: r.height, up: on(0, -20), down: on(0, 20), left: on(-20, 0), right: on(20, 0) };
    });
    expect(hit).toEqual({ h: 22, up: true, down: true, left: true, right: true });

    await pill.click();
    await expect(pill).toHaveAttribute('aria-expanded', 'true');
    await expect(pill).toHaveAccessibleName(/^Hide \d+ more notes$/);
    // The compare peek stays closed: no card row is expanded.
    await expect(page.locator('button[aria-expanded="true"]').filter({ has: page.locator('.grid') })).toHaveCount(0);
    await axeClean(page);
    await pill.click();
    await expect(pill).toHaveAttribute('aria-expanded', 'false');
  });
});

// Header: Standings is a labeled pill in the pinned title row; the week strip (row 2) holds all 18
// weeks and collapses on scroll down / returns on scroll up.
test.describe('Home — header + week strip', () => {
  const strip = (page: Page) => page.getByRole('group', { name: 'Weeks' });

  test('Standings pill + 18 week chips + Weeks picker', async ({ page }) => {
    await skipFirstLaunch(page);
    await expect(page.getByRole('link', { name: 'Standings' })).toBeVisible();
    await expect(strip(page).getByRole('button')).toHaveCount(18);
    await expect(strip(page).getByRole('button', { pressed: true })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Weeks' })).toBeVisible();
  });

  test('strip hides on scroll down, returns on scroll up; Standings stays', async ({ page }) => {
    await skipFirstLaunch(page);
    await expect(cards(page).first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    const row = page.locator('.week-strip-row');
    await expect(row).toHaveAttribute('data-hidden', 'false');
    // Home scrolls the window (navigation contract, design-system §10).
    await page.evaluate(() => window.scrollBy({ top: 400, behavior: 'instant' }));
    await expect(row).toHaveAttribute('data-hidden', 'true');
    await expect(page.getByRole('link', { name: 'Standings' })).toBeVisible();
    await page.evaluate(() => window.scrollBy({ top: -60, behavior: 'instant' }));
    await expect(row).toHaveAttribute('data-hidden', 'false');
  });
});

// Finished game: box score + "Game details", and the error row when the summary fails
// (2026-11-26 live audit, Phase 2). /api/live/summary is mocked with a real final
// (e2e/fixtures/live-summary-final.json), so no ESPN call and no dependence on the live feed.
// Week N-1 is seeded server-side above the current week, so a Final card is always loaded
// (except in week 1 → skipped).
test.describe('Home — finished game box score', () => {
  const SUMMARY = readFileSync(join(__dirname, 'fixtures', 'live-summary-final.json'), 'utf8');
  const HEADLINE = (JSON.parse(SUMMARY) as { headline: string }).headline;
  const finals = (page: Page) => cards(page).filter({ hasText: 'Final' });
  const openCard = (page: Page) => page.locator('button[aria-expanded="true"]').filter({ has: page.locator('.grid') });

  /** Mock the summary; `status()` is read per request so a test can flip it (Retry). */
  async function mockSummary(page: Page, status: () => number) {
    await page.route('**/api/live/summary**', (route) =>
      status() === 200
        ? route.fulfill({ status: 200, contentType: 'application/json', body: SUMMARY })
        : route.fulfill({ status: status(), contentType: 'application/json', body: '{"error":"upstream"}' }),
    );
  }

  /** Open a Final card. Weeks load around the current one, so retry until the OPEN card is a final. */
  async function openFinal(page: Page) {
    await skipFirstLaunch(page);
    await expect(cards(page).first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    test.skip((await finals(page).count()) === 0, 'no finished game loaded (week 1)');
    await expect(async () => {
      if ((await openCard(page).count()) > 0) await openCard(page).first().click(); // close a wrong one
      await finals(page).first().click();
      await expect(openCard(page)).toHaveCount(1, { timeout: 2_000 });
      await expect(openCard(page)).toContainText('Final', { timeout: 1_000 });
    }).toPass({ timeout: 20_000 });
  }

  test('summary 200 → headline + "Game details" fold', async ({ page }) => {
    await mockSummary(page, () => 200);
    await openFinal(page);
    await expect(page.getByText(HEADLINE)).toBeVisible();
    const details = page.getByRole('button', { name: 'Game details' });
    await expect(details).toBeVisible();
    await details.click();
    await expect(details).toHaveAttribute('aria-expanded', 'true');
  });

  test('summary 500 → "Box score unavailable" + Retry (44pt), Retry loads it', async ({ page }) => {
    let status = 500;
    await mockSummary(page, () => status);
    await openFinal(page);
    await expect(page.getByText('Box score unavailable')).toBeVisible();
    const retry = page.getByRole('button', { name: 'Retry' });
    await expect(retry).toBeVisible();
    expect((await retry.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    await expect(page.getByRole('button', { name: 'Game details' })).toHaveCount(0);

    status = 200;
    await retry.click();
    await expect(page.getByText(HEADLINE)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Game details' })).toBeVisible();
    await expect(page.getByText('Box score unavailable')).toHaveCount(0);
  });
});
