import { useState } from 'react';
import { Power } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/common';
import { useApiMutation } from '@/lib/api/hooks';
import type { Rule } from '@/types/domain';

/** Turns an approved rule off and on again without retiring it. */
export function RuleSwitch({ rule }: { rule: Rule }) {
  const [open, setOpen] = useState(false);
  const set = useApiMutation<Rule>('rules.setEnabled', { invalidate: [['rules'], ['duty-rest'], ['audit']], success: 'Rule updated' });
  const enable = rule.status === 'DISABLED';
  if (!enable && rule.status !== 'ACTIVE') return null;
  const label = enable ? 'Enable' : 'Disable';
  return (
    <>
      <Button variant="outline" endpoint="rules.setEnabled" onClick={() => setOpen(true)}><Power /> {label}</Button>
      <ConfirmDialog open={open} onOpenChange={setOpen} title={`${label} ${rule.name}?`} confirmLabel={label} destructive={!enable} requireReason loading={set.isPending}
        description={enable ? 'The rule applies again to new decisions.' : 'New decisions will no longer use this rule until it is enabled again. The change and your reason are recorded.'}
        onConfirm={async ({ reason }) => { try { await set.mutateAsync({ params: { id: rule.id }, body: { enabled: enable, reason } }); setOpen(false); } catch { /* shown as a notification */ } }} />
    </>
  );
}
