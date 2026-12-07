/**
 * Results on past weeks (mockup option A, plan docs/plans/2026-12-03-leans-results.md):
 *
 *   ResultMark   ✓ HIT (gold) · ✕ MISS · PUSH · DNP (`--subtext`) — icon + word, never color alone
 *   ResultBlock  replaces the 92 × 52 line block on a graded row: the mark, the actual stat (17/800),
 *                the line under it with the lean's arrow in its direction color. Hit = gold edge +
 *                12% gold fill; miss = `--matchup-track` edge; push / DNP = dashed edge.
 *
 * Gold, not green / red: over is green and under is red everywhere in Leans, so a green ✓ on an
 * UNDER row would read as noise (and red / green alone fails color-blind users).
 */

import type { CSSProperties } from 'react';
import { Check, X } from 'lucide-react';
import type { PropResult, ResultKind } from '@/lib/leans/grade';
import { RESULT_WORD, resultAria, resultLine, resultMain } from '@/lib/leans/resultText';
import type { PropSide, PropStat } from '@/lib/leans/types';
import { DIRECTION, DirArrow } from './direction';

export const GOLD_EDGE = 'color-mix(in srgb, var(--gold) 60%, transparent)';
export const GOLD_FILL = 'color-mix(in srgb, var(--gold) 12%, transparent)';

/** Text color of a result. */
export const resultColor = (kind: ResultKind) => (kind === 'hit' ? 'var(--gold)' : 'var(--subtext)');

/** A miss or a DNP dims the row's name. */
export const dimsRow = (r: PropResult | null) => r?.kind === 'miss' || r?.kind === 'dnp';

export function ResultIcon({ kind, size = 11 }: { kind: ResultKind; size?: number }) {
  if (kind === 'hit') return <Check size={size} strokeWidth={3.5} aria-hidden style={{ flex: 'none' }} />;
  if (kind === 'miss') return <X size={size} strokeWidth={3.5} aria-hidden style={{ flex: 'none' }} />;
  return null;
}

/** "✓ HIT" — 11/800 .5px in the result color. */
export function ResultMark({ kind }: { kind: ResultKind }) {
  return (
    <span className="inline-flex items-center" style={{ gap: 3, fontSize: 11, fontWeight: 800, letterSpacing: '0.5px', color: resultColor(kind) }}>
      <ResultIcon kind={kind} />
      {RESULT_WORD[kind]}
    </span>
  );
}

export function blockFrame(kind: ResultKind): CSSProperties {
  if (kind === 'hit') return { background: GOLD_FILL, border: `1px solid ${GOLD_EDGE}` };
  if (kind === 'miss') return { background: 'transparent', border: '1px solid var(--matchup-track)' };
  return { background: 'transparent', border: '1px dashed var(--matchup-track)' };
}

export default function ResultBlock({ result, side, line, stat }: { result: PropResult; side: PropSide; line: number; stat: PropStat }) {
  const bright = result.kind === 'hit' || result.kind === 'push';
  return (
    <span
      role="img"
      aria-label={resultAria(result, side, line, stat)}
      data-result={result.kind}
      className="flex flex-col items-center justify-center"
      style={{ width: 92, height: 52, boxSizing: 'border-box', gap: 3, borderRadius: 'var(--radius-md)', lineHeight: 1, ...blockFrame(result.kind) }}
    >
      <ResultMark kind={result.kind} />
      <span className="tabular-nums" style={{ fontSize: 17, fontWeight: 800, color: bright ? 'var(--text)' : 'var(--subtext)' }}>
        {resultMain(result, stat)}
      </span>
      <span className="inline-flex items-center whitespace-nowrap" style={{ gap: 2, fontSize: 10, fontWeight: 600, color: 'var(--subtext)' }}>
        {stat !== 'anytime_td' && (
          <span style={{ color: DIRECTION[side].color, display: 'inline-flex' }}>
            <DirArrow side={side} size={10} />
          </span>
        )}
        {resultLine(side, line, stat)}
      </span>
    </span>
  );
}
