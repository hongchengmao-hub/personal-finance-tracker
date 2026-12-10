import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import type { TrendPoint } from '../../api/insights';
import { formatMonth } from '../../lib/dates';
import { formatCents, formatCentsCompact } from '../../lib/money';

// SVG attributes can't read CSS variables, so the chart gets the token values directly.
// Income green and expense red pass the colorblind check (ΔE 12.9), and every line also
// has a name in the legend, so color is never the only clue.
const CHART_COLORS = {
  income: '#2f9e5a', // --color-positive
  spending: '#a3321f', // --color-brick
  grid: '#e3e6e4', // --color-rule
  axisText: '#5f6964', // --color-ink-muted
};

const SERIES = [
  { key: 'incomeCents', name: 'Income', color: CHART_COLORS.income },
  { key: 'expenseCents', name: 'Spending', color: CHART_COLORS.spending },
] as const;

// "2026-11" -> "Nov"
function shortMonth(month: string): string {
  return formatMonth(month).slice(0, 3);
}

// Income and spending per month, as two lines.
export function TrendChart({ points }: { points: TrendPoint[] }) {
  // Derived data: the same points plus a short label for the x-axis. useMemo keeps
  // the result between renders, so it's only rebuilt when `points` changes. (The work
  // here is tiny; the bigger win is that Recharts gets the same array and can skip
  // redrawing.)
  const data = useMemo(() => {
    const rows = [];
    for (const point of points) {
      rows.push({ ...point, label: shortMonth(point.month) });
    }
    return rows;
  }, [points]);

  const latest = points.at(-1);

  return (
    <div>
      {/* The legend, with this month's value as each line's label. */}
      <ul className="mb-4 flex flex-wrap gap-x-8 gap-y-2">
        {SERIES.map((series) => (
          <li key={series.key}>
            <span className="flex items-center gap-2 text-sm text-ink-muted">
              <span
                aria-hidden="true"
                className="h-0.5 w-4 rounded-full"
                style={{ backgroundColor: series.color }}
              />
              {series.name}
            </span>
            <span className="font-mono text-2xl tracking-tight">
              {latest ? formatCents(latest[series.key]) : '—'}
            </span>
          </li>
        ))}
      </ul>

      {/* The chart is drawn for sighted users; the table below has every value. */}
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: CHART_COLORS.grid }}
              tick={{ fill: CHART_COLORS.axisText, fontSize: 12 }}
            />
            <YAxis
              tickFormatter={formatCentsCompact}
              // Four round steps (e.g. $0, $2K, $4K, $6K) are easier to read than many.
              tickCount={4}
              tickLine={false}
              axisLine={false}
              width={56}
              tick={{ fill: CHART_COLORS.axisText, fontSize: 12 }}
            />
            <Tooltip content={TrendTooltip} cursor={{ stroke: CHART_COLORS.grid }} />
            {SERIES.map((series) => (
              <Line
                key={series.key}
                dataKey={series.key}
                name={series.name}
                type="linear"
                stroke={series.color}
                strokeWidth={2}
                dot={{ r: 4, fill: series.color, stroke: '#ffffff', strokeWidth: 2 }}
                activeDot={{ r: 5, stroke: '#ffffff', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-ink-muted hover:text-ink">Show the numbers</summary>
        <table className="mt-3 w-full">
          <thead>
            <tr className="text-left text-ink-muted">
              <th className="py-1.5 font-normal">Month</th>
              <th className="py-1.5 text-right font-normal">Income</th>
              <th className="py-1.5 text-right font-normal">Spending</th>
              <th className="py-1.5 text-right font-normal">Net</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {points.map((point) => (
              <tr key={point.month} className="border-t border-rule">
                <td className="py-1.5 font-sans">{formatMonth(point.month)}</td>
                <td className="py-1.5 text-right">{formatCents(point.incomeCents)}</td>
                <td className="py-1.5 text-right">{formatCents(point.expenseCents)}</td>
                <td className="py-1.5 text-right">{formatCents(point.netCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

// The hover card: the month, then each line's value (value first, name second).
function TrendTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const point = payload[0].payload as TrendPoint;

  return (
    <div className="rounded-xl border border-rule bg-surface px-3 py-2 text-sm shadow-sm">
      <p className="mb-1 text-ink-muted">{formatMonth(point.month)}</p>
      {SERIES.map((series) => (
        <p key={series.key} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-0.5 w-3 rounded-full"
            style={{ backgroundColor: series.color }}
          />
          <span className="font-mono font-medium">{formatCents(point[series.key])}</span>
          <span className="text-ink-muted">{series.name}</span>
        </p>
      ))}
    </div>
  );
}
