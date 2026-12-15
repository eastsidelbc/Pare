/**
 * About — who makes Pare, how to reach us, data disclaimer.
 *
 * A pushed screen of Home (navigation contract, design-system §10) on `PageShell`: the
 * document scrolls, sticky "H1 · Inline" header (Back + Pare + gold-bright "ABOUT"), one deep
 * card, SiteFooter at the end. Static — no data fetching.
 */

import Link from 'next/link';
import PageShell from '@/components/navigation/PageShell';
import PageTitle from '@/components/navigation/PageTitle';

export const metadata = { title: 'About · Pare' };

const SUPPORT_EMAIL = 'support@pare.gg';

export default function AboutPage() {
  return (
    <PageShell bordered header={<PageTitle label="About" back />}>
      <div className="mx-auto w-full max-w-[600px] px-4 pt-4 pb-4">
        <section
          className="space-y-3 px-4 py-4"
          style={{
            borderRadius: 'var(--radius-lg)',
            border: '1px solid var(--hairline)',
            background: 'linear-gradient(90deg, var(--card-deep-a), var(--card-deep-mid) 50%, var(--card-deep-b))',
            fontSize: '14px',
            lineHeight: 1.55,
            color: 'var(--text)',
          }}
        >
          <p>Pare™ is made by Pare LLC (Minnesota).</p>
          <p>
            <span style={{ color: 'var(--subtext)' }}>Contact: </span>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="site-footer-link underline underline-offset-2"
              style={{ fontSize: 'inherit', color: 'var(--gold-bright)' }}
            >
              {SUPPORT_EMAIL}
            </a>
          </p>
          <p style={{ color: 'var(--subtext)' }}>
            Stats from public sources. Not affiliated with the NFL or any league or team.
          </p>
          <p>
            <Link href="/privacy" className="site-footer-link underline underline-offset-2" style={{ fontSize: 'inherit' }}>
              Privacy Policy
            </Link>
          </p>
          {/* TEMPORARY (bottom-bar audit 05): remove with app/debug/viewport. */}
          <p>
            <Link href="/debug/viewport" className="site-footer-link underline underline-offset-2" style={{ fontSize: 'inherit' }}>
              Screen-fit test (temporary)
            </Link>
          </p>
        </section>
      </div>
    </PageShell>
  );
}
