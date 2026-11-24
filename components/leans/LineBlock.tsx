/**
 * LineBlock — the "V3" sportsbook-style block on a Props-board row (mockup iphone-props.png):
 * 92 × 52, tinted with the direction color — "↑ OVER" / the line (17/800 white) / the stat.
 */

import { PROP_STAT_TINY, propLineParts } from '@/lib/leans/format';
import type { PropSide, PropStat } from '@/lib/leans/types';
import { DIRECTION, DirTag } from './direction';

export default function LineBlock({ side, line, stat }: { side: PropSide; line: number; stat: PropStat }) {
  const d = DIRECTION[side];
  return (
    <span
      data-lineblock={side}
      className="flex flex-col items-center justify-center"
      style={{ width: 92, height: 52, gap: 3, borderRadius: 'var(--radius-md)', background: d.bg, border: `1px solid ${d.edge}`, lineHeight: 1 }}
    >
      <DirTag side={side} />
      <span className="tabular-nums" style={{ fontSize: 17, fontWeight: 800, color: 'var(--text)' }}>
        {propLineParts(side, line, stat).text}
      </span>
      <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--subtext)' }}>{PROP_STAT_TINY[stat]}</span>
    </span>
  );
}
