import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CodesField } from '@/components/common';
import { useUpdateQualificationCodes } from '@/features/employees/api';
import type { Employee } from '@/types/domain';
import { useQualificationCatalogue } from '../api';

const CODE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/;

/** Changes the qualification codes the backend holds for one employee and uses to decide eligibility. */
export function EditCodesDialog({ employee, onClose }: { employee: Pick<Employee, 'id' | 'name' | 'qualifications'> | null; onClose: () => void }) {
  const [codes, setCodes] = useState<string[]>([]);
  const catalogue = useQualificationCatalogue();
  const save = useUpdateQualificationCodes();
  useEffect(() => { if (employee) setCodes(employee.qualifications); }, [employee]);
  if (!employee) return null;
  const added = codes.filter((c) => !employee.qualifications.includes(c));
  const removed = employee.qualifications.filter((c) => !codes.includes(c));
  const invalid = added.filter((c) => !CODE.test(c));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Qualifications of {employee.name}</DialogTitle>
          <DialogDescription>Eligibility for vacancies is decided by the backend from these codes.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <CodesField source="qualifications.catalogue" noun="qualification codes" ariaLabel="Qualification codes" options={(catalogue.data ?? []).map((q) => ({ value: q.code, label: `${q.code} · ${q.name}` }))} value={codes} onChange={setCodes} />
          {invalid.length > 0 && <p role="alert" className="text-xs font-medium text-destructive">Not a valid code: {invalid.join(', ')}. Use letters, digits, dot, dash or underscore.</p>}
          <div aria-live="polite" className="space-y-1 text-sm">
            {added.length > 0 && <p>Adding: <span className="font-medium">{added.join(', ')}</span></p>}
            {removed.length > 0 && <p>Removing: <span className="font-medium">{removed.join(', ')}</span></p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={save.isPending} disabled={invalid.length > 0 || (!added.length && !removed.length)} onClick={async () => { await save.mutateAsync({ employee, codes }); onClose(); }}>Save qualifications</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
