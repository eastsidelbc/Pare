/**
 * Leans — the third tab: this week's games with their lines and a data lean, and the
 * strongest-first board of book prop lines that lean (Games | Props, `?view=props`).
 * Static shell; data loads client-side from /api/leans/* + the shared schedule store.
 * Plans: docs/plans/2026-10-14-leans-tab.md, docs/plans/2026-11-24-leans-reorg.md.
 * Wrapped in Suspense because the screen reads `useSearchParams` (Next 15 requirement for a
 * static route; same pattern as /compare).
 */

import type { Metadata } from 'next';
import { Suspense } from 'react';
import LeansScreen from '@/components/leans/LeansScreen';

export const metadata: Metadata = { title: 'Leans · Pare' };

export default function LeansPage() {
  return (
    <Suspense fallback={<div style={{ height: 'var(--app-h, 100dvh)', background: 'var(--bg-deep)' }} />}>
      <LeansScreen />
    </Suspense>
  );
}
