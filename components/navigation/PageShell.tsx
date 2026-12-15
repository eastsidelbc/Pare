/**
 * PageShell — the one page shell (navigation contract rule 1, docs/design-system.md §10).
 *
 * The document scrolls, not a box inside the page: the page grows to its content, the header
 * is `position: sticky` with the safe-area pad, and the content ends clear of the fixed bottom
 * nav. That is what lets iOS Safari shrink its toolbar, and gives native momentum, bounce,
 * status-bar tap to top and Back for free.
 *
 * `.doc-scroll` opts the page into the rollout gate in app/globals.css (`html:has(.doc-scroll)`
 * frees the document; pages not moved yet keep the old locked shell). The header's height is
 * published as `--header-h` on <html> so jump targets (`scroll-padding-top`) and later sticky
 * rows clear it.
 *
 * Spot: `usePlace` keeps the window's scroll spot per URL — restored on Back and on a tab return,
 * once `ready` (pass `ready={false}` while a screen's data is still loading; static pages are
 * ready at once). `place` passes extra state saved with the spot (Leans' "Show all lines").
 *
 * Compare's fit-screen mode joins this file when Compare moves (plan phase 7).
 */

'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import SiteFooter from '@/components/SiteFooter';
import { usePlace, type PlaceOptions } from '@/lib/navigation/usePlace';

export default function PageShell({
  header,
  children,
  bordered = false,
  ready = true,
  place,
}: {
  /** The header's inner row; PageShell supplies the sticky bar, background and safe-area pad. */
  header: ReactNode;
  children: ReactNode;
  /** Hairline under the header. */
  bordered?: boolean;
  /** The screen's content has rendered (a returning visit restores its spot after this). */
  ready?: boolean;
  /** Extra state kept with the spot (`usePlace` options). */
  place?: PlaceOptions;
}) {
  const headerRef = useRef<HTMLElement>(null);
  usePlace(ready, place);

  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty('--header-h', `${el.offsetHeight}px`);
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--header-h');
    };
  }, []);

  return (
    <div className="doc-scroll flex min-h-dvh flex-col" style={{ background: 'var(--bg-deep)' }}>
      <header
        ref={headerRef}
        className={`sticky top-0 z-30 ${bordered ? 'border-b' : ''}`}
        style={{ background: 'var(--bg-deep)', borderColor: 'var(--hairline)', paddingTop: 'env(safe-area-inset-top)' }}
      >
        {header}
      </header>
      <main className="flex-1" style={{ paddingBottom: 'calc(var(--nav-reserve) + 16px)' }}>
        {children}
        <SiteFooter />
      </main>
    </div>
  );
}
