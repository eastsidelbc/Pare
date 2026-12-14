/**
 * PropCarousel — "STRONGEST · 4 OF LAST 4" at the top of the Games view (mockup
 * iphone-games.png): a sideways scroll-snap row of 168px cards, one per prop that hit in every
 * one of the last 4 games, by kickoff. Each card is tinted by its direction and opens the prop.
 * Renders nothing when there are none. Bleeds to the screen edge (negative margin = the gutter).
 * On a graded week the "4/4" corner shows the result instead (✓ 112 gold · ✕ 41 · PUSH · DNP).
 */

import Link from 'next/link';
import type { BoardProp } from '@/lib/leans/board';
import { gameLabel, tierLabel } from '@/lib/leans/board';
import { lineDisplay } from '@/lib/leans/format';
import HitDots from './HitDots';
import { resultColor, ResultIcon } from './ResultBlock';
import { RESULT_WORD, resultAria, resultMain } from '@/lib/leans/resultText';
import { DIRECTION, DirTag } from './direction';
import { propHref } from './propLinks';

export const SECTION_LABEL = { fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase' } as const;

/** A carousel card's height (padding 12 × 2 + 4 lines at 1.2 + 3 gaps of 6 + 1px borders). */
const CARD_H = 114;

/**
 * Same footprint as the carousel while the props load, so the game cards below don't jump
 * down under a finger when it arrives (review 2026-11-24).
 */
export function PropCarouselSkeleton() {
  return (
    <div data-carousel-skeleton aria-hidden className="flex flex-col" style={{ gap: 8 }}>
      <div className="skeleton rounded-sm" style={{ width: 170, height: 13 }} />
      <div className="-mx-4 flex overflow-hidden px-4 md:-mx-6 md:px-6" style={{ gap: 10 }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="skeleton flex-none" style={{ width: 168, height: CARD_H, borderRadius: 'var(--radius-lg)' }} />
        ))}
      </div>
    </div>
  );
}

export default function PropCarousel({ items }: { items: readonly BoardProp[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="leans-carousel-h" className="flex flex-col" style={{ gap: 8 }}>
      <div className="flex items-baseline justify-between">
        <h2 id="leans-carousel-h" style={{ ...SECTION_LABEL, margin: 0, color: 'var(--gold)' }}>{tierLabel('strongest')}</h2>
        <span style={{ fontSize: 12, color: 'var(--subtext)' }}>tap to see</span>
      </div>
      <div
        data-carousel-scroller
        className="no-scrollbar -mx-4 flex scroll-px-4 overflow-x-auto px-4 md:-mx-6 md:scroll-px-6 md:px-6"
        style={{ gap: 10, scrollSnapType: 'x mandatory', touchAction: 'pan-x pan-y' }}
      >
        {items.map(({ e, side, hits, games, result }) => {
          const d = DIRECTION[side];
          const show = lineDisplay(side, e.prop.line, e.prop.stat);
          return (
            <Link
              key={e.prop.id}
              data-carousel-card
              href={propHref(e.prop.id)}
              className="flex flex-col touch-optimized active:opacity-80"
              style={{
                flex: '0 0 168px',
                gap: 6,
                padding: 12,
                boxSizing: 'border-box',
                scrollSnapAlign: 'start',
                borderRadius: 'var(--radius-lg)',
                border: `1px solid ${d.edge}`,
                background: `linear-gradient(160deg, ${d.bg}, var(--card-deep-b) 60%)`,
                lineHeight: 1.2,
              }}
            >
              <span className="flex items-center justify-between">
                <DirTag side={side} word={show.word} arrow={show.arrow} />
                {result ? (
                  <span
                    data-result={result.kind}
                    aria-label={resultAria(result, side, e.prop.line, e.prop.stat)}
                    className="inline-flex items-center tabular-nums"
                    style={{ gap: 3, fontSize: 11, fontWeight: 800, color: resultColor(result.kind) }}
                  >
                    <ResultIcon kind={result.kind} />
                    {result.kind === 'hit' || result.kind === 'miss' ? resultMain(result, e.prop.stat) : RESULT_WORD[result.kind]}
                  </span>
                ) : (
                  <span className="tabular-nums" style={{ fontSize: 11, fontWeight: 700, color: 'var(--gold)' }}>
                    {hits}/{games}
                  </span>
                )}
              </span>
              <span className="truncate" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>
                {e.prop.playerName}
              </span>
              <span className="flex items-baseline" style={{ gap: 5 }}>
                <span className="tabular-nums" style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.5px', color: 'var(--text)' }}>
                  {show.main}
                </span>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--subtext)' }}>{show.sub}</span>
              </span>
              <span className="flex items-center justify-between" style={{ gap: 6 }}>
                <span className="truncate" style={{ fontSize: 11, color: 'var(--subtext)' }}>
                  {gameLabel(e.prop)}
                </span>
                <HitDots hits={e.lean?.hits ?? []} side={side} variant="compact" />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
