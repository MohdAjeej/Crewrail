import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, QueryState } from '@/components/common';
import { useActiveRules } from '@/features/rules/api';
import { OUTCOME_LABEL, conditionText } from '@/features/rules/utils';
import type { Rule } from '@/types/domain';

/** The category is missing when the backend only sends the basic rule, so the rule type is read too. */
export const isDutyRule = (r: Pick<Rule, 'category' | 'type'>) => ['DUTY_HOURS', 'REST_PERIOD'].includes(r.category) || /DUTY|REST/i.test(r.type);

/** Periods and limits in force today, read from the active business rules. */
export function ConfiguredLimits() {
  const q = useActiveRules(format(new Date(), 'yyyy-MM-dd'));
  return (
    <Card>
      <CardHeader><CardTitle>Periods and limits in force</CardTitle><CardDescription>Read from the active business rules. Change them there.</CardDescription></CardHeader>
      <CardContent>
        <QueryState query={q} compact isEmpty={(d) => !d.some(isDutyRule)} empty={<EmptyState title="No active duty or rest rule" compact />}>
          {(rules) => (
            <ul className="divide-y text-sm">
              {rules.filter(isDutyRule).map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
                  <Link to={`/rules/${encodeURIComponent(r.id)}`} className="font-medium hover:underline">{r.name}</Link>
                  <span className="text-muted-foreground"><span className="font-mono text-xs">{conditionText(r)}</span> · {OUTCOME_LABEL[r.outcome]}</span>
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </CardContent>
    </Card>
  );
}
