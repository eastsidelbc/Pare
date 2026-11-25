/**
 * Leans — the third tab: this week's games with their lines and a data lean, and the
 * strongest-first board of book prop lines that lean (Games | Props, `?view=props`).
 * Static shell; data loads client-side from /api/leans/* + the shared schedule store.
 * Plans: docs/plans/2026-10-14-leans-tab.md, docs/plans/2026-11-24-leans-reorg.md.
 * Wrapped in Suspense because the screen reads `useSearchParams` (Next 15 requirement for a
 * static route; same pattern as /compare). The fallback is what the static HTML holds, so it's
 * the real layout in skeleton form, not a blank screen.
 */

import type { Metadata } from 'next';
import { Suspense } from 'react';
import LeansLoading from '@/components/leans/LeansLoading';
import LeansScreen from '@/components/leans/LeansScreen';

export const metadata: Metadata = { title: 'Leans · Pare' };

export default function LeansPage() {
  return (
    <Suspense fallback={<LeansLoading />}>
      <LeansScreen />
    </Suspense>
  );
}
