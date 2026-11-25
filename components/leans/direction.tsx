/**
 * Over / under direction look (design-system §9 rule 3 amendment, 2026-11-24): one place for
 * the token trio + the word + the arrow, so the line block, carousel card and filter buttons
 * can't drift apart. Direction is never color alone: always the word (+ the arrow).
 */

import { ArrowDown, ArrowUp } from 'lucide-react';
import type { PropSide } from '@/lib/leans/types';

export const DIRECTION: Readonly<Record<PropSide, { color: string; bg: string; edge: string; word: string }>> = {
  over: { color: 'var(--lean-over)', bg: 'var(--lean-over-bg)', edge: 'var(--lean-over-edge)', word: 'OVER' },
  under: { color: 'var(--lean-under)', bg: 'var(--lean-under-bg)', edge: 'var(--lean-under-edge)', word: 'UNDER' },
};

/** Stroke arrow (↑ over / ↓ under), decorative — the word beside it carries the meaning. */
export function DirArrow({ side, size = 12 }: { side: PropSide; size?: number }) {
  const Icon = side === 'over' ? ArrowUp : ArrowDown;
  return <Icon size={size} strokeWidth={3} aria-hidden style={{ flex: 'none' }} />;
}

/**
 * "↑ OVER" in the direction color (11/800, .5px tracking). `word` / `arrow` override it for a
 * yes / no line (anytime TD: "YES", no arrow — `lineDisplay`).
 */
export function DirTag({ side, word = DIRECTION[side].word, arrow = true }: { side: PropSide; word?: string; arrow?: boolean }) {
  return (
    <span className="inline-flex items-center" style={{ gap: 3, fontSize: 11, fontWeight: 800, letterSpacing: '0.5px', color: DIRECTION[side].color }}>
      {arrow && <DirArrow side={side} />}
      {word}
    </span>
  );
}
