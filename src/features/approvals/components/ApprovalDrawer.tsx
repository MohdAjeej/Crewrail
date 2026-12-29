import { useEffect, useState } from 'react';
import { ArrowUpRight, Ban, Check, ShieldAlert, X } from 'lucide-react';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { NativeSelect, Textarea } from '@/components/ui/input';
import { DescriptionList, Field, StatusBadge, Timeline } from '@/components/common';
import { usePermission } from '@/lib/auth/store';
import { useOnline } from '@/hooks';
import { fmtDateTime, fmtRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ApprovalItem } from '@/types/domain';
import { useDecideApproval } from '../api';

export const DECISION_REASONS = [
  { value: 'MEETS_POLICY', label: 'Meets policy' },
  { value: 'OPERATIONAL_NEED', label: 'Operational need' },
  { value: 'STAFFING_LIMIT', label: 'Staffing limit reached' },
  { value: 'INSUFFICIENT_INFO', label: 'Insufficient information' },
  { value: 'COMPLIANCE', label: 'Compliance concern' },
  { value: 'OTHER', label: 'Other (explain)' },
];

const show = (v: unknown) => (v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));

function Diff({ before, after }: { before?: Record<string, unknown> | null; after?: Record<string, unknown> | null }) {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  if (!keys.length) return <p className="text-sm text-muted-foreground">No field changes supplied.</p>;
  return (
    <div className="overflow-hidden rounded-lg border text-sm">
      <div className="grid grid-cols-[1fr_1fr_1fr] bg-muted/60 px-3 py-1.5 text-xs font-medium text-muted-foreground"><span>Field</span><span>Before</span><span>After</span></div>
      {keys.map((k) => {
        const changed = show(before?.[k]) !== show(after?.[k]);
        return (
          <div key={k} className={cn('grid grid-cols-[1fr_1fr_1fr] gap-2 border-t px-3 py-1.5', changed && 'bg-warning/5')}>
            <span className="font-medium">{k}</span>
            <span className={cn('break-all font-mono text-xs', changed && 'text-destructive line-through')}>{show(before?.[k])}</span>
            <span className={cn('break-all font-mono text-xs', changed && 'font-semibold text-success')}>{show(after?.[k])}</span>
          </div>
        );
      })}
    </div>
  );
}

export function ApprovalDrawer({ item, onClose }: { item: ApprovalItem | null; onClose: () => void }) {
  const decide = useDecideApproval();
  const canDecide = usePermission('approvals:decide');
  const online = useOnline();
  const [reasonCode, setReasonCode] = useState('');
  const [explanation, setExplanation] = useState('');
  useEffect(() => { setReasonCode(''); setExplanation(''); }, [item?.id]);
  const pendingDecision = (decide.variables?.body as { decision?: string } | undefined)?.decision;
  const valid = !!reasonCode && explanation.trim().length >= 10;
  const open = item?.status === 'PENDING' || item?.status === 'ESCALATED';
  const act = async (decision: 'APPROVE' | 'REJECT' | 'ESCALATE') => {
    await decide.mutateAsync({ params: { id: item!.id }, body: { decision, reasonCode, explanation } });
    onClose();
  };
  return (
    <Sheet open={!!item} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-xl">
        {item && (
          <>
            <SheetHeader>
              <div className="flex flex-wrap items-center gap-2"><Badge tone="outline">{item.kind.replace(/_/g, ' ')}</Badge><StatusBadge status={item.status} />{item.levelsRequired > 1 && <Badge tone="info">Level {item.level} of {item.levelsRequired}</Badge>}</div>
              <SheetTitle>{item.title}</SheetTitle>
              <SheetDescription>Requested by {item.requestedBy} · {fmtRelative(item.submittedAt)}</SheetDescription>
            </SheetHeader>
            <SheetBody className="space-y-5">
              {item.hardStop && (
                <div role="alert" className="flex gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                  <div><p className="font-semibold text-destructive">Hard-stop compliance decision</p><p>This request would override a hard stop. CrewRail cannot approve it; it may only be rejected or escalated. The backend enforces this.</p></div>
                </div>
              )}
              <DescriptionList columns={2} items={[
                { label: 'Employee', value: item.employee ?? '—' },
                { label: 'Reason code', value: item.reasonCode },
                { label: 'Rule version', value: item.ruleVersion ?? '—' },
                { label: 'Submitted', value: fmtDateTime(item.submittedAt) },
              ]} />
              <div><p className="mb-1 text-sm font-medium">Explanation from requester</p><p className="rounded-lg bg-muted/60 p-3 text-sm">{item.explanation}</p></div>
              {item.escalation && <div><p className="mb-1 text-sm font-medium">Escalation</p><p className="text-sm">{item.escalation}</p></div>}
              <div><p className="mb-2 text-sm font-medium">Before / after</p><Diff before={item.before} after={item.after} /></div>
              <div><p className="mb-2 text-sm font-medium">History</p>{item.history.length ? <Timeline items={item.history.map((h, i) => ({ id: String(i), title: h.action, time: fmtDateTime(h.at), body: <span className="text-xs text-muted-foreground">{h.actor}{h.note ? ` — ${h.note}` : ''}</span> }))} /> : <p className="text-sm text-muted-foreground">No history.</p>}</div>
              {open && canDecide && (
                <div className="space-y-3 rounded-lg border p-4">
                  <p className="text-sm font-semibold">Your decision</p>
                  <Field label="Reason" required htmlFor="ap-reason"><NativeSelect id="ap-reason" value={reasonCode} onChange={(e) => setReasonCode(e.target.value)}><option value="">Select…</option>{DECISION_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</NativeSelect></Field>
                  <Field label="Explanation" required htmlFor="ap-expl" hint="Recorded in the audit log." error={explanation && explanation.trim().length < 10 ? 'At least 10 characters' : undefined}><Textarea id="ap-expl" rows={3} value={explanation} onChange={(e) => setExplanation(e.target.value)} /></Field>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button endpoint="approvals.decide" variant="outline" disabled={!valid || !online} loading={decide.isPending && pendingDecision === 'ESCALATE'} onClick={() => act('ESCALATE')}><ArrowUpRight /> Escalate</Button>
                    <Button endpoint="approvals.decide" variant="destructive" disabled={!valid || !online} loading={decide.isPending && pendingDecision === 'REJECT'} onClick={() => act('REJECT')}><X /> Reject</Button>
                    {item.hardStop
                      ? <Button disabled title="Hard-stop decisions cannot be overridden"><Ban /> Approve</Button>
                      : <Button endpoint="approvals.decide" variant="success" disabled={!valid || !online} loading={decide.isPending && pendingDecision === 'APPROVE'} onClick={() => act('APPROVE')}><Check /> {item.level < item.levelsRequired ? `Approve level ${item.level}` : 'Approve'}</Button>}
                  </div>
                </div>
              )}
            </SheetBody>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
