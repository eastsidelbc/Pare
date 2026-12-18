'use client';

/**
 * Route-level error boundary (App Router). Renders in place of a page's content
 * when a Client/Server Component throws, inside the root layout (nav still shows).
 * On `PageShell` with Back, like every pushed screen (navigation contract, design-system §10).
 * We intentionally do NOT surface the error message/stack to the user.
 */
import PageShell from '@/components/navigation/PageShell';
import PageTitle from '@/components/navigation/PageTitle';
import ErrorCard from '@/components/ui/ErrorCard';

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <PageShell bordered header={<PageTitle label="Error" back />}>
      <ErrorCard message="Pare hit an unexpected error loading this view. It's usually temporary." onRetry={reset} />
    </PageShell>
  );
}
