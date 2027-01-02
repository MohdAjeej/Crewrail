import { useMemo } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { BarViz, DonutViz, LineViz, VizTable } from '@/components/charts';
import { DataTable } from '@/components/common';
import { fmtDate, fmtDateTime, fmtNumber } from '@/lib/format';
import { datasetByKey } from '../datasets';
import type { ReportResult } from '../api';

type Row = Record<string, string | number | null>;

export function useResultColumns(dataset: string, result?: ReportResult) {
  return useMemo<ColumnDef<Row, unknown>[]>(() => {
    const def = datasetByKey(dataset);
    return (result?.columns ?? []).map((c) => {
      const col = def?.columns.find((x) => x.key === c);
      const numeric = col?.type === 'number' || (result?.rows[0] && typeof result.rows[0][c] === 'number');
      return { id: c, accessorFn: (r: Row) => r[c], header: col?.label ?? c.replace(/_/g, ' '), cell: ({ getValue }) => { const v = getValue(); if (typeof v === 'number') return fmtNumber(v, { maximumFractionDigits: 2 }); if (v && col?.type === 'date') return fmtDate(String(v)); if (v && col?.type === 'datetime') return fmtDateTime(String(v)); return String(v ?? '—'); }, meta: numeric ? { className: 'text-right tabular' } : undefined } as ColumnDef<Row, unknown>;
    });
  }, [dataset, result]);
}

/** The chart is hidden from screen readers, which get the same figures as a table. */
export function ResultChart(props: { result: ReportResult; chart: 'BAR' | 'PIE' | 'LINE' | 'TABLE'; label?: string }) {
  const [x, y] = props.result.columns;
  if (props.chart === 'TABLE' || !x || !y) return null;
  return <><div aria-hidden><Drawing {...props} /></div><div className="sr-only"><VizTable data={props.result.rows} columns={[{ key: x, label: x }, { key: y, label: props.label ?? y }]} /></div></>;
}

function Drawing({ result, chart, label }: { result: ReportResult; chart: 'BAR' | 'PIE' | 'LINE' | 'TABLE'; label?: string }) {
  const [x, y] = result.columns;
  const data = result.rows.slice(0, 20);
  if (chart === 'TABLE' || !x || !y) return null;
  if (chart === 'PIE') return <DonutViz data={data.slice(0, 8)} nameKey={x} valueKey={y} />;
  if (chart === 'LINE') return <LineViz data={[...data].sort((a, b) => String(a[x]).localeCompare(String(b[x])))} x={x} series={[{ key: y, label: label ?? y }]} />;
  return <BarViz data={data} x={x} horizontal={data.length > 6} series={[{ key: y, label: label ?? y }]} height={Math.max(240, data.length > 6 ? data.length * 28 : 240)} />;
}

export function ResultTable({ dataset, result, name, title }: { dataset: string; result?: ReportResult; name: string; title: string }) {
  const columns = useResultColumns(dataset, result);
  return <DataTable columns={columns} data={result?.rows} searchable exportName={name} exportTitle={title} exportPermission="reports:export" caption={title} />;
}
