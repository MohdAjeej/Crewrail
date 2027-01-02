import { useState, type ReactNode } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
  type TooltipProps,
} from 'recharts';
import { BarChart3, Table2 } from 'lucide-react';
import { ChartCard } from '@/components/common/Cards';
import { Button } from '@/components/ui/button';
import type { EndpointId } from '@/lib/api/endpoints';
import { fmtDate, fmtNumber } from '@/lib/format';

/** Categorical slots in fixed order. Colour follows the series key, never its rank. */
export const SERIES = Array.from({ length: 8 }, (_, i) => `var(--series-${i + 1})`);
export const STATUS = { good: 'var(--status-good)', warning: 'var(--status-warning)', critical: 'var(--status-critical)' };

export interface SeriesDef {
  key: string;
  label: string;
  color?: string;
}

/** Plain dates on an axis read "Dec 31"; anything else is shown as it is. */
const dayTick = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? fmtDate(v).replace(/, \d{4}$/, '') : String(v));
const axisProps = { stroke: 'var(--chart-axis)', fontSize: 11, tickLine: false, axisLine: false } as const;

function ChartTooltip({ active, payload, label, unit }: TooltipProps<number, string> & { unit?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-elevated">
      {label != null && <p className="mb-1 font-semibold text-foreground">{label}</p>}
      <ul className="space-y-0.5">
        {payload.map((p) => (
          <li key={String(p.dataKey)} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} aria-hidden />
            <span className="text-muted-foreground">{p.name}</span>
            <span className="ml-auto pl-3 font-medium tabular text-foreground">
              {fmtNumber(Number(p.value), { maximumFractionDigits: 1 })}
              {unit}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const legendFormatter = (v: string) => <span className="text-xs text-foreground">{v}</span>;
const color = (s: SeriesDef, i: number) => s.color ?? SERIES[i % SERIES.length];

export function LineViz({ data, x, series, height = 240, unit }: { data: object[]; x: string; series: SeriesDef[]; height?: number; unit?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 3" />
        <XAxis dataKey={x} tickFormatter={dayTick} {...axisProps} minTickGap={16} />
        <YAxis {...axisProps} width={44} />
        <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ stroke: 'var(--chart-axis)', strokeDasharray: '3 3' }} />
        {series.length > 1 && <Legend iconType="circle" iconSize={8} formatter={legendFormatter} />}
        {series.map((s, i) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={color(s, i)} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'hsl(var(--card))' }} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function AreaViz({ data, x, series, height = 240, stacked = true, unit }: { data: object[]; x: string; series: SeriesDef[]; height?: number; stacked?: boolean; unit?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 3" />
        <XAxis dataKey={x} tickFormatter={dayTick} {...axisProps} minTickGap={16} />
        <YAxis {...axisProps} width={44} />
        <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ stroke: 'var(--chart-axis)', strokeDasharray: '3 3' }} />
        {series.length > 1 && <Legend iconType="circle" iconSize={8} formatter={legendFormatter} />}
        {series.map((s, i) => (
          <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stackId={stacked ? 'a' : undefined} stroke={color(s, i)} fill={color(s, i)} fillOpacity={0.18} strokeWidth={2} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BarViz({ data, x, series, height = 240, stacked, horizontal, unit }: { data: object[]; x: string; series: SeriesDef[]; height?: number; stacked?: boolean; horizontal?: boolean; unit?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart accessibilityLayer={false} data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 12, left: horizontal ? 8 : -12, bottom: 0 }} barGap={2} barCategoryGap="24%">
        <CartesianGrid vertical={horizontal} horizontal={!horizontal} stroke="var(--chart-grid)" strokeDasharray="3 3" />
        {horizontal ? (
          <>
            <XAxis type="number" {...axisProps} />
            <YAxis type="category" dataKey={x} {...axisProps} width={110} />
          </>
        ) : (
          <>
            <XAxis dataKey={x} tickFormatter={dayTick} {...axisProps} minTickGap={8} />
            <YAxis {...axisProps} width={44} />
          </>
        )}
        <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ fill: 'hsl(var(--muted))', opacity: 0.6 }} />
        {series.length > 1 && <Legend iconType="circle" iconSize={8} formatter={legendFormatter} />}
        {series.map((s, i) => {
          const last = i === series.length - 1;
          const r: [number, number, number, number] = horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0];
          return (
            <Bar key={s.key} dataKey={s.key} name={s.label} stackId={stacked ? 'a' : undefined} fill={color(s, i)} stroke="hsl(var(--card))" strokeWidth={stacked ? 1 : 0} radius={!stacked || last ? r : 0} maxBarSize={36} />
          );
        })}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutViz({ data, nameKey, valueKey, height = 240, colors }: { data: object[]; nameKey: string; valueKey: string; height?: number; colors?: string[] }) {
  const total = data.reduce((s, d) => s + Number((d as Record<string, unknown>)[valueKey] ?? 0), 0);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart accessibilityLayer={false}>
        <Tooltip content={<ChartTooltip />} />
        <Legend iconType="circle" iconSize={8} formatter={legendFormatter} layout="vertical" align="right" verticalAlign="middle" />
        <Pie rootTabIndex={-1} data={data} dataKey={valueKey} nameKey={nameKey} innerRadius="58%" outerRadius="85%" paddingAngle={1.5} stroke="hsl(var(--card))" strokeWidth={2}>
          {data.map((_, i) => (
            <Cell key={i} fill={(colors ?? SERIES)[i % (colors ?? SERIES).length]} />
          ))}
        </Pie>
        <text x="38%" y="50%" textAnchor="middle" dominantBaseline="middle" className="fill-foreground text-lg font-semibold">
          {fmtNumber(total)}
        </text>
      </PieChart>
    </ResponsiveContainer>
  );
}

/** Data table fallback so every chart has an accessible, non-colour representation. */
export function VizTable({ data, columns }: { data: object[]; columns: { key: string; label: string }[] }) {
  return (
    <div className="max-h-[260px] overflow-auto rounded-md border" tabIndex={0} role="region" aria-label="Chart data">
      <table className="w-full text-xs">
        <thead className="sticky top-0 bg-muted">
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className="px-2 py-1.5 text-left font-semibold text-muted-foreground">{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((r, i) => (
            <tr key={i} className="border-t">
              {columns.map((c) => (
                <td key={c.key} className="px-2 py-1 tabular">{(() => { const v = (r as Record<string, unknown>)[c.key]; return typeof v === 'number' ? fmtNumber(v, { maximumFractionDigits: 1 }) : String(v ?? '—'); })()}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** ChartCard with a chart/table toggle. */
export function VizCard({ title, description, data, x, series, children, loading, error, onRetry, sources, height = 240, className, actions }: {
  title: string; description?: string; data: object[] | undefined; x: string; series: SeriesDef[]; children: ReactNode; loading?: boolean; error?: unknown; onRetry?: () => void; sources?: EndpointId[]; height?: number; className?: string; actions?: ReactNode;
}) {
  const [table, setTable] = useState(false);
  return (
    <ChartCard
      title={title}
      description={description}
      loading={loading}
      error={error}
      onRetry={onRetry}
      empty={!loading && !error && (!data || data.length === 0)}
      sources={sources}
      height={height}
      className={className}
      actions={
        <div className="flex items-center gap-1">
          {actions}
          <Button variant="ghost" size="icon-sm" onClick={() => setTable((t) => !t)} aria-label={table ? 'Show chart' : 'Show data table'} aria-pressed={table}>
            {table ? <BarChart3 /> : <Table2 />}
          </Button>
        </div>
      }
    >
      {table ? <VizTable data={data ?? []} columns={[{ key: x, label: x }, ...series.map((s) => ({ key: s.key, label: s.label }))]} /> : <><p className="sr-only">Chart of {series.map((s) => s.label).join(', ')}. Use “Show data table” to read the figures.</p><div aria-hidden>{children}</div></>}
    </ChartCard>
  );
}
