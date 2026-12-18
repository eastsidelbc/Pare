/**
 * DisplayModeToggle — PG | L4 | TOT, centered in each Compare card header (CompactPanelHeader `center`).
 *
 *   OFFENSE          PG | L4 | TOT          STATS
 *
 * Both copies (Offense + Defense) share the comparison's one mode (MobileCompareLayout), so a tap on
 * either switches both cards. Plain text in the slim 28 px header (Kobe, 2026-12-17: the original
 * size, no pill): active = gold + heavier. Each choice is 44 wide and its tap zone runs 44 tall from
 * the header's top down over the first row's stat name (not tappable), so a full 44 × 44 target
 * without a taller header and without overlapping its neighbours.
 */

'use client';

import { Fragment } from 'react';
import type { DisplayMode } from '@/lib/useDisplayMode';

interface DisplayModeToggleProps {
  mode: DisplayMode;
  onChange: (mode: DisplayMode) => void;
  /** Group name for screen readers, e.g. "Offense stat view" (there's one per card). */
  label: string;
}

const OPTIONS: ReadonlyArray<{ mode: DisplayMode; label: string; aria: string }> = [
  { mode: 'per-game', label: 'PG', aria: 'Switch to per-game' },
  { mode: 'last4', label: 'L4', aria: 'Switch to last 4 games average' },
  { mode: 'total', label: 'TOT', aria: 'Switch to total' },
];

export default function DisplayModeToggle({ mode, onChange, label }: DisplayModeToggleProps) {
  return (
    <div className="flex items-center" role="group" aria-label={label}>
      {OPTIONS.map((o, i) => {
        const active = mode === o.mode;
        return (
          <Fragment key={o.mode}>
            {i > 0 && <span aria-hidden="true" style={{ color: 'var(--border)', fontSize: 9 }}>|</span>}
            <button
              type="button"
              onClick={() => !active && onChange(o.mode)}
              className="touch-optimized relative flex h-[28px] min-w-[44px] items-center justify-center after:absolute after:inset-x-0 after:top-0 after:h-[44px] after:content-['']"
              style={{
                fontSize: 11,
                fontWeight: active ? 900 : 700,
                letterSpacing: '0.14em',
                color: active ? 'var(--gold-bright)' : 'var(--subtext)',
                transition: 'color .15s',
              }}
              aria-label={o.aria}
              aria-pressed={active}
            >
              {o.label}
            </button>
          </Fragment>
        );
      })}
    </div>
  );
}
