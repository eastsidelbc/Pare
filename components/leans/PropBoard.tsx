/**
 * PropBoard — the Props view (mockups iphone-props*.png, ipad-props.png): an All · ↑ Over ·
 * ↓ Under filter with a 6px split bar, then two tiers — STRONGEST · 4 OF LAST 4 (gold edge +
 * soft gold glow) and SOLID · 3 OF LAST 4 — of 64px rows numbered 1…N across both. Rows open the
 * prop. Side by side from 768px. Pure view: the board arrives built (lib/leans/board.ts).
 */

'use client';

import Link from 'next/link';
import { INJURY_COLOR, INJURY_LABEL, LIST_CARD, posColors } from '@/components/myteam/style';
import { filterBoard, gameLabel, splitShare, tierLabel, type BoardFilter, type BoardProp, type LeansBoard } from '@/lib/leans/board';
import { shortPlayerName } from '@/lib/playerName';
import HitDots from './HitDots';
import LineBlock from './LineBlock';
import ResultBlock, { dimsRow } from './ResultBlock';
import { DIRECTION, DirArrow } from './direction';
import { SECTION_LABEL } from './PropCarousel';
import { propHref } from './propLinks';

const GOLD_TINT = 'color-mix(in srgb, var(--gold-bright) 10%, transparent)';

function FilterButton({ label, count, on, color, tint, side, onClick }: { label: string; count: number; on: boolean; color: string; tint: string; side?: 'over' | 'under'; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="flex items-center justify-center touch-optimized active:opacity-80"
      style={{
        height: 44,
        gap: 5,
        borderRadius: 'var(--radius-md)',
        fontSize: 13,
        fontWeight: 800,
        ...(on ? { color, background: tint, border: `1.5px solid ${color}` } : { color: 'var(--subtext)', background: 'var(--card-deep-mid)', border: '1px solid var(--matchup-track)' }),
      }}
    >
      {side && <DirArrow side={side} size={14} />}
      {label}
      {/* Count in the button's own color at weight 600 (the mockup's 75% opacity failed contrast on the red tint). */}
      <span style={{ fontWeight: 600 }}>{count}</span>
    </button>
  );
}

function InjuryTag({ tag }: { tag: 'Q' | 'D' }) {
  return (
    <span
      data-injury={tag}
      title={INJURY_LABEL[tag]}
      aria-label={INJURY_LABEL[tag]}
      className="ml-1 inline-flex items-center justify-center rounded-full align-middle"
      style={{ minWidth: 17, height: 15, padding: '0 3px', fontSize: 10, fontWeight: 900, lineHeight: 1, color: 'var(--bg-deep)', background: INJURY_COLOR[tag] }}
    >
      {tag}
    </span>
  );
}

/**
 * One ranked row → the prop. `showGame` off inside a game card (the card already names the game).
 * Graded (past week): the result block replaces the line block; a miss / DNP dims the name.
 */
export function BoardRow({ r, rank, showGame = true }: { r: BoardProp; rank: number; showGame?: boolean }) {
  const { prop, player } = r.e;
  const injury = player?.injury === 'Q' || player?.injury === 'D' ? player.injury : null;
  const perfect = r.hits === r.games;
  return (
    <Link
      href={propHref(prop.id)}
      data-rank={rank}
      className="grid items-center touch-optimized active:opacity-80"
      style={{ gridTemplateColumns: '22px minmax(0, 1fr) 92px', gap: 10, height: 64, padding: '0 12px', borderTop: rank > 1 ? '1px solid var(--hairline)' : undefined }}
    >
      <span className="text-right tabular-nums" style={{ fontSize: 12, fontWeight: 800, color: rank <= 3 ? 'var(--gold)' : 'var(--subtext)' }}>
        {rank}
      </span>
      <span className="flex min-w-0 flex-col" style={{ gap: 4, lineHeight: 1.2 }}>
        <span className="truncate" style={{ fontSize: 14, fontWeight: 700, color: dimsRow(r.result) ? 'var(--subtext)' : 'var(--text)' }} title={prop.playerName}>
          <span style={{ fontSize: 11, fontWeight: 800, color: posColors(prop.position).fg }}>{prop.position}</span>{' '}
          {prop.playerName.length > 15 ? shortPlayerName(prop.playerName) : prop.playerName}
          {injury && <InjuryTag tag={injury} />}
        </span>
        <span className="flex items-center whitespace-nowrap" style={{ gap: 6, fontSize: 12, color: 'var(--subtext)' }}>
          <HitDots hits={r.e.lean?.hits ?? []} side={r.side} variant="compact" />
          <span className="tabular-nums" style={{ fontSize: 11, fontWeight: 800, color: perfect ? 'var(--gold)' : 'var(--subtext)' }}>
            {r.hits}/{r.games}
          </span>
          {showGame && <span className="truncate">· {gameLabel(prop)}</span>}
        </span>
      </span>
      {r.result ? <ResultBlock result={r.result} side={r.side} line={prop.line} stat={prop.stat} /> : <LineBlock side={r.side} line={prop.line} stat={prop.stat} />}
    </Link>
  );
}

function Tier({ tier, rows, start }: { tier: 'strongest' | 'solid'; rows: readonly BoardProp[]; start: number }) {
  const strong = tier === 'strongest';
  return (
    <section className="flex min-w-0 flex-col" style={{ gap: 8 }}>
      <div className="flex items-baseline justify-between">
        <h2 style={{ ...SECTION_LABEL, margin: 0, color: strong ? 'var(--gold)' : 'var(--text)' }}>{tierLabel(tier)}</h2>
        <span style={{ fontSize: 12, color: 'var(--subtext)' }}>
          {rows.length} {rows.length === 1 ? 'prop' : 'props'}
        </span>
      </div>
      <div
        data-tier={tier}
        className="overflow-hidden"
        style={{
          borderRadius: 'var(--radius-lg)',
          background: 'var(--card-deep-mid)',
          ...(strong
            ? { border: '1px solid color-mix(in srgb, var(--gold) 45%, transparent)', boxShadow: '0 8px 24px -14px color-mix(in srgb, var(--gold) 35%, transparent)' }
            : { border: '1px solid var(--matchup-track)' }),
        }}
      >
        {rows.map((r, i) => (
          <BoardRow key={r.e.prop.id} r={r} rank={start + i} />
        ))}
      </div>
    </section>
  );
}

/** `filter` lives in the URL (`&side=`, LeansScreen) so Back from a prop keeps it. */
export default function PropBoard({ board, filter, onFilter }: { board: LeansBoard; filter: BoardFilter; onFilter: (f: BoardFilter) => void }) {
  const setFilter = onFilter;
  const { strongest, solid } = filterBoard(board, filter);
  const { counts } = board;
  const share = splitShare(counts);
  const empty = strongest.length + solid.length === 0;

  return (
    <div className="flex flex-col" style={{ gap: 12 }}>
      <div className="flex w-full max-w-[520px] flex-col" style={{ gap: 6 }}>
        <div role="group" aria-label="Show over or under leans" className="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
          <FilterButton label="All" count={counts.over + counts.under} on={filter === 'all'} color="var(--gold-bright)" tint={GOLD_TINT} onClick={() => setFilter('all')} />
          <FilterButton label="Over" side="over" count={counts.over} on={filter === 'over'} color={DIRECTION.over.color} tint={DIRECTION.over.bg} onClick={() => setFilter('over')} />
          <FilterButton label="Under" side="under" count={counts.under} on={filter === 'under'} color={DIRECTION.under.color} tint={DIRECTION.under.bg} onClick={() => setFilter('under')} />
        </div>
        <div aria-hidden className="flex overflow-hidden rounded-full" style={{ height: 6, background: 'var(--hairline)' }}>
          <span style={{ width: `${share.over * 100}%`, background: DIRECTION.over.color }} />
          <span style={{ width: `${share.under * 100}%`, background: DIRECTION.under.color }} />
        </div>
      </div>

      {empty ? (
        <p data-board-note style={{ ...LIST_CARD, margin: 0, padding: '12px 14px', fontSize: 12, fontWeight: 600, lineHeight: 1.45, color: 'var(--subtext)' }}>
          {filter === 'over' ? 'No ↑ Over leans this week.' : filter === 'under' ? 'No ↓ Under leans this week.' : 'No prop leans this week yet. Pare checks every posted line — open a game to see them all.'}
        </p>
      ) : (
        <div className="grid items-start md:grid-cols-2" style={{ gap: 12 }}>
          {strongest.length > 0 && <Tier tier="strongest" rows={strongest} start={1} />}
          {solid.length > 0 && <Tier tier="solid" rows={solid} start={strongest.length + 1} />}
        </div>
      )}
    </div>
  );
}
