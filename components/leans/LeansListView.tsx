/**
 * LeansListView — the Leans list body (Leans reorg, mockups in docs/plans/2026-11-24-leans-reorg/),
 * pure: everything arrives as props (LeansScreen fetches + builds the board). Two views:
 *
 *   Games  STRONGEST · 4 OF LAST 4 carousel → day groups of GameCards (2-across from 768px)
 *   Props  the ranked board (filter · Strongest · Solid) → past-seasons record line
 *
 * Both end with the 21+ footer. Gutter 16px, 24px from 768px. A graded week (2026-12-06) opens
 * both views with the 2-box record card (WeekRecordCard: Game leans left, Props right). It's drawn
 * once, above the view switch, so toggling Games ⇄ Props keeps the same card on screen (Kobe, 2026-12-15).
 * Both views stay built once opened — the other one is only hidden — so switching back shows it
 * exactly as it was (no rebuild, carousel spot kept).
 */

'use client';


import { useState } from 'react';
import { LIST_CARD } from '@/components/myteam/style';
import CardGrid from '@/components/ui/CardGrid';
import { propsByGame, type BoardFilter, type BoardProp, type LeansBoard } from '@/lib/leans/board';
import type { GameLeans } from '@/lib/leans/gameLean';
import { weekRecord, type GameLeanResult, type WeekRecord } from '@/lib/leans/grade';
import { LEANS_RECORD, recordText } from '@/lib/leans/record';
import type { Matchup } from '@/lib/schedule';
import MatchupCardSkeleton from '@/components/schedule/MatchupCardSkeleton';
import GameCard from './GameCard';
import type { LeansView } from './LeansHeader';
import LeansFooter from './LeansFooter';
import PropBoard from './PropBoard';
import PropCarousel, { PropCarouselSkeleton, SECTION_LABEL } from './PropCarousel';
import type { WeekGamesStatus } from './useWeekGames';
import WeekRecordCard from './WeekRecordCard';

export interface DayGroup {
  label: string;
  games: Array<{ matchup: Matchup; leans: GameLeans | null; results?: readonly GameLeanResult[] }>;
}

export function groupByDay<T extends { matchup: Matchup }>(items: readonly T[]): Array<{ label: string; games: T[] }> {
  const out: Array<{ label: string; games: T[] }> = [];
  for (const it of items) {
    const label = it.matchup.kickoff.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    const g = out.find((x) => x.label === label);
    if (g) g.games.push(it);
    else out.push({ label, games: [it] });
  }
  return out;
}

export interface LeansListViewProps {
  week: number;
  view: LeansView;
  status: WeekGamesStatus;
  groups: DayGroup[];
  /** null until the prop lines + bundle are in. */
  board: LeansBoard | null;
  propsState: 'loading' | 'ready' | 'error';
  /** Props-board Over / Under filter (from the URL). */
  side: BoardFilter;
  onSide: (f: BoardFilter) => void;
  /** The week's results (props + game leans); the card hides while nothing is graded. */
  record?: WeekRecord;
}

const NO_PROPS: readonly BoardProp[] = [];
const NO_RECORD: WeekRecord = weekRecord([], []);

const NOTE = { ...LIST_CARD, margin: 0, padding: '12px 14px', fontSize: 12, fontWeight: 600, lineHeight: 1.45, color: 'var(--subtext)' } as const;

function PropsView({ board, propsState, side, onSide }: Pick<LeansListViewProps, 'board' | 'propsState' | 'side' | 'onSide'>) {
  return (
    <>
      {board ? (
        <PropBoard board={board} filter={side} onFilter={onSide} />
      ) : (
        <p data-props-note style={NOTE}>
          {propsState === 'error' ? 'Prop lines didn’t load. Open a game to try again.' : 'Checking this week’s prop lines…'}
        </p>
      )}
      <p data-props-record style={{ margin: '0 4px', fontSize: 10.5, fontWeight: 600, lineHeight: 1.4, color: 'var(--subtext)' }}>
        How prop leans did on past seasons (book opening lines; return at the book’s prices): {recordText(LEANS_RECORD.props)}. Treat them as a read of the data, not an edge.
      </p>
    </>
  );
}

function GamesView({ week, status, groups, board, propsState }: Pick<LeansListViewProps, 'week' | 'status' | 'groups' | 'board' | 'propsState'>) {
  const perGame = board ? propsByGame(board) : new Map<string, readonly BoardProp[]>();
  return (
    <>
      {board ? <PropCarousel items={board.carousel} /> : propsState === 'loading' && <PropCarouselSkeleton />}

      {status === 'loading' && (
        <CardGrid minCard={340} maxCard={500} maxCols={2} gap={8}>
          {Array.from({ length: 4 }, (_, i) => (
            <MatchupCardSkeleton key={i} />
          ))}
        </CardGrid>
      )}

      {status === 'empty' && (
        <div className="flex flex-col items-center text-center" style={{ ...LIST_CARD, gap: 8, padding: '40px 24px' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>No games this week</div>
          <div style={{ fontSize: 12, color: 'var(--subtext)' }}>Nothing scheduled for Week {week}.</div>
        </div>
      )}

      {status === 'ready' &&
        groups.map((g) => (
          <section key={g.label} className="flex flex-col" style={{ gap: 8 }}>
            <h2 style={{ ...SECTION_LABEL, margin: '4px 0 0', color: 'var(--gold)' }}>{g.label}</h2>
            <CardGrid minCard={340} maxCard={500} maxCols={2} gap={8}>
              {g.games.map(({ matchup, leans, results }) => (
                <GameCard key={matchup.id} matchup={matchup} leans={leans} props={perGame.get(matchup.id) ?? NO_PROPS} results={results} />
              ))}
            </CardGrid>
          </section>
        ))}
    </>
  );
}

/** A view's column: shown, or kept built but hidden (`display: none` — out of layout + a11y tree). */
function Pane({ shown, children }: { shown: boolean; children: React.ReactNode }) {
  return (
    <div data-leans-pane={shown ? 'shown' : 'kept'} className="flex-col" style={{ display: shown ? 'flex' : 'none', gap: 12 }}>
      {children}
    </div>
  );
}

export default function LeansListView(props: LeansListViewProps) {
  // Build a view the first time it's opened, then keep it (switching back = no rebuild).
  const [opened, setOpened] = useState<ReadonlySet<LeansView>>(() => new Set([props.view]));
  if (!opened.has(props.view)) setOpened(new Set([...opened, props.view]));
  return (
    <div className="flex flex-col px-4 md:px-6" style={{ paddingTop: 12, gap: 12 }}>
      {/* One card for both views (same spot in the tree → React keeps it across a toggle). */}
      <WeekRecordCard week={props.week} record={props.record ?? NO_RECORD} />
      {opened.has('games') && (
        <Pane shown={props.view === 'games'}>
          <GamesView {...props} />
        </Pane>
      )}
      {opened.has('props') && (
        <Pane shown={props.view === 'props'}>
          <PropsView board={props.board} propsState={props.propsState} side={props.side} onSide={props.onSide} />
        </Pane>
      )}
      <LeansFooter />
    </div>
  );
}
