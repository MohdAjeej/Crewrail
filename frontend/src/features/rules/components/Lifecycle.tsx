import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RuleStatus } from '@/types/domain';

const STEPS: { key: RuleStatus; label: string }[] = [
  { key: 'DRAFT', label: 'Draft' },
  { key: 'SIMULATED', label: 'Simulate' },
  { key: 'APPROVED', label: 'Approve' },
  { key: 'SCHEDULED', label: 'Scheduled' },
  { key: 'ACTIVE', label: 'Active' },
];

export function Lifecycle({ status }: { status: RuleStatus }) {
  const idx = status === 'RETIRED' || status === 'DISABLED' ? STEPS.length : STEPS.findIndex((s) => s.key === status);
  return (
    <ol className="flex flex-wrap items-center gap-y-2" aria-label="Rule lifecycle">
      {STEPS.map((s, i) => {
        const done = i < idx || (i === idx && status === 'ACTIVE');
        const current = i === idx && status !== 'ACTIVE';
        return (
          <li key={s.key} className="flex items-center" aria-current={current ? 'step' : undefined}>
            <span className={cn('flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium', done && 'border-success/40 bg-success/10 text-success', current && 'border-primary bg-primary text-primary-foreground', !done && !current && 'text-muted-foreground')}>
              {done ? <Check className="h-3.5 w-3.5" /> : <span className="tabular">{i + 1}</span>}{s.label}
            </span>
            {i < STEPS.length - 1 && <span className={cn('mx-1 h-px w-6', i < idx ? 'bg-success' : 'bg-border')} aria-hidden />}
          </li>
        );
      })}
      {status === 'RETIRED' && <li className="ml-2 text-xs text-muted-foreground">Retired</li>}
      {status === 'DISABLED' && <li className="ml-2 text-xs font-medium">Disabled</li>}
    </ol>
  );
}

