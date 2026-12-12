/**
 * My Team (Fantasy tab) — P5 machine gate (docs/plans/my-team-fantasy.md).
 * Both projects: iphone-393, ipad-834. /api/myteam/* is mocked with the
 * synthetic sandbox bundle (no real user data, no Sleeper calls).
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { buildSandboxBundle, SANDBOX_LEAGUES } from '../lib/myteam/sandboxBundle';

const [LEAGUE_A, LEAGUE_B] = SANDBOX_LEAGUES;
const USER_ID = '100000000000000001';
const USER = {
  user: { provider: 'sleeper', userId: USER_ID, username: 'user_1', displayName: 'User 1' },
  season: 2026,
  leagues: SANDBOX_LEAGUES,
};

async function mockApi(page: Page) {
  await page.route(/\/api\/myteam\/user\?/, (route) => {
    const u = new URL(route.request().url()).searchParams.get('u');
    if (u === 'nobody_here') return route.fulfill({ status: 404, json: { error: 'not_found' } });
    return route.fulfill({ json: USER });
  });
  await page.route(/\/api\/myteam\/league\?/, (route) => {
    const id = new URL(route.request().url()).searchParams.get('id');
    const bundle = buildSandboxBundle();
    if (id === LEAGUE_B.leagueId) bundle.league = { ...bundle.league, ...LEAGUE_B };
    return route.fulfill({ json: bundle });
  });
  // P6: never let a spec reach the real live route (fake ids → 404 noise).
  await page.route(/\/api\/myteam\/live\?/, (route) => route.fulfill({ json: { week: 6, total: 0, byPlayer: {} } }));
}

/** A device that already linked user_1 + League A (only if nothing is saved, so reloads keep changes). */
async function seedLinked(page: Page) {
  await page.addInitScript(
    ({ leagueId, userId }) => {
      if (!localStorage.getItem('pare:myteam')) {
        localStorage.setItem(
          'pare:myteam',
          JSON.stringify({ version: 1, provider: 'sleeper', username: 'user_1', userId, leagueId, window: 'season', irOpen: false }),
        );
      }
    },
    { leagueId: LEAGUE_A.leagueId, userId: USER_ID },
  );
}

async function openRoster(page: Page) {
  await mockApi(page);
  await seedLinked(page);
  await page.goto('/myteam');
  await expect(page.locator('[data-state="roster"]')).toBeVisible();
}

const row = (page: Page, name: string) => page.locator('li[data-player]').filter({ has: page.getByText(name, { exact: true }) }).first();
const rowButton = (page: Page, name: string) => row(page, name).locator('button[aria-expanded]').first();

/** Interactive elements (outside the site footer) smaller than 44×44, counting `.pare-hit44` tap zones. */
async function smallTargets(page: Page, scope?: string): Promise<string[]> {
  return page.evaluate((scopeSel) => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [role="button"]'))) {
      if (el.closest('.site-footer') || el.closest('[inert]')) continue;
      if (scopeSel && !el.closest(scopeSel)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') continue;
      let h = r.height;
      if (el.classList.contains('pare-hit44')) h = Math.max(h, parseFloat(getComputedStyle(el, '::after').height) || 0);
      if (h < 43.5 || r.width < 43.5) {
        const name = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40);
        out.push(`${el.tagName.toLowerCase()} "${name}" ${Math.round(r.width)}x${Math.round(h)}`);
      }
    }
    return out;
  }, scope ?? null);
}

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const main = document.querySelector('main');
    return {
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      main: main ? main.scrollWidth - main.clientWidth : 0,
    };
  });
  expect(overflow).toEqual({ doc: 0, main: 0 });
}

const NAV_TABS = ['Home', 'Compare', 'Leans', 'Leaders', 'Fantasy'];

async function checkNav(page: Page) {
  const nav = page.locator('nav[aria-label="Primary"]');
  await expect(nav).toBeVisible();
  const links = nav.locator('a');
  await expect(links).toHaveCount(5);
  for (let i = 0; i < NAV_TABS.length; i++) {
    const link = links.nth(i);
    await expect(link).toHaveAccessibleName(NAV_TABS[i]);
    // Stacked: icon above the visible label.
    const icon = await link.locator('svg').boundingBox();
    const label = await link.getByText(NAV_TABS[i], { exact: true }).last().boundingBox();
    expect(icon && label && icon.y + icon.height <= label.y + 1).toBeTruthy();
  }
  const pillH = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--nav-pill-h').trim());
  expect(pillH).toBe('58px');
  // Gap under the pill (--nav-bottom, iOS 26 style): 21pt on Face ID iPhones; Playwright has
  // no safe-area inset, so the 12px floor applies here.
  const pill = await nav.boundingBox();
  const vh = page.viewportSize()?.height ?? 0;
  expect(pill && Math.round(vh - (pill.y + pill.height))).toBe(12);
  expect(await smallTargets(page, 'nav[aria-label="Primary"]')).toEqual([]);
}

test.describe('5-tab nav', () => {
  for (const path of ['/', '/compare', '/myteam']) {
    test(`nav on ${path}: 5 labelled stacked tabs, ≥44px`, async ({ page }) => {
      await mockApi(page);
      await page.goto(path);
      await checkNav(page);
    });
  }
});

test.describe('My Team', () => {
  test('inline onboarding → league → roster', async ({ page }) => {
    await mockApi(page);
    await page.goto('/myteam');
    const card = page.locator('[data-state="onboarding-entry"]');
    await expect(card).toBeVisible();
    await expect(page.getByText('Your starters, bench and IR / Taxi show up here.')).toBeVisible();
    await noHorizontalScroll(page);
    expect(await smallTargets(page)).toEqual([]);

    const input = page.getByLabel('Sleeper username');
    await input.fill('bad name!');
    await page.getByRole('button', { name: 'Continue' }).click();
    // (Next's route announcer is also role=alert — match ours by its text.)
    await expect(page.getByRole('alert').filter({ hasText: 'letters, numbers' })).toBeVisible();

    await input.fill('nobody_here');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('[data-state="onboarding-notfound"]')).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: 'No Sleeper user' })).toBeVisible();

    await page.getByLabel('Sleeper username').fill('user_1');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('[data-state="onboarding-pickleague"]')).toBeVisible();
    await page.getByRole('button', { name: new RegExp(`^${LEAGUE_A.name}`) }).click();
    await expect(page.locator('[data-state="roster"]')).toBeVisible();
    await expect(page.getByRole('button', { name: `League: ${LEAGUE_A.name}. Change league` })).toBeVisible();
  });

  test('league sheet switch persists after reload', async ({ page }) => {
    await openRoster(page);
    await page.getByRole('button', { name: `League: ${LEAGUE_A.name}. Change league` }).click();
    const sheet = page.getByRole('dialog', { name: 'Your leagues' });
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: new RegExp(LEAGUE_B.name) }).click();
    await expect(page.getByRole('button', { name: `League: ${LEAGUE_B.name}. Change league` })).toBeVisible();
    await page.reload();
    await expect(page.locator('[data-state="roster"]')).toBeVisible();
    await expect(page.getByRole('button', { name: `League: ${LEAGUE_B.name}. Change league` })).toBeVisible();
  });

  test('roster: IR / TAXI open, meters labelled, two rows open, no h-scroll, ≥44px targets', async ({ page }) => {
    await openRoster(page);
    // IR / TAXI is always open — its rows show without a tap.
    const reserve = page.locator('section[data-section="reserve"]');
    await expect(reserve).toBeVisible();
    await expect(reserve.locator('li[data-player]')).toHaveCount(2);
    await expect(reserve.getByText('Isaiah Cole', { exact: true })).toBeVisible();

    // Every meter / week cell carries text, never color alone.
    const unlabelled = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-tier], [data-bye]')).filter((el) => !(el.textContent ?? '').trim()).length,
    );
    expect(unlabelled).toBe(0);
    expect(await page.locator('[data-tier]').count()).toBeGreaterThan(10);

    await rowButton(page, 'Jordan Hale').click();
    await rowButton(page, 'Marcus Reed').click();
    await expect(page.locator('[data-state="expanded"]')).toHaveCount(2);
    await expect(rowButton(page, 'Jordan Hale')).toHaveAttribute('aria-expanded', 'true');
    await expect(rowButton(page, 'Marcus Reed')).toHaveAttribute('aria-expanded', 'true');

    // Expand / Collapse all is gone (2026-10-23) — the Season | Last 4 toggle took its spot.
    await expect(page.getByRole('button', { name: /^(Expand|Collapse) all$/ })).toHaveCount(0);
    await noHorizontalScroll(page);
    expect(await smallTargets(page)).toEqual([]);
  });

  test('usage tiles (Wave A2): WR shows target share + WOPR, QB doesn’t, K shows none; Last 4 changes them', async ({ page }) => {
    await openRoster(page);
    await rowButton(page, 'Tyler Brooks').click();
    const wr = row(page, 'Tyler Brooks').locator('[data-usage]');
    await expect(wr).toBeVisible();
    for (const label of ['Pts / game', 'Snap share', 'Target share', 'WOPR']) await expect(wr.getByText(label, { exact: true })).toBeVisible();
    const season = await wr.textContent();
    await page.getByRole('button', { name: 'Last 4', exact: true }).click();
    await expect.poll(async () => wr.textContent()).not.toBe(season);

    await rowButton(page, 'Jordan Hale').click();
    const qb = row(page, 'Jordan Hale').locator('[data-usage]');
    await expect(qb.getByText('Pts / game', { exact: true })).toBeVisible();
    await expect(qb.getByText('Target share', { exact: true })).toHaveCount(0);

    await rowButton(page, 'Eli Grant').click();
    await expect(row(page, 'Eli Grant').locator('[data-usage]')).toHaveCount(0);
    await noHorizontalScroll(page);
  });

  test('your season line (Wave A3): record, points rank, luck, bench left', async ({ page }) => {
    await openRoster(page);
    const line = page.locator('[data-season]');
    await expect(line).toBeVisible();
    await expect(line).toContainText('5-1');
    await expect(line).toContainText('#2 of 10 in points');
    await expect(line).toContainText('Luck +0.8 W');
    await expect(line).toContainText('96.3 pts left on bench');
    await expect(line.locator('.sr-only')).toContainText('all-play 38-16');
    await noHorizontalScroll(page);
  });

  test('waiver watch (Wave B5): trending adds free in the league, under the roster', async ({ page }) => {
    await openRoster(page);
    const card = page.locator('[data-waiver]');
    await expect(card).toBeVisible();
    await expect(card.locator('li')).toHaveCount(3);
    await expect(card).toContainText('Rico Dawson');
    await expect(card).toContainText('412K');
    await noHorizontalScroll(page);
  });

  test('league moves (Wave C3): trade with both sides, my team highlighted, time ago', async ({ page }) => {
    await openRoster(page);
    const card = page.locator('[data-moves]');
    await expect(card).toBeVisible();
    await expect(card.locator('li')).toHaveCount(2);
    await expect(card).toContainText('TRADE');
    await expect(card).toContainText('Sandbox Squad · adds Leo Santos · drops Chris Nolan');
    await expect(card).toContainText('6h ago');
    await noHorizontalScroll(page);
  });

  test('Season ⇄ Last 4 changes meter text; ⓘ opens its note', async ({ page }) => {
    await openRoster(page);
    const meters = page.locator('section[data-section="starters"] button[aria-expanded] [data-tier]');
    const season = (await meters.allTextContents()).join('|');
    await page.getByRole('button', { name: 'Last 4', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Last 4', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await meters.allTextContents()).join('|')).not.toBe(season);

    await expect(page.locator('[data-state="window-note"]')).toHaveCount(0);
    await page.getByRole('button', { name: 'What do Season and Last 4 mean?' }).click();
    await expect(page.locator('[data-state="window-note"]')).toContainText('byes skipped');
  });

  test('Start / Sit slides and shows chips + "not a projection" (phone)', async ({ page }, info) => {
    test.skip(info.project.name !== 'iphone-393', 'Start / Sit lives on the phone action row; iPad uses Pin to side + Compare');
    await openRoster(page);
    await rowButton(page, 'Marcus Reed').click();
    const card = row(page, 'Marcus Reed');
    await card.getByRole('button', { name: /^Start \/ Sit/ }).click();
    const panel = card.locator('[data-state="start-sit"]');
    await expect(panel).toBeVisible();
    await expect(panel.getByText(/not a projection/)).toBeVisible();
    // Chips of my other RBs, likely swap (first bench RB) pre-picked.
    const chips = panel.getByRole('group', { name: /Compare with another RB/ }).getByRole('button');
    await expect(chips).toHaveCount(3);
    // Chips use the short name (mockup), e.g. "C. Nolan".
    await expect(chips.filter({ hasText: 'C. Nolan' })).toHaveAttribute('aria-pressed', 'true');
    // The card's button area slid one panel to the left.
    const tx = await card.locator('.pare-slide').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
    expect(tx).toBeLessThan(0);
    expect(await smallTargets(page, 'li[data-player]')).toEqual([]);
    await panel.getByRole('button', { name: 'Back' }).click();
    await expect(card.getByRole('button', { name: /^Start \/ Sit/ })).toBeVisible();
  });

  test('Open in Compare lands on /compare with the right pair and reuses the tab', async ({ page }, info) => {
    await openRoster(page);
    const phone = info.project.name === 'iphone-393';
    const open = async () => {
      await rowButton(page, 'Jordan Hale').click();
      const card = row(page, 'Jordan Hale');
      const button = phone ? card.getByRole('button', { name: /^Open in Compare · KC vs / }) : card.getByRole('button', { name: /^Compare KC vs / });
      await button.click();
      await page.waitForURL('**/compare');
    };
    type Saved = { activeId: string; comparisons: Array<{ id: string; teamA: string; teamB: string }> };
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('pare:comparisons') ?? 'null') as Saved | null);
    // The comparisons store persists on a 150ms debounce — poll until the active tab is KC vs BAL.
    const activePair = async () => {
      const s = await saved();
      const a = s?.comparisons.find((c) => c.id === s.activeId);
      return a ? [a.teamA, a.teamB].sort().join(' / ') : null;
    };
    const PAIR = 'Baltimore Ravens / Kansas City Chiefs';

    await open();
    await expect.poll(activePair).toBe(PAIR);
    const first = await saved();

    await page.goto('/myteam');
    await expect(page.locator('[data-state="roster"]')).toBeVisible();
    await open();
    await expect.poll(activePair).toBe(PAIR);
    const second = await saved();
    expect(second?.comparisons.length).toBe(first?.comparisons.length);
    expect(second?.activeId).toBe(first?.activeId);
  });

  test('iPad: Pin to side adds a card to the PINNED panel', async ({ page }, info) => {
    test.skip(info.project.name !== 'ipad-834', 'The PINNED panel is the iPad layout');
    await openRoster(page);
    const panel = page.getByRole('complementary', { name: 'Pinned players' });
    await expect(panel).toBeVisible();
    await expect(panel.locator('li[data-pinned]')).toHaveCount(0);

    await rowButton(page, 'Sam Ortiz').click();
    await row(page, 'Sam Ortiz').getByRole('button', { name: 'Pin to side' }).click();
    const pinned = panel.locator('li[data-pinned]');
    await expect(pinned).toHaveCount(1);
    await expect(pinned.first()).toContainText('Sam Ortiz');

    // Starts short; a tap opens pts/g + Open in Compare.
    await expect(pinned.first().getByRole('button', { name: /^Open in Compare/ })).toHaveCount(0);
    await pinned.first().locator('button[aria-expanded]').click();
    await expect(pinned.first().getByRole('button', { name: /^Open in Compare/ })).toBeVisible();
    expect(await smallTargets(page)).toEqual([]);
    await noHorizontalScroll(page);

    await pinned.first().getByRole('button', { name: 'Unpin Sam Ortiz' }).click();
    await expect(pinned).toHaveCount(0);
  });
});

/**
 * Fix pass — docs/design/my-team-p4/FIX-TO-MOCKUP.md items 1–10 (P4 final mockup).
 * Same state as the mockup screenshot: first QB row open, Season.
 */
test.describe('P4 final mockup (FIX-TO-MOCKUP 1–10)', () => {
  type Box = { x: number; y: number; width: number; height: number };
  const box = async (l: Locator): Promise<Box> => {
    const b = await l.boundingBox();
    if (!b) throw new Error('no bounding box');
    return b;
  };

  test('1–3: meter column, micro-bar under line 2, injury badge bottom-right', async ({ page }) => {
    await openRoster(page);
    const rows = page.locator('section[data-section] li[data-player] > button[aria-expanded]');
    const n = await rows.count();
    expect(n).toBeGreaterThan(10);
    for (let i = 0; i < n; i++) {
      const rowBtn = rows.nth(i);
      // (1) bars above the label, inside a right-aligned column ≤64px wide.
      const meter = rowBtn.locator('[data-meter]');
      const m = await box(meter);
      const bars = await box(meter.locator('[data-meter-bars]'));
      const label = await box(meter.locator('[data-meter-label]'));
      const r = await box(rowBtn);
      expect(m.width).toBeLessThanOrEqual(64);
      expect(bars.y + bars.height).toBeLessThanOrEqual(label.y + 0.5);
      expect(Math.abs(r.x + r.width - 12 - (m.x + m.width))).toBeLessThanOrEqual(1); // flush with the row's right padding
      expect(Math.abs(bars.x + bars.width - (m.x + m.width))).toBeLessThanOrEqual(1); // right-aligned inside it
      // (2) the micro-bar lives in the name column, under line 2 — never in the meter.
      await expect(rowBtn.locator('[data-namecol] [data-microbar]')).toHaveCount(1);
      await expect(meter.locator('[data-microbar]')).toHaveCount(0);
      const line2 = await box(rowBtn.locator('[data-line2]'));
      const micro = await box(rowBtn.locator('[data-microbar]'));
      expect(micro.y).toBeGreaterThanOrEqual(line2.y + line2.height - 0.5);
    }
    // (3) injury badge past the circle's right and bottom edges.
    const injured = page.locator('[data-poscircle]:has([data-injury])');
    const count = await injured.count();
    expect(count).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < count; i++) {
      const c = await box(injured.nth(i));
      const b = await box(injured.nth(i).locator('[data-injury]'));
      expect(b.x + b.width).toBeGreaterThan(c.x + c.width);
      expect(b.y + b.height).toBeGreaterThan(c.y + c.height);
    }
  });

  test('4–6: one-line hero, "/ game" why-stats with #n ranks, week labels above cells', async ({ page }) => {
    await openRoster(page);
    const names = ['Jordan Hale', 'Marcus Reed', 'Tyler Brooks', 'Sam Ortiz'];
    for (const name of names) await rowButton(page, name).click();
    await expect(page.locator('[data-state="expanded"]')).toHaveCount(4);
    for (const name of names) {
      const card = row(page, name);
      const panel = card.locator('[data-state="expanded"]');
      // (4) one line: tier-colored number + "PPR pts/g X allows to QBs · #n of 32"; no window text.
      const hero = panel.locator('[data-hero]');
      await expect(hero).toHaveText(/^\d+\.\d\s*PPR pts\/g [A-Z]{2,3} allows to [A-Z]+s · (#|T-)\d+ of 32$/);
      expect((await box(hero)).height).toBeLessThan(36); // a second line would push it past ~44px
      const numberColor = await hero.locator('span').first().evaluate((el) => getComputedStyle(el).color);
      const tierColor = await card.locator('[data-meter-label]').first().evaluate((el) => getComputedStyle(el).color);
      expect(numberColor).toBe(tierColor);
      await expect(panel).not.toContainText('Season');
      await expect(panel).not.toContainText('Last 4');
      // (5) labels end with "/ game", ranks "#28" / "T-14", nothing under the box.
      const labels = await panel.locator('[data-why-label]').allTextContents();
      expect(labels.length).toBeGreaterThanOrEqual(2);
      for (const l of labels) expect(l.trim()).toMatch(/ \/ game$/);
      for (const rk of await panel.locator('[data-why-rank]').allTextContents()) expect(rk.trim()).toMatch(/^(#|T-)\d+$/);
      expect(await panel.locator('[data-why]').evaluate((dl) => dl.nextElementSibling?.tagName ?? null)).not.toBe('P');
      await expect(panel).not.toContainText('best in the league');
      // (6) "W6" above each cell; cell = opp + "#n" (or "BYE"), no tier word.
      const items = panel.locator('ol[aria-label="Next weeks"] > li');
      await expect(items).toHaveCount(5);
      for (let j = 0; j < 5; j++) {
        const cell = items.nth(j).locator('[data-weekcell]');
        expect(await cell.locator('[data-weeklabel]').count()).toBe(0);
        const wk = await box(items.nth(j).locator('[data-weeklabel]'));
        expect(wk.y + wk.height).toBeLessThanOrEqual((await box(cell)).y + 0.5);
        const text = ((await cell.textContent()) ?? '').trim();
        expect(text).toMatch(/^(@?[A-Z]{2,3}(#|T-)\d+|BYE)$/);
        expect(text).not.toMatch(/Great|Good|Avg|Tough|Avoid/);
      }
    }
  });

  test('7: Start / Sit button — swap icon, "vs 1 other QB" / "vs N other RBs"', async ({ page }, info) => {
    test.skip(info.project.name !== 'iphone-393', 'Start / Sit lives on the phone action row; iPad uses Pin to side + Compare');
    await openRoster(page);
    await rowButton(page, 'Jordan Hale').click();
    await rowButton(page, 'Marcus Reed').click();
    const qb = row(page, 'Jordan Hale').getByRole('button', { name: /^Start \/ Sit/ });
    await expect(qb.locator('svg[data-swap-icon]')).toHaveCount(1);
    await expect(qb.locator('[data-ss-hint]')).toHaveText('vs 1 other QB');
    const rb = row(page, 'Marcus Reed').getByRole('button', { name: /^Start \/ Sit/ });
    await expect(rb.locator('svg[data-swap-icon]')).toHaveCount(1);
    await expect(rb.locator('[data-ss-hint]')).toHaveText('vs 3 other RBs');
  });

  test('8: WEEK bar above the sticky pills; Season | Last 4 in the sticky row; section labels with counts', async ({ page }) => {
    await openRoster(page);
    const bar = page.locator('[data-weekbar]');
    await expect(bar).toContainText('WEEK 6');
    const filter = page.locator('[data-filter-row]');
    await expect(filter.getByRole('button', { name: 'Season', exact: true })).toBeVisible();
    await expect(filter.getByRole('button', { name: 'Last 4', exact: true })).toBeVisible();
    await expect(filter.getByRole('button', { name: 'What do Season and Last 4 mean?' })).toBeVisible();
    const b = await box(bar);
    const f = await box(filter);
    expect(b.y + b.height).toBeLessThanOrEqual(f.y + 0.5);
    expect(await page.locator('[data-filter-row]').evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
    for (const [id, title, count] of [['starters', 'STARTERS', 10], ['bench', 'BENCH', 3], ['reserve', 'IR / TAXI', 2]] as const) {
      const label = page.locator(`section[data-section="${id}"] [data-section-label]`);
      await expect(label).toContainText(title);
      await expect(label.locator('[data-section-count]')).toHaveText(String(count));
    }
  });

  test('9: no pill clipped at 393; Season | Last 4 stays visible', async ({ page }, info) => {
    test.skip(info.project.name !== 'iphone-393', 'the 393px check');
    await openRoster(page);
    const scroller = page.locator('[data-pill-scroller]');
    const pills = scroller.getByRole('button');
    const count = await pills.count();
    await expect(pills).toHaveText(['All15', 'QB2', 'RB4', 'WR5', 'TE2', 'K1', 'DEF1']);
    const control = page.locator('[data-filter-row] [data-window-control]');
    for (let i = 0; i < count; i++) {
      // Fully visible, or reachable by scrolling the pill row itself.
      await pills.nth(i).evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
      const s = await box(scroller);
      const p = await box(pills.nth(i));
      expect(p.x).toBeGreaterThanOrEqual(s.x - 0.5);
      expect(p.x + p.width).toBeLessThanOrEqual(s.x + s.width + 0.5);
      // The window toggle never moves out of view or under the pills.
      const e = await box(control);
      expect(e.x).toBeGreaterThanOrEqual(s.x + s.width - 0.5);
      expect(e.x + e.width).toBeLessThanOrEqual(393);
    }
    await noHorizontalScroll(page);
  });

  test('follow-up: no IR/Taxi pill; every pill reachable with a ≥44px hit area', async ({ page }, info) => {
    test.skip(info.project.name !== 'iphone-393', 'the 393px check');
    await openRoster(page);
    const scroller = page.locator('[data-pill-scroller]');
    const pills = scroller.getByRole('button');
    await expect(scroller.getByRole('button', { name: /IR/ })).toHaveCount(0);
    await expect(scroller).not.toContainText('IR');
    await expect(page.locator('section[data-section="reserve"] li[data-player]')).toHaveCount(2); // still always open
    // The row really scrolls sideways (wider than its box).
    const dims = await scroller.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
    expect(dims.sw).toBeGreaterThan(dims.cw);
    const count = await pills.count();
    expect(count).toBe(7);
    for (let i = 0; i < count; i++) {
      const pill = pills.nth(i);
      await pill.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
      const hit = await pill.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const tap = Math.max(r.height, parseFloat(getComputedStyle(el, '::after').height) || 0);
        // The pill (not the fade, the Expand button or anything else) is what a tap at its centre lands on.
        const atCentre = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { tap, width: r.width, own: !!atCentre && el.contains(atCentre) };
      });
      expect(hit.tap).toBeGreaterThanOrEqual(44);
      expect(hit.width).toBeGreaterThanOrEqual(44);
      expect(hit.own).toBe(true);
      await pill.click();
      await expect(pill).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test('follow-up: pill row fades only when it can scroll', async ({ page }, info) => {
    test.skip(info.project.name !== 'iphone-393', 'the 393px check');
    const maskOf = () => page.locator('[data-pill-scroller]').evaluate((el) => {
      const cs = getComputedStyle(el);
      return cs.maskImage || cs.getPropertyValue('-webkit-mask-image');
    });
    // Full roster (All QB RB WR TE K DEF) is wider than 393 → right fade at the start.
    await openRoster(page);
    const scroller = page.locator('[data-pill-scroller]');
    await expect(scroller).toHaveAttribute('data-fade', 'right');
    expect(await maskOf()).toContain('gradient');
    // Scrolled to the end → only the left edge fades.
    await scroller.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
    await expect(scroller).toHaveAttribute('data-fade', 'left');
    // Halfway → both edges.
    await scroller.evaluate((el) => el.scrollTo({ left: (el.scrollWidth - el.clientWidth) / 2 }));
    await expect(scroller).toHaveAttribute('data-fade', 'both');

    // A league with only QB / RB → the pills fit beside Season | Last 4 → no fade at all.
    const page2 = await page.context().newPage();
    await mockApi(page2);
    await page2.route(/\/api\/myteam\/league\?/, (route) => {
      const bundle = buildSandboxBundle();
      bundle.roster = { ...bundle.roster, players: bundle.roster.players.filter((p) => ['QB', 'RB'].includes(p.position ?? '')) };
      return route.fulfill({ json: bundle });
    });
    await seedLinked(page2);
    await page2.goto('/myteam');
    await expect(page2.locator('[data-state="roster"]')).toBeVisible();
    const fits = page2.locator('[data-pill-scroller]');
    await expect(fits.getByRole('button')).toHaveCount(3);
    expect(await fits.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(fits).toHaveAttribute('data-fade', 'none');
    expect(await fits.evaluate((el) => getComputedStyle(el).maskImage)).toBe('none');
    await page2.close();
  });

  test('10: league capsule truncates a 40-character name, ≤44px tall', async ({ page }) => {
    const LONG = 'The Extremely Long Dynasty League Name X';
    expect(LONG.length).toBe(40);
    await mockApi(page);
    await page.route(/\/api\/myteam\/user\?/, (route) =>
      route.fulfill({ json: { ...USER, leagues: [{ ...LEAGUE_A, name: LONG }, LEAGUE_B] } }),
    );
    await seedLinked(page);
    await page.goto('/myteam');
    await expect(page.locator('[data-state="roster"]')).toBeVisible();
    const capsule = page.locator('[data-league-capsule]');
    await expect(capsule).toHaveAccessibleName(`League: ${LONG}. Change league`);
    expect((await box(capsule)).height).toBeLessThanOrEqual(44);
    const t = await capsule
      .locator('[data-league-name]')
      .evaluate((el) => ({ over: el.scrollWidth > el.clientWidth, ellipsis: getComputedStyle(el).textOverflow }));
    expect(t).toEqual({ over: true, ellipsis: 'ellipsis' });
    await noHorizontalScroll(page);
  });

  test('screenshot: first QB row open, Season (mockup state)', async ({ page }, info) => {
    await openRoster(page);
    await expect(page.getByRole('button', { name: 'Season', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await rowButton(page, 'Jordan Hale').click();
    await expect(page.locator('[data-state="expanded"]')).toHaveCount(1);
    const file = info.project.name === 'iphone-393' ? 'phone.png' : 'ipad.png';
    // `npm run verify` must never rewrite tracked files: it saves into the test's output folder.
    const path = process.env.PW_BASE_URL ? info.outputPath(file) : `docs/design/my-team-p4/after/${file}`;
    await page.screenshot({ path, animations: 'disabled' });
  });
});

/** P6 game-day layout (static sandbox frame — no live game needed). */
test.describe('P6 game day (sandbox)', () => {
  // /sandbox/myteam is dev-only (404 in production builds, app/sandbox/myteam/page.tsx) and CI
  // tests the production build, so this group runs only locally against `npm run dev`.
  test.skip(!!process.env.CI || !!process.env.PW_BASE_URL, 'sandbox page is dev-only (404 in production builds: CI and npm run verify)');
  const frame = (page: Page) => page.locator('[data-state="game-day"]');

  test('points beside the meter (meter never hidden), small starters total with aria-live, no total card', async ({ page }) => {
    await page.goto('/sandbox/myteam');
    const gd = frame(page);
    await expect(gd).toBeVisible();
    const hale = gd.locator('li[data-player="sb1"] > button');
    const pts = hale.locator('[data-live-points]');
    await expect(pts).toContainText('17.32');
    const meter = hale.locator('[data-meter]');
    await expect(meter).toBeVisible();
    const p = await pts.boundingBox();
    const m = await meter.boundingBox();
    expect(p && m && p.x + p.width <= m.x + 0.5).toBeTruthy(); // points LEFT of the meter, both visible
    expect(p?.width).toBeLessThanOrEqual(46.5);
    await expect(hale).toContainText('Q3 8:12'); // live clock replaces the kickoff
    await expect(gd.locator('li[data-player="sb3"] [data-live-points]')).toHaveText('—'); // not kicked off
    const total = gd.locator('section[data-section="starters"] [data-section-label] [data-starters-total]');
    await expect(total).toHaveText('31.72 PTS');
    await expect(total).toHaveAttribute('aria-live', 'polite');
    expect(await total.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeLessThanOrEqual(12);
    await expect(gd.locator('[data-live-freshness]')).toContainText('every 60s');
  });

  test('gold "+N.N" flash plays once; none under reduced motion', async ({ page }) => {
    await page.goto('/sandbox/myteam');
    const flash = frame(page).locator('li[data-player="sb1"] [data-flash]');
    await expect(flash).toHaveText('+2.6');
    const anim = await flash.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { name: cs.animationName, count: cs.animationIterationCount };
    });
    expect(anim).toEqual({ name: 'pare-flash', count: '1' });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(flash).toBeHidden();
  });
});
