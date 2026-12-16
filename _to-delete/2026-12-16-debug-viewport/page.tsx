/**
 * /debug/viewport — TEMPORARY screen-fit test for the home-screen app bottom bar.
 * Reached from a temporary link on /about. Delete this route, the About link and
 * components/debug/ViewportTest.tsx once the fix ships.
 * Audit: docs/plans/leans/reports/05-bottom-gap-audit.md.
 */

import type { Metadata } from 'next';
import ViewportTest from '@/components/debug/ViewportTest';

export const metadata: Metadata = { title: 'Screen-fit test · Pare', robots: { index: false, follow: false } };

export default function ViewportTestPage() {
  return <ViewportTest />;
}
