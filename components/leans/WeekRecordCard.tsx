/**
 * WeekRecordCard — the 2-box record at the top of a graded week (mockup option A, picked by Kobe
 * 2026-12-06): "WEEK 12 · GAME LEANS 3–1 · spread · total · ML" | "PROPS 3–1 · 1 push · 1 didn't
 * play". Same order on both views (Kobe, 2026-12-15) — LeansListView draws it once above the switch. Hits–misses only — no %, no units (prices are often missing on old lines). Hidden until
 * something is graded. Game leans grade as soon as each game is final; props about 30–40 min
 * later (once Sleeper has the game's stats, `bundle.live`), so the props box can read "—" for a bit.
 * Tuesday's week flip re-grades them on the final stat lines (no label — Kobe, D4 2026-12-15).
 */

import type { WeekRecord } from '@/lib/leans/grade';
import { propsRecordSub, recordMain } from '@/lib/leans/resultText';

const LABEL = { fontSize: 10, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--gold)' } as const;
const SUB = { fontSize: 11, fontWeight: 600, color: 'var(--subtext)' } as const;

function Box({ label, main, sub, aria, divider = false }: { label: string; main: string; sub: string; aria: string; divider?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col" style={{ gap: 2, padding: '10px 14px', borderLeft: divider ? '1px solid var(--hairline)' : undefined }}>
      <span style={LABEL}>{label}</span>
      <span aria-label={aria} className="tabular-nums" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.15, color: 'var(--text)' }}>
        {main}
      </span>
      <span className="truncate" style={SUB}>
        {sub || ' '}
      </span>
    </div>
  );
}

export default function WeekRecordCard({ week, record }: { week: number; record: WeekRecord }) {
  const { props, games } = record;
  if (props.graded === 0 && games.graded === 0) return null;
  const propsBox = {
    label: 'Props',
    main: recordMain(props),
    sub: props.graded === 0 ? 'after each game ends' : propsRecordSub(props),
    aria: props.graded === 0 ? 'not graded yet' : `${props.hit} hit, ${props.miss} missed`,
  };
  const gamesBox = {
    label: 'Game leans',
    main: recordMain(games),
    sub: games.push > 0 ? `${games.push} push${games.push === 1 ? '' : 'es'}` : 'spread · total · ML',
    aria: games.graded === 0 ? 'no final games yet' : `${games.hit} hit, ${games.miss} missed`,
  };
  const [a, b] = [gamesBox, propsBox];
  return (
    <section
      data-week-record
      aria-label={`Week ${week} results`}
      className="grid w-full max-w-[520px] overflow-hidden"
      style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', borderRadius: 'var(--radius-lg)', background: 'var(--card-deep-mid)', border: '1px solid var(--matchup-track)' }}
    >
      <Box {...a} label={`Week ${week} · ${a.label}`} />
      <Box {...b} divider />
    </section>
  );
}
