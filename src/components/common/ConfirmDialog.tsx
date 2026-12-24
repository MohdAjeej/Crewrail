import { useEffect, useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea, NativeSelect } from '@/components/ui/input';
import { Field } from './Form';

export interface ConfirmResult {
  reason: string;
  reasonCode?: string;
}

/**
 * Confirmation dialog. When `requireReason` is set the user must provide an explanation
 * (min 10 chars) which is passed to the backend for audit.
 */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = 'Confirm', destructive, requireReason, reasonCodes, onConfirm, loading, children }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: ReactNode; confirmLabel?: string; destructive?: boolean; requireReason?: boolean; reasonCodes?: { value: string; label: string }[]; onConfirm: (r: ConfirmResult) => void | Promise<unknown>; loading?: boolean; children?: ReactNode;
}) {
  const [reason, setReason] = useState('');
  const [code, setCode] = useState('');
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (open) {
      setReason('');
      setCode(reasonCodes?.[0]?.value ?? '');
      setTouched(false);
    }
  }, [open, reasonCodes]);
  const invalid = requireReason && reason.trim().length < 10;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription asChild><div>{description}</div></DialogDescription>}
        </DialogHeader>
        {children}
        {reasonCodes && (
          <Field label="Reason code" required>
            <NativeSelect value={code} onChange={(e) => setCode(e.target.value)}>
              {reasonCodes.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </NativeSelect>
          </Field>
        )}
        {requireReason && (
          <Field label="Explanation" required error={touched && invalid ? 'Please provide at least 10 characters for the audit record.' : undefined} hint="Recorded in the audit log with your identity.">
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} onBlur={() => setTouched(true)} rows={3} maxLength={1000} />
          </Field>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            loading={loading}
            onClick={async () => {
              setTouched(true);
              if (invalid) return;
              await onConfirm({ reason: reason.trim(), reasonCode: code || undefined });
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
