/**
 * Leans page shell — the app-shell rule (header fixed, only <main> scrolls, no
 * bounce) for every Leans screen, plus the pushed-screen title row the game,
 * prop and player screens share (mockup `.ctitle`: 44px, back chevron, centred
 * title "ATL @ LV · Week 7").
 *
 * Each screen renders its own <LeansFooter /> at the end of its content so the
 * gate can see it on every route.
 */

'use client';

import type { ReactNode, Ref } from 'react';
import SiteFooter from '@/components/SiteFooter';
import BackButton from '@/components/navigation/BackButton';

/**
 * `wide` = the Leans list (2 game cards / 2 tiers across on iPad, up to 1040px); pushed
 * screens keep the 600px column, except `twoColumn` (the Round 03 prop page: 2 columns on
 * iPad, up to 840px). `mainRef` = the scroller (the list resets it on a view switch).
 */
export function LeansShell({
  header,
  children,
  wide = false,
  twoColumn = false,
  mainRef,
}: {
  header: ReactNode;
  children: ReactNode;
  wide?: boolean;
  twoColumn?: boolean;
  mainRef?: Ref<HTMLElement>;
}) {
  return (
    <div className="flex flex-col overflow-hidden" style={{ height: 'var(--app-h, 100dvh)', background: 'var(--bg-deep)' }}>
      {header}
      <main
        ref={mainRef}
        className="flex-1 min-h-0 overflow-y-auto"
        style={{
          touchAction: 'pan-y',
          overscrollBehavior: 'contain',
          paddingBottom: 'calc(var(--nav-reserve) + 16px)',
        }}
      >
        <div className={`mx-auto w-full ${wide ? 'max-w-[1040px]' : twoColumn ? 'max-w-[840px]' : 'max-w-[600px]'}`}>{children}</div>
        <SiteFooter />
      </main>
    </div>
  );
}

/** Pushed-screen title row: ‹ back · "{title} · {sub}" centred. */
export function LeansTitleBar({ title, sub, backHref = '/leans' }: { title: string; sub?: string; backHref?: string }) {
  return (
    <header className="flex-none" style={{ background: 'var(--bg-deep)', paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="mx-auto grid h-11 w-full max-w-[600px] items-center" style={{ gridTemplateColumns: '44px 1fr 44px', padding: '0 6px' }}>
        {/* Came from inside the app → real Back (keeps the list's scroll + filter); straight from
            a shared link → the list, never out of Pare. */}
        <BackButton fallbackHref={backHref} />
        <h1 className="truncate text-center" style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.02em', color: 'var(--text)' }}>
          {title}
          {sub && <span style={{ color: 'var(--subtext)', fontWeight: 700 }}> · {sub}</span>}
        </h1>
        <span aria-hidden />
      </div>
    </header>
  );
}
