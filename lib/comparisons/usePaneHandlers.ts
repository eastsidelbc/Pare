/**
 * usePaneHandlers — one stable handler set per comparison id, for the memoized <ComparePane>
 * (and the blank picker) on phone and iPad. Compare-audit phase 1, finding O3
 * (docs/plans/2026-12-17-compare-audit.md): fresh arrow handlers each render broke the pane's
 * `memo`, so every store change re-rendered every mounted pane.
 *
 * The store actions are read through refs, so a cached set never changes identity.
 */

'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useComparisons } from '@/components/ComparisonsProvider';
import { useFillComparison } from '@/lib/comparisons/useFillComparison';

export interface PaneHandlers {
  onTeamAChange: (team: string) => void;
  onTeamBChange: (team: string) => void;
  onPickMatchup: (teamA: string, teamB: string) => void;
  onOffenseMetricsChange: (metrics: string[]) => void;
  onDefenseMetricsChange: (metrics: string[]) => void;
}

export function usePaneHandlers(): (id: string) => PaneHandlers {
  const { updateComparison } = useComparisons();
  const fillComparison = useFillComparison();
  const updateRef = useRef(updateComparison);
  const fillRef = useRef(fillComparison);
  useEffect(() => {
    updateRef.current = updateComparison;
    fillRef.current = fillComparison;
  }, [updateComparison, fillComparison]);

  const cacheRef = useRef<Map<string, PaneHandlers>>(new Map());
  return useCallback((id: string): PaneHandlers => {
    const cache = cacheRef.current;
    let h = cache.get(id);
    if (!h) {
      h = {
        onTeamAChange: (team) => updateRef.current(id, { teamA: team }),
        onTeamBChange: (team) => updateRef.current(id, { teamB: team }),
        onPickMatchup: (teamA, teamB) => fillRef.current(id, teamA, teamB),
        onOffenseMetricsChange: (metrics) => updateRef.current(id, { settings: { offenseMetrics: metrics } }),
        onDefenseMetricsChange: (metrics) => updateRef.current(id, { settings: { defenseMetrics: metrics } }),
      };
      cache.set(id, h);
    }
    return h;
  }, []);
}
