import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Logos vs names is ONE switch (config/teamIdentity.ts). It only works if every team logo is drawn
 * by <TeamIdentity>, so any other file that reaches for a logo directly fails here.
 */
const ROOTS = ['app', 'components'];
const ALLOWED = 'components/ui/TeamIdentity.tsx';
/**
 * Our local SVGs, their path helper, the ESPN / Sleeper team-logo CDNs, and the `teamLogo` URL that
 * leaderboard rows carry (lib/leaders.ts, lib/fantasy.ts: data only, no screen draws it).
 */
const DIRECT_LOGO = /nfl-logos|teamLogoSrc|teamlogos|team_logos|\bteamLogo\b/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sourceFiles(p);
    return /\.(tsx?|css)$/.test(e.name) ? [p] : [];
  });
}

describe('logo switch guard', () => {
  const users = ROOTS.flatMap(sourceFiles).filter((f) => DIRECT_LOGO.test(readFileSync(join(process.cwd(), f), 'utf8')));

  it('only <TeamIdentity> draws team logos', () => expect(users).toEqual([ALLOWED]));
});
