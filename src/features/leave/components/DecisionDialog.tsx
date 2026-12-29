import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { DescriptionList, Field } from '@/components/common';
import { fmtDateTime } from '@/lib/format';
import { leaveDecisionPayload } from '@/lib/api/payloads';
import type { LeaveRequest } from '@/types/domain';
import { useDecideLeave } from '../api';

export function DecisionDialog({ request, approve, onClose }: { request: LeaveRequest | null; approve: boolean; onClose: () => void }) {
  const decide = useDecideLeave();
  const [note, setNote] = useState('');
  const needNote = !approve;
  return (
    <Dialog open={!!request} onOpenChange={(o) => { if (!o) { setNote(''); onClose(); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{approve ? 'Approve' : 'Deny'} leave request</DialogTitle>
          <DialogDescription>The backend checks staffing limits and may still reject the decision.</DialogDescription>
        </DialogHeader>
        {request && <DescriptionList columns={1} items={[{ label: 'Employee', value: request.employeeName }, { label: 'Type', value: request.type === 'UNKNOWN' ? '—' : request.type.replace('_', ' ') }, { label: 'Period', value: `${fmtDateTime(request.from)} – ${fmtDateTime(request.to)}` }, { label: 'Employee note', value: request.note || '—' }]} />}
        <Field label={approve ? 'Note (optional)' : 'Reason for denial'} required={needNote} htmlFor="dec-note" error={needNote && note && note.trim().length < 10 ? 'At least 10 characters' : undefined}>
          <Textarea id="dec-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant={approve ? 'success' : 'destructive'} disabled={needNote && note.trim().length < 10} loading={decide.isPending}
            onClick={async () => { await decide.mutateAsync({ params: { id: request!.id }, body: leaveDecisionPayload({ approved: approve, note: note.trim() || 'Approved' }) }); setNote(''); onClose(); }}>
            {approve ? 'Approve' : 'Deny'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
