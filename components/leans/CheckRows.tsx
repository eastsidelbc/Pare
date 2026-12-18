/**
 * CheckRow — one signal line (prop page + prop preview card; design-system §9.5 "Prop checks").
 * Dense stack (Kobe's mockup comment, 2026-12-14): the rows of a group share ONE `WHY_BOX` (radius
 * 10, hairline, `--nav-bg`) with hairline dividers and no gaps, like the old why-stats list. Label
 * 12/600 `--subtext` (numbers white 800) · value 13/800 · icon. Page rows are buttons → 44px;
 * preview rows aren't tappable (the card is the link) → 36px.
 *
 * A row icon (right end, 18px tinted circle; plan docs/plans/2026-12-14-prop-row-arrows.md) says
 * which way the row points:
 *   agrees  green ✓ (`--green`)       lean props
 *   watch   grey ⚠ (`--subtext`)      lean props: points against the lean
 *   up      green ▲ (`--green`)       data-only + no-lean props (TD: toward scoring)
 *   down    red ▼ (`--red`)           data-only + no-lean props (TD: against)
 *   mixed   grey ⚠ (`--subtext`)      any prop: the row's two numbers disagree (Round 07 A6; never counted)
 *   fact    no icon
 *
 * Never color alone: the mark's shape differs, and every icon carries screen-reader text.
 * `onTap` makes the row a button (prop page: opens what it means). On the preview card the whole
 * card is the link, so rows stay plain.
 */

import type { CSSProperties, ReactNode } from 'react';
import { DIR_WORDS, type DirWords, type RowState } from '@/lib/leans/propChecks';
import { Bolded, WHY_BOX } from './ui';

/** One line inside a `CheckStack`: hairline on top except the first. */
export function rowStyle(first: boolean, minHeight: number): CSSProperties {
  return {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    minHeight,
    padding: '2px 10px',
    textAlign: 'left',
    lineHeight: 1.3,
    background: 'transparent',
    borderTop: first ? 'none' : '1px solid var(--hairline)',
  };
}

/** The shared dark box a group of rows sits in. */
export function CheckStack({ children, ...data }: { children: ReactNode } & Record<`data-${string}`, string | boolean>) {
  return (
    <div {...data} className="flex flex-col" style={WHY_BOX}>
      {children}
    </div>
  );
}

const tint = (c: string, n: number) => `color-mix(in srgb, ${c} ${n}%, transparent)`;

/** Icon mark + its screen-reader words + colors. */
export function badgeOf(state: RowState, words: DirWords = DIR_WORDS.line): { mark: string; sr: string; color: string; bg: string; edge: string } | null {
  switch (state) {
    case 'agrees':
      return { mark: '✓', sr: 'Agrees with the lean.', color: 'var(--green)', bg: tint('var(--green)', 14), edge: tint('var(--green)', 50) };
    case 'watch':
      return { mark: '⚠', sr: 'Watch: points against the lean.', color: 'var(--subtext)', bg: tint('var(--subtext)', 12), edge: 'var(--frame-mid)' };
    case 'up':
      return { mark: '▲', sr: `Points ${words.up}.`, color: 'var(--green)', bg: tint('var(--green)', 14), edge: tint('var(--green)', 50) };
    case 'down':
      return { mark: '▼', sr: `Points ${words.down}.`, color: 'var(--red)', bg: tint('var(--red)', 14), edge: tint('var(--red)', 50) };
    case 'mixed':
      return { mark: '⚠', sr: 'Mixed: these two numbers disagree.', color: 'var(--subtext)', bg: tint('var(--subtext)', 12), edge: 'var(--frame-mid)' };
    case 'fact':
      return null;
  }
}

export function RowIcon({ state, words }: { state: RowState; words?: DirWords }) {
  const b = badgeOf(state, words);
  if (!b) return null;
  return (
    <>
      <span
        aria-hidden
        data-badge={state}
        className="grid flex-none place-items-center"
        style={{
          width: 18,
          height: 18,
          borderRadius: 999,
          fontSize: 9,
          fontWeight: 900,
          lineHeight: 1,
          color: b.color,
          background: b.bg,
          border: `1px solid ${b.edge}`,
        }}
      >
        {b.mark}
      </span>
      <span className="sr-only"> {b.sr}</span>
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
  /** First row of its stack (no divider on top). */
  first?: boolean;
}

export function CheckRow({ label, value, state, words, onTap, first = false }: CheckRowProps) {
  const body = (
    <>
      <span className="min-w-0 flex-1" style={{ fontSize: 12, fontWeight: 600, color: 'var(--subtext)' }}>
        <Bolded text={label} />
      </span>
      {value != null && value !== '' && (
        <b className="flex-none whitespace-nowrap tabular-nums" style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)' }}>
          {value}
        </b>
      )}
      <RowIcon state={state} words={words} />
    </>
  );
  if (onTap) {
    return (
      <button type="button" data-check={state} onClick={onTap} className="touch-optimized active:opacity-80" style={rowStyle(first, 44)}>
        {body}
      </button>
    );
  }
  return (
    <div data-check={state} style={rowStyle(first, 36)}>
      {body}
    </div>
  );
}

/** The preview card's 4 lines: plain rows, same icons. */
export function CheckRows({ rows, words }: { rows: ReadonlyArray<{ key: string; label: string; state: RowState }>; words?: DirWords }) {
  if (rows.length === 0) return null;
  return (
    <CheckStack data-preview-checks>
      {rows.map((r, i) => (
        <CheckRow key={r.key} label={r.label} state={r.state} words={words} first={i === 0} />
      ))}
    </CheckStack>
  );
}
