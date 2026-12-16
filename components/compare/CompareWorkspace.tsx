/**
 * CompareWorkspace — the swipeable multi-comparison workspace (Vision Step 2).
 *
 * Renders one page per item in the comparisons store, each showing the existing
 * <ComparePane> for that comparison's teams. Swipe left/right (Framer Motion) or
 * tapping a tab in <CompareTabBar> changes the active comparison via the store.
 *
 * Data comes from the app-wide <NflStatsProvider> (root layout) and is shared
 * to every pane as props — opening Compare or swiping never refetches; only the
 * two selected teams differ per page.
 * The single-compare case = one comparison in the store, so /compare behaves as
 * before (plus a 1-tab indicator). Deep link ?home=&away= still works: it opens (or switches
 * to) that matchup once, then the URL goes back to plain /compare, so the Compare tab returns to
 * the comparison you were on, not the link's (navigation contract rule 3). At the cap (8 tabs) the
 * link adds nothing and the "Compare is full" toast says why.
 *
 * Shell: `PageShell` fit mode (navigation contract rule 1's one exception, docs/design-system.md
 * §10) — the page is the visible screen (100dvh) and only the comparison panes scroll.
 */

'use client';

import React, { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CompareTicker from './CompareTicker';
import { motion, useMotionValue, animate, type PanInfo } from 'framer-motion';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSharedNflStats } from '@/components/NflStatsProvider';
import { useComparisons } from '@/components/ComparisonsProvider';
import { useFillComparison } from '@/lib/comparisons/useFillComparison';
import { abbrToTeamName } from '@/lib/teams';
import { useIsMobile } from '@/lib/hooks/useIsMobile';
import { pauseAmbientFor, resumeAmbient } from '@/lib/ambientFx';
import { tabMemory } from '@/lib/navigation/tabs';
import PageShell from '@/components/navigation/PageShell';
import { APP_CONSTANTS } from '@/config/constants';
import ComparePane from '@/components/compare/ComparePane';
import CompareTabBar from '@/components/compare/CompareTabBar';
import CompareQuadrants from '@/components/compare/CompareQuadrants';
import OfflineStatusBanner from '@/components/OfflineStatusBanner';
import StatusToast from '@/components/ui/StatusToast';
import { MAX_COMPARISONS_NOTICE } from '@/lib/comparisons/notice';
import { useTimedNotice } from '@/lib/hooks/useTimedNotice';

/** Stable handler set for one pane (kept identity-constant per comparison id). */
interface PaneHandlers {
  onTeamAChange: (t: string) => void;
  onTeamBChange: (t: string) => void;
  onPickMatchup: (a: string, b: string) => void;
  onOffenseMetricsChange: (m: string[]) => void;
  onDefenseMetricsChange: (m: string[]) => void;
}

export default function CompareWorkspace() {
  const isMobile = useIsMobile();
  // Phones (<768px) keep the single-pane swipe; tablet/desktop get the 2×2
  // quadrant grid. (iPad portrait 834 and landscape 1194 both get quadrants.)
  const isPhone = useIsMobile(768);

  // Deep link: /compare?away=XXX&home=YYY (away → Team A, home → Team B).
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryTeamA = abbrToTeamName(searchParams.get('away'));
  const queryTeamB = abbrToTeamName(searchParams.get('home'));

  const {
    offenseData,
    defenseData,
    isLoading,
    isLoadingOffense,
    isLoadingDefense,
    offenseError,
    defenseError,
  } = useSharedNflStats();

  const {
    comparisons,
    activeId,
    activeComparison,
    hydrated,
    addComparison,
    setActive,
    removeComparison,
    updateComparison,
  } = useComparisons();

  const activeIndex = Math.max(0, comparisons.findIndex((c) => c.id === activeId));
  const [notice, showNotice] = useTimedNotice();

  // Deterministic defaults (used only to validate/repair invalid selections).
  const defaultTeams = useMemo(() => {
    const specialTeams = ['Avg Team', 'League Total', 'Avg Tm/G', 'Avg/TmG'];
    const availableTeams = offenseData.filter((team) => !specialTeams.includes(team.team));
    if (availableTeams.length < 2) return { a: '', b: '' };
    const preferredTeamA = 'Minnesota Vikings';
    const preferredTeamB = 'Detroit Lions';
    const a = availableTeams.find((t) => t.team === preferredTeamA)?.team || availableTeams[0]?.team || '';
    const b = availableTeams.find((t) => t.team === preferredTeamB && t.team !== a)?.team
      || availableTeams.find((t) => t.team !== a)?.team || '';
    return { a, b };
  }, [offenseData]);

  // Deep link → open the matchup ON TOP of the restored tabs (deep link wins for
  // what's active). Waits for hydration so it lands on the restored set, then
  // dedupes to an existing tab for the same pair or creates one (respects cap).
  useEffect(() => {
    if (!hydrated) return;
    if (!queryTeamA && !queryTeamB) return;
    const a = queryTeamA ?? activeComparison.teamA;
    const b = queryTeamB ?? activeComparison.teamB;
    const existing = comparisons.find(
      (c) => (c.teamA === a && c.teamB === b) || (c.teamA === b && c.teamB === a),
    );
    if (existing) {
      setActive(existing.id);
    } else {
      const id = addComparison(a, b); // respects MAX_COMPARISONS (null if capped)
      if (id) setActive(id);
      else showNotice(MAX_COMPARISONS_NOTICE);
    }
    // Consumed: the store now holds the matchup. Plain /compare is the tab's last screen.
    router.replace('/compare', { scroll: false });
    tabMemory.remember('/compare');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, queryTeamA, queryTeamB]);

  // Validation-only: repair STALE (non-empty but invalid) team names across all
  // comparisons when data arrives. Empty teams are left untouched — a blank tab
  // is intentional (the "+" empty state) and must stay blank until picked.
  // Idempotent — once every set team is valid, no further patches fire.
  useEffect(() => {
    if (offenseData.length === 0) return;
    comparisons.forEach((c) => {
      const patch: { teamA?: string; teamB?: string } = {};
      if (c.teamA && !offenseData.some((t) => t.team === c.teamA) && defaultTeams.a) {
        patch.teamA = defaultTeams.a;
      }
      if (c.teamB && !offenseData.some((t) => t.team === c.teamB) && defaultTeams.b) {
        patch.teamB = defaultTeams.b;
      }
      if (patch.teamA || patch.teamB) updateComparison(c.id, patch);
    });
  }, [offenseData, comparisons, defaultTeams, updateComparison]);

  // ── Swipe / paging ─────────────────────────────────────────────────────────
  const viewportRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 0,
  );
  const x = useMotionValue(0);

  // Measure the pager viewport (full-width) and keep it in sync on resize.
  useEffect(() => {
    const measure = () => {
      if (viewportRef.current) setWidth(viewportRef.current.offsetWidth);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Looping effects (#1 bar, Power Surge) freeze while the track moves (drag,
  // spring, tab tap) or any pane scrolls (phone pager and iPad 2×2), so the
  // gesture gets every frame (lib/ambientFx). Scroll doesn't bubble → listen on
  // the window in the capture phase, which sees every element's scroll.
  useEffect(() => {
    const stopX = x.on('change', () => pauseAmbientFor('swipe'));
    const onScroll = () => pauseAmbientFor('scroll');
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      stopX();
      window.removeEventListener('scroll', onScroll, { capture: true });
      resumeAmbient('swipe');
      resumeAmbient('scroll');
    };
  }, [x]);

  // Windowing center that only moves once the slide has LANDED (perf Pass 3).
  // Panes mount around `settledIndex`, so the next neighbor is built after the
  // spring finishes — not mid-swipe — and inside startTransition, so React can
  // pause that work if you touch the screen again.
  const [settledIndex, setSettledIndex] = useState(activeIndex);
  const settle = useCallback((i: number) => {
    startTransition(() => setSettledIndex(i));
  }, []);

  // Snap the track to the active page whenever active/width/count changes
  // (but not mid-drag — this only reacts to committed state).
  const prevIndexRef = useRef(activeIndex);
  useEffect(() => {
    const distance = Math.abs(activeIndex - prevIndexRef.current);
    prevIndexRef.current = activeIndex;
    // Non-adjacent jump (tab tap across >1 page): snap instantly. Windowing only
    // mounts active ±1, so animating a long slide would scroll past empty cells.
    // Adjacent moves (swipe / neighbor tap) still spring smoothly.
    if (distance > 1) {
      x.set(-activeIndex * width);
      setSettledIndex(activeIndex); // instant jump → window moves now (urgent)
      return;
    }
    const controls = animate(x, -activeIndex * width, {
      type: 'spring',
      stiffness: 320,
      damping: 34,
      onComplete: () => settle(activeIndex),
    });
    return controls.stop;
  }, [activeIndex, width, comparisons.length, x, settle]);

  const handleDragEnd = useCallback(
    (_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      const threshold = Math.max(48, width * 0.2);
      const { offset, velocity } = info;
      let target = activeIndex;
      if (offset.x < -threshold || velocity.x < -500) {
        target = Math.min(activeIndex + 1, comparisons.length - 1);
      } else if (offset.x > threshold || velocity.x > 500) {
        target = Math.max(activeIndex - 1, 0);
      }
      if (target !== activeIndex) {
        setActive(comparisons[target].id); // active change → snap effect runs
      } else {
        animate(x, -activeIndex * width, { type: 'spring', stiffness: 320, damping: 34 });
      }
    },
    [activeIndex, width, comparisons, setActive, x],
  );

  const canDrag = comparisons.length > 1 && width > 0;

  // "+" on the tab row → add a BLANK comparison (no teams) and activate it.
  // It renders as an empty state (two inline "Pick team" slots) until filled.
  const handleAddBlank = useCallback(() => {
    addComparison('', ''); // respects MAX_COMPARISONS; auto-activates the new tab
  }, [addComparison]);

  // Stable per-comparison handler sets (keyed by id) so memoized <ComparePane>s
  // don't re-render when an unrelated `setActive` changes. `updateComparison` is
  // read through a ref, so the cached closures never need to change identity.
  const updateRef = useRef(updateComparison);
  useEffect(() => {
    updateRef.current = updateComparison;
  }, [updateComparison]);
  const fillComparison = useFillComparison();
  const fillRef = useRef(fillComparison);
  useEffect(() => {
    fillRef.current = fillComparison;
  }, [fillComparison]);
  const paneHandlersRef = useRef<Map<string, PaneHandlers>>(new Map());
  const getPaneHandlers = useCallback((id: string): PaneHandlers => {
    const cache = paneHandlersRef.current;
    let h = cache.get(id);
    if (!h) {
      h = {
        onTeamAChange: (t: string) => updateRef.current(id, { teamA: t }),
        onTeamBChange: (t: string) => updateRef.current(id, { teamB: t }),
        onPickMatchup: (a: string, b: string) => fillRef.current(id, a, b),
        onOffenseMetricsChange: (m: string[]) =>
          updateRef.current(id, { settings: { offenseMetrics: m } }),
        onDefenseMetricsChange: (m: string[]) =>
          updateRef.current(id, { settings: { defenseMetrics: m } }),
      };
      cache.set(id, h);
    }
    return h;
  }, []);

  if (process.env.NODE_ENV !== 'production') {
    console.log('🏈 [COMPARE-WORKSPACE] Render:', {
      comparisons: comparisons.length,
      activeIndex,
      activeTeams: `${activeComparison.teamA} vs ${activeComparison.teamB}`,
      offenseTeams: offenseData.length,
      defenseTeams: defenseData.length,
      isLoading,
      hasErrors: !!(offenseError || defenseError),
    });
  }

  // Title row. The one header for the whole compare screen (the "+" for a new comparison
  // lives on the tab row / in the 2×2 grid). No back chevron: Compare is a tab, the nav is the
  // way out (Kobe, 2026-12-15 review).
  const header = (
    <div className="mx-auto flex h-10 w-full max-w-[600px] items-center justify-center px-2">
      <CompareTicker />
    </div>
  );

  // ── Error state (shared data failed) ────────────────────────────────────────
  if (offenseError || defenseError) {
    return (
      <PageShell mode="fit" header={header}>
        <div
          data-scroll-pane
          className="min-h-0 flex-1 overflow-y-auto px-4 pt-6 sm:px-6"
          style={{ paddingBottom: 'calc(var(--nav-reserve) + 16px)' }}
        >
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-4xl font-bold text-red mb-6">⚠️ Data Loading Error</h1>
            <div className="bg-surface/90 rounded-xl border border-red/50 p-8 space-y-6">
              <p className="text-text text-lg">
                Unable to load NFL team data. Please check the API connection.
              </p>
              <div className="text-left space-y-4">
                {offenseError && (
                  <div>
                    <span className="text-red font-medium">Offense API:</span>
                    <p className="text-text text-sm mt-1">{offenseError}</p>
                  </div>
                )}
                {defenseError && (
                  <div>
                    <span className="text-red font-medium">Defense API:</span>
                    <p className="text-text text-sm mt-1">{defenseError}</p>
                  </div>
                )}
              </div>
              <div className="mt-8 space-x-4">
                <button
                  onClick={() => window.location.reload()}
                  className="bg-blue hover:bg-blue/80 px-6 py-3 rounded-lg font-semibold transition-colors"
                >
                  🔄 Retry
                </button>
              </div>
            </div>
          </div>
        </div>
      </PageShell>
    );
  }

  // Fit mode: the panes run the full height so comparison cards scroll BEHIND
  // the floating BottomNav (seamless, iOS-style); each pane keeps its own nav
  // reserve, so the last card still clears the pill at the end.
  return (
    // ready: each pane's spot is restored once the cards are in (a tab return).
    <PageShell mode="fit" header={header} ready={!isLoading}>
      <OfflineStatusBanner />

      {isPhone ? (
        <>
          {/* Comparison tabs pill — sits BETWEEN the title row and the cards. The "+"
              (far right, easy thumb tap) adds a BLANK tab and activates it. */}
          <CompareTabBar
            comparisons={comparisons.map((c) => ({ id: c.id, teamA: c.teamA, teamB: c.teamB }))}
            activeId={activeId}
            onSelect={setActive}
            onClose={removeComparison}
            onAdd={handleAddBlank}
            canAdd={comparisons.length < APP_CONSTANTS.MAX_COMPARISONS}
          />

          {/* Pager viewport */}
          <div ref={viewportRef} className="relative flex-1 overflow-hidden">
            <motion.div
              className="flex h-full"
              style={{ x }}
              drag={canDrag ? 'x' : false}
              dragDirectionLock
              dragConstraints={{ left: -(comparisons.length - 1) * width, right: 0 }}
              dragElastic={0.12}
              onDragEnd={handleDragEnd}
            >
              {comparisons.map((c, i) => {
                // Windowing: mount the settled pane and its immediate neighbors
                // (±1) — plus the active pane, always. Neighbors stay mounted so a
                // swipe reveals a ready page (no blank flash); panes ≥2 away are
                // virtualized (empty cell of the same width, preserving the track
                // layout + drag constraints). The window follows `settledIndex`, so
                // the new far neighbor mounts only after the slide lands.
                const isWindowed = i === activeIndex || Math.abs(i - settledIndex) <= 1;
                const h = getPaneHandlers(c.id);
                return (
                  <div
                    key={c.id}
                    data-pane-key={c.id}
                    className="shrink-0 h-full overflow-hidden relative"
                    style={{
                      width: width || '100%',
                      // pan-y: browser handles vertical scroll natively (inside the
                      // pane's own scroller); the pager owns x.
                      touchAction: 'pan-y',
                    }}
                  >
                    {isWindowed ? (
                      <ComparePane
                        isMobile={isMobile}
                        teamA={c.teamA}
                        teamB={c.teamB}
                        offenseData={offenseData}
                        defenseData={defenseData}
                        selectedOffenseMetrics={c.settings.offenseMetrics}
                        selectedDefenseMetrics={c.settings.defenseMetrics}
                        isLoading={isLoading}
                        isLoadingOffense={isLoadingOffense}
                        isLoadingDefense={isLoadingDefense}
                        onTeamAChange={h.onTeamAChange}
                        onTeamBChange={h.onTeamBChange}
                        onPickMatchup={h.onPickMatchup}
                        onOffenseMetricsChange={h.onOffenseMetricsChange}
                        onDefenseMetricsChange={h.onDefenseMetricsChange}
                      />
                    ) : null}
                  </div>
                );
              })}
            </motion.div>
          </div>
        </>
      ) : (
        /* Tablet / desktop — 2×2 quadrant grid (own paging, add, remove, metrics). */
        <CompareQuadrants
          offenseData={offenseData}
          defenseData={defenseData}
          isLoading={isLoading}
          isLoadingOffense={isLoadingOffense}
          isLoadingDefense={isLoadingDefense}
        />
      )}
      <StatusToast message={notice} />
    </PageShell>
  );
}
