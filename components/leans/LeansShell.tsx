/**
 * Leans page column on the shared `PageShell` (navigation contract, docs/design-system.md §10):
 * the document scrolls, the header is sticky, the spot is kept per URL (`usePlace`). This file
 * only adds the Leans column width and the pushed-screen title row the game, prop and player
 * screens share (mockup `.ctitle`: 44px, back chevron, centred title "ATL @ LV · Week 7").
 *
 * Each screen renders its own <LeansFooter /> at the end of its content so the gate can see it
 * on every route.
 */

'use client';

import type { ReactNode } from 'react';
import BackButton from '@/components/navigation/BackButton';
import PageShell from '@/components/navigation/PageShell';
import type { PlaceOptions } from '@/lib/navigation/usePlace';

/**
 * `wide` = the Leans list (2 game cards / 2 tiers across on iPad, up to 1040px, header hairline);
 * pushed screens keep the 600px column, except `twoColumn` (the Round 03 prop page: 2 columns on
 * iPad, up to 840px). `ready` = the screen's data has rendered (a return restores its spot after
 * it); `place` = extra state kept with the spot.
 */
export function LeansShell({
  header,
  children,
  wide = false,
  twoColumn = false,
  ready = true,
  place,
}: {
  header: ReactNode;
  children: ReactNode;
  wide?: boolean;
  twoColumn?: boolean;
  ready?: boolean;
  place?: PlaceOptions;
}) {
  return (
    <PageShell header={header} bordered={wide} ready={ready} place={place}>
      <div className={`mx-auto w-full ${wide ? 'max-w-[1040px]' : twoColumn ? 'max-w-[840px]' : 'max-w-[600px]'}`}>{children}</div>
    </PageShell>
  );
}

/** Pushed-screen title row: ‹ back · "{title} · {sub}" centred. */
export function LeansTitleBar({ title, sub, backHref }: { title: string; sub?: string; backHref?: string }) {
  return (
    <div className="mx-auto grid h-11 w-full max-w-[600px] items-center" style={{ gridTemplateColumns: '44px 1fr 44px', padding: '0 6px' }}>
      {/* Came from a Leans screen → real Back (keeps the list's scroll + filter); from another
          tab or a shared link → up: `backHref`, else the list in its last view. */}
      <BackButton fallbackHref={backHref} />
      <h1 className="truncate text-center" style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.02em', color: 'var(--text)' }}>
        {title}
        {sub && <span style={{ color: 'var(--subtext)', fontWeight: 700 }}> · {sub}</span>}
      </h1>
      <span aria-hidden />
    </div>
  );
}
