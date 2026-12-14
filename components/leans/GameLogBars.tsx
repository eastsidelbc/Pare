/**
 * GameLogBars — his last 6 games vs the line (Round 04, gallery round 2 `gl`; replaces the hit dots
 * on every prop with a checks config). One bar per game: the value on top, the week below, a
 * dashed gold line at the prop line (labelled). Green = a hit on the lean's side; with no lean,
 * green = went over. TD / INT props: count bars vs 0.5. Pure render of `LogBars` (core.ts).
 *
 * Not color alone: every bar carries screen-reader text ("W13: 2, hit"), and the value is written.
 */

import type { LogBars } from '@/lib/leans/propChecks';

const H = 46;
const BASE = 18;

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export default function GameLogBars({ bars }: { bars: LogBars }) {
  if (bars.bars.length === 0) return null;
  const linePx = BASE + (bars.line / bars.max) * H;
  return (
    <div data-log-bars role="list" aria-label={`Last ${bars.bars.length} games vs the line ${fmt(bars.line)}`} className="relative flex items-end" style={{ height: 84, padding: '0 2px', lineHeight: 'normal' }}>
      {bars.bars.map((b) => (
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
              background: b.hit ? 'var(--green)' : 'var(--muted)',
            }}
          />
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--subtext)' }}>W{b.week}</span>
          <span className="sr-only">{b.hit ? 'hit' : 'miss'}</span>
        </div>
      ))}
      <div aria-hidden data-line-mark className="pointer-events-none absolute" style={{ left: 0, right: 0, bottom: linePx, borderTop: '1.5px dashed var(--gold-bright)' }}>
        <span
          className="absolute tabular-nums"
          style={{ right: -2, top: -9, padding: '0 3px', borderRadius: 'var(--radius-sm)', fontSize: 11, fontWeight: 800, color: 'var(--gold-bright)', background: 'var(--card-deep-a)' }}
        >
          {fmt(bars.line)}
        </span>
      </div>
    </div>
  );
}
