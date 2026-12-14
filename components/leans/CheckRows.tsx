/**
 * CheckRow — one dark signal box (Round 03 prop page + prop preview card; spec round 4,
 * design-system §9.5 "Prop checks"). Each row is its own `WHY_BOX` (radius 10, hairline,
 * `--nav-bg`), 44px tall: label 12/600 `--subtext` (numbers white 800) · value 13/800.
 *
 *   agrees  solid `--green` outline (the hit-dot green) — the only outline
 *   watch   plain box + a small "watch" word (11/700 `--subtext`) at the right
 *   fact    plain box
 *
 * Never color alone: agrees also says so to screen readers; watch carries the word.
 * `onTap` makes the row a button (prop page: opens what it means). On the preview card the whole
 * card is the link, so rows stay plain.
 */

import type { CSSProperties } from 'react';
import type { RowState } from '@/lib/leans/propChecks';
import { Bolded, WHY_BOX } from './ui';

const SR_STATE: Readonly<Record<RowState, string>> = {
  agrees: 'Agrees with the lean. ',
  watch: 'Points against the lean. ',
  fact: '',
};

export function rowBoxStyle(state: RowState): CSSProperties {
  return {
    ...WHY_BOX,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    minHeight: 44,
    padding: '2px 10px',
    textAlign: 'left',
    lineHeight: 1.3,
    // 1px border + a 0.5px inset ring = the spec's 1.5px outline without shifting the row.
    ...(state === 'agrees' ? { borderColor: 'var(--green)', boxShadow: 'inset 0 0 0 0.5px var(--green)' } : {}),
  };
}

export function WatchWord() {
  return (
    <span aria-hidden className="flex-none" style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.02em', color: 'var(--subtext)' }}>
      watch
    </span>
  );
}

export interface CheckRowProps {
  /** `**bold**` allowed. */
  label: string;
  value?: string;
  state: RowState;
  onTap?: () => void;
}

export function CheckRow({ label, value, state, onTap }: CheckRowProps) {
  const body = (
    <>
      <span className="sr-only">{SR_STATE[state]}</span>
      <span className="min-w-0 flex-1" style={{ fontSize: 12, fontWeight: 600, color: 'var(--subtext)' }}>
        <Bolded text={label} />
      </span>
      {value != null && (
        <b className="flex-none whitespace-nowrap tabular-nums" style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)' }}>
          {value}
        </b>
      )}
      {state === 'watch' && <WatchWord />}
    </>
  );
  if (onTap) {
    return (
      <button type="button" data-check={state} onClick={onTap} className="touch-optimized active:opacity-80" style={rowBoxStyle(state)}>
        {body}
      </button>
    );
  }
  return (
    <div data-check={state} style={rowBoxStyle(state)}>
      {body}
    </div>
  );
}

/** The preview card's lines (3 for `rec:RB`): plain rows, same outline / word rules. */
export function CheckRows({ rows }: { rows: ReadonlyArray<{ key: string; label: string; state: RowState }> }) {
  if (rows.length === 0) return null;
  return (
    <div data-preview-checks className="flex flex-col" style={{ gap: 6 }}>
      {rows.map((r) => (
        <CheckRow key={r.key} label={r.label} state={r.state} />
      ))}
    </div>
  );
}
