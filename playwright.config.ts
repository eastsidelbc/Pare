/**
 * Playwright. Three modes:
 * - Local (Kobe's dev box): runs against the dev server on :4000, reusing one that's
 *   already up (`reuseExistingServer`), else starting `npm run dev`.
 * - CI (`CI` env set by GitHub Actions, `e2e` job in .github/workflows/ci.yml): builds and
 *   starts the PRODUCTION app on a throwaway runner, never reuses a server, so every push is
 *   browser-tested on the real build before it reaches the Mac mini.
 * - Verify (`PW_BASE_URL` set by scripts/verify.mjs): a production build that verify already
 *   started on its own port (3100), so no web server here; the dev server is never touched.
 * My Team specs mock /api/myteam/* with synthetic fixtures (e2e/myteam.spec.ts), so no Sleeper calls.
 * Never run this on the Mac mini: :4000 there is production.
 */
import { defineConfig } from '@playwright/test';

const isCI = !!process.env.CI;
const external = process.env.PW_BASE_URL;

export default defineConfig({
  testDir: './e2e',
  // A stray .only can never quietly shrink the gate.
  forbidOnly: true,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  // Prod builds (verify, CI) run spec files in parallel: verify 4 workers (5.2 → 2.0 min, 2026-12-16),
  // CI 2 (the 4-vCPU runner also builds and serves the app). Dev stays at 1: Turbopack dev compiles
  // routes on first hit, and parallel cold hits just time out.
  workers: external ? 4 : isCI ? 2 : 1,
  // CI also writes an HTML report, uploaded as a run artifact when a test fails.
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: external ?? 'http://localhost:4000',
    trace: 'retain-on-failure',
    browserName: 'chromium',
  },
  projects: [
    { name: 'iphone-393', use: { viewport: { width: 393, height: 759 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
    { name: 'ipad-834', use: { viewport: { width: 834, height: 1194 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
    // WebKit (iOS Safari's engine) for the navigation contract only. Local + verify only: CI
    // installs Chromium alone, and adding WebKit there means editing the workflow file.
    ...(isCI
      ? []
      : [
          { name: 'iphone-393-webkit', testMatch: /navigation\.spec\.ts/, use: { browserName: 'webkit' as const, viewport: { width: 393, height: 759 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
          { name: 'ipad-834-webkit', testMatch: /navigation\.spec\.ts/, use: { browserName: 'webkit' as const, viewport: { width: 834, height: 1194 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
        ]),
  ],
  webServer: external
    ? undefined
    : isCI
    ? {
        command: 'npm run build && npm run start',
        url: 'http://localhost:4000',
        reuseExistingServer: false,
        timeout: 300_000, // build + start on a cold runner
      }
    : {
        command: 'npm run dev',
        url: 'http://localhost:4000',
        reuseExistingServer: true,
        timeout: 180_000,
      },
});
