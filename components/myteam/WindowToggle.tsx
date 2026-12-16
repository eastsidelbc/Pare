/**
 * Season / Last 4 — the shared glass toggle recipe (design-system §9 rule 7),
 * same as Standings' view toggle.
 */

'use client';

import ActivePill from '@/components/ui/ActivePill';
import { GlassLabel, glassCapsule } from '@/components/ui/glassControl';
import type { RatingWindow } from '@/lib/myteam/types';

const OPTIONS: ReadonlyArray<{ id: RatingWindow; label: string }> = [
  { id: 'season', label: 'Season' },
  { id: 'last4', label: 'Last 4' },
];

export default function WindowToggle({ value, onChange }: { value: RatingWindow; onChange: (w: RatingWindow) => void }) {
  return (
    <div role="group" aria-label="Rating window" className="relative flex flex-none items-center rounded-full" style={glassCapsule}>
      <ActivePill active={value} />
      {OPTIONS.map(({ id, label }) => {
        const on = id === value;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            data-pill-on={on || undefined}
            onClick={() => onChange(id)}
            // pare-hit44: looks 30px tall, taps like 44px (Apple HIG).
            className="pare-hit44 touch-optimized relative rounded-full px-2.5 active:opacity-70"
            style={{ height: 30, fontSize: '11.5px' }}
          >
            <GlassLabel active={on}>{label}</GlassLabel>
          </button>
        );
      })}
    </div>
  );
}
