/**
 * HitDots — one mark per recent game.
 *
 * - `full` (prop card, B2): a column per game — dot (hit = `--green` + soft glow, its "win"
 *   meaning; miss = hollow `--muted` ring), the stat value, the week. Last 6 games.
 * - `compact` (Props board rows + carousel cards, Leans reorg): just the last N dots (N =
 *   `LEAN_CONFIG.lastN`), 7px, filled in the direction color (`--lean-over` / `--lean-under`),
 *   empty `--matchup-track`; a soft glow in that color when every dot hit. Oldest → newest.
 *
 * Hit = on the side shown (an UNDER line: under the number = hit).
 */

import { LEAN_CONFIG } from '@/lib/leans/config';
import type { PropHit } from '@/lib/leans/propLean';
import type { PropSide } from '@/lib/leans/types';

const isHit = (h: PropHit, side: PropSide) => (side === 'over' ? h.over : !h.over);

function CompactDots({ hits, side }: { hits: readonly PropHit[]; side: PropSide }) {
  const shown = hits.slice(-LEAN_CONFIG.lastN);
  const n = shown.filter((h) => isHit(h, side)).length;
  const perfect = shown.length > 0 && n === shown.length;
  const color = side === 'over' ? 'var(--lean-over)' : 'var(--lean-under)';
  return (
    <span data-dots="compact" role="img" aria-label={`${n} of last ${shown.length} ${side}`} className="inline-flex flex-none items-center" style={{ gap: 3 }}>
      {shown.map((h) => {
        const hit = isHit(h, side);
        return (
          <span
            key={h.week}
            data-hit={hit ? 'yes' : 'no'}
            className="block rounded-full"
            style={{
              width: 7,
              height: 7,
              background: hit ? color : 'var(--matchup-track)',
              boxShadow: hit && perfect ? `0 0 6px ${color}` : undefined,
            }}
          />
        );
      })}
    </span>
  );
}

export default function HitDots({ hits, side, variant = 'full' }: { hits: readonly PropHit[]; side: PropSide; variant?: 'full' | 'compact' }) {
  if (variant === 'compact') return <CompactDots hits={hits} side={side} />;
  const shown = hits.slice(-LEAN_CONFIG.prop.dotsShown);
  return (
    <ol
      data-hits
      aria-label="Recent games vs your line"
      className="grid"
      style={{ gap: 4, gridTemplateColumns: `repeat(${LEAN_CONFIG.prop.dotsShown}, minmax(0, 1fr))`, lineHeight: 'normal' }}
    >
      {shown.map((h) => {
        const hit = isHit(h, side);
        return (
          <li key={h.week} data-hit={hit ? 'yes' : 'no'} className="flex flex-col items-center" style={{ gap: 3 }}>
            <span
              aria-hidden
              className="rounded-full"
              style={{
                width: 12,
                height: 12,
                boxSizing: 'border-box',
                ...(hit
                  ? { background: 'var(--green)', boxShadow: '0 0 6px color-mix(in srgb, var(--green) 45%, transparent)' }
                  : { border: '2px solid var(--muted)' }),
              }}
            />
            <span className="tabular-nums" style={{ fontSize: 11, fontWeight: 800, color: 'var(--text)' }}>
              {Number.isInteger(h.value) ? h.value : h.value.toFixed(1)}
            </span>
            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--subtext)' }}>W{h.week}</span>
            <span className="sr-only">{hit ? 'hit' : 'miss'}</span>
          </li>
        );
      })}
    </ol>
  );
}
