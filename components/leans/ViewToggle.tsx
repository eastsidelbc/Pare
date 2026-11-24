/**
 * ViewToggle — two-option glass toggle for Leans (design-system §9 rule 7, the WindowToggle
 * recipe): own LayoutGroup + unique layoutId per use.
 *
 * - `sm` (default): 30px drawn / 44px hit (`.pare-hit44`), 11.5px — tables (PropHistory, GameLog).
 * - `lg`: the Leans list header (Games | Props, mockup iphone-games.png) — a 52px capsule that
 *   fills its slot (fixed 360px from 768px), two equal 44px buttons, 14px labels.
 */

'use client';

import { LayoutGroup } from 'framer-motion';
import ActivePill from '@/components/ui/ActivePill';
import { GlassLabel, glassCapsule } from '@/components/ui/glassControl';

export interface ViewToggleProps<T extends string> {
  id: string;
  label: string;
  options: ReadonlyArray<{ id: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  size?: 'sm' | 'lg';
}

export default function ViewToggle<T extends string>({ id, label, options, value, onChange, size = 'sm' }: ViewToggleProps<T>) {
  const lg = size === 'lg';
  return (
    <LayoutGroup id={id}>
      <div
        role="group"
        aria-label={label}
        className={lg ? 'grid min-w-0 flex-1 rounded-full md:w-[360px] md:flex-none' : 'flex flex-none items-center rounded-full'}
        style={lg ? { ...glassCapsule, height: 52, padding: 4, gap: 4, boxSizing: 'border-box', gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : glassCapsule}
      >
        {options.map((o) => {
          const on = o.id === value;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.id)}
              // sm — pare-hit44: looks 30px tall, taps like 44px (Apple HIG). lg is 44px drawn.
              className={lg ? 'touch-optimized relative rounded-full active:opacity-70' : 'pare-hit44 touch-optimized relative rounded-full px-2.5 active:opacity-70'}
              style={lg ? { height: 44, fontSize: 14 } : { height: 30, fontSize: '11.5px' }}
            >
              {on && <ActivePill layoutId={id} />}
              <GlassLabel active={on}>{o.label}</GlassLabel>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
