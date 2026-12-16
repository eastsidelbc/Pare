/**
 * MatchupAccordion — a schedule row that expands inline to a head-to-head peek
 * (Vision Step 4). The header is <MatchupCard>; tapping it toggles an inline
 * <ComparePane inline> for the matchup's two teams, editable in place.
 *
 * The peek uses an EPHEMERAL local draft (teams/metrics) seeded from the
 * matchup — it is NOT added to the comparisons store just by expanding. It reads
 * the same shared stats (passed down) and the same Compare component as the
 * workspace, so there's a single source of truth for data + logic.
 *
 * "Open full" promotes the draft into the workspace: dedupe to an existing tab
 * for the same pair (setActive) or addComparison (respecting the cap), carry the
 * inline edits, then navigate to /compare. At the cap (8 tabs) it stays on Home and shows the
 * "Compare is full" toast instead of a navigation that does nothing.
 *
 * Entrance: cards fade up only in Home's first paint of the session (AUDIT C5, design-system
 * §9.8 "play on change, then settle"). A return to Home, or a week loaded ahead as you scroll,
 * shows the cards as they are — never a replay that reads as a reload.
 */

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import MatchupCard from './MatchupCard';
import PostGameBox from './PostGameBox';
import ComparePane from '@/components/compare/ComparePane';
import { useComparisons } from '@/components/ComparisonsProvider';
import StatusToast from '@/components/ui/StatusToast';
import { MAX_COMPARISONS_NOTICE } from '@/lib/comparisons/notice';
import { useTimedNotice } from '@/lib/hooks/useTimedNotice';
import { DEFAULT_OFFENSE_METRICS, DEFAULT_DEFENSE_METRICS } from '@/lib/metricsConfig';
import type { TeamData } from '@/lib/useNflStats';
import { type Matchup } from '@/lib/schedule';
import { buildMatchupNotes, type SimpleTables } from '@/lib/matchupNotes/simple/notes';

/** Open until Home's first paint is done (`endHomeIntro`, called by ScheduleScreen on mount). */
let introOpen = true;
export function endHomeIntro(): void {
  introOpen = false;
}

interface MatchupAccordionProps {
  matchup: Matchup;
  index: number;
  isOpen: boolean;
  onToggle: () => void;
  /** Extra matchup notes open ("+N" pill). */
  notesOpen: boolean;
  onToggleNotes: () => void;
  /** League ranks for the notes; undefined until the stats are in. */
  notesTables: SimpleTables | undefined;
  offenseData: TeamData[];
  defenseData: TeamData[];
  isLoading: boolean;
  isLoadingOffense: boolean;
  isLoadingDefense: boolean;
}

export default function MatchupAccordion({
  matchup,
  index,
  isOpen,
  onToggle,
  notesOpen,
  onToggleNotes,
  notesTables,
  offenseData,
  defenseData,
  isLoading,
  isLoadingOffense,
  isLoadingDefense,
}: MatchupAccordionProps) {
  const router = useRouter();
  // Read once at mount: only cards in Home's first paint of the session fade up.
  const [intro] = useState(() => introOpen);
  const { comparisons, addComparison, setActive, updateComparison } = useComparisons();
  const [notice, showNotice] = useTimedNotice();

  // Ephemeral local draft (NOT in the store) seeded from the matchup.
  const [draftA, setDraftA] = useState(matchup.away.name);
  const [draftB, setDraftB] = useState(matchup.home.name);
  const [offMetrics, setOffMetrics] = useState<string[]>(DEFAULT_OFFENSE_METRICS);
  const [defMetrics, setDefMetrics] = useState<string[]>(DEFAULT_DEFENSE_METRICS);

  // Re-seed the draft whenever this row opens so it reflects the matchup.
  useEffect(() => {
    if (isOpen) {
      setDraftA(matchup.away.name);
      setDraftB(matchup.home.name);
    }
  }, [isOpen, matchup.away.name, matchup.home.name]);

  // Matchup notes: upcoming + live games only — a final's tables have moved past kickoff.
  const notes = useMemo(
    () => (notesTables && matchup.state !== 'post' ? buildMatchupNotes(matchup.away.name, matchup.home.name, notesTables) : []),
    [notesTables, matchup.state, matchup.away.name, matchup.home.name],
  );

  const openFull = useCallback(() => {
    // Dedupe against an existing tab for the same (unordered) pair.
    const existing = comparisons.find(
      (c) =>
        (c.teamA === draftA && c.teamB === draftB) ||
        (c.teamA === draftB && c.teamB === draftA),
    );

    let id: string | null;
    if (existing) {
      // Carry inline edits (orientation + metrics) into the existing tab.
      updateComparison(existing.id, {
        teamA: draftA,
        teamB: draftB,
        settings: { offenseMetrics: offMetrics, defenseMetrics: defMetrics },
      });
      id = existing.id;
    } else {
      id = addComparison(draftA, draftB); // respects MAX_COMPARISONS (null if capped)
      if (id) {
        updateComparison(id, {
          settings: { offenseMetrics: offMetrics, defenseMetrics: defMetrics },
        });
      }
    }

    if (!id) {
      showNotice(MAX_COMPARISONS_NOTICE);
      return;
    }
    setActive(id);
    router.push('/compare');
  }, [comparisons, draftA, draftB, offMetrics, defMetrics, addComparison, updateComparison, setActive, router, showNotice]);

  return (
    <motion.div
      initial={intro ? { opacity: 0, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut', delay: Math.min(index * 0.03, 0.3) }}
    >
      <MatchupCard
        matchup={matchup}
        isOpen={isOpen}
        onToggle={onToggle}
        notes={notes}
        notesOpen={notesOpen}
        onToggleNotes={onToggleNotes}
      />

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="peek"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            style={{ overflow: 'hidden' }}
          >
            <div
              className="mt-2 overflow-hidden"
              style={{
                border: '1px solid var(--frame-mid)',
                borderRadius: 'var(--radius-lg)',
                background: 'linear-gradient(90deg, var(--card-deep-a), var(--card-deep-mid) 50%, var(--card-deep-b))',
              }}
            >
              {matchup.state === 'post' && <PostGameBox matchup={matchup} />}

              <ComparePane
                inline
                isMobile
                teamA={draftA}
                teamB={draftB}
                offenseData={offenseData}
                defenseData={defenseData}
                selectedOffenseMetrics={offMetrics}
                selectedDefenseMetrics={defMetrics}
                isLoading={isLoading}
                isLoadingOffense={isLoadingOffense}
                isLoadingDefense={isLoadingDefense}
                onTeamAChange={setDraftA}
                onTeamBChange={setDraftB}
                onOffenseMetricsChange={setOffMetrics}
                onDefenseMetricsChange={setDefMetrics}
              />

              <div className="px-3 pb-3">
                {/* Gold neon capsule — same ring/tint/glow as the nav's ActivePill. */}
                <button
                  type="button"
                  onClick={openFull}
                  className="flex w-full items-center justify-center gap-1.5 rounded-full font-bold touch-optimized active:opacity-70"
                  style={{
                    // Was var(--nav-pill-h); pinned at the old 40px when the nav grew to 58 (N3).
                    height: 40,
                    border: '1.5px solid var(--gold-bright)',
                    background: 'color-mix(in srgb, var(--gold-bright) 8%, transparent)',
                    boxShadow: '0 0 12px color-mix(in srgb, var(--gold-bright) 35%, transparent)',
                    color: 'var(--gold-bright)',
                    fontSize: '13px',
                  }}
                >
                  Open full <ArrowUpRight size={16} strokeWidth={2.5} />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <StatusToast message={notice} />
    </motion.div>
  );
}
