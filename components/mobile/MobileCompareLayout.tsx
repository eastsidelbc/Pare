/**
 * Mobile Compare Layout
 * 
 * Main mobile layout wrapper for comparison interface
 * LAYOUT: theScore compact structure
 * STYLE: Neon Frame (Round 5 "R") — wordmark hero + framed Offense/Defense cards
 */

'use client';

import { memo, useMemo } from 'react';
import CompactPanel from './CompactPanel';
import MatchupHero from '@/components/compare/MatchupHero';
import DisplayModeToggle from '@/components/compare/DisplayModeToggle';
import { useDisplayMode } from '@/lib/useDisplayMode';
import { getMatchupPalettes } from '@/lib/teamColors';
import { DEFAULT_OFFENSE_METRICS, DEFAULT_DEFENSE_METRICS } from '@/lib/metricsConfig';
import type { TeamData } from '@/lib/useNflStats';

interface MobileCompareLayoutProps {
  selectedTeamA: string;
  selectedTeamB: string;
  onTeamAChange: (team: string) => void;
  onTeamBChange: (team: string) => void;
  offenseData: TeamData[];
  defenseData: TeamData[];
  selectedOffenseMetrics: string[];
  selectedDefenseMetrics: string[];
  onOffenseMetricsChange: (metrics: string[]) => void;
  onDefenseMetricsChange: (metrics: string[]) => void;
  isLoading?: boolean;
  /**
   * 'full' (default) = the Compare phone pager's page (big hero; the window scrolls it).
   * 'inline' = the Home accordion peek. 'quadrant' = one cell of the iPad 2×2.
   * Same compare UI everywhere — no duplication.
   */
  variant?: 'full' | 'inline' | 'quadrant';
  /** Opt-in, default true. false = no wordmark hero above the panels (host shows its own). */
  showHero?: boolean;
}

function MobileCompareLayout({
  selectedTeamA,
  selectedTeamB,
  onTeamAChange,
  onTeamBChange,
  offenseData,
  defenseData,
  selectedOffenseMetrics,
  selectedDefenseMetrics,
  onOffenseMetricsChange,
  onDefenseMetricsChange,
  isLoading,
  variant = 'full',
  showHero = true,
}: MobileCompareLayoutProps) {
  
  // PG / L4 / TOT: one mode per comparison, a switch centered in each card's header; a tap on
  // either changes both, so they stay in sync (Kobe, 2026-12-17).
  const { mode, setMode } = useDisplayMode('per-game');

  // Use default 5 metrics if none selected
  const offenseMetrics = selectedOffenseMetrics.length > 0 
    ? selectedOffenseMetrics 
    : DEFAULT_OFFENSE_METRICS;
    
  const defenseMetrics = selectedDefenseMetrics.length > 0 
    ? selectedDefenseMetrics 
    : DEFAULT_DEFENSE_METRICS;
  
  // Find team data
  const teamAOffense = offenseData.find(t => t.team === selectedTeamA) || null;
  const teamBOffense = offenseData.find(t => t.team === selectedTeamB) || null;
  const teamADefense = defenseData.find(t => t.team === selectedTeamA) || null;
  const teamBDefense = defenseData.find(t => t.team === selectedTeamB) || null;

  // Overall W-L record lives on the defense (standings) rows. Read from the RAW
  // data (not per-game transformed) so "3-0" stays intact. Shown next to each
  // team's city in the wordmark hero.
  const teamARecord = typeof teamADefense?.record === 'string' ? teamADefense.record : null;
  const teamBRecord = typeof teamBDefense?.record === 'string' ? teamBDefense.record : null;

  // Team colors for the wordmarks (same resolution the panels use for bars/frames).
  const palettes = useMemo(() => getMatchupPalettes(selectedTeamA, selectedTeamB), [selectedTeamA, selectedTeamB]);

  // Quadrant uses a single uniform GAP (6px) as the dark-blue band everywhere:
  // left, top, bottom, between the two panels, and on each side of the control
  // box — so the stat panels fill most of the card and the leftover dark blue is
  // even on all sides. The remove (×) control is no longer a gutter box — it's an
  // edge tab rendered outside the card (see CompareQuadrants), so no extra right pad.
  // full/inline keep their original px-3/py-2. No nav reserve: the page shell ends with it (full),
  // the Home peek sits inside a card (inline), just a small gap before the next thing.
  const isQuad = variant === 'quadrant';
  const GAP = 6;
  const padBottom = isQuad ? GAP : 8;
  const padRight = isQuad ? GAP : undefined;
  const padLeft = isQuad ? GAP : undefined; // undefined → px-3 (12px) for full/inline
  const padTop = isQuad ? GAP : undefined;  // undefined → py-2 (8px) for full/inline
  const bodyClass = isQuad ? 'space-y-1.5' : 'px-3 pt-1 space-y-2'; // space-y-1.5 = 6px

  // Shared body: skeleton while loading, else the two compact panels.
  const body = isLoading ? (
    <div
      className={bodyClass}
      style={{ paddingBottom: padBottom, paddingRight: padRight, paddingLeft: padLeft, paddingTop: padTop }}
    >
      <PanelSkeleton rows={offenseMetrics.length || 5} />
      <PanelSkeleton rows={defenseMetrics.length || 8} />
    </div>
  ) : (
    <div
      className={bodyClass}
      style={{ paddingBottom: padBottom, paddingRight: padRight, paddingLeft: padLeft, paddingTop: padTop }}
    >
      {/* Team wordmarks (replace logos on Compare) — tap a name to change team */}
      {showHero && <MatchupHero
        teamA={selectedTeamA}
        teamB={selectedTeamB}
        teamARecord={teamARecord}
        teamBRecord={teamBRecord}
        paletteA={palettes.a}
        paletteB={palettes.b}
        allTeams={offenseData}
        onTeamAChange={onTeamAChange}
        onTeamBChange={onTeamBChange}
        size={variant === 'full' ? 'lg' : 'sm'}
      />}

      {/* Offense Panel */}
      <CompactPanel
        type="offense"
        teamA={selectedTeamA}
        teamB={selectedTeamB}
        teamAData={teamAOffense}
        teamBData={teamBOffense}
        teamARecord={teamARecord}
        teamBRecord={teamBRecord}
        selectedMetrics={offenseMetrics}
        allOffenseData={offenseData}
        allDefenseData={defenseData}
        onTeamAChange={onTeamAChange}
        onTeamBChange={onTeamBChange}
        onMetricsChange={onOffenseMetricsChange}
        mode={mode}
        modeToggle={<DisplayModeToggle mode={mode} onChange={setMode} label="Offense stat view" />}
      />

      {/* Defense Panel */}
      <CompactPanel
        type="defense"
        teamA={selectedTeamA}
        teamB={selectedTeamB}
        teamAData={teamADefense}
        teamBData={teamBDefense}
        teamARecord={teamARecord}
        teamBRecord={teamBRecord}
        selectedMetrics={defenseMetrics}
        allOffenseData={offenseData}
        allDefenseData={defenseData}
        onTeamAChange={onTeamAChange}
        onTeamBChange={onTeamBChange}
        onMetricsChange={onDefenseMetricsChange}
        mode={mode}
        modeToggle={<DisplayModeToggle mode={mode} onChange={setMode} label="Defense stat view" />}
      />
    </div>
  );

  // Just the panels at their natural height; the window scrolls them (Compare) or the host does.
  return (
    <div className="text-text" style={{ background: variant === 'inline' ? 'var(--bg)' : 'var(--bg-deep)' }}>
      {body}
    </div>
  );
}

export default memo(MobileCompareLayout);

/** Skeleton mirroring a CompactPanel's header + rows to avoid layout shift. */
function PanelSkeleton({ rows }: { rows: number }) {
  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
    >
      {/* Header */}
      <div className="h-[50px] px-3 grid grid-cols-[36px_1fr_36px] items-center gap-2">
        <div className="skeleton rounded-lg" style={{ width: 34, height: 34 }} />
        <div className="flex flex-col items-center gap-1">
          <div className="skeleton rounded-sm" style={{ width: 52, height: 9 }} />
          <div className="skeleton rounded-sm" style={{ width: 36, height: 8 }} />
        </div>
        <div className="skeleton justify-self-end rounded-lg" style={{ width: 34, height: 34 }} />
      </div>
      {/* Rows */}
      <div className="divide-y divide-white/5">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="px-3 py-1">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1">
              <div className="skeleton rounded-sm" style={{ width: 44, height: 14 }} />
              <div className="skeleton mx-auto rounded-sm" style={{ width: 60, height: 8 }} />
              <div className="skeleton justify-self-end rounded-sm" style={{ width: 44, height: 14 }} />
            </div>
            <div className="skeleton mt-1 rounded-full" style={{ height: 6 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

