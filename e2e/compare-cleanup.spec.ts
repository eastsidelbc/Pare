/**
 * Compare cleanup — compare-audit phase 3 (docs/plans/2026-12-17-compare-audit.md, O6–O8, O10).
 * - O6: every tab-row control (tab, ×, "+") and the iPad page dots / remove tab answer taps in a
 *   44 pt box; tabs are real buttons, so the keyboard works.
 * - O7: the tip is 11 px.
 * - O8: the metric sheet still opens, closes and opens again (it's mounted on the first open).
 * - O10: a stats failure shows the shared error card; "Try again" refetches without a reload.
 * Review fixes (docs/devnotes/2026-12-17-compare-review-fixes.md): no tablist (plain buttons +
 * aria-current), inert neighbor pages, 44 pt PG / L4 / TOT zones, 11 px text in --subtext, rows fit
 * at 393, and a short page adds no empty scroll.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { getAvailableMetrics } from '../lib/metricsConfig';

const id = (i: number) => `cmp_cleanup_${i}`;
const PAIRS: Array<[string, string]> = [
  ['Buffalo Bills', 'Baltimore Ravens'],
  ['Minnesota Vikings', 'Detroit Lions'],
  ['Green Bay Packers', 'Chicago Bears'],
  ['Dallas Cowboys', 'Philadelphia Eagles'],
  ['Miami Dolphins', 'New York Jets'],
];

async function seed(page: Page, n: number, offenseMetrics: string[] = [], defenseMetrics: string[] = []) {
  const state = {
    version: 1,
    activeId: id(0),
    comparisons: PAIRS.slice(0, n).map(([teamA, teamB], i) => ({
      id: id(i),
      teamA,
      teamB,
      settings: { offenseMetrics, defenseMetrics },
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
const SUBTEXT = 'rgb(148, 163, 184)'; // --subtext

/** `inert` per pager page, in page order. */
const inertPages = (page: Page) =>
  page.locator('[data-swipe-pager] [data-page-index]').evaluateAll((els) => els.map((el) => el.hasAttribute('inert')));

test.describe('Compare cleanup (phone)', () => {
  test.beforeEach(({}, info) => test.skip(!isPhone(info.project.name), 'phone layout only'));

  test('tab row: 44 pt targets, plain buttons (no tablist) that work from the keyboard', async ({ page }) => {
    await seed(page, 2);
    await page.goto('/compare');
    const tabs = page.getByRole('group', { name: 'Comparisons' });
    await expect(tabs).toBeVisible();
    // The chips control no tabpanel: no tablist / tab roles (axe aria-required-children).
    await expect(page.getByRole('tablist')).toHaveCount(0);
    await expect(page.getByRole('tab')).toHaveCount(0);

    const first = tabs.getByRole('button', { name: /^BUF · BAL/ });
    const second = tabs.getByRole('button', { name: /^MIN · DET/ });
    await expect(first).toHaveAttribute('aria-current', 'true');
    await second.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => activeId(page)).toBe(id(1));
    await expect(second).toHaveAttribute('aria-current', 'true');
    await expect(first).not.toHaveAttribute('aria-current');
    await first.focus();
    await page.keyboard.press('Space');
    await expect.poll(() => activeId(page)).toBe(id(0));
    // Inactive label: --subtext (≥ 4.5:1 at 11 px on --bg-deep).
    expect(await second.evaluate((el) => getComputedStyle(el).color)).toBe(SUBTEXT);

    expect(await hits44(first)).toBe(true);
    expect(await hits44(page.getByRole('button', { name: 'Close BUF · BAL comparison' }))).toBe(true);
    expect(await hits44(page.getByRole('button', { name: 'Add comparison' }))).toBe(true);
    // A short label ("New" on a blank comparison) still gets a 44 pt wide chip button.
    await page.getByRole('button', { name: 'Add comparison' }).click();
    const blank = tabs.getByRole('button', { name: /^New/ });
    expect((await blank.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(44);
  });

  test('only the page on screen is focusable: neighbors are inert, and a swipe moves it', async ({ page }) => {
    await seed(page, 3);
    await page.goto('/compare');
    await expect.poll(() => inertPages(page)).toEqual([false, true, true]);
    await page.getByRole('group', { name: 'Comparisons' }).getByRole('button', { name: /^MIN · DET/ }).click();
    await expect.poll(() => inertPages(page)).toEqual([true, false, true]);
  });

  test('PG / L4 / TOT: centered in both slim card headers, in sync, 11 px in --subtext, 44 x 44 zones', async ({ page }) => {
    await seed(page, 1);
    await page.goto('/compare');
    const live = page.locator('[data-swipe-pager] [data-page-index]:not([inert])');
    for (const name of ['Switch to per-game', 'Switch to last 4 games average', 'Switch to total']) {
      // One copy per card (Offense + Defense), sharing one mode.
      const btns = live.getByRole('button', { name });
      await expect(btns).toHaveCount(2);
      for (const btn of await btns.all()) {
        const m = await btn.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const zone = getComputedStyle(el, '::after');
          const at = (dy: number) => {
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + dy);
            return hit !== null && (hit === el || el.contains(hit));
          };
          return {
            font: getComputedStyle(el).fontSize,
            w: r.width,
            zoneH: parseFloat(zone.height),
            // The zone runs from the header's top 44 px down, over the first row's stat name.
            hit: at(4) && at(r.height / 2) && at(40),
          };
        });
        expect(m.font).toBe('11px');
        expect(m.w).toBeGreaterThanOrEqual(44);
        expect(m.zoneH).toBe(44);
        expect(m.hit).toBe(true);
      }
    }
    // Each sits in its card's header, centered between the label and STATS; the header stays slim (28).
    for (const card of ['Offense', 'Defense']) {
      const place = await live.getByRole('group', { name: `${card} stat view` }).evaluate((el) => {
        const header = el.closest('[data-panel-header]');
        const h = header?.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        return {
          label: header?.querySelector('h2')?.textContent ?? '',
          offCenter: h ? Math.abs(r.left + r.width / 2 - (h.left + h.width / 2)) : 999,
          headerH: h?.height ?? 0,
        };
      });
      expect(place.label.toLowerCase()).toBe(card.toLowerCase());
      expect(place.offCenter).toBeLessThanOrEqual(8); // pl-3 vs pr-1.5 → ~3 px off
      expect(place.headerH).toBe(28);
    }
    // Default mode is per-game, so L4 is inactive.
    const l4 = live.getByRole('button', { name: 'Switch to last 4 games average' }).first();
    expect(await l4.evaluate((el) => getComputedStyle(el).color)).toBe(SUBTEXT);
    const stats = page.getByRole('button', { name: 'Choose offense stats' }).first();
    expect(await stats.evaluate((el) => getComputedStyle(el).fontSize)).toBe('11px');
    // A tap on either copy switches both cards and both copies: each card's first row (points /
    // points allowed — not a %, which reads the same in PG and TOT) changes value.
    const firstRow = (card: 'offense' | 'defense') =>
      live
        .getByRole('heading', { name: card, exact: true })
        // Nearest ancestor that holds metric rows = this card.
        .locator('xpath=ancestor::div[.//*[contains(@class, "grid-cols-[1fr_auto_1fr]")]][1]')
        .locator('.grid-cols-\\[1fr_auto_1fr\\]')
        .first();
    await expect(firstRow('defense')).toBeVisible();
    const values = () => Promise.all([firstRow('offense'), firstRow('defense')].map((r) => r.locator(':scope > :first-child').innerText()));
    await expect.poll(async () => (await values()).every((v) => /\d/.test(v))).toBe(true);
    const [offPg, defPg] = await values();
    const group = (card: string) => live.getByRole('group', { name: `${card} stat view` });
    // Tap TOT on the Defense copy: both copies show TOT, both cards change.
    await group('Defense').getByRole('button', { name: 'Switch to total' }).click();
    for (const card of ['Offense', 'Defense']) {
      await expect(group(card).getByRole('button', { name: 'Switch to total' })).toHaveAttribute('aria-pressed', 'true');
    }
    await expect.poll(async () => {
      const [off, def] = await values();
      return off !== offPg && def !== defPg;
    }).toBe(true);
    // Back to PG from the Offense copy: both follow.
    await group('Offense').getByRole('button', { name: 'Switch to per-game' }).click();
    for (const card of ['Offense', 'Defense']) {
      await expect(group(card).getByRole('button', { name: 'Switch to per-game' })).toHaveAttribute('aria-pressed', 'true');
    }
    await expect.poll(values).toEqual([offPg, defPg]);
  });

  test('every offense stat at 11 px fits its row at 393 (TOT, longest names)', async ({ page }) => {
    // Time stats included: they read M:SS in every mode (TOT e.g. 450:12), never a raw decimal.
    const stats = Object.entries(getAvailableMetrics('offense')).filter(([f]) => f !== 'g');
    await seed(page, 1, stats.map(([f]) => f));
    await page.goto('/compare');
    await page.getByRole('button', { name: 'Switch to total' }).first().click();
    const rows = page.locator('[data-swipe-pager] [data-page-index]:not([inert]) .grid-cols-\\[1fr_auto_1fr\\]');
    await expect.poll(() => rows.count()).toBeGreaterThan(20);
    const bad = await rows.evaluateAll((els) =>
      els.flatMap((row) => {
        const [a, mid, b] = [...row.children].map((c) => c.getBoundingClientRect());
        const name = row.children[1].querySelector('span');
        const font = name ? getComputedStyle(name).fontSize : '';
        const fits = row.scrollWidth <= row.clientWidth && a.right <= mid.left + 0.5 && mid.right <= b.left + 0.5;
        return fits && font === '11px' ? [] : [`${name?.textContent} (${font})`];
      }),
    );
    expect(bad).toEqual([]);
    // Possession (time) reads M:SS on both sides in TOT.
    const possession = rows.filter({ hasText: 'Possession' });
    await expect(possession.locator(':scope > :first-child')).toHaveText(/\d+:\d{2}/);
    await expect(possession.locator(':scope > :last-child')).toHaveText(/\d+:\d{2}/);
  });

  test('a short page adds no empty scroll: only the footer on the web, nothing in the app', async ({ page }) => {
    await seed(page, 1, ['points'], ['points']);
    await page.goto('/compare');
    await expect(page.locator('[data-swipe-pager]')).toBeVisible();
    // The page itself must be shorter than the screen for this check to mean anything.
    const fits = await page.evaluate(() => {
      const active = [...document.querySelectorAll<HTMLElement>('[data-swipe-pager] [data-page-index]')].find((el) => !el.inert);
      const pager = document.querySelector<HTMLElement>('[data-swipe-pager]')!;
      return (active?.offsetHeight ?? Infinity) < pager.offsetHeight;
    });
    test.skip(!fits, 'the one-stat page is taller than the screen here');
    const extra = () => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    const footer = await page.locator('.site-footer').evaluate((el) => el.getBoundingClientRect().height);
    expect(await extra()).toBeLessThanOrEqual(Math.ceil(footer) + 1);
    // The iOS app hides the footer ([data-app="ios"], lib/platform.ts): nothing scrolls.
    await page.evaluate(() => (document.documentElement.dataset.app = 'ios'));
    expect(await extra()).toBeLessThanOrEqual(1);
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
      if (i === 0) {
        const heading = sheet.getByRole('heading', { level: 3 }).first();
        expect(await heading.evaluate((el) => [getComputedStyle(el).fontSize, getComputedStyle(el).color])).toEqual(['11px', SUBTEXT]);
      }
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
    // Inactive dot in --muted (≥ 3:1 on --bg-deep), not --border.
    const dot = page.getByRole('button', { name: 'Page 2' }).locator('span');
    expect(await dot.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(107, 114, 128)');
  });

  test('neighbor pages are inert; the dots move it; ADD COMPARISON is 11 px', async ({ page }) => {
    await seed(page, 5);
    await page.goto('/compare');
    await expect.poll(() => inertPages(page)).toEqual([false, true]);
    await page.getByRole('button', { name: 'Page 2' }).click();
    await expect.poll(() => inertPages(page)).toEqual([true, false]);
    const add = page.getByRole('button', { name: 'Add comparison' }).locator('span').last();
    expect(await add.evaluate((el) => getComputedStyle(el).fontSize)).toBe('11px');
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
