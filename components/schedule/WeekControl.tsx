/**
 * WeekControl — the "Weeks ▾" picker pinned to the right of the week strip (Home header, row 2).
 *
 *   12  13 [14] 15  16 ┃ Weeks ▾
 *
 * Tap it → a scrollable dropdown of all 18 weeks (with date ranges) → jump anywhere. The
 * swipeable chips (WeekStrip) do the stepping, so the old ‹ › buttons are gone, and the
 * label no longer repeats "Week N" (the active chip and the list's week divider already say it).
 *
 * Presentational + local open/close only; no data or scroll logic here (ScheduleScreen owns
 * the scroller). The highlighted row in the list is the active week.
 *
 * `onStep` is OPTIONAL: Home omits it (picker only, above). Leans (LeansHeader) still passes it and
 * gets the original `‹ Week N ▾ ›` capsule, unchanged.
 *
 * STYLE (Home Round 1 pick "H1 · Inline", design-system §9): a glass capsule like the bottom
 * nav (--nav-bg + --glass-edge), gold-bright label; the week list uses the shared Neon Frame
 * menu look (components/ui/neonMenu.ts).
 */

'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { MIN_WEEK, MAX_WEEK, WEEK_DATE_RANGES } from '@/lib/schedule';
import { MENU_ROW_H, menuHeader, menuRowStyle, menuSurface } from '@/components/ui/neonMenu';

interface WeekControlProps {
  activeWeek: number;
  /** Leans only. Omit for the picker-only "Weeks ▾" button (Home). */
  onStep?: (dir: -1 | 1) => void;
  onJump: (week: number) => void;
}

const ALL_WEEKS = Array.from({ length: MAX_WEEK - MIN_WEEK + 1 }, (_, i) => MIN_WEEK + i);

export default function WeekControl({ activeWeek, onStep, onJump }: WeekControlProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const activeItemRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const atMin = activeWeek <= MIN_WEEK;
  const atMax = activeWeek >= MAX_WEEK;

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // When opening, center the current week in the menu. Scrolls the list only: scrollIntoView
  // would also scroll the window (the page jumped under the open menu).
  useEffect(() => {
    const list = listRef.current;
    const item = activeItemRef.current;
    if (!open || !list || !item) return;
    list.scrollTop = item.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
  }, [open]);

  const pick = (w: number) => {
    setOpen(false);
    onJump(w);
  };

  return (
    <div ref={rootRef} className="relative flex flex-none items-center">
      {onStep ? (
        <div
          className="flex items-center rounded-full"
          style={{ background: 'var(--nav-bg)', border: '1px solid var(--glass-edge)' }}
        >
          <StepButton label="Previous week" disabled={atMin} onClick={() => onStep(-1)}>
            <ChevronLeft size={17} />
          </StepButton>

          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="flex h-9 items-center gap-1 whitespace-nowrap px-1.5 font-bold tabular-nums touch-optimized active:opacity-70"
            style={{ fontSize: '13px', color: 'var(--gold-bright)' }}
          >
            Week {activeWeek}
            <ChevronDown
              size={13}
              style={{ transition: 'transform .18s ease', transform: open ? 'rotate(180deg)' : 'none' }}
            />
          </button>

          <StepButton label="Next week" disabled={atMax} onClick={() => onStep(1)}>
            <ChevronRight size={17} />
          </StepButton>
        </div>
      ) : (
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex h-9 items-center gap-1 whitespace-nowrap rounded-full font-bold touch-optimized active:opacity-70"
          style={{
            padding: '0 10px 0 12px',
            fontSize: '13px',
            color: 'var(--gold-bright)',
            background: 'var(--nav-bg)',
            border: '1px solid var(--glass-edge)',
          }}
        >
          Weeks
          <ChevronDown
            size={13}
            aria-hidden
            style={{ transition: 'transform .18s ease', transform: open ? 'rotate(180deg)' : 'none' }}
          />
        </button>
      )}

      {open && (
        <div
          ref={listRef}
          role="listbox"
          aria-label="Choose a week"
          className="absolute right-0 z-50 overflow-y-auto"
          style={{
            ...menuSurface,
            top: 'calc(100% + 6px)',
            width: 160,
            maxHeight: MENU_ROW_H * 8 + 30,
            borderRadius: 'var(--radius-md)',
            overscrollBehavior: 'contain',
          }}
        >
          <div className="px-3 pb-1.5 pt-2.5" style={menuHeader}>Week</div>
          {ALL_WEEKS.map((w, i) => {
            const isActive = w === activeWeek;
            return (
              <button
                key={w}
                ref={isActive ? activeItemRef : undefined}
                type="button"
                role="option"
                aria-selected={isActive}
                onClick={() => pick(w)}
                className="flex w-full flex-col items-start justify-center gap-0.5 px-3 text-left touch-optimized active:opacity-70"
                style={menuRowStyle(i, isActive)}
              >
                <span
                  className="font-semibold tabular-nums"
                  style={{ fontSize: '13px', color: isActive ? 'var(--gold-bright)' : 'var(--text)' }}
                >
                  Week {w}
                </span>
                {WEEK_DATE_RANGES[w] && (
                  <span className="tabular-nums" style={{ fontSize: '9px', color: 'var(--muted)' }}>
                    {WEEK_DATE_RANGES[w]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={disabled}
      disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className={`flex h-9 w-9 items-center justify-center touch-optimized ${disabled ? '' : 'active:opacity-60'}`}
      style={{
        color: disabled ? 'var(--muted)' : 'var(--text)',
        opacity: disabled ? 0.35 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
        pointerEvents: disabled ? 'none' : 'auto',
      }}
    >
      {children}
    </button>
  );
}
