/**
 * StatusToast — the small pill above the bottom nav for a short status line
 * ("Compare is full (8 tabs) — close one first", "Loading <league>…").
 * One toast for the app: My Team, Home's "Open full" and the Compare deep link use it.
 *
 * Renders nothing when `message` is null. Portaled to <body> so a transformed or
 * clipped ancestor (Home's animated matchup rows) can't move or hide it. No motion,
 * so there's nothing to turn off under prefers-reduced-motion.
 */

'use client';

import { createPortal } from 'react-dom';

export default function StatusToast({ message }: { message: string | null }) {
  if (!message || typeof document === 'undefined') return null;
  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-[70] flex justify-center"
      style={{ bottom: 'calc(var(--nav-reserve) + 16px)' }}
    >
      <div
        className="whitespace-nowrap rounded-full"
        style={{
          padding: '10px 16px', fontSize: 12, fontWeight: 700, color: 'var(--text)',
          background: 'var(--card-deep-a)', border: '1px solid var(--frame-mid)', boxShadow: 'var(--shadow-pop)',
        }}
      >
        {message}
      </div>
    </div>,
    document.body,
  );
}
