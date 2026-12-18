/**
 * CompareQuadrants — the tablet/desktop Compare layout: a swipeable 2×2 grid.
 *
 * Shows up to four comparisons at once (each its own stacked Offense/Defense
 * compare pane). Empty quadrants show a "+" to add a comparison. You can still
 * swipe left/right — now paging between sets of four (the store caps at 8, so at
 * most two pages). Phones keep the single-pane swipe in CompareWorkspace; this
 * component is only mounted at tablet width and up.
 *
 * Each quadrant has its own remove (×), so the four visible comparisons are edited
 * independently.
 *
 * Paging (compare-audit phase 1): the shared <SwipePager> (same as the phone). The page follows
 * the active comparison (a deep link or Home's "Open full" that adds a 5th lands on page 2), and a
 * swipe makes the new page's first comparison active. Handlers come from `usePaneHandlers`, so a
 * store change doesn't re-render every mounted pane.
 */

'use client';

import { useCallback, useState } from 'react';
import { X } from 'lucide-react';
import { useComparisons, type Comparison } from '@/components/ComparisonsProvider';
import { APP_CONSTANTS } from '@/config/constants';
import { usePaneHandlers, type PaneHandlers } from '@/lib/comparisons/usePaneHandlers';
import { QUAD_PAGE as PAGE, firstOnPage, pageCountFor, pageOf } from '@/lib/comparisons/pager';
import type { TeamData } from '@/lib/useNflStats';
import ComparePane from '@/components/compare/ComparePane';
import BlankComparePicker, { AddMark } from '@/components/compare/BlankComparePicker';
import SwipePager from '@/components/compare/SwipePager';

interface Props {
  offenseData: TeamData[];
  defenseData: TeamData[];
  isLoading: boolean;
  isLoadingOffense: boolean;
  isLoadingDefense: boolean;
}

type Cell =
  | { kind: 'cmp'; id: string }
  | { kind: 'add' }
  | { kind: 'empty' };

export default function CompareQuadrants({
  offenseData,
  defenseData,
  isLoading,
  isLoadingOffense,
  isLoadingDefense,
}: Props) {
  const { comparisons, activeId, addComparison, removeComparison, setActive } = useComparisons();
  const getPaneHandlers = usePaneHandlers();

  const canAdd = comparisons.length < APP_CONSTANTS.MAX_COMPARISONS;
  // One trailing slot's worth of "+" room when there's capacity to add.
  const pageCount = pageCountFor(comparisons.length, canAdd);
  const activeIndex = Math.max(0, comparisons.findIndex((c) => c.id === activeId));

  // The page follows the active comparison. Local state only for the add-only page (4 open →
  // page 2 holds just the "+", which has no comparison to make active). Adjusted during render
  // (not in an effect), so a new active comparison never paints a frame on the old page.
  const [page, setPage] = useState(() => pageOf(activeIndex));
  const [followed, setFollowed] = useState(activeIndex);
  if (followed !== activeIndex) {
    setFollowed(activeIndex);
    setPage(pageOf(activeIndex));
  }
  const shown = Math.min(page, pageCount - 1); // in range after a remove

  const goToPage = useCallback(
    (p: number) => {
      setPage(p);
      const first = firstOnPage(p, comparisons.length);
      if (first !== null) setActive(comparisons[first].id);
    },
    [comparisons, setActive],
  );

  const handleAdd = useCallback(() => {
    addComparison('', ''); // blank → BlankComparePicker in that quadrant
  }, [addComparison]);

  // Build the cells for one page.
  const cellsForPage = (p: number): Cell[] => {
    const out: Cell[] = [];
    for (let i = 0; i < PAGE; i++) {
      const idx = p * PAGE + i;
      if (idx < comparisons.length) out.push({ kind: 'cmp', id: comparisons[idx].id });
      else if (canAdd) out.push({ kind: 'add' });
      else out.push({ kind: 'empty' });
    }
    return out;
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <SwipePager
        count={pageCount}
        index={shown}
        onIndexChange={goToPage}
        pageKey={(p) => `page-${p}`}
        pageProps={(p) => ({
          'data-scroll-pane': true,
          'data-pane-key': `page-${p}`,
          className: 'h-full shrink-0 overflow-y-auto',
          style: { overscrollBehavior: 'contain' },
        })}
        swipeMin={60}
        swipeRatio={0.18}
        renderPage={(p, mounted) =>
          mounted && (
            <div
              className="grid grid-cols-2 gap-3 p-3"
              style={{ paddingBottom: 'calc(var(--nav-reserve) + 16px)' }}
            >
              {cellsForPage(p).map((cell, i) => {
                const comparison = cell.kind === 'cmp' ? comparisons.find((c) => c.id === cell.id) : undefined;
                return (
                  <Quadrant
                    key={cell.kind === 'cmp' ? cell.id : `${p}-${i}-${cell.kind}`}
                    cell={cell}
                    offenseData={offenseData}
                    defenseData={defenseData}
                    isLoading={isLoading}
                    isLoadingOffense={isLoadingOffense}
                    isLoadingDefense={isLoadingDefense}
                    // Any card can close; closing the last leaves a blank picker.
                    canRemove={
                      comparisons.length > 1 ||
                      Boolean(comparisons[0]?.teamA && comparisons[0]?.teamB)
                    }
                    onAdd={handleAdd}
                    onRemove={removeComparison}
                    handlers={comparison ? getPaneHandlers(comparison.id) : undefined}
                    comparison={comparison}
                  />
                );
              })}
            </div>
          )
        }
      />

      {/* Page dots (only when more than one page) */}
      {pageCount > 1 && (
        <div className="flex flex-none items-center justify-center gap-1.5 py-2">
          {Array.from({ length: pageCount }).map((_, p) => (
            <button
              key={p}
              type="button"
              aria-label={`Page ${p + 1}`}
              aria-current={p === shown ? 'page' : undefined}
              onClick={() => goToPage(p)}
              className="rounded-full touch-optimized"
              style={{
                width: p === shown ? 18 : 7,
                height: 7,
                background: p === shown ? 'var(--gold)' : 'var(--border)',
                transition: 'width .2s, background .2s',
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── One quadrant cell ─────────────────────────────────────────────────────────

interface QuadrantProps {
  cell: Cell;
  comparison?: Comparison;
  offenseData: TeamData[];
  defenseData: TeamData[];
  isLoading: boolean;
  isLoadingOffense: boolean;
  isLoadingDefense: boolean;
  canRemove: boolean;
  onAdd: () => void;
  onRemove: (id: string) => void;
  /** Stable per comparison (usePaneHandlers), so the memoized pane holds. */
  handlers?: PaneHandlers;
}

function Quadrant({
  cell,
  comparison,
  offenseData,
  defenseData,
  isLoading,
  isLoadingOffense,
  isLoadingDefense,
  canRemove,
  onAdd,
  onRemove,
  handlers,
}: QuadrantProps) {
  const shell = 'rounded-xl overflow-hidden relative h-full';
  // Neon Frame: the quadrant shell is a quiet deep surface — the panels inside
  // carry the glowing frames, so no card-in-card double border.
  const shellStyle = { background: 'var(--bg-deep)', border: '1px solid var(--hairline)' } as const;

  // Empty "+" quadrant.
  if (cell.kind !== 'cmp' || !comparison || !handlers) {
    if (cell.kind === 'empty') {
      return <div className={shell} style={{ ...shellStyle, minHeight: 160, opacity: 0.4 }} />;
    }
    return (
      <button
        type="button"
        onClick={onAdd}
        className={`${shell} flex min-h-[160px] flex-col items-center justify-center gap-3 touch-optimized active:opacity-70`}
        style={{ ...shellStyle, border: '1.5px dashed color-mix(in srgb, var(--gold-bright) 35%, transparent)' }}
        aria-label="Add comparison"
      >
        <AddMark size={44} />
        <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.22em', color: 'var(--subtext)' }}>ADD COMPARISON</span>
      </button>
    );
  }

  const c = comparison;
  const hasTeams = Boolean(c.teamA && c.teamB);

  return (
    <div className="relative h-full">
      <div className={shell} style={shellStyle}>
        {hasTeams ? (
          <ComparePane
            isMobile
            inline
            quadrant
            teamA={c.teamA}
            teamB={c.teamB}
            offenseData={offenseData}
            defenseData={defenseData}
            selectedOffenseMetrics={c.settings.offenseMetrics}
            selectedDefenseMetrics={c.settings.defenseMetrics}
            isLoading={isLoading}
            isLoadingOffense={isLoadingOffense}
            isLoadingDefense={isLoadingDefense}
            onTeamAChange={handlers.onTeamAChange}
            onTeamBChange={handlers.onTeamBChange}
            onOffenseMetricsChange={handlers.onOffenseMetricsChange}
            onDefenseMetricsChange={handlers.onDefenseMetricsChange}
          />
        ) : (
          <div className="p-3">
            <BlankComparePicker
              teamA={c.teamA}
              teamB={c.teamB}
              offenseData={offenseData}
              onTeamAChange={handlers.onTeamAChange}
              onTeamBChange={handlers.onTeamBChange}
              onPickMatchup={handlers.onPickMatchup}
            />
          </div>
        )}
      </div>

      {/* Close control: a small tab fused to the card's RIGHT EDGE (bookmark
          style). Rendered OUTSIDE the overflow-hidden card so it can jut out a
          few px. Metrics editing was removed from the quadrant view — each
          comparison shows its default metric set (⚙ button retired). */}
      {canRemove && (
        <button
          type="button"
          onClick={() => onRemove(c.id)}
          aria-label="Remove comparison"
          className="absolute z-10 flex items-center justify-center touch-optimized active:opacity-60"
          style={{
            top: 14,
            right: -10, // protrude ~10px past the card edge (sits in the grid gap/padding — no page overflow)
            width: 22,
            height: 30,
            color: 'color-mix(in srgb, var(--gold-bright) 65%, transparent)', // soft gold ×
            background: 'var(--bg-deep)',
            // Longhands only (no `border` + `borderLeft` mix → React re-render warning).
            borderStyle: 'solid',
            borderColor: 'var(--hairline)',
            borderWidth: '1px 1px 1px 0', // no left edge: flush against the card's right edge
            borderRadius: '0 9px 9px 0', // round only the outer (right) corners → reads as a tab
            boxShadow: '2px 0 6px -2px rgba(0,0,0,0.45)',
          }}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
