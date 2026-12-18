/**
 * Compact Panel
 * 
 * Complete panel with rows (offense or defense)
 * LAYOUT: 28px slim header + ~48px rows (5 metrics ≈ 270px)
 * STYLE: Neon Frame (Round 5 "R") — team-color fading frame + deep card gradient
 * EFFECT: Power Surge — <StormCrackle> on a team's half when it's top 5 in ≥ 3 metrics
 */

'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { TeamData } from '@/lib/useNflStats';
import type { DisplayMode } from '@/lib/useDisplayMode';
import { transformAllTeamDataByMode, transformTeamDataByMode } from '@/utils/teamDataTransform';
import { useSharedLast4Stats } from '@/components/Last4StatsProvider';
import CompactPanelHeader from './CompactPanelHeader';
import CompactComparisonRow from './CompactComparisonRow';
import { getMatchupPalettes } from '@/lib/teamColors';
import { usePowerSurge } from '@/lib/usePowerSurge';
import StormCrackle from '@/components/ui/StormCrackle';
import MetricPickerSheet from '@/components/compare/MetricPickerSheet';

interface CompactPanelProps {
  type: 'offense' | 'defense';
  teamA: string;
  teamB: string;
  teamAData: TeamData | null;
  teamBData: TeamData | null;
  teamARecord?: string | null;
  teamBRecord?: string | null;
  selectedMetrics: string[];
  allOffenseData: TeamData[];
  allDefenseData: TeamData[];
  onTeamAChange?: (team: string) => void;
  onTeamBChange?: (team: string) => void;
  /** Metric picker (Wave B3): shown only when the host can change the list. */
  onMetricsChange?: (metrics: string[]) => void;
  /** PG / L4 / TOT — one switch per comparison (MobileCompareLayout) drives both cards. */
  mode: DisplayMode;
  /** The comparison's PG / L4 / TOT switch (shared mode), centered in this card's header. */
  modeToggle?: ReactNode;
}

function CompactPanel({
  type,
  teamA,
  teamB,
  teamAData,
  teamBData,
  selectedMetrics,
  allOffenseData,
  allDefenseData,
  onTeamAChange,
  onTeamBChange,
  onMetricsChange,
  mode,
  modeToggle,
}: CompactPanelProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  // The sheet renders into <body> (the Compare pager moves panels with transforms, which would
  // trap a position:fixed sheet inside the card). Mounted on first open, kept after so the close
  // animation plays: closed panels on every page carry no sheet (compare-audit O8).
  const [pickerUsed, setPickerUsed] = useState(false);
  const openPicker = useCallback(() => {
    setPickerUsed(true);
    setPickerOpen(true);
  }, []);
  
  // Display mode (per-game / last-4 average / total) is owned by the comparison, not the card.
  const last4 = useSharedLast4Stats();
  
  // Ranking dropdown state management
  const [activeDropdown, setActiveDropdown] = useState<{
    metricKey: string;
    team: 'A' | 'B';
  } | null>(null);

  // Select correct dataset. L4 swaps in the last-4 rows (all 32 teams, so ranks
  // are among every team's last 4); not loaded yet / failed → no row → "—".
  const isLast4 = mode === 'last4';
  const allData = isLast4
    ? (type === 'offense' ? last4.offense : last4.defense)
    : (type === 'offense' ? allOffenseData : allDefenseData);
  const baseTeamAData = useMemo(
    () => (isLast4 ? allData.find((t) => t.team === teamA) ?? null : teamAData),
    [isLast4, allData, teamA, teamAData],
  );
  const baseTeamBData = useMemo(
    () => (isLast4 ? allData.find((t) => t.team === teamB) ?? null : teamBData),
    [isLast4, allData, teamB, teamBData],
  );
  
  // Transform data based on display mode.
  // Rank by displayed values: per-game averages in per-game mode, totals in total
  // mode. Memoized so per-game math over all 32 teams doesn't re-run every render.
  const transformedAllData = useMemo(
    () => transformAllTeamDataByMode(allData, mode),
    [allData, mode],
  );
  const transformedTeamAData = useMemo(
    () => transformTeamDataByMode(baseTeamAData, mode),
    [baseTeamAData, mode],
  );
  const transformedTeamBData = useMemo(
    () => transformTeamDataByMode(baseTeamBData, mode),
    [baseTeamBData, mode],
  );
  
  // Handle team change from ranking dropdown (stable identity so memoized rows
  // don't re-render on unrelated local state changes).
  const handleTeamAChange = useCallback((teamName: string) => {
    if (onTeamAChange) onTeamAChange(teamName);
    setActiveDropdown(null);
  }, [onTeamAChange]);
  
  const handleTeamBChange = useCallback((teamName: string) => {
    if (onTeamBChange) onTeamBChange(teamName);
    setActiveDropdown(null);
  }, [onTeamBChange]);

  // Stable menu handlers (useCallback) so memoized rows don't ALL re-render when
  // one menu opens. Before, an inline arrow here gave every row a new prop on
  // every panel render → opening one badge re-rendered all 10 rows.
  const handleDropdownToggle = useCallback((metricKey: string, team: 'A' | 'B') => {
    setActiveDropdown((cur) =>
      cur?.metricKey === metricKey && cur.team === team ? null : { metricKey, team },
    );
  }, []);
  const closeDropdown = useCallback(() => setActiveDropdown(null), []);

  // Power Surge: a team ranked top 5 in ≥ 3 of this card's metrics gets the
  // storm-crackle effect on its half (same ranks/data as the row badges).
  const powered = usePowerSurge(transformedAllData, selectedMetrics, teamA, teamB, type);

  // Team bar colors for this matchup (lift / clash / fallback rules in lib/teamColors).
  const palettes = useMemo(() => getMatchupPalettes(teamA, teamB), [teamA, teamB]);

  // Looping #1 bar effects pause while this card is off screen (neighbor panes,
  // scrolled away): the observer flips `data-fx-off`, CSS pauses `.pare-fx-loop`.
  // Set on the DOM directly — no re-render.
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) el.removeAttribute('data-fx-off');
      else el.setAttribute('data-fx-off', '');
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Neon frame (Round 5 "R"): 2px border that fades from team A's color →
  // neutral → team B's color, with each team's glow spilling off its side.
  // Glow strength matches Round 5 "S" (brighter than R): 2px frame, 34px / 34% side glows.
  const frameStyle = {
    padding: 2,
    borderRadius: 'var(--radius-xl)',
    background: `linear-gradient(90deg, ${palettes.a.line}, var(--frame-mid) 50%, ${palettes.b.line})`,
    boxShadow: `-12px 4px 34px rgba(${palettes.a.rgb}, 0.34), 12px 4px 34px rgba(${palettes.b.rgb}, 0.34), var(--shadow-pop)`,
  };

  return (
    <div ref={cardRef} style={frameStyle}>
      <div
        className="relative isolate overflow-hidden"
        style={{
          borderRadius: 'calc(var(--radius-xl) - 2px)',
          background: 'linear-gradient(90deg, var(--card-deep-a) 0%, var(--card-deep-mid) 50%, var(--card-deep-b) 100%)',
          boxShadow: 'inset 0 1px 0 color-mix(in srgb, var(--text) 6%, transparent)',
        }}
      >
      {powered.a && <StormCrackle side="a" rgb={palettes.a.rgb} />}
      {powered.b && <StormCrackle side="b" rgb={palettes.b.rgb} />}
      <div className="relative z-[1]">
      <CompactPanelHeader
        type={type}
        center={modeToggle}
        onEditMetrics={onMetricsChange ? openPicker : undefined}
      />
      {onMetricsChange && pickerUsed &&
        createPortal(
          <MetricPickerSheet open={pickerOpen} onClose={() => setPickerOpen(false)} type={type} selected={selectedMetrics} onChange={onMetricsChange} />,
          document.body,
        )}
      
      {/* Metric Rows - tight, theScore-style density with subtle dividers */}
      <div className="divide-y divide-[var(--hairline)]">
        {selectedMetrics.map((metricKey) => (
          <CompactComparisonRow
            key={metricKey}
            metricField={metricKey}
            paletteA={palettes.a}
            paletteB={palettes.b}
            teamA={teamA}
            teamB={teamB}
            teamAData={transformedTeamAData}
            teamBData={transformedTeamBData}
            allData={transformedAllData}
            panelType={type}
            displayMode={mode}
            activeDropdownTeam={activeDropdown?.metricKey === metricKey ? activeDropdown.team : null}
            onTeamAChange={handleTeamAChange}
            onTeamBChange={handleTeamBChange}
            onDropdownToggle={handleDropdownToggle}
            onDropdownClose={closeDropdown}
          />
        ))}
      </div>
      </div>
      </div>
    </div>
  );
}

export default memo(CompactPanel);

