/**
 * Compact Panel Header — slim section bar inside a neon-frame card (Round 5 "R").
 *
 *   OFFENSE                                   STATS   (STATS = metric picker, when the host allows)
 *
 * Team identity lives in <MatchupHero>; the PG | L4 | TOT switch is one row per comparison
 * (<DisplayModeToggle>, under the hero) and drives both cards. ~28px tall.
 *
 * STATS has a 44 pt tap zone (`pare-hit44`). `relative z-[1]` lifts the row over the first metric
 * row so the zone's bottom spill isn't covered; the card's rounded clip cuts the top spill.
 */

'use client';

import { SlidersHorizontal } from 'lucide-react';

interface CompactPanelHeaderProps {
  type: 'offense' | 'defense';
  /** Opens the metric picker (Wave B3); no button when the host can't change metrics. */
  onEditMetrics?: () => void;
}

export default function CompactPanelHeader({ type, onEditMetrics }: CompactPanelHeaderProps) {
  return (
    <div className="relative z-[1] flex h-[28px] items-center justify-between pl-3 pr-1.5">
      <h2 style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--text)' }}>
        {type}
      </h2>
      {onEditMetrics && (
        <button
          type="button"
          onClick={onEditMetrics}
          className="pare-hit44 touch-optimized flex items-center active:opacity-70"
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
