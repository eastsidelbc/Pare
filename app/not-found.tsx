import Link from 'next/link';
import PageShell from '@/components/navigation/PageShell';
import PageTitle from '@/components/navigation/PageTitle';

/** Branded 404 (App Router), inside the root layout. On `PageShell` with Back (design-system §10). */
export default function NotFound() {
  return (
    <PageShell bordered header={<PageTitle label="404" back />}>
      <div className="mx-auto flex max-w-[600px] flex-col items-center gap-3.5 px-6 py-16 text-center">
        <div style={{ fontSize: 40, fontWeight: 900, letterSpacing: '-1px', color: 'var(--gold)' }}>404</div>
        <p style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--subtext)', maxWidth: 340 }}>
          That page doesn&apos;t exist. The matchup may have moved.
        </p>
        <Link
          href="/"
          className="flex items-center"
          style={{
            marginTop: 4,
            minHeight: 44,
            fontSize: 13,
            fontWeight: 700,
            color: 'var(--bg)',
            background: 'var(--gold)',
            borderRadius: 'var(--radius-md, 10px)',
            padding: '10px 20px',
          }}
        >
          Back to schedule
        </Link>
      </div>
    </PageShell>
  );
}
