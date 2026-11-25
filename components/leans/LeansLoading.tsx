/**
 * LeansLoading — /leans first paint (the page's <Suspense> fallback). LeansScreen reads
 * `?view=` with useSearchParams, so Next prerenders only this fallback into the static HTML; it
 * keeps the real layout (68px header with the toggle + week shapes, carousel + game-card
 * skeletons, footer) so a cold load on a phone isn't a blank screen (review 2026-11-24).
 */

'use client';

import CardGrid from '@/components/ui/CardGrid';
import MatchupCardSkeleton from '@/components/schedule/MatchupCardSkeleton';
import LeansFooter from './LeansFooter';
import { LeansShell } from './LeansShell';
import { PropCarouselSkeleton } from './PropCarousel';

function HeaderShape() {
  return (
    <header className="flex-none border-b" style={{ background: 'var(--bg-deep)', borderColor: 'var(--hairline)', paddingTop: 'env(safe-area-inset-top)' }}>
      <h1 className="sr-only">Pare Leans</h1>
      <div className="mx-auto flex h-[68px] w-full max-w-[1040px] items-center justify-between px-4 md:px-6" style={{ gap: 10 }}>
        <div className="skeleton min-w-0 flex-1 rounded-full md:w-[360px] md:flex-none" style={{ height: 52 }} />
        <div className="skeleton flex-none rounded-full" style={{ width: 132, height: 44 }} />
      </div>
    </header>
  );
}

export default function LeansLoading() {
  return (
    <LeansShell wide header={<HeaderShape />}>
      <div data-leans-loading aria-busy="true" className="flex flex-col px-4 md:px-6" style={{ paddingTop: 12, gap: 12 }}>
        <PropCarouselSkeleton />
        <CardGrid minCard={340} maxCard={500} maxCols={2} gap={8}>
          {[0, 1, 2, 3].map((i) => (
            <MatchupCardSkeleton key={i} />
          ))}
        </CardGrid>
        <LeansFooter />
      </div>
    </LeansShell>
  );
}
