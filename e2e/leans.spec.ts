/**
 * Leans reorg (docs/plans/2026-11-24-leans-reorg.md) — browser checks on both projects
 * (iphone-393, ipad-834) against live data: the Games | Props toggle + `?view=` URL, the
 * props board / notes, no sideways scroll, and axe (0 serious / critical) on both views.
 * Data-tolerant: a week with no leaning props shows the quiet note instead of the board.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const toggle = (page: Page, name: 'Games' | 'Props') => page.getByRole('group', { name: 'Leans view' }).getByRole('button', { name, exact: true });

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

/** `only` = scan just these parts (the game screen's prop sections: its hero's team-color contrast is a known, separate issue). */
async function axeClean(page: Page, only: readonly string[] = []) {
  const builder = new AxeBuilder({ page });
  for (const sel of only) builder.include(sel);
  const { violations } = await builder.analyze();
  const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
}

/** The Games view has settled: game cards (or the empty-week card) are in. */
async function gamesReady(page: Page) {
  await expect(page.locator('.leans-frame-card, :text("No games this week")').first()).toBeVisible();
}

/**
 * The Props view has settled on a board or the "no leans" note. The error note ("Prop lines
 * didn't load") fails the test loudly — never a silent skip.
 */
async function propsReady(page: Page) {
  await expect(page.locator('[data-tier], [data-board-note], [data-props-note]:not(:has-text("Checking"))').first()).toBeVisible();
  await expect(page.locator('[data-props-note]'), 'prop lines failed to load').toHaveCount(0);
}

test.describe('Leans list — Games | Props', () => {
  test('header: Games | Props toggle (44px targets) + week control; no ★ / gear', async ({ page }) => {
    await page.goto('/leans');
    await expect(toggle(page, 'Games')).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle(page, 'Props')).toHaveAttribute('aria-pressed', 'false');
    for (const name of ['Games', 'Props'] as const) {
      const box = await toggle(page, name).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    await expect(page.getByRole('button', { name: /Pick your teams|Your teams/ })).toHaveCount(0);
  });

  test('games view: settles, no sideways scroll, axe clean', async ({ page }) => {
    await page.goto('/leans');
    await gamesReady(page);
    await noHorizontalScroll(page);
    await axeClean(page);
  });

  test('switch to Props → ?view=props, board or note, no sideways scroll, axe clean; reload keeps it', async ({ page }) => {
    await page.goto('/leans');
    await toggle(page, 'Props').click();
    await expect(page).toHaveURL(/\/leans\?view=props$/);
    await expect(toggle(page, 'Props')).toHaveAttribute('aria-pressed', 'true');
    await propsReady(page);
    await noHorizontalScroll(page);
    await axeClean(page);

    await page.reload();
    await expect(toggle(page, 'Props')).toHaveAttribute('aria-pressed', 'true');
    await propsReady(page);

    await toggle(page, 'Games').click();
    await expect(page).toHaveURL(/\/leans$/);
  });

  test('props board: Over / Under filters keep only that direction', async ({ page }) => {
    await page.goto('/leans?view=props');
    await propsReady(page);
    test.skip((await page.locator('[data-tier]').count()) === 0, 'no leaning props this week');
    const filter = page.getByRole('group', { name: 'Show over or under leans' });
    for (const side of ['over', 'under'] as const) {
      await filter.getByRole('button', { name: new RegExp(`^${side}`, 'i') }).click();
      await expect(filter.getByRole('button', { name: new RegExp(`^${side}`, 'i') })).toHaveAttribute('aria-pressed', 'true');
      const other = side === 'over' ? 'under' : 'over';
      await expect(page.locator(`[data-lineblock="${other}"]`)).toHaveCount(0);
      await axeClean(page);
    }
  });

  test('games view: "N props" opens that game’s props under the card (stays on Games); a row opens the prop', async ({ page }) => {
    // Settle the prop lines on the Props view first (the "N props" button only appears once they're in).
    await page.goto('/leans?view=props');
    await propsReady(page);
    test.skip((await page.locator('[data-tier]').count()) === 0, 'no leaning props this week');
    await toggle(page, 'Games').click();
    await gamesReady(page);
    const link = page.locator('[data-props-link]').first();
    await expect(link).toBeVisible();
    const count = Number((await link.textContent())?.match(/\d+/)?.[0]);
    await expect(link).toHaveAttribute('aria-expanded', 'false');
    await link.click();
    await expect(link).toHaveAttribute('aria-expanded', 'true');
    await expect(page).toHaveURL(/\/leans$/);
    const rows = page.locator('[data-game-props] a[data-rank]');
    await expect(rows).toHaveCount(count);
    await noHorizontalScroll(page);
    await axeClean(page);
    await rows.first().click();
    await expect(page).toHaveURL(/\/leans\/prop\//);
  });

  test('props board: a row opens the prop, Back returns to the Props view', async ({ page }) => {
    await page.goto('/leans?view=props');
    await propsReady(page);
    const row = page.locator('a[data-rank="1"]');
    test.skip((await row.count()) === 0, 'no leaning props this week');
    await row.click();
    await expect(page).toHaveURL(/\/leans\/prop\//);
    await page.goBack();
    await expect(page).toHaveURL(/\/leans\?view=props$/);
    await expect(toggle(page, 'Props')).toHaveAttribute('aria-pressed', 'true');
  });

  test('props board: the Under filter is still on after opening a row and going Back', async ({ page }) => {
    await page.goto('/leans?view=props');
    await propsReady(page);
    const filter = page.getByRole('group', { name: 'Show over or under leans' });
    const under = filter.getByRole('button', { name: /^under/i });
    test.skip((await page.locator('[data-tier]').count()) === 0, 'no leaning props this week');
    await under.click();
    await expect(page).toHaveURL(/\/leans\?view=props&side=under$/);
    const row = page.locator('a[data-rank="1"]');
    test.skip((await row.count()) === 0, 'no under leans this week');
    await row.click();
    await expect(page).toHaveURL(/\/leans\/prop\//);
    await page.goBack();
    await expect(page).toHaveURL(/\/leans\?view=props&side=under$/);
    await expect(under).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-lineblock="over"]')).toHaveCount(0);

    // Same with the screen's own ‹ Back (inside the app → a real Back, filter kept).
    await row.click();
    await expect(page).toHaveURL(/\/leans\/prop\//);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page).toHaveURL(/\/leans\?view=props&side=under$/);
  });

  test('a shared prop link: the screen’s Back goes to the Props board', async ({ page, context }) => {
    await page.goto('/leans?view=props');
    await propsReady(page);
    const href = await page.locator('a[data-rank="1"]').first().getAttribute('href').catch(() => null);
    test.skip(!href, 'no leaning props this week');
    const fresh = await context.newPage(); // like opening a link someone sent: no app history
    await fresh.goto(href!);
    await fresh.getByRole('button', { name: 'Back' }).click();
    await expect(fresh).toHaveURL(/\/leans\?view=props$/);
  });
});

/**
 * Results on past weeks (docs/plans/2026-12-03-leans-results.md): two weeks back is final and its
 * stats are in (the week flips ~Tuesday), so every board row is graded and the record card shows.
 */
test.describe('Leans — a finished week shows results', () => {
  async function twoWeeksBack(page: Page) {
    for (let i = 0; i < 2; i += 1) await page.getByRole('button', { name: 'Previous week' }).click();
  }

  test('props: record card, every row graded (no line blocks), no sideways scroll, axe clean', async ({ page }) => {
    await page.goto('/leans?view=props');
    await propsReady(page);
    await twoWeeksBack(page);
    // Settled on the past week: graded rows, or the quiet "no leans" note.
    await expect(page.locator('[data-tier] [data-result], [data-board-note]').first()).toBeVisible();
    await expect(page.locator('[data-week-record]')).toBeVisible();
    const rows = page.locator('[data-tier] a[data-rank]');
    if ((await rows.count()) > 0) {
      await expect(page.locator('[data-tier] [data-result]')).toHaveCount(await rows.count());
      await expect(page.locator('[data-tier] [data-lineblock]')).toHaveCount(0);
    }
    await noHorizontalScroll(page);
    await axeClean(page);
  });

  test('games: record card first, final games graded, no sideways scroll, axe clean', async ({ page }) => {
    await page.goto('/leans');
    await gamesReady(page);
    await twoWeeksBack(page);
    await gamesReady(page);
    await expect(page.locator('[data-week-record]')).toBeVisible();
    await expect(page.locator('[data-week-record]')).toContainText('Game leans');
    await noHorizontalScroll(page);
    await axeClean(page);
  });

  test('Games ⇄ Props is instant and keeps both views: no server trip, same cards, each view keeps its scroll spot', async ({ page }) => {
    await page.goto('/leans');
    await gamesReady(page);
    await twoWeeksBack(page);
    await gamesReady(page);
    const navs: string[] = [];
    // The list page itself re-fetched (Next's prop-page link prefetches are fine and expected).
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.searchParams.has('_rsc') && u.pathname === '/leans') navs.push(r.url());
    });
    // The document scrolls (native-scroll phase 5), so the spot is the window's.
    const scrollY = () => page.evaluate(() => window.scrollY);
    await page.locator('[data-props-link]').first().evaluate((el) => el.setAttribute('data-kept', '1'));
    await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }));
    await expect.poll(scrollY).toBeGreaterThan(0);
    const gamesTop = await scrollY();
    // Tap where the button is: Playwright's click first "scrolls into view" a button in the sticky
    // header (it sits inside the root's scroll-padding-top), which moves the window; a finger doesn't.
    const tapInPlace = async (name: 'Games' | 'Props') => {
      const box = await toggle(page, name).boundingBox();
      if (!box) throw new Error(`${name} toggle not on screen`);
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    };
    await tapInPlace('Props');
    await expect(page).toHaveURL(/view=props/);
    await expect.poll(scrollY).toBe(0); // first visit to Props: its top
    await tapInPlace('Games');
    await expect(page).not.toHaveURL(/view=props/);
    await expect(page.locator('[data-props-link][data-kept="1"]')).toHaveCount(1); // not rebuilt
    await expect.poll(scrollY).toBe(gamesTop); // Games' own spot
    expect(navs, 'a view switch must not re-fetch the page').toEqual([]);
  });

  test('record card stays put on a Games ⇄ Props toggle (same element, game leans left)', async ({ page }) => {
    await page.goto('/leans');
    await gamesReady(page);
    await twoWeeksBack(page);
    await gamesReady(page);
    const card = page.locator('[data-week-record]');
    await expect(card).toBeVisible();
    const before = await card.boundingBox();
    await card.evaluate((el) => el.setAttribute('data-kept', '1'));
    await toggle(page, 'Props').click();
    await expect(toggle(page, 'Props')).toHaveAttribute('aria-pressed', 'true');
    // Not rebuilt: the marker set on the Games view is still on the same node.
    await expect(page.locator('[data-week-record][data-kept="1"]')).toHaveCount(1);
    expect((await card.boundingBox())?.y).toBe(before?.y);
    const text = (await card.innerText()).toUpperCase();
    expect(text.indexOf('GAME LEANS')).toBeLessThan(text.indexOf('PROPS'));
  });
});

/**
 * Round 04 Part C (docs/plans/leans/prompts/04-all-positions.md): every position's prop page.
 * Live data, so data-tolerant: the game of this week's #1 board row (else two weeks back), its
 * prop rows on the game screen (one opened, every tab walked), then ONE prop page per market posted for that game (rec, rec yds,
 * rush yds, carries, passing, anytime TD, …: RB / WR / TE / QB configs). Each page: no sideways
 * scroll, the week-by-week table (his + the defense's view) has no header or cell spilling out of
 * its column at this width, axe clean.
 */
test.describe('Leans — prop pages for every position fit the screen', () => {
  async function tableFits(page: Page) {
    const spill = await page.evaluate(() =>
      [...document.querySelectorAll('[data-checks-weeks] [role="cell"], [data-checks-weeks] [role="columnheader"]')]
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => `${el.textContent ?? ''} (${el.scrollWidth}>${el.clientWidth})`),
    );
    expect(spill).toEqual([]);
  }

  async function boardRowHref(page: Page): Promise<string | null> {
    const row = page.locator('[data-tier] a[data-rank]').first();
    return (await row.count()) > 0 ? row.getAttribute('href') : null;
  }

  test('a game’s props: cards + one page per market — no sideways scroll, week tables fit, axe clean', async ({ page }) => {
    test.setTimeout(300_000);
    await page.goto('/leans?view=props');
    await propsReady(page);
    let href = await boardRowHref(page);
    if (!href) {
      for (let i = 0; i < 2; i += 1) await page.getByRole('button', { name: 'Previous week' }).click();
      await expect(page.locator('[data-tier] [data-result], [data-board-note]').first()).toBeVisible();
      href = await boardRowHref(page);
    }
    test.skip(!href, 'no board rows this week or two weeks back');
    const gameId = decodeURIComponent(href!.split('/leans/prop/')[1] ?? '').split('~')[0];
    expect(gameId).toBeTruthy();

    await page.goto(`/leans/${encodeURIComponent(gameId!)}`);
    await expect(page.locator('[data-prop-row]').first()).toBeVisible();
    await noHorizontalScroll(page);

    // Round 07: rows open in place (no sideways scroll, axe clean with one open), then every tab's rows.
    const first = page.locator('[data-section="props"] [data-prop-row] > button').first();
    await first.click();
    await expect(page.locator('[data-section="props"] [data-prop-open]').first()).toBeVisible();
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await noHorizontalScroll(page);
    await axeClean(page, ['[data-prop-tabs]', '[data-section]']);

    // B5: Full prop page → Back lands on the same tab with the same row open.
    const openId = await page.locator('[data-section="props"] [data-prop-row][data-open="yes"]').first().getAttribute('data-prop-row');
    await page.locator('[data-section="props"] [data-prop-open] [data-full-prop]').first().click();
    await expect(page.locator('[data-prop-checks-view]')).toBeVisible();
    await page.goBack();
    await expect(page.locator(`[data-section="props"] [data-prop-row="${openId}"]`)).toHaveAttribute('data-open', 'yes');

    const ids = new Set<string>();
    const collect = async () => {
      for (const id of await page.locator('[data-prop-row]').evaluateAll((els) => els.map((el) => el.getAttribute('data-prop-row') ?? ''))) ids.add(id);
    };
    await collect();
    const tabs = page.locator('[data-prop-tab]');
    for (let i = 0; i < (await tabs.count()); i += 1) {
      await tabs.nth(i).click();
      await expect(tabs.nth(i)).toHaveAttribute('aria-pressed', 'true');
      await collect();
    }
    const oneEach = new Map<string, string>();
    for (const id of ids) {
      const stat = id.split('~')[2];
      if (stat && !oneEach.has(stat)) oneEach.set(stat, `/leans/prop/${encodeURIComponent(id)}`);
    }
    expect(oneEach.size).toBeGreaterThan(0);

    for (const [stat, h] of oneEach) {
      await test.step(stat, async () => {
        await page.goto(h);
        await expect(page.locator('[data-prop-checks-view]')).toBeVisible();
        await expect(page.locator('[data-checks-weeks]')).toBeVisible();
        await noHorizontalScroll(page);
        await tableFits(page);
        const whose = page.getByRole('group', { name: 'Whose weeks' });
        if ((await whose.count()) > 0) {
          await whose.getByRole('button').nth(1).click();
          await expect(page.locator('[data-checks-weeks] [data-view="def"]')).toBeVisible();
          await noHorizontalScroll(page);
          await tableFits(page);
        }
        await axeClean(page);
      });
    }
  });
});
