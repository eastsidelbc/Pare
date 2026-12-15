/**
 * PropMarketCard — the prop page's Market card, after the game-log bars (Round 04, gallery round 2
 * `market`; PROP_PROPOSALS "Approved add-ons"). Display only, never part of the lean:
 *
 *   BOOK SAYS  the implied chance of the shown side's price (hidden when the line is unpriced)
 *   HIS RATE   how often he has cleared this line on that side this season
 *   LINE MOVE  opened → now (stops at kickoff)
 *   ladder     his hit rate at the line ± one step (line props only)
 *   2+ TDs     anytime-TD props: "2+ TDs: Book X%" when that market is posted + priced
 *
 * "MARKET ⓘ" label = a button that reopens the gold explainer strip; ✕ closes it for good
 * (versioned localStorage key `MARKET_TIP_KEY`, storage blocked → closes for this view only).
 */

'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { LIST_CARD } from '@/components/myteam/style';
import { pct } from '@/lib/leans/format';
import { MARKET_TIP_KEY, readFlag, writeFlag } from '@/lib/leans/placeMemory';
import { browserStore } from '@/lib/navigation/place';
import type { MarketCardData } from '@/lib/leans/propChecks';
import { LABEL11 } from './ui';

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Explainer: shown until ✕ (localStorage, versioned); "MARKET ⓘ" reopens it for this visit. */
function useMarketTip(initial?: boolean): [boolean, () => void, () => void] {
  const [show, setShow] = useState(initial ?? false);
  useEffect(() => {
    if (initial === undefined) setShow(!readFlag(browserStore('local'), MARKET_TIP_KEY));
  }, [initial]);
  return [
    show,
    () => {
      setShow(false);
      writeFlag(browserStore('local'), MARKET_TIP_KEY);
    },
    () => setShow(true),
  ];
}

function Cell({ label, value, small = false }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center text-center" style={{ padding: '6px 4px', borderRadius: 'var(--radius-md)', border: '1px solid var(--hairline)', background: 'var(--nav-bg)' }}>
      <small style={{ fontSize: 11, fontWeight: 700, color: 'var(--subtext)' }}>{label}</small>
      <b className="tabular-nums" style={{ fontSize: small ? 12 : 13, fontWeight: 800, color: 'var(--text)' }}>
        {value}
      </b>
    </div>
  );
}

export interface PropMarketCardProps {
  data: MarketCardData;
  /** "under" / "over" / "yes" — the side the rate + ladder read. */
  sideWord: string;
  /** Start with the explainer open / closed (tests render without effects). */
  tip?: boolean;
}

export default function PropMarketCard({ data, sideWord, tip }: PropMarketCardProps) {
  const [show, close, reopen] = useMarketTip(tip);
  const cells: Array<{ label: string; value: string; small?: boolean }> = [];
  if (data.book !== null) cells.push({ label: 'Book says', value: pct(data.book) });
  if (data.rate) cells.push({ label: 'His rate', value: pct(data.rate.share) });
  if (data.move) cells.push({ label: 'Line move', value: data.move, small: true });
  if (cells.length === 0 && !data.ladder) return null;
  return (
    <section data-market-card aria-label="Market" className="flex flex-col" style={{ gap: 6 }}>
      {/* Named by its visible text + a screen-reader hint, never an aria-label that drops the ⓘ (axe label-content-name-mismatch). */}
      <button type="button" onClick={reopen} className="inline-flex items-center self-start touch-optimized active:opacity-70" style={{ ...LABEL11, minHeight: 44, gap: 6, margin: '0 2px' }}>
        Market <span style={{ color: 'var(--gold-bright)', letterSpacing: 0 }}>ⓘ</span>
        <span className="sr-only">: what these numbers mean</span>
      </button>
      <div className="flex flex-col" style={{ ...LIST_CARD, padding: 12, gap: 8 }}>
        {show && (
          <div
            data-market-tip
            className="flex items-start"
            style={{
              gap: 8,
              padding: '6px 0 6px 10px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid color-mix(in srgb, var(--gold-bright) 35%, transparent)',
              background: 'color-mix(in srgb, var(--gold-bright) 10%, transparent)',
              fontSize: 12,
              fontWeight: 600,
              lineHeight: 1.45,
              color: 'var(--text)',
            }}
          >
            <span className="flex-1">
              <b>Book says</b> = the chance the book’s price implies. <b>His rate</b> = how often he’s beaten this line. <b>Line move</b> = where the line opened vs now.
              {data.ladder ? (
                <>
                  {' '}
                  <b>Ladder</b> = his hit rate at nearby lines.
                </>
              ) : null}
            </span>
            <button type="button" onClick={close} aria-label="Close the Market explainer" className="flex h-11 w-11 flex-none items-center justify-center touch-optimized active:opacity-60" style={{ color: 'var(--subtext)', marginTop: -6 }}>
              <X size={16} strokeWidth={2.4} aria-hidden />
            </button>
          </div>
        )}
        {cells.length > 0 && (
          <div className="grid" style={{ gap: 8, gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}>
            {cells.map((c) => (
              <Cell key={c.label} {...c} />
            ))}
          </div>
        )}
        {data.ladder && (
          <ul data-ladder aria-label={`His ${sideWord} rate at nearby lines`} className="flex flex-wrap justify-center" style={{ gap: 6, margin: 0, padding: 0, listStyle: 'none', fontSize: 12, fontWeight: 600, color: 'var(--subtext)' }}>
            {data.ladder.map((l) => (
              <li
                key={l.line}
                data-on={l.on ? 'yes' : 'no'}
                className="tabular-nums"
                style={{ padding: '4px 8px', borderRadius: 'var(--radius-md)', border: `1px solid ${l.on ? 'var(--gold-bright)' : 'var(--hairline)'}`, background: 'var(--nav-bg)' }}
              >
                {fmt(l.line)}:{' '}
                <b style={{ color: 'var(--text)', fontWeight: 800 }}>
                  {l.hits} of {l.games}
                </b>
                {l.on ? ` ${sideWord}` : ''}
              </li>
            ))}
          </ul>
        )}
        {data.twoPlus !== null && (
          <p data-two-plus style={{ margin: 0, fontSize: 12, fontWeight: 600, color: 'var(--subtext)' }}>
            2+ TDs: Book <b style={{ color: 'var(--text)', fontWeight: 800 }}>{pct(data.twoPlus)}</b>
          </p>
        )}
      </div>
    </section>
  );
}
