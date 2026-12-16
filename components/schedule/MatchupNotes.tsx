/**
 * MatchupNotes — the notes block inside a Home MatchupCard frame, under the team row
 * (plan docs/plans/2026-12-15-home-matchup-notes-simple.md, round 6: V1 text line, expander B).
 *
 *   ─────────────────────────────────────────────  ← hairline divider
 *   Seahawks best pass defense vs. Eagles worst …   [+2 ▾]
 *
 * Closed: the first note only. The small "+N ▾" pill (own <button>, aria-expanded, ≥ 44pt
 * invisible hit area) opens the rest + each note's value line (away left, home right).
 * Tapping the note text toggles the compare peek like the team row (pointer convenience;
 * the team-row button is the keyboard / screen-reader control). Static — no animation.
 */

'use client';

import { useId } from 'react';
import type { NoteLine, SimpleNote, TeamSide } from '@/lib/matchupNotes/simple/notes';
import { lineTokens } from '@/lib/matchupNotes/simple/wording';

interface MatchupNotesProps {
  notes: readonly SimpleNote[];
  open: boolean;
  onToggleOpen: () => void;
  /** Tap on the note text → the card's own toggle (compare peek). */
  onBodyClick?: () => void;
  /** Team name colors, same palette as the card frame (away = left = A). */
  colors: Record<TeamSide, string>;
}

function Line({ line, colors }: { line: NoteLine; colors: Record<TeamSide, string> }) {
  return (
    <div>
      {lineTokens(line).map((t, i) =>
        t.kind === 'team' ? (
          <span key={i} style={{ color: colors[t.side], fontWeight: 700 }}>
            {t.text}
          </span>
        ) : t.kind === 'rank' ? (
          <b key={i} style={{ fontWeight: 800 }}>
            {t.text}
          </b>
        ) : (
          <span key={i}>{t.text}</span>
        ),
      )}
    </div>
  );
}

function Note({ note, showValues, colors }: { note: SimpleNote; showValues: boolean; colors: Record<TeamSide, string> }) {
  return (
    <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.45, color: 'var(--text)' }}>
      {note.label && (
        <div
          style={{
            marginBottom: 4,
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: 'var(--gold-bright)',
          }}
        >
          {note.label}
        </div>
      )}
      <div className="grid" style={{ gap: 3 }}>
        {note.lines.map((l, i) => (
          <Line key={i} line={l} colors={colors} />
        ))}
      </div>
      {showValues && note.values && (
        <div
          className="flex justify-between tabular-nums"
          style={{ gap: 10, marginTop: 3, fontSize: 11, fontWeight: 500, color: 'var(--subtext)' }}
        >
          <span>{note.values.away}</span>
          <span className="text-right">{note.values.home}</span>
        </div>
      )}
    </div>
  );
}

export default function MatchupNotes({ notes, open, onToggleOpen, onBodyClick, colors }: MatchupNotesProps) {
  const listId = useId();
  if (!notes.length) return null;
  const extra = notes.length - 1;
  const shown = open ? notes : notes.slice(0, 1);

  return (
    <div className="flex items-start" style={{ gap: 8, padding: '9px 12px 10px', borderTop: '1px solid var(--hairline)' }}>
      <div id={listId} className="grid min-w-0 flex-1" style={{ gap: 10 }} onClick={onBodyClick}>
        {shown.map((n) => (
          <Note key={n.id} note={n} showValues={open} colors={colors} />
        ))}
      </div>
      {extra > 0 && (
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          aria-controls={listId}
          aria-label={open ? `Hide ${extra} more notes` : `Show ${extra} more notes`}
          className="pare-hit44-pill flex-none whitespace-nowrap rounded-full touch-optimized active:opacity-70"
          style={{
            height: 22,
            marginTop: 1,
            padding: '0 8px',
            fontSize: 11,
            fontWeight: 800,
            lineHeight: '22px',
            color: 'var(--subtext)',
            background: 'color-mix(in srgb, var(--text) 7%, transparent)',
          }}
        >
          {open ? '▴' : `+${extra} ▾`}
        </button>
      )}
    </div>
  );
}
