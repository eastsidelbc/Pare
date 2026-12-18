/**
 * CompareTabBar — compact Sleeper-style tab/dot indicator for the Compare
 * workspace. Shows one chip per comparison (teamA·teamB abbreviations), marks
 * the active one, tapping a chip calls onSelect, the × calls onClose. Every control has a 44 pt
 * hit area (compare-audit O6).
 *
 * Presentational only — all state lives in the comparisons store. An optional
 * `onAdd` renders the "+" affordance (create flow is Vision Step 3; when no
 * handler is passed, no button shows but the layout is already prepared for it).
 */

'use client';

import { X, Plus } from 'lucide-react';
import { teamNameToAbbr } from '@/lib/teams';
import { getMatchupPalettes } from '@/lib/teamColors';

interface TabItem {
  id: string;
  teamA: string;
  teamB: string;
}

interface CompareTabBarProps {
  comparisons: TabItem[];
  activeId: string;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  /** When provided, renders the "+" add affordance (Vision Step 3). */
  onAdd?: () => void;
  /** Disable "+" once the cap is hit. */
  canAdd?: boolean;
}

function shortLabel(teamA: string, teamB: string): string {
  const a = teamNameToAbbr(teamA);
  const b = teamNameToAbbr(teamB);
  if (!a && !b) return 'New'; // blank comparison (just created via "+")
  return `${a ?? '—'} · ${b ?? '—'}`;
}

export default function CompareTabBar({
  comparisons,
  activeId,
  onSelect,
  onClose,
  onAdd,
  canAdd = true,
}: CompareTabBarProps) {
  // Every tab can close — closing the last one leaves a blank "pick 2 teams"
  // tab. Only a lone blank tab hides its × (closing it would change nothing).
  const loneBlank = comparisons.length === 1 && !(comparisons[0].teamA && comparisons[0].teamB);
  const showClose = !loneBlank;

  // Row is 44 tall so every control's 44 pt hit area (`pare-hit44` / `-pill`) fits inside the
  // horizontal scroller without clipping. Each chip is a pill holding two sibling buttons
  // (never nested): the tab itself and its ×. Buttons = native Tab / Enter / Space. Plain buttons in a
  // labelled group, the active one `aria-current` (no tablist: the chips control no tabpanel).
  return (
    <div className="flex-none flex h-[44px] items-center overflow-x-auto pl-2 pr-3 no-scrollbar" style={{ background: 'var(--bg-deep)' }}>
      <div className="flex items-center gap-1" role="group" aria-label="Comparisons">
        {comparisons.map((c) => {
          const isActive = c.id === activeId;
          const label = shortLabel(c.teamA, c.teamB);
          // Every pill is washed in its two teams' colors (Round 5 "R"): bright when
          // active, dimmed when inactive so you can still tell matchups apart.
          const pal = c.teamA && c.teamB ? getMatchupPalettes(c.teamA, c.teamB) : null;
          const wash = (alpha: number) =>
            pal ? `linear-gradient(90deg, rgba(${pal.a.rgb}, ${alpha}), rgba(${pal.b.rgb}, ${alpha}))` : 'transparent';
          const activeBg = pal ? wash(0.22) : 'color-mix(in srgb, var(--text) 8%, transparent)';
          const inactiveBg = wash(0.14);
          return (
            <div
              key={c.id}
              className="flex items-center rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors select-none"
              style={{
                background: isActive ? activeBg : inactiveBg,
                color: isActive ? 'var(--text)' : 'var(--subtext)',
                border: `1px solid ${isActive ? 'color-mix(in srgb, var(--text) 28%, transparent)' : 'color-mix(in srgb, var(--text) 10%, transparent)'}`,
              }}
            >
              <button
                type="button"
                aria-current={isActive ? 'true' : undefined}
                onClick={() => onSelect(c.id)}
                className={`pare-hit44 touch-optimized min-w-[44px] rounded-full py-1 pl-2.5 tabular-nums ${showClose ? 'pr-1' : 'pr-2.5'}`}
              >
                {label}
              </button>
              {showClose && (
                <button
                  type="button"
                  aria-label={`Close ${label} comparison`}
                  onClick={() => onClose(c.id)}
                  className="pare-hit44-pill grid place-items-center rounded-full touch-optimized transition-opacity hover:opacity-100 active:opacity-60"
                  style={{
                    // 36 wide: the 44 pt hit spills 4 px each side — into the label's padding and
                    // the 4 px gap, never onto the label text or the next chip.
                    width: 36,
                    height: 22,
                    // Soft gold — visible, but quieter than the gold "+" (Neon Frame).
                    color: `color-mix(in srgb, var(--gold-bright) ${isActive ? 70 : 50}%, transparent)`,
                  }}
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {onAdd && (
        // ml-[14px]: the "+"'s 44 pt hit (10 px spill) stays clear of the last chip's × (4 px spill).
        <button
          type="button"
          aria-label={canAdd ? 'Add comparison' : 'Maximum comparisons reached'}
          title={canAdd ? 'New comparison' : 'Max comparisons reached'}
          disabled={!canAdd}
          onClick={onAdd}
          className="pare-hit44-pill ml-[14px] flex-none grid place-items-center rounded-full touch-optimized transition-opacity active:opacity-70"
          style={{
            width: 24,
            height: 24,
            background: canAdd ? 'color-mix(in srgb, var(--gold-bright) 8%, transparent)' : 'transparent',
            border: `1px solid ${canAdd ? 'color-mix(in srgb, var(--gold-bright) 55%, transparent)' : 'var(--border)'}`,
            color: canAdd ? 'var(--gold-bright)' : 'var(--muted)',
            opacity: canAdd ? 1 : 0.4,
            cursor: canAdd ? 'pointer' : 'not-allowed',
          }}
        >
          <Plus size={15} strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
}
