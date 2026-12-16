/**
 * EarlierWeekRow — the "↑ Week N−1" tap row at the top of Home's week list (nav-simplify D2,
 * look B "Glass capsule": docs/plans/2026-12-16-nav-simplify/DECISIONS.md "H. tap row look").
 *
 * A tap adds the earlier week directly UNDER this row (above the weeks already loaded). The row
 * keeps its place and nothing above the screen changes height, so no scroll correction is
 * needed (Safari has no scroll anchoring). The row then names the week before that.
 *
 * States: resting · loading (the week wasn't loaded ahead; same capsule, shimmer, no layout
 * jump) · error (tap again to retry). A real <button>: keyboard + screen reader ("Show Week 6").
 */

'use client';

import { useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { cn } from '@/lib/utils';

type Status = 'idle' | 'loading' | 'error';

interface EarlierWeekRowProps {
  /** The week a tap adds (the loaded window's first week − 1). */
  week: number;
  /** Adds `week` above the list; rejects when it couldn't be loaded. */
  onLoad: () => Promise<void>;
}

export default function EarlierWeekRow({ week, onLoad }: EarlierWeekRowProps) {
  // The status belongs to one week: once that week is added (or the window jumps), the row
  // names another week and starts at rest.
  const [state, setState] = useState<{ week: number; status: Status }>({ week, status: 'idle' });
  const status: Status = state.week === week ? state.status : 'idle';

  const onClick = () => {
    if (status === 'loading') return;
    setState({ week, status: 'loading' });
    const settle = (next: Status) => setState((s) => (s.week === week ? { week, status: next } : s));
    onLoad().then(
      () => settle('idle'),
      () => settle('error'),
    );
  };

  return (
    <div className="mb-2 flex justify-center" aria-live="polite">
      <button
        type="button"
        data-earlier-week={week}
        onClick={onClick}
        aria-busy={status === 'loading'}
        aria-disabled={status === 'loading'}
        className={cn(
          'relative inline-flex max-w-full items-center justify-center overflow-hidden whitespace-nowrap rounded-full touch-optimized active:opacity-70',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright',
          status === 'loading' && 'skeleton',
        )}
        style={{
          height: 44,
          minWidth: 168,
          padding: '0 18px',
          gap: 8,
          fontSize: 13,
          fontWeight: 700,
          // Inline, so the loading shimmer (`.skeleton`) keeps the glass surface.
          background: 'var(--nav-bg)',
          border: '1px solid var(--glass-edge)',
          color: status === 'loading' ? 'var(--subtext)' : 'var(--text)',
        }}
      >
        {status === 'idle' && (
          <>
            <ArrowUp size={16} strokeWidth={2.4} style={{ color: 'var(--gold-bright)' }} aria-hidden />
            <span>
              <span className="sr-only">Show </span>Week {week}
            </span>
          </>
        )}
        {status === 'loading' && <span>Loading Week {week}…</span>}
        {status === 'error' && (
          <span>
            Week {week} didn’t load · <span style={{ color: 'var(--gold-bright)' }}>Retry</span>
          </span>
        )}
      </button>
    </div>
  );
}
