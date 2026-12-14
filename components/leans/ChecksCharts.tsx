/**
 * ChecksCharts — a checks prop page's matchup bar charts (Round 04; gallery `charts`). Pure render
 * of `PropChecks.charts` (lib/leans/propChecks): one card per chart, one bar per row (label · track ·
 * value + rank words). Fills: green when the bar's check row agrees with the lean, gold for his own
 * group / role, slate otherwise. A white tick on each track = the league average (when the chart
 * has one), explained once under the bars.
 */

import { LIST_CARD } from '@/components/myteam/style';
import type { ChartView } from '@/lib/leans/propChecks';
import { LABEL11 } from './ui';

const NOTE = { margin: '4px 0 0', fontSize: 11, fontWeight: 600, lineHeight: 1.45, color: 'var(--subtext)' } as const;

function Chart({ chart }: { chart: ChartView }) {
  const max = Math.max(0, chart.tick ?? 0, ...chart.bars.map((b) => b.value));
  const pctOf = (v: number) => (max > 0 ? Math.max(0, Math.min(100, (v / max) * 100)) : 0);
  const tick = typeof chart.tick === 'number' && Number.isFinite(chart.tick) ? chart.tick : null;
  return (
    <>
      <h2 style={{ ...LABEL11, margin: '6px 2px 0' }}>{chart.title}</h2>
      <div data-chart={chart.key} className="flex flex-col" style={{ ...LIST_CARD, padding: '8px 10px', gap: 2 }}>
        {chart.bars.map((b) => {
          const fill = b.state === 'agrees' ? 'var(--green)' : b.mine ? 'var(--gold)' : 'var(--muted)';
          return (
            <div key={b.label} data-bar={b.label} className="grid items-center tabular-nums" style={{ gridTemplateColumns: '64px minmax(0,1fr) auto', gap: 8, minHeight: 28 }}>
              <span style={{ fontSize: 12, fontWeight: b.mine ? 800 : 600, color: b.mine ? 'var(--gold)' : 'var(--subtext)' }}>{b.label}</span>
              <span aria-hidden className="relative block" style={{ height: 10, borderRadius: 'var(--radius-sm)', background: 'var(--matchup-track)' }}>
                <i className="block h-full" style={{ width: `${pctOf(b.value)}%`, borderRadius: 'var(--radius-sm)', background: fill }} />
                {tick !== null && <em data-tick className="absolute" style={{ top: -2, bottom: -2, width: 2, left: `calc(${pctOf(tick)}% - 1px)`, background: 'var(--text)', opacity: 0.7 }} />}
              </span>
              <span className="whitespace-nowrap text-right" style={{ fontSize: 12, fontWeight: 600, color: 'var(--subtext)' }}>
                <b style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)' }}>{b.display ?? b.value.toFixed(1)}</b>
                {b.rank && <span style={{ marginLeft: 6 }}>{b.rank}</span>}
              </span>
            </div>
          );
        })}
        {tick !== null && <p style={NOTE}>White tick = league average ({tick.toFixed(1)}).</p>}
        {chart.note && <p style={NOTE}>{chart.note}</p>}
      </div>
    </>
  );
}

export default function ChecksCharts({ charts }: { charts: readonly ChartView[] }) {
  if (charts.length === 0) return null;
  return (
    <div data-checks-charts className="flex flex-col" style={{ gap: 8 }}>
      {charts.map((c) => (
        <Chart key={c.key} chart={c} />
      ))}
    </div>
  );
}
