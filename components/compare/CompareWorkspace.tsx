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

import React, { useCallback, useEffect, useMemo } from 'react';
import CompareTicker from './CompareTicker';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSharedNflStats } from '@/components/NflStatsProvider';
import { useComparisons } from '@/components/ComparisonsProvider';
import { usePaneHandlers } from '@/lib/comparisons/usePaneHandlers';
import { abbrToTeamName } from '@/lib/teams';
import { useIsMobile } from '@/lib/hooks/useIsMobile';
import { pauseAmbientFor, resumeAmbient } from '@/lib/ambientFx';
import { tabMemory } from '@/lib/navigation/tabs';
import PageShell from '@/components/navigation/PageShell';
import { APP_CONSTANTS } from '@/config/constants';
import ComparePane from '@/components/compare/ComparePane';
import CompareTabBar from '@/components/compare/CompareTabBar';
import CompareQuadrants from '@/components/compare/CompareQuadrants';
import SwipePager from '@/components/compare/SwipePager';
import OfflineStatusBanner from '@/components/OfflineStatusBanner';
import StatusToast from '@/components/ui/StatusToast';
import { MAX_COMPARISONS_NOTICE } from '@/lib/comparisons/notice';
import { useTimedNotice } from '@/lib/hooks/useTimedNotice';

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

  // Looping effects (#1 bar, Power Surge) freeze while any pane scrolls (phone pager and iPad
  // 2×2), so the gesture gets every frame (lib/ambientFx); the pager pauses them while it moves.
  // Scroll doesn't bubble → listen on the window in the capture phase, which sees every element's scroll.
  useEffect(() => {
    const onScroll = () => pauseAmbientFor('scroll');
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true });
      resumeAmbient('scroll');
    };
  }, []);

  // A swipe that lands on another page makes that comparison active (the pager follows `activeIndex`).
  const handlePageChange = useCallback(
    (i: number) => {
      const c = comparisons[i];
      if (c) setActive(c.id);
    },
    [comparisons, setActive],
  );

  // "+" on the tab row → add a BLANK comparison (no teams) and activate it.
  // It renders as an empty state (two inline "Pick team" slots) until filled.
  const handleAddBlank = useCallback(() => {
    addComparison('', ''); // respects MAX_COMPARISONS; auto-activates the new tab
  }, [addComparison]);

  // Stable per-comparison handler sets (keyed by id) so memoized <ComparePane>s
  // don't re-render when an unrelated `setActive` changes (shared with the iPad 2×2).
  const getPaneHandlers = usePaneHandlers();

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

          {/* Pager: one page per comparison. Pages ≥2 away from where the slide last landed are
              empty cells of the same width (the track keeps its layout + drag constraints). */}
          <SwipePager
            count={comparisons.length}
            index={activeIndex}
            onIndexChange={handlePageChange}
            pageKey={(i) => comparisons[i].id}
            pageProps={(i) => ({ 'data-pane-key': comparisons[i].id })}
            swipeMin={48}
            swipeRatio={0.2}
            renderPage={(i, mounted) => {
              if (!mounted) return null;
              const c = comparisons[i];
              const h = getPaneHandlers(c.id);
              return (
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
              );
            }}
          />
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
