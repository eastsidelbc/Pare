/**
 * Compact Panel Header — slim section bar inside a neon-frame card (Round 5 "R").
 *
 *   OFFENSE          PG  L4  TOT          STATS   (STATS = metric picker, when the host allows)
 *   DEFENSE          PG  L4  TOT          STATS
 *
 * Team identity lives in <MatchupHero>. The PG | L4 | TOT switch (<DisplayModeToggle>) sits
 * centered in each header (`center`); both copies share the comparison's mode, so they stay in
 * sync. With it the header is 44 px tall (full 44 × 44 zones); without it, ~28 px.
 *
 * STATS has a 44 pt tap zone (`pare-hit44`). `relative z-[1]` lifts the row over the first metric
 * row so the zone's bottom spill isn't covered; the card's rounded clip cuts the top spill.
 */

'use client';

import type { ReactNode } from 'react';
import { SlidersHorizontal } from 'lucide-react';

interface CompactPanelHeaderProps {
  type: 'offense' | 'defense';
  /** Opens the metric picker (Wave B3); no button when the host can't change metrics. */
  onEditMetrics?: () => void;
  /** Centered between the label and STATS (the PG / L4 / TOT switch). */
  center?: ReactNode;
}

export default function CompactPanelHeader({ type, onEditMetrics, center }: CompactPanelHeaderProps) {
  return (
    <div
      data-panel-header
      className={`relative z-[1] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center pl-3 pr-1.5 ${center ? 'h-[44px]' : 'h-[28px]'}`}
    >
      <h2 className="justify-self-start" style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--text)' }}>
        {type}
      </h2>
      <div>{center}</div>
      {onEditMetrics && (
        <button
          type="button"
          onClick={onEditMetrics}
          className="pare-hit44 touch-optimized flex items-center justify-self-end active:opacity-70"
          style={{ gap: 4, padding: '4px 6px', fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', color: 'var(--subtext)' }}
          aria-label={`Choose ${type} stats`}
        >
          <SlidersHorizontal size={12} strokeWidth={2.4} aria-hidden />
          STATS
        </button>
      )}
    </div>
  );
}
