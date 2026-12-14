/**
 * CheckRow — one dark signal box (prop page + prop preview card; Round 04 look, gallery round 2,
 * design-system §9.5 "Prop checks"). Each row is its own `WHY_BOX` (radius 10, hairline,
 * `--nav-bg`), 44px tall: label 12/600 `--subtext` (numbers white 800) · value 13/800, full width.
 *
 * A corner badge (top-right, 20px circle) says which way the row points:
 *   agrees  green ✓ (`--green`)       lean props
 *   watch   grey ⚠ (`--subtext`)      lean props: points against the lean
 *   up/down grey ▲ / ▼ (`--text`)     data-only + no-lean props (TD: toward scoring / against)
 *   fact    no badge
 *
 * Never color alone: the mark's shape differs, and every badge carries screen-reader text.
 * `onTap` makes the row a button (prop page: opens what it means). On the preview card the whole
 * card is the link, so rows stay plain.
 */

import type { CSSProperties } from 'react';
import { DIR_WORDS, type DirWords, type RowState } from '@/lib/leans/propChecks';
import { Bolded, WHY_BOX } from './ui';

export function rowBoxStyle(): CSSProperties {
  return {
    ...WHY_BOX,
    // The corner badge sits on the box edge (WHY_BOX clips by default).
    overflow: 'visible',
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    minHeight: 44,
    padding: '2px 10px',
    textAlign: 'left',
    lineHeight: 1.3,
  };
}

/** Badge mark + its screen-reader words. */
export function badgeOf(state: RowState, words: DirWords = DIR_WORDS.line): { mark: string; sr: string; color: string; edge: string } | null {
  switch (state) {
    case 'agrees':
      return { mark: '✓', sr: 'Agrees with the lean.', color: 'var(--green)', edge: 'var(--green)' };
    case 'watch':
      return { mark: '⚠', sr: 'Watch: points against the lean.', color: 'var(--subtext)', edge: 'var(--frame-mid)' };
    case 'up':
      return { mark: '▲', sr: `Points ${words.up}.`, color: 'var(--text)', edge: 'var(--frame-mid)' };
    case 'down':
      return { mark: '▼', sr: `Points ${words.down}.`, color: 'var(--text)', edge: 'var(--frame-mid)' };
    case 'fact':
      return null;
  }
}

export function CornerBadge({ state, words }: { state: RowState; words?: DirWords }) {
  const b = badgeOf(state, words);
  if (!b) return null;
  return (
    <>
      <span
        aria-hidden
        data-badge={state}
        className="absolute grid place-items-center"
        style={{
          top: -8,
          right: -6,
          width: 20,
          height: 20,
          borderRadius: 999,
          fontSize: 11,
          fontWeight: 900,
          lineHeight: 1,
          color: b.color,
          background: 'var(--card-deep-a)',
          border: `1px solid ${b.edge}`,
        }}
      >
        {b.mark}
      </span>
      <span className="sr-only">{b.sr} </span>
    </>
  );
}

export interface CheckRowProps {
  /** `**bold**` allowed. */
  label: string;
  value?: string;
  state: RowState;
  /** What ▲ / ▼ mean (TD: toward scoring / against). */
  words?: DirWords;
  onTap?: () => void;
}

export function CheckRow({ label, value, state, words, onTap }: CheckRowProps) {
  const body = (
    <>
      <CornerBadge state={state} words={words} />
      <span className="min-w-0 flex-1" style={{ fontSize: 12, fontWeight: 600, color: 'var(--subtext)' }}>
        <Bolded text={label} />
      </span>
      {value != null && value !== '' && (
        <b className="flex-none whitespace-nowrap tabular-nums" style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)' }}>
          {value}
        </b>
      )}
    </>
  );
  if (onTap) {
    return (
      <button type="button" data-check={state} onClick={onTap} className="touch-optimized active:opacity-80" style={rowBoxStyle()}>
        {body}
      </button>
    );
  }
  return (
    <div data-check={state} style={rowBoxStyle()}>
      {body}
    </div>
  );
}

/** The preview card's 4 lines: plain rows, same badges. */
export function CheckRows({ rows, words }: { rows: ReadonlyArray<{ key: string; label: string; state: RowState }>; words?: DirWords }) {
  if (rows.length === 0) return null;
  return (
    <div data-preview-checks className="flex flex-col" style={{ gap: 8, paddingTop: 4 }}>
      {rows.map((r) => (
        <CheckRow key={r.key} label={r.label} state={r.state} words={words} />
      ))}
    </div>
  );
}
