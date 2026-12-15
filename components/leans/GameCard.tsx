/**
 * GameCard — one game in the Leans Games view (Leans reorg, mockup iphone-games.png): Home's
 * Frame Row card (MatchupCard, untouched — spread + O/U in its centre, as on Home) + one 48px
 * row: the lean pill, and "N props ⌄" (the game's leaning props) which opens them right under
 * the card (board rows, Strongest first; 2026-12-02 — before, it switched to the Props tab). All
 * inside ONE Frame Row frame (1.5px team-color fade, radius 14, subtle side glow — design-system
 * §9.1); MatchupCard's own frame is switched off by `.leans-frame-card`.
 *
 * Tap the card → the game screen (where the three checks live). Tap a prop row → the prop.
 * Final game: a result chip next to the pill grades the lean the pill shows (2026-12-06).
 */

'use client';

import { useId, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import MatchupCard from '@/components/schedule/MatchupCard';
import { getMatchupPalettes } from '@/lib/teamColors';
import { useViewState } from '@/lib/navigation/viewState';
import { leanText } from '@/lib/leans/copy';
import type { BoardProp } from '@/lib/leans/board';
import type { GameLeanResult } from '@/lib/leans/grade';
import type { GameLeans } from '@/lib/leans/gameLean';
import type { Matchup } from '@/lib/schedule';
import LeanPill from './LeanPill';
import { BoardRow } from './PropBoard';
import { GOLD_EDGE, resultColor, ResultIcon } from './ResultBlock';

export const gameHref = (id: string) => `/leans/${encodeURIComponent(id)}`;

export interface GameCardProps {
  matchup: Matchup;
  leans: GameLeans | null;
  /** This game's leaning props, board order (OUT players excluded). Empty hides the button. */
  props: readonly BoardProp[];
  /** Graded leans of a final game (lib/leans/grade.ts); the chip shows the one the pill shows. */
  results?: readonly GameLeanResult[];
}

const LINE_WORD = { total: 'total', spread: 'spread', moneyline: 'moneyline' } as const;

/** "✓ 51" (gold, solid) / "✕ lost by 4" (slate outline) / "push 44" next to the lean pill. */
function ResultChip({ r }: { r: GameLeanResult }) {
  const hit = r.kind === 'hit';
  const word = hit ? 'Hit' : r.kind === 'miss' ? 'Miss' : 'Push';
  return (
    <span
      role="img"
      data-game-result={r.kind}
      aria-label={`${word}: ${LINE_WORD[r.line]} ${r.text}`}
      className="inline-flex flex-none items-center whitespace-nowrap tabular-nums"
      style={{
        gap: 4,
        height: 26,
        padding: '0 8px',
        boxSizing: 'border-box',
        borderRadius: 'var(--radius-md)',
        fontSize: 11.5,
        fontWeight: 800,
        ...(hit
          ? { color: 'var(--bg-deep)', background: 'var(--gold)', border: `1px solid ${GOLD_EDGE}` }
          : { color: resultColor(r.kind), border: `1px ${r.kind === 'push' ? 'dashed' : 'solid'} var(--matchup-track)` }),
      }}
    >
      <ResultIcon kind={r.kind} size={12} />
      {r.kind === 'push' ? `push ${r.text}` : r.text}
    </span>
  );
}

export default function GameCard({ matchup, leans, props, results = [] }: GameCardProps) {
  const router = useRouter();
  // Kept for the session (contract rule 6): an open props list changes the page's height, so Back
  // from one of its props must find it open or the saved spot lands on other cards.
  const [open, setOpen] = useViewState(`leans:game-props:${matchup.id}`, false);
  const listId = useId();
  const propCount = props.length;
  const { a, b } = useMemo(() => getMatchupPalettes(matchup.away.name, matchup.home.name), [matchup.away.name, matchup.home.name]);

  const head = leans?.headline;
  const headResult = head ? results.find((r) => r.line === head.line) ?? null : null;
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
            <span className="flex min-w-0 items-center overflow-hidden" style={{ gap: 6 }}>
              <LeanPill verdict={pill.verdict} text={pill.text} />
              {headResult && <ResultChip r={headResult} />}
            </span>
          ) : (
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--subtext)' }}>Checking the data…</span>
          )}
          {propCount > 0 && (
            <button
              type="button"
              data-props-link
              aria-expanded={open}
              aria-controls={listId}
              onClick={() => setOpen(!open)}
              className="flex flex-none items-center touch-optimized active:opacity-70"
              style={{ height: 44, gap: 4, padding: '0 8px', fontSize: 13, fontWeight: 600, color: 'var(--gold-bright)' }}
            >
              {propCount} {propCount === 1 ? 'prop' : 'props'}
              <ChevronDown
                size={15}
                strokeWidth={2.4}
                aria-hidden
                style={{ transition: 'transform .18s ease', transform: open ? 'rotate(180deg)' : 'none' }}
              />
            </button>
          )}
        </div>
        {open && propCount > 0 && (
          <div id={listId} data-game-props style={{ borderTop: '1px solid var(--hairline)', background: 'var(--card-deep-mid)' }}>
            {props.map((r, i) => (
              <BoardRow key={r.e.prop.id} r={r} rank={i + 1} showGame={false} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
