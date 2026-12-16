/**
 * FantasyBoards — the Fantasy section (client), with an embedded Total | PPG toggle.
 *
 * The server sends up to 50 candidates per board (scored by total points). This
 * component re-ranks per mode: Total shows the top 25 by season points; PPG shows
 * the top 25 by points per game, filtered to players with enough games so a
 * one-game fluke can't top the board.
 *
 * Look (§9.3): a plain "D1 · Gold rule" FANTASY label like every other section, with
 * the same glass TOT | PPG capsule as the Standings header (30px drawn, 44px tap area,
 * sliding gold pill — `ActivePill` 'fantasy-mode') on the right. Not sticky, no position switcher — all six boards show (Kobe, R3).
 */

'use client';

import { useMemo } from 'react';
import { LayoutGroup } from 'framer-motion';
import type { LeaderBoard, LeaderRow } from '@/lib/leaders';
import LeaderCard from './LeaderCard';
import CardGrid from '@/components/ui/CardGrid';
import ActivePill from '@/components/ui/ActivePill';
import { BELOW_HEADER } from './currentSection';
import { GlassLabel, glassCapsule } from '@/components/ui/glassControl';
import { LEADER_GRID } from './grid';
import { useViewState } from '@/lib/navigation/viewState';

const DISPLAY_COUNT = 25;
type Mode = 'total' | 'ppg';

const MODES: ReadonlyArray<{ id: Mode; label: string; long: string }> = [
  { id: 'total', label: 'TOT', long: 'Total points' },
  { id: 'ppg', label: 'PPG', long: 'Points per game' },
];

export default function FantasyBoards({ boards, label, id }: { boards: LeaderBoard[]; label: string; id?: string }) {
  // Kept for the session (navigation contract rule 6): leave Leaders and come back → same mode.
  const [mode, setMode] = useViewState<Mode>('leaders:fantasy', 'total');

  // Min games for PPG — half the deepest player's game count (rounded up), so a
  // single big game can't crown someone. Early season this is naturally small.
  const minGames = useMemo(() => {
    let max = 0;
    for (const b of boards) for (const r of b.leaders) max = Math.max(max, r.games ?? 0);
    return Math.max(1, Math.ceil(max / 2));
  }, [boards]);

  const view = useMemo<LeaderBoard[]>(() => {
    return boards.map((b) => {
      const rows: LeaderRow[] = b.leaders
        .filter((r) => (mode === 'ppg' ? (r.games ?? 0) >= minGames : true))
        .map((r) => {
          const v = mode === 'ppg' ? r.perGame ?? 0 : r.value;
          return { ...r, value: v, displayValue: v.toFixed(1) };
        })
        .sort((a, z) => z.value - a.value)
        .slice(0, DISPLAY_COUNT);
      return { ...b, leaders: rows };
    });
  }, [boards, mode, minGames]);

  return (
    <section id={id} className="mb-4" style={{ scrollMarginTop: BELOW_HEADER }}>
      <div className="mb-2 mt-1 flex items-center gap-2">
        <span
          className="whitespace-nowrap"
          style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--gold-bright)' }}
        >
          {label}
        </span>
        <span className="h-px flex-1" style={{ background: 'var(--hairline)' }} />
        <LayoutGroup id="fantasy-mode">
          <div
            role="group"
            aria-label="Fantasy points"
            className="flex flex-none items-center rounded-full"
            style={glassCapsule}
          >
            {MODES.map(({ id: m, label: text, long }) => {
              const on = m === mode;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={on}
                  aria-label={long}
                  onClick={() => setMode(m)}
                  // pare-hit44: looks 30px tall, taps like 44px (Apple HIG).
                  className="pare-hit44 touch-optimized relative rounded-full px-3 active:opacity-70"
                  style={{ height: 30, fontSize: '11.5px' }}
                >
                  {on && <ActivePill layoutId="fantasy-mode" />}
                  <GlassLabel active={on}>{text}</GlassLabel>
                </button>
              );
            })}
          </div>
        </LayoutGroup>
      </div>

      <CardGrid {...LEADER_GRID}>
        {view.map((b) => (
          <LeaderCard key={b.key} board={b} />
        ))}
      </CardGrid>
    </section>
  );
}
