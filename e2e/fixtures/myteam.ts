/**
 * My Team API mocks for e2e (used by myteam.spec.ts and navigation.spec.ts): /api/myteam/* answers
 * with the synthetic sandbox bundle (no real user data, no Sleeper calls).
 */
import type { Page } from '@playwright/test';
import { buildSandboxBundle, SANDBOX_LEAGUES } from '../../lib/myteam/sandboxBundle';

export const [LEAGUE_A, LEAGUE_B] = SANDBOX_LEAGUES;
export const USER_ID = '100000000000000001';
export const USER = {
  user: { provider: 'sleeper', userId: USER_ID, username: 'user_1', displayName: 'User 1' },
  season: 2026,
  leagues: SANDBOX_LEAGUES,
};

export async function mockApi(page: Page) {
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
export async function seedLinked(page: Page) {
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
