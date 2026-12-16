/**
 * MatchupCard — a single tappable schedule row (accordion header, Vision Step 4).
 *
 * STYLE: Neon Frame "Frame Row" (Home Round 2 pick: A + G1 · C2 · N3 · 24px —
 * recipe in docs/design-system.md §9). A mini Compare card:
 *
 *   ┌ team A color ── neutral ── team B color ┐   ← 1.5px fading frame, subtle side glow
 *   │ MIA        17   ● Q3 5:20   20       BUF │   ← abbr = solid team color, 24px/900
 *   │ Dolphins 2–3                   4–1 Bills │   ← nickname + record (label role)
 *   └──────────────────────────────────────────┘
 *
 * Center by game state:
 *   • pre  → kickoff time, network, betting line on two lines (spread / O/U). No scores.
 *   • in   → live scores flank the center; red pulsing dot + clock (e.g. "Q3 5:20").
 *   • post → final scores flank "FINAL": winner white, loser dimmed to --muted
 *            (standard sports-app result treatment; §9.1). No arrow — the
 *            brightness difference alone reads clearly (and isn't hue-based).
 *            Live scores both stay white — the lead can still change.
 *
 * Abbreviation or team logo per the Home switch (config/teamIdentity.ts →
 * <TeamIdentity>; name mode renders the abbreviation unchanged). Team colors come from the same
 * getMatchupPalettes() as Compare, so clash swaps (KC vs TB) match everywhere.
 * Tapping toggles the inline compare peek (handled by <MatchupAccordion>);
 * the open card wears a gold-bright ring.
 *
 * Matchup notes (Home only, plan 2026-12-15-home-matchup-notes-simple): with notes, the frame is
 * a <div> and the team row is the button, so the notes' "+N" pill is its own button (no nested
 * buttons). The ring shows when the peek OR the notes are open. No notes → markup as before.
 *
 * Favorites ("Your teams", Favorites A2): a favorite team gets a small star in
 * its own color next to its abbreviation, and — when the glow setting is on —
 * an OUTER aura on its side of the card (outside the frame only; the inside
 * stays dark). Static: no animation, so 16 cards cost nothing extra.
 */

'use client';

import { useMemo, type CSSProperties } from 'react';
import { motion } from 'framer-motion';
import { Star } from 'lucide-react';
import { formatKickoff, type Matchup, type MatchupOdds } from '@/lib/schedule';
import { getMatchupPalettes, type BarPalette } from '@/lib/teamColors';
import { useFavorites } from '@/components/FavoritesProvider';
import TeamIdentity from '@/components/ui/TeamIdentity';
import type { SimpleNote } from '@/lib/matchupNotes/simple/notes';
import MatchupNotes from './MatchupNotes';

/** Outer team-color aura for a favorite side (A2 "medium"). L = away/left, R = home/right. */
function favoriteAura(rgb: string, side: 'L' | 'R'): string {
  const x = side === 'L' ? -10 : 10;
  return `${x}px 0 26px -6px rgba(${rgb}, 0.6), 0 0 16px -3px rgba(${rgb}, 0.3)`;
}

interface MatchupCardProps {
  matchup: Matchup;
  /** Whether the accordion row is expanded. */
  isOpen?: boolean;
  /** Toggle the accordion for this row. */
  onToggle?: () => void;
  /**
   * `accordion` (Home, default): aria-expanded (the tap opens the inline compare). `link`
   * (Leans list — the tap opens the game screen): no accordion semantics. In both, the
   * button's name comes from what it shows (nicknames, records, time, line), so it matches
   * the visible text (WCAG 2.5.3; Home's old "Compare X at Y" label didn't, 2026-11-24).
   */
  mode?: 'accordion' | 'link';
  /** Home matchup notes (none → no note row). */
  notes?: readonly SimpleNote[];
  /** Extra notes open ("+N" pill). */
  notesOpen?: boolean;
  onToggleNotes?: () => void;
}

const NO_NOTES: readonly SimpleNote[] = [];

/** Small uppercase label style (§9 "Labels" role). */
const LABEL = {
  fontSize: 9,
  fontWeight: 700,
  letterSpacing: '0.16em',
  textTransform: 'uppercase',
  color: 'var(--subtext)',
} as const;

function formatRecord(record: string | null): string | null {
  return record ? record.replace(/-/g, '–') : null;
}

function TeamBlock({
  abbr,
  nickname,
  record,
  palette,
  align,
  favorite = false,
}: {
  abbr: string;
  nickname: string;
  record: string | null;
  palette: BarPalette;
  align: 'left' | 'right';
  /** In "Your teams" → small star in the team color beside the abbreviation. */
  favorite?: boolean;
}) {
  const isRight = align === 'right';
  const rec = formatRecord(record);
  return (
    <div className={`min-w-0 ${isRight ? 'text-right' : 'text-left'}`}>
      {/* Solid team color (N3) — 24px bold text clears WCAG large-text 3:1 on the deep card. */}
      <div
        className={`flex items-center whitespace-nowrap ${isRight ? 'justify-end' : ''}`}
        style={{ gap: 4, fontSize: 24, fontWeight: 900, lineHeight: 1, letterSpacing: '0.01em', color: palette.line }}
      >
        {favorite && isRight && <Star size={13} fill="currentColor" strokeWidth={0} role="img" aria-label="Your team" />}
        {/* Logo mode: 26px → team column 26 + 4 + 15 = 45px, inside the row's 46px content box
            (64 − 2×9 padding) → no card height change. Decorative: the nickname below already
            names the team in the card button's name. */}
        <TeamIdentity abbr={abbr} surface="home" size={26} decorative>{abbr}</TeamIdentity>
        {favorite && !isRight && <Star size={13} fill="currentColor" strokeWidth={0} role="img" aria-label="Your team" />}
      </div>
      <div
        className="truncate"
        style={{ marginTop: 4, fontSize: 10, fontWeight: 600, color: 'var(--subtext)' }}
      >
        {isRight ? (
          <>
            {rec && <span className="tabular-nums" style={{ color: 'var(--muted)' }}>{rec} </span>}
            {nickname}
          </>
        ) : (
          <>
            {nickname}
            {rec && <span className="tabular-nums" style={{ color: 'var(--muted)' }}> {rec}</span>}
          </>
        )}
      </div>
    </div>
  );
}

function Score({
  value,
  lose,
}: {
  value: number | null;
  /** Final-game loser → dimmed. Never set while live (the lead can flip). */
  lose: boolean;
}) {
  return (
    <span
      className="flex items-center justify-center tabular-nums leading-none"
      style={{ fontSize: 20, fontWeight: 800, color: lose ? 'var(--muted)' : 'var(--text)' }}
    >
      {value ?? ''}
    </span>
  );
}

/**
 * Betting line as TWO short lines ("SEA -8.5" over "O/U 40.5") so it always fits
 * the fixed 64px center column — one line ("SEA -8.5 · O/U 40.5", ~90px) used to
 * spill into the score slots and bunch the scores up.
 */
function OddsText({ odds }: { odds: MatchupOdds }) {
  const style = { fontSize: 9, fontWeight: 500, color: 'var(--muted)' } as const;
  return (
    <span className="flex flex-col items-center tabular-nums leading-none" style={{ gap: 2 }}>
      <span className="whitespace-nowrap" style={style}>{odds.spread}</span>
      {odds.overUnder != null && (
        <span className="whitespace-nowrap" style={style}>O/U {odds.overUnder}</span>
      )}
    </span>
  );
}

export default function MatchupCard({
  matchup,
  isOpen = false,
  onToggle,
  mode = 'accordion',
  notes = NO_NOTES,
  notesOpen = false,
  onToggleNotes,
}: MatchupCardProps) {
  const { away, home, kickoff, state, statusDetail, awayScore, homeScore, winner, odds, awayRecord, homeRecord, network } = matchup;
  const { time } = formatKickoff(kickoff);
  const showScores = state !== 'pre' && awayScore != null && homeScore != null;
  // Only a FINAL game has a loser (ties → winner null → nobody dimmed).
  const final = state === 'post';

  // Same resolver as Compare (lift → clash swap → fallback). Away = left = A.
  const { a, b } = useMemo(() => getMatchupPalettes(away.name, home.name), [away.name, home.name]);

  const { isFavorite, glow } = useFavorites();
  const favAway = isFavorite(away.abbr);
  const favHome = isFavorite(home.abbr);

  // Frame: line color → neutral → line color (same as CompactPanel), but 1.5px and a
  // SUBTLE side glow (G1: 14px / 25%) — Home stacks ~16 cards, Compare shows one.
  // A favorite side swaps its subtle glow for the stronger outer aura (glow setting on).
  const sideA = favAway && glow ? favoriteAura(a.rgb, 'L') : `-9px 0 14px -10px rgba(${a.rgb}, 0.25)`;
  const sideB = favHome && glow ? favoriteAura(b.rgb, 'R') : `9px 0 14px -10px rgba(${b.rgb}, 0.25)`;
  const hasNotes = notes.length > 0;
  const ringOn = isOpen || (hasNotes && notesOpen);
  const frameStyle = {
    padding: 1.5,
    borderRadius: 'var(--radius-lg)',
    background: `linear-gradient(90deg, ${a.line}, var(--frame-mid) 50%, ${b.line})`,
    boxShadow: ringOn
      ? `0 0 0 1.5px var(--gold-bright), 0 0 14px color-mix(in srgb, var(--gold-bright) 25%, transparent)${favAway || favHome ? `, ${sideA}, ${sideB}` : ''}`
      : `${sideA}, ${sideB}`,
  };

  const innerSurface: CSSProperties = {
    borderRadius: 'calc(var(--radius-lg) - 1.5px)',
    background: 'linear-gradient(90deg, var(--card-deep-a), var(--card-deep-mid) 50%, var(--card-deep-b))',
  };

  const row = (
    <div
      className="grid items-center"
      style={{
        // Fixed, symmetric slots: team | score 36 | center 64 | score 36 | team.
        // Scores always sit the same distance from the center on every card.
        gridTemplateColumns: 'minmax(0, 1fr) 36px 64px 36px minmax(0, 1fr)',
        columnGap: 6,
        minHeight: 64,
        padding: '9px 12px',
        // With notes, the surface sits on the wrapper under row + notes.
        ...(hasNotes ? null : innerSurface),
      }}
    >
      <TeamBlock abbr={away.abbr} nickname={away.nickname} record={awayRecord} palette={a} align="left" favorite={favAway} />

      {showScores ? <Score value={awayScore} lose={final && winner === 'home'} /> : <span />}

      {/* Center — status-driven */}
      <div className="flex flex-col items-center text-center" style={{ gap: 3 }}>
        {state === 'post' ? (
          <>
            <span style={LABEL}>Final</span>
            {odds && <OddsText odds={odds} />}
          </>
        ) : state === 'in' ? (
          <>
            <span
              className="inline-flex items-center whitespace-nowrap tabular-nums leading-none"
              style={{ gap: 5, fontSize: 11, fontWeight: 700, color: 'var(--red)' }}
            >
              <span className="pare-live-dot" aria-hidden />
              {statusDetail || 'Live'}
            </span>
            {/* Live down & distance + ball (Wave C2). Gold-bright in the red zone (red already means "live"). */}
            {matchup.situation?.down && (
              <span className="whitespace-nowrap tabular-nums leading-none" style={{ fontSize: 9.5, fontWeight: 700, color: 'var(--text)' }}>
                {matchup.situation.down}
              </span>
            )}
            {matchup.situation?.possession && (
              <span
                className="whitespace-nowrap leading-none"
                style={{ fontSize: 9, fontWeight: 700, color: matchup.situation.redZone ? 'var(--gold-bright)' : 'var(--muted)' }}
              >
                {`${matchup.situation.possession === 'away' ? away.abbr : home.abbr} ball${matchup.situation.redZone ? ' · RZ' : ''}`}
              </span>
            )}
          </>
        ) : (
          <>
            <span className="tabular-nums leading-none" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>
              {time}
            </span>
            {network && <span style={LABEL}>{network}</span>}
            {odds && <OddsText odds={odds} />}
          </>
        )}
      </div>

      {showScores ? <Score value={homeScore} lose={final && winner === 'away'} /> : <span />}

      <TeamBlock abbr={home.abbr} nickname={home.nickname} record={homeRecord} palette={b} align="right" favorite={favHome} />
    </div>
  );

  if (!hasNotes) {
    return (
      <motion.button
        type="button"
        onClick={onToggle}
        aria-expanded={mode === 'accordion' ? isOpen : undefined}
        whileTap={{ scale: 0.985 }}
        className="block w-full touch-optimized"
        style={frameStyle}
      >
        {row}
      </motion.button>
    );
  }

  return (
    <div style={frameStyle}>
      <div style={innerSurface}>
        <motion.button
          type="button"
          onClick={onToggle}
          aria-expanded={mode === 'accordion' ? isOpen : undefined}
          whileTap={{ scale: 0.985 }}
          className="block w-full touch-optimized"
        >
          {row}
        </motion.button>
        <MatchupNotes
          notes={notes}
          open={notesOpen}
          onToggleOpen={() => onToggleNotes?.()}
          onBodyClick={onToggle}
          colors={{ away: a.line, home: b.line }}
        />
      </div>
    </div>
  );
}
