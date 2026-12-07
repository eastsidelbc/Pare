/**
 * PropResultBar — top of the prop screen on a graded week (mockup "Prop screen · result bar",
 * option A): a 44px mark (gold ✓ / slate ✕ / dashed for push + DNP), "FINAL · HIT", the stat he
 * put up (26/800 + unit), and on the right the line with the lean's arrow + how far from it.
 * A prop with no lean shows the final stat only ("FINAL" + "No lean on this line") — never a
 * hit / miss Pare didn't call. Under it, a 9px "BEFORE KICKOFF · THE LEAN" label keeps the
 * pregame checks (the card below) apart from the result.
 */

import type { PropResult } from '@/lib/leans/grade';
import { lineDisplay } from '@/lib/leans/format';
import { RESULT_WORD, resultAria, resultMargin, resultUnit } from '@/lib/leans/resultText';
import type { PropSide, PropStat } from '@/lib/leans/types';
import { DirTag } from './direction';
import { GOLD_EDGE, GOLD_FILL, resultColor, ResultIcon } from './ResultBlock';
import { LABEL9 } from './ui';

export interface PropResultBarProps {
  result: PropResult;
  /** False = no lean on this prop: show the stat, not a grade. */
  leaned: boolean;
  side: PropSide;
  line: number;
  stat: PropStat;
}

function Mark({ result, leaned }: { result: PropResult; leaned: boolean }) {
  const hit = leaned && result.kind === 'hit';
  const dashed = !leaned || result.kind === 'push' || result.kind === 'dnp';
  return (
    <span
      aria-hidden
      className="flex flex-none items-center justify-center rounded-full"
      style={{
        width: 44,
        height: 44,
        boxSizing: 'border-box',
        ...(hit ? { background: 'var(--gold)', color: 'var(--bg-deep)' } : { border: `2px ${dashed ? 'dashed' : 'solid'} var(--subtext)`, color: 'var(--subtext)' }),
      }}
    >
      {leaned && <ResultIcon kind={result.kind} size={22} />}
    </span>
  );
}

export default function PropResultBar({ result, leaned, side, line, stat }: PropResultBarProps) {
  const hit = leaned && result.kind === 'hit';
  const show = lineDisplay(side, line, stat);
  const label = leaned ? `Final · ${RESULT_WORD[result.kind]}` : 'Final';
  return (
    <div className="flex flex-col" style={{ gap: 8 }}>
      <section
        data-prop-result={leaned ? result.kind : 'final'}
        aria-label={leaned ? resultAria(result, side, line, stat) : 'Final result'}
        className="grid items-center"
        style={{
          gridTemplateColumns: '44px minmax(0, 1fr) auto',
          gap: 12,
          padding: 14,
          borderRadius: 'var(--radius-lg)',
          ...(hit ? { background: `linear-gradient(160deg, ${GOLD_FILL}, var(--card-deep-b) 65%)`, border: `1px solid ${GOLD_EDGE}` } : { background: 'var(--card-deep-mid)', border: '1px solid var(--matchup-track)' }),
        }}
      >
        <Mark result={result} leaned={leaned} />
        <span className="flex min-w-0 flex-col" style={{ gap: 3 }}>
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: hit ? 'var(--gold)' : resultColor('miss') }}>{label}</span>
          {result.actual === null ? (
            <span style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1, color: 'var(--subtext)' }}>Didn’t play</span>
          ) : (
            <span className="truncate tabular-nums" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1, color: 'var(--text)' }}>
              {result.actual} <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--subtext)' }}>{resultUnit(stat, result.actual)}</span>
            </span>
          )}
        </span>
        <span className="flex flex-col items-end" style={{ gap: 4, fontSize: 11, fontWeight: 600, color: 'var(--subtext)' }}>
          {leaned ? (
            <>
              <span className="inline-flex items-center whitespace-nowrap" style={{ gap: 4 }}>
                <DirTag side={side} word={show.word} arrow={show.arrow} />
                {stat !== 'anytime_td' && <span className="tabular-nums" style={{ fontWeight: 800, color: 'var(--text)' }}>{show.main}</span>}
              </span>
              <span className="whitespace-nowrap">{resultMargin(result, side, line, stat)}</span>
            </>
          ) : (
            <span className="whitespace-nowrap">No lean on this line</span>
          )}
        </span>
      </section>
      <p style={{ ...LABEL9, margin: '4px 0 0' }}>Before kickoff · the lean</p>
    </div>
  );
}
