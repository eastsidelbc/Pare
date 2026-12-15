/**
 * PageTitle — the §9 "H1 · Inline" header row ("Pare" + a gold-bright label), for `PageShell`'s
 * `header` slot. `back` adds the pushed-screen Back (navigation contract rule 4); `children`
 * sit on the right (e.g. Standings' view toggle).
 */

import type { ReactNode } from 'react';
import BackButton from './BackButton';

export default function PageTitle({ label, back = false, children }: { label: string; back?: boolean; children?: ReactNode }) {
  return (
    <div className={`mx-auto flex h-[52px] w-full max-w-[1440px] items-center gap-1 pr-4 ${back ? 'pl-1.5' : 'pl-4'}`}>
      {back && <BackButton />}
      <h1 className="whitespace-nowrap font-black tracking-tight" style={{ fontSize: '20px', color: 'var(--text)' }}>
        Pare
        <span
          className="ml-1.5 font-bold"
          style={{ fontSize: '9.5px', letterSpacing: '0.26em', textTransform: 'uppercase', color: 'var(--gold-bright)' }}
        >
          {label}
        </span>
      </h1>
      {children && <div className="ml-auto">{children}</div>}
    </div>
  );
}
