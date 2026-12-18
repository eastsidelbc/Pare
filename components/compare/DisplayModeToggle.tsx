/**
 * DisplayModeToggle — one PG | L4 | TOT switch per comparison (Kobe's device check, 2026-12-17).
 *
 *            [ PG ]  [ L4 ]  [ TOT ]
 *
 * Centered in BOTH card headers (CompactPanelHeader `center`). The two copies share one mode
 * (MobileCompareLayout), so a tap on either switches Offense AND Defense and they never disagree.
 * Each button is a full 44 × 44 tap zone inside the 44 px header: nothing spills onto the hero or
 * the first metric row.
 */

'use client';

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
    <div className="flex justify-center" role="group" aria-label={label}>
      {OPTIONS.map((o) => {
        const active = mode === o.mode;
        return (
          <button
            key={o.mode}
            type="button"
            onClick={() => !active && onChange(o.mode)}
            className="touch-optimized flex h-[44px] min-w-[44px] items-center justify-center"
            style={{
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: '0.14em',
              color: active ? 'var(--gold-bright)' : 'var(--subtext)',
              transition: 'color .15s',
            }}
            aria-label={o.aria}
            aria-pressed={active}
          >
            <span
              className="rounded-full px-2.5 py-1"
              style={{
                background: active ? 'color-mix(in srgb, var(--gold-bright) 10%, transparent)' : 'transparent',
                border: `1px solid ${active ? 'color-mix(in srgb, var(--gold-bright) 45%, transparent)' : 'transparent'}`,
                transition: 'background-color .15s, border-color .15s',
              }}
            >
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
