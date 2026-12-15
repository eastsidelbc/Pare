/**
 * WeatherStrip — the game's pregame weather (plan docs/plans/2026-12-14-prop-row-arrows.md, mockup
 * "A + weather"). Outdoor: line 1 = pin + stadium + "Forecast", line 2 = gusts · temp · rain.
 * Indoor: "Indoors · <stadium>". A fact: grey text, white numbers, no arrow. 11/600.
 * Where: once at the top of the game screen, above the lines (`framed` = its own card), and as the
 * top line of the prop page card (hairline under it). Not on the game screen's prop previews (one
 * game → the same line on every card). Hidden once the game starts.
 */
import type { ReactNode } from 'react';
import { LIST_CARD } from '@/components/myteam/style';
import type { WeatherFact } from '@/lib/leans/weather';

const ICON = { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

const Wind = () => (
  <svg {...ICON}>
    <path d="M3 8h11a3 3 0 1 0-3-3" />
    <path d="M3 12h16a3 3 0 1 1-3 3" />
    <path d="M3 16h7" />
  </svg>
);
const Temp = () => (
  <svg {...ICON}>
    <path d="M14 14.76V4a2 2 0 0 0-4 0v10.76a4 4 0 1 0 4 0z" />
  </svg>
);
const Rain = () => (
  <svg {...ICON}>
    <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />
  </svg>
);
const Pin = () => (
  <svg {...ICON}>
    <path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);
const Dome = () => (
  <svg {...ICON}>
    <path d="M3 18a9 9 0 0 1 18 0" />
    <path d="M2 18h20" />
  </svg>
);

const B = ({ children }: { children: ReactNode }) => <b style={{ color: 'var(--text)', fontWeight: 800 }}>{children}</b>;

function Item({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center" style={{ gap: 4 }}>
      {icon}
      <span>{children}</span>
    </span>
  );
}

export default function WeatherStrip({ fact, framed = false }: { fact: WeatherFact; framed?: boolean }) {
  const frame = framed ? { ...LIST_CARD, padding: '10px 12px' } : { paddingBottom: 10, borderBottom: '1px solid var(--hairline)' };
  return (
    <div data-weather={fact.kind} className="flex flex-col" style={{ gap: 6, fontSize: 11, fontWeight: 600, color: 'var(--subtext)', lineHeight: 'normal', ...frame }}>
      {fact.kind === 'indoor' ? (
        <Item icon={<Dome />}>
          Indoors · <B>{fact.venue}</B>
        </Item>
      ) : (
        <>
          {fact.venue && (
            <div className="flex items-center" style={{ gap: 4 }}>
              <Pin />
              <span className="min-w-0 truncate">
                <B>{fact.venue}</B>
              </span>
              <span className="flex-none" style={{ marginLeft: 'auto' }}>
                Forecast
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center" style={{ gap: '6px 12px' }}>
            {fact.gustMph !== null && (
              <Item icon={<Wind />}>
                Gusts <B>{fact.gustMph} mph</B>
              </Item>
            )}
            {fact.tempF !== null && (
              <Item icon={<Temp />}>
                <B>{`${fact.tempF}°`}</B>
              </Item>
            )}
            {fact.precipPct !== null && (
              <Item icon={<Rain />}>
                <B>{`${fact.precipPct}%`}</B> rain
              </Item>
            )}
            {!fact.venue && <span style={{ marginLeft: 'auto' }}>Forecast</span>}
          </div>
        </>
      )}
    </div>
  );
}
