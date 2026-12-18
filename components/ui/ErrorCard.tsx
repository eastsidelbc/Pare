/**
 * ErrorCard — the one "something went wrong" block: gold eyebrow, a plain sentence, a 44 pt
 * "Try again" button. Used by the route error boundary (`app/error.tsx`) and Compare's data
 * error (retry = refetch). `app/global-error.tsx` keeps its own literal-hex copy (CSS vars
 * don't load there).
 */

'use client';

interface ErrorCardProps {
  message: string;
  onRetry: () => void;
}

export default function ErrorCard({ message, onRetry }: ErrorCardProps) {
  return (
    <div role="alert" className="mx-auto flex max-w-[600px] flex-col items-center gap-3.5 px-6 py-16 text-center">
      <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--gold)' }}>
        Something went wrong
      </div>
      <p style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--subtext)', maxWidth: 340 }}>{message}</p>
      <button
        type="button"
        onClick={onRetry}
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
  );
}
