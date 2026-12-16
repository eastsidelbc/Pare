// Measures "top flash then jump" on tab returns at pare.gg. Read-only.
/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script, run with `node` */
const pw = require(require('path').resolve(process.cwd(), 'node_modules/playwright'));
const BASE = process.env.BASE || 'https://pare.gg';
const engine = process.argv[2] || 'chromium';
// Run from the repo root: node docs/plans/2026-12-16-nav-simplify/flash-probe.cjs [chromium|webkit]

async function sampler(page) {
  await page.evaluate(() => {
    window.__s = [];
    const t0 = performance.now();
    const tick = () => {
      window.__s.push([Math.round(performance.now() - t0), Math.round(window.scrollY), location.pathname]);
      if (performance.now() - t0 < 2500) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function summarize(label, s, target, rsc) {
  const back = s.filter(([, , p]) => p === s[s.length - 1][2]);
  const firstFrame = back[0];
  const topFrames = back.filter(([, y]) => Math.abs(y - target) > 40);
  const restored = back.find(([, y]) => Math.abs(y - target) <= 40);
  console.log(
    `${engine} ${label}: target ${target} | first frame on screen y=${firstFrame?.[1]} at ${firstFrame?.[0]}ms | ` +
      `wrong-spot frames ${topFrames.length} | restored at ${restored ? restored[0] + 'ms' : 'NEVER'} | ` +
      `RSC/API fetches on return ${rsc}`,
  );
}

async function tabReturn(page, tabPath, tabLabel, awayLabel, y) {
  await page.goto(BASE + tabPath, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.evaluate((y) => window.scrollTo(0, y), y);
  await page.waitForTimeout(500);
  const target = await page.evaluate(() => Math.round(window.scrollY));
  await page.locator(`nav[aria-label="Primary"] a[aria-label="${awayLabel}"]`).click();
  await page.waitForTimeout(1500);
  let rsc = 0;
  const onReq = (r) => {
    const u = r.url();
    if (r.headers()['rsc'] || u.includes('_rsc=') || u.includes('/api/')) rsc++;
  };
  page.on('request', onReq);
  await sampler(page);
  await page.locator(`nav[aria-label="Primary"] a[aria-label="${tabLabel}"]`).click();
  await page.waitForTimeout(2600);
  page.off('request', onReq);
  const s = await page.evaluate(() => window.__s);
  summarize(`${tabLabel} (via ${awayLabel})`, s, target, rsc);
}

async function backReturn(page) {
  // Home → Standings (pushed) → scroll → Back is not a tab return; use Leans list → game → Back.
  await page.goto(BASE + '/leans', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(500);
  const target = await page.evaluate(() => Math.round(window.scrollY));
  const link = page.locator('a[href^="/leans/"]').first();
  if (!(await link.count())) return console.log(`${engine} Leans Back: no game link`);
  await link.evaluate((el) => el.click());
  await page.waitForTimeout(2000);
  await sampler(page);
  await page.goBack();
  await page.waitForTimeout(2600);
  const s = await page.evaluate(() => window.__s);
  summarize('Leans list (browser Back)', s, target, 'n/a');
}

(async () => {
  const browser = await pw[engine].launch();
  const ctx = await browser.newContext({ ...pw.devices['iPhone 14 Pro'], ...(engine === 'chromium' ? {} : {}) });
  await ctx.addInitScript(() => window.localStorage.setItem('pare:favorites', JSON.stringify({ version: 1, teams: [], pin: true, glow: true, onboarded: true })));
  const page = await ctx.newPage();
  // CPU throttle (Chromium only) ≈ a mid phone.
  if (engine === 'chromium') {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await tabReturn(page, '/leaderboards', 'Leaders', 'Home', 2500);
  await tabReturn(page, '/leans', 'Leans', 'Leaders', 1200);
  await tabReturn(page, '/', 'Home', 'Leaders', 1500);
  await tabReturn(page, '/myteam', 'Fantasy', 'Home', 300);
  await backReturn(page);
  await browser.close();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
