import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/misc';
import type { OutageDraft } from '@/lib/offline/snapshots';
import { PHASES } from '../procedures';

/** Steps to follow, ticked off in the outage log so a later shift sees what was done. */
export function Procedures({ draft, onChange, onOpenLog }: { draft: OutageDraft | null; onChange: (d: OutageDraft) => void; onOpenLog: () => void }) {
  const done = draft?.steps ?? [];
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm text-muted-foreground">Available without a connection. Ticked steps are kept with the outage log on this device.</p>
        <Button variant="outline" size="sm" onClick={onOpenLog}>Open outage log</Button>
        <Button variant="outline" size="sm" onClick={() => window.print()}><Printer /> Print procedures</Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {PHASES.map((p) => (
          <Card key={p.id} className="break-inside-avoid">
            <CardHeader><CardTitle>{p.title}</CardTitle><CardDescription>{p.steps.filter((s) => done.includes(`${p.id}.${s.id}`)).length} of {p.steps.length} done</CardDescription></CardHeader>
            <CardContent>
              <ol className="space-y-3">
                {p.steps.map((s) => {
                  const key = `${p.id}.${s.id}`;
                  return (
                    <li key={key}>
                      <label className="flex items-start gap-2.5 text-sm">
                        <Checkbox className="mt-0.5" checked={done.includes(key)} disabled={!draft} onCheckedChange={(v) => draft && onChange({ ...draft, steps: v === true ? [...done, key] : done.filter((k) => k !== key) })} />
                        <span>{s.text}</span>
                      </label>
                    </li>
                  );
                })}
              </ol>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
