'use client';

/**
 * Route-level error boundary (App Router). Renders in place of a page's content
 * when a Client/Server Component throws, inside the root layout (nav still shows).
 * On `PageShell` with Back, like every pushed screen (navigation contract, design-system §10).
 * We intentionally do NOT surface the error message/stack to the user.
 */
import PageShell from '@/components/navigation/PageShell';
import PageTitle from '@/components/navigation/PageTitle';

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <PageShell bordered header={<PageTitle label="Error" back />}>
      <div className="mx-auto flex max-w-[600px] flex-col items-center gap-3.5 px-6 py-16 text-center">
        <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--gold)' }}>
          Something went wrong
        </div>
        <p style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--subtext)', maxWidth: 340 }}>
          Pare hit an unexpected error loading this view. It&apos;s usually temporary.
        </p>
        <button
          onClick={reset}
          className="touch-optimized"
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
          Try again
        </button>
      </div>
    </PageShell>
  );
}
