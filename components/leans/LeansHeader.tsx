/**
 * LeansHeader — the Leans list's fixed top bar (Leans reorg, mockup iphone-games.png): a big
 * **Games | Props** glass toggle where the "Pare LEANS" title was, WeekControl on the right.
 * ★ and the gear stay on Home only (no room for four controls at 393px). 68px row; widens with
 * the list on iPad. The page title stays for screen readers.
 */

'use client';

import WeekControl from '@/components/schedule/WeekControl';
import type { LeansView } from '@/lib/leans/url';
import ViewToggle from './ViewToggle';

export type { LeansView };

const VIEWS = [
  { id: 'games', label: 'Games' },
  { id: 'props', label: 'Props' },
] as const;

interface LeansHeaderProps {
  week: number;
  view: LeansView;
  onView: (v: LeansView) => void;
  onStep: (dir: -1 | 1) => void;
  onJump: (week: number) => void;
}

export default function LeansHeader({ week, view, onView, onStep, onJump }: LeansHeaderProps) {
  return (
    <header
      className="flex-none border-b"
      style={{ background: 'var(--bg-deep)', borderColor: 'var(--hairline)', paddingTop: 'env(safe-area-inset-top)' }}
    >
      <h1 className="sr-only">Pare Leans</h1>
      <div className="mx-auto flex h-[68px] w-full max-w-[1040px] items-center justify-between px-4 md:px-6" style={{ gap: 10 }}>
        <ViewToggle id="leans-view" label="Leans view" size="lg" options={VIEWS} value={view} onChange={onView} />
        <WeekControl activeWeek={week} onStep={onStep} onJump={onJump} />
      </div>
    </header>
  );
}
