import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/common';
import { useApiMutation } from '@/lib/api/hooks';
import { normalizeValidation } from '../validation';

/** Asks the backend whether a draft contradicts other rules. `body` is null while the form has errors. */
export function ConflictCheck({ getBody }: { getBody: () => Promise<Record<string, unknown> | null> }) {
  const check = useApiMutation<unknown>('rules.validate');
  const result = check.data ? normalizeValidation(check.data) : null;
  const clean = result?.valid === true && !result.conflicts.length && !result.warnings.length;
  return (
    <div className="space-y-2 border-t pt-3">
      <Button type="button" variant="outline" size="sm" endpoint="rules.validate" loading={check.isPending} onClick={async () => { const body = await getBody(); if (body) check.mutate({ body }); }}>Check for conflicts</Button>
      {check.isError && <ErrorState compact error={check.error} />}
      <div role="status">
        {clean && <p className="flex items-center gap-1.5 text-sm text-success"><CheckCircle2 className="h-4 w-4" /> No conflicts found</p>}
        {result && !clean && (
          <div className="space-y-1.5 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
            <p className="flex items-center gap-1.5 font-medium"><AlertTriangle className="h-4 w-4" /> {result.conflicts.length ? 'Conflicts with other rules' : result.valid === false ? 'This rule is not valid' : 'Check these points'}</p>
            <ul className="list-inside list-disc">
              {result.conflicts.map((c) => <li key={c.ruleId + c.message}><Link className="font-medium hover:underline" to={`/rules/${encodeURIComponent(c.ruleId)}`}>{c.ruleName || c.ruleId}</Link>: {c.message}</li>)}
              {result.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
