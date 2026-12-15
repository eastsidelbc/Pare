/**
 * PageTitle — the §9 "H1 · Inline" header row ("Pare" + a gold-bright label), for `PageShell`'s
 * `header` slot. `back` adds the pushed-screen Back (navigation contract rule 4); `children`
 * sit on the right (e.g. Standings' view toggle). `gutter="tight"` = 12px sides, for pages whose
 * content uses the 12px gutter (Leaders, §9.3).
 */

import type { ReactNode } from 'react';
import BackButton from './BackButton';

export default function PageTitle({
  label,
  back = false,
  gutter = 'base',
  children,
}: {
  label: string;
  back?: boolean;
  gutter?: 'base' | 'tight';
  children?: ReactNode;
}) {
  const side = gutter === 'tight' ? 'pr-3' : 'pr-4';
  const start = back ? 'pl-1.5' : gutter === 'tight' ? 'pl-3' : 'pl-4';
  return (
    <div className={`mx-auto flex h-[52px] w-full max-w-[1440px] items-center gap-1 ${side} ${start}`}>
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
