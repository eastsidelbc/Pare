/**
 * LineBlock — the "V3" sportsbook-style block on a Props-board row (mockup iphone-props.png):
 * 92 × 52, tinted with the direction color — "↑ OVER" / the line (17/800 white) / the stat.
 * Anytime TD reads "YES / TD / anytime" (no arrow, no number — `lineDisplay`).
 */

import { lineDisplay } from '@/lib/leans/format';
import type { PropSide, PropStat } from '@/lib/leans/types';
import { DIRECTION, DirTag } from './direction';

export default function LineBlock({ side, line, stat }: { side: PropSide; line: number; stat: PropStat }) {
  const d = DIRECTION[side];
  const show = lineDisplay(side, line, stat);
  return (
    <span
      data-lineblock={side}
      className="flex flex-col items-center justify-center"
      style={{ width: 92, height: 52, gap: 3, borderRadius: 'var(--radius-md)', background: d.bg, border: `1px solid ${d.edge}`, lineHeight: 1 }}
    >
      <DirTag side={side} word={show.word} arrow={show.arrow} />
      <span className="tabular-nums" style={{ fontSize: 17, fontWeight: 800, color: 'var(--text)' }}>
        {show.main}
      </span>
      <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--subtext)' }}>{show.sub}</span>
    </span>
  );
}
