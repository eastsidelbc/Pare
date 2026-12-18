/**
 * GameLogBars — his last 6 games vs the line (Round 04, gallery round 2 `gl`; replaces the hit dots
 * on every prop with a checks config). One bar per game: the value on top, the week below, a
 * dashed gold line at the prop line (labelled). Green = a hit on the lean's side; with no lean,
 * green = went over. TD / INT props: count bars vs 0.5. Pure render of `LogBars` (core.ts).
 *
 * Not color alone: every bar carries screen-reader text ("W13: 2, hit"), and the value is written.
 *
 * Round 07 B4: `tone="side"` (the game screen's opened row) colors by what happened — green = over,
 * red = under, grey = on the line — whatever the lean. The line's label sits in its own lane right
 * of the bars, so it never covers a bar (all uses).
 */

import type { LogBars } from '@/lib/leans/propChecks';

const H = 46;
const BASE = 18;

/** The label lane right of the bars (fits "255.5" at 11px). */
const LANE = 38;

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

type Tone = 'hit' | 'side';

function barLook(tone: Tone, b: LogBars['bars'][number], line: number): { color: string; sr: string } {
  if (tone === 'hit')
    return {
      color: b.hit ? 'var(--green)' : 'var(--muted)',
      sr: b.hit ? 'hit' : 'miss',
    };
  if (b.value > line) return { color: 'var(--lean-over)', sr: 'over' };
  if (b.value < line) return { color: 'var(--lean-under)', sr: 'under' };
  return { color: 'var(--muted)', sr: 'on the line' };
}

export default function GameLogBars({ bars, tone = 'hit' }: { bars: LogBars; tone?: Tone }) {
  if (bars.bars.length === 0) return null;
  const linePx = BASE + (bars.line / bars.max) * H;
  return (
    <div
      data-log-bars
      role="list"
      aria-label={`Last ${bars.bars.length} games vs the line ${fmt(bars.line)}`}
      className="relative flex items-end"
      style={{ height: 84, padding: `0 ${LANE}px 0 2px`, lineHeight: 'normal' }}
    >
      {bars.bars.map((b) => {
        const look = barLook(tone, b, bars.line);
        return (
          <div key={b.week} role="listitem" data-hit={b.hit ? 'yes' : 'no'} className="flex h-full flex-1 flex-col items-center justify-end" style={{ gap: 2 }}>
            <b className="tabular-nums" style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--text)' }}>
              {fmt(b.value)}
            </b>
            <i
              aria-hidden
              className="block"
              style={{
                width: '58%',
                maxWidth: 26,
                height: Math.max(3, (b.value / bars.max) * H),
                borderRadius: 'var(--radius-sm) var(--radius-sm) 0 0',
                background: look.color,
              }}
            />
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--subtext)' }}>W{b.week}</span>
            <span className="sr-only">{look.sr}</span>
          </div>
        );
      })}
      <div
        aria-hidden
        data-line-mark
        className="pointer-events-none absolute"
        style={{
          left: 0,
          right: LANE - 2,
          bottom: linePx,
          borderTop: '1.5px dashed var(--gold-bright)',
        }}
      >
        <span
          className="absolute tabular-nums"
          style={{
            left: 'calc(100% + 3px)',
            top: -8,
            fontSize: 11,
            fontWeight: 800,
            color: 'var(--gold-bright)',
          }}
        >
          {fmt(bars.line)}
        </span>
      </div>
    </div>
  );
}
