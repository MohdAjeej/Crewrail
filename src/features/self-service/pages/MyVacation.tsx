import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Palmtree, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/misc';
import { ErrorState, Field } from '@/components/common';
import { useOnline } from '@/hooks';
import { useMyVacationPrefs, useSaveVacationPrefs } from '../api';
import { MyHeader } from '../components/MobileBits';

export function MyVacation() {
  const q = useMyVacationPrefs();
  const save = useSaveVacationPrefs();
  const online = useOnline();
  const [choices, setChoices] = useState<{ start: string; end: string }[]>([]);
  useEffect(() => { if (q.data) setChoices(q.data.choices.map((c) => ({ ...c }))); }, [q.data]);
  const move = (i: number, d: -1 | 1) => setChoices((c) => { const n = [...c]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  const errors = choices.map((c) => (!c.start || !c.end ? 'Both dates required' : c.end < c.start ? 'End before start' : null));
  const dirty = JSON.stringify(choices) !== JSON.stringify(q.data?.choices ?? []);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MyHeader title="Vacation preferences" subtitle={`Rank your choices for ${q.data?.year ?? 'next year'}. Allocation is by seniority and done by the vacation run.`} sources={['me.vacationPrefs']} />
      {q.isLoading ? <Skeleton className="h-48" /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Palmtree className="h-4 w-4" /> Ranked choices</CardTitle><CardDescription>#1 is your most preferred period.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {choices.map((c, i) => (
              <div key={i} className="rounded-lg border p-3">
                <div className="mb-2 flex items-center justify-between"><span className="text-sm font-semibold">Choice #{i + 1}</span>
                  <div className="flex gap-1">
                    <Button size="icon-sm" variant="ghost" aria-label={`Move choice ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                    <Button size="icon-sm" variant="ghost" aria-label={`Move choice ${i + 1} down`} disabled={i === choices.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                    <Button size="icon-sm" variant="ghost" aria-label={`Remove choice ${i + 1}`} onClick={() => setChoices((x) => x.filter((_, k) => k !== i))}><Trash2 /></Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Start" htmlFor={`vp-s-${i}`} error={errors[i] ?? undefined}><Input id={`vp-s-${i}`} type="date" value={c.start} onChange={(e) => setChoices((x) => x.map((y, k) => (k === i ? { ...y, start: e.target.value } : y)))} /></Field>
                  <Field label="End" htmlFor={`vp-e-${i}`}><Input id={`vp-e-${i}`} type="date" value={c.end} onChange={(e) => setChoices((x) => x.map((y, k) => (k === i ? { ...y, end: e.target.value } : y)))} /></Field>
                </div>
              </div>
            ))}
            {choices.length < 6 && <Button endpoint="me.updateVacationPrefs" variant="outline" className="w-full" onClick={() => setChoices((x) => [...x, { start: '', end: '' }])}><Plus /> Add choice</Button>}
            <Button endpoint="me.updateVacationPrefs" size="lg" className="w-full" disabled={!online || !dirty || errors.some(Boolean) || !choices.length} loading={save.isPending} onClick={() => save.mutate({ body: { year: q.data?.year, choices } })}>Save preferences</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
