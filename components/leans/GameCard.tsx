/**
 * GameCard — one game in the Leans Games view (Leans reorg, mockup iphone-games.png): Home's
 * Frame Row card (MatchupCard, untouched — spread + O/U in its centre, as on Home) + one 48px
 * row: the lean pill, and "N props ›" (the game's leaning props) which switches to the Props
 * tab. All inside ONE Frame Row frame (1.5px team-color fade, radius 14, subtle side glow —
 * design-system §9.1); MatchupCard's own frame is switched off by `.leans-frame-card`.
 *
 * Tap the card → the game screen (where the three checks live).
 */

'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import MatchupCard from '@/components/schedule/MatchupCard';
import { getMatchupPalettes } from '@/lib/teamColors';
import { leanText } from '@/lib/leans/copy';
import type { GameLeans } from '@/lib/leans/gameLean';
import type { Matchup } from '@/lib/schedule';
import LeanPill from './LeanPill';

export const gameHref = (id: string) => `/leans/${encodeURIComponent(id)}`;

export interface GameCardProps {
  matchup: Matchup;
  leans: GameLeans | null;
  /** Leaning props in this game (OUT players excluded). 0 hides the link. */
  propCount: number;
  onProps: () => void;
}

export default function GameCard({ matchup, leans, propCount, onProps }: GameCardProps) {
  const router = useRouter();
  const { a, b } = useMemo(() => getMatchupPalettes(matchup.away.name, matchup.home.name), [matchup.away.name, matchup.home.name]);

  const head = leans?.headline;
  const ctx = {
    awayTeam: matchup.away.abbr,
    homeTeam: matchup.home.abbr,
    withNumber: true,
    total: matchup.odds?.overUnder ?? null,
    spreadLine: matchup.odds?.spreadLine ?? null,
  };
  const pill = head
    ? { verdict: head.result.verdict, text: leanText(head.result, { ...ctx, kind: head.line }) }
    : { verdict: leans?.notEnough ? ('not-enough' as const) : ('none' as const), text: leans?.notEnough ? 'Not enough games yet' : 'No lean' };

  return (
    <div
      style={{
        padding: 1.5,
        borderRadius: 'var(--radius-lg)',
        background: `linear-gradient(90deg, ${a.line}, var(--frame-mid) 50%, ${b.line})`,
        boxShadow: `-9px 0 14px -10px rgba(${a.rgb}, 0.25), 9px 0 14px -10px rgba(${b.rgb}, 0.25)`,
      }}
    >
      <div
        className="overflow-hidden"
        style={{
          borderRadius: 'calc(var(--radius-lg) - 1.5px)',
          background: 'linear-gradient(90deg, var(--card-deep-a), var(--card-deep-mid) 50%, var(--card-deep-b))',
        }}
      >
        <div className="leans-frame-card">
          <MatchupCard matchup={matchup} mode="link" onToggle={() => router.push(gameHref(matchup.id))} />
        </div>
        <div className="flex items-center justify-between" style={{ gap: 8, height: 48, padding: '0 8px 0 14px', borderTop: '1px solid var(--hairline)' }}>
          {leans ? (
            <LeanPill verdict={pill.verdict} text={pill.text} />
          ) : (
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--subtext)' }}>Checking the data…</span>
          )}
          {propCount > 0 && (
            <button
              type="button"
              data-props-link
              onClick={onProps}
              className="flex-none touch-optimized active:opacity-70"
              style={{ height: 44, padding: '0 8px', fontSize: 13, fontWeight: 600, color: 'var(--gold-bright)' }}
            >
              {propCount} {propCount === 1 ? 'prop' : 'props'} ›
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
