import { Link } from 'react-router-dom';
import { EmptyState, QueryState, StatusBadge } from '@/components/common';
import { useApiItem } from '@/lib/api/hooks';
import { fmtDayTime } from '@/lib/format';
import type { RegisterRecord } from '../register/types';

interface Impact {
  assignments: { id: string; jobName: string; position?: string; employeeName?: string | null; start: string; end: string; status?: string }[];
  crew: { employeeId: string; name: string; availability?: string; availableAt?: string | null }[];
  vacancyIds: string[];
}
const list = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
export const normalizeImpact = (r: Partial<Impact> | null): Impact => ({ assignments: list(r?.assignments), crew: list(r?.crew), vacancyIds: list(r?.vacancyIds) });

/** Affected assignments and the crew's new availability, both worked out by the backend. */
export function EventImpact({ record }: { record: RegisterRecord }) {
  const q = useApiItem<Impact>(['register', 'ops.events', 'impact', record.id], 'ops.impact', { params: { id: record.id }, map: normalizeImpact });
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">Effect on crew</h3>
      <QueryState query={q} compact isEmpty={(d) => !d.assignments.length && !d.crew.length && !d.vacancyIds.length} empty={<EmptyState title="No assignments or crew affected" compact />}>
        {(d) => (
          <div className="space-y-3 text-sm">
            {d.assignments.length > 0 && <div><p className="text-xs font-medium text-muted-foreground">Affected assignments ({d.assignments.length})</p>
              <ul className="divide-y rounded-lg border">{d.assignments.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"><span><span className="font-medium">{a.jobName}</span> · {[a.position, a.employeeName ?? 'uncovered'].filter(Boolean).join(' · ')}</span><span className="text-xs text-muted-foreground">{fmtDayTime(a.start)} – {fmtDayTime(a.end)}</span></li>
              ))}</ul></div>}
            {d.crew.length > 0 && <div><p className="text-xs font-medium text-muted-foreground">Crew availability after the event</p>
              <ul className="divide-y rounded-lg border">{d.crew.map((c) => (
                <li key={c.employeeId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"><Link className="font-medium hover:underline" to={`/duty-rest/${encodeURIComponent(c.employeeId)}`}>{c.name}</Link><span className="flex items-center gap-2 text-xs text-muted-foreground">{c.availableAt && `available ${fmtDayTime(c.availableAt)}`}<StatusBadge status={c.availability ?? 'UNKNOWN'} /></span></li>
              ))}</ul></div>}
            {d.vacancyIds.length > 0 && <p>Vacancies opened: {d.vacancyIds.map((v) => <Link key={v} className="mr-2 font-medium text-primary hover:underline" to={`/vacancies/${encodeURIComponent(v)}`}>{v}</Link>)}</p>}
          </div>
        )}
      </QueryState>
    </section>
  );
}
