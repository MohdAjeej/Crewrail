import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect } from '@/components/ui/input';
import { Field, FormGrid } from '@/components/common';
import { useTerminals } from '@/features/master-data/api';
import { BOARD_TYPES, CRAFTS } from '@/lib/constants';
import type { Board } from '@/types/domain';
import { boardPayload } from '@/lib/api/payloads';
import { useCreateBoard, useUpdateBoard } from '../api';

const schema = z.object({
  name: z.string().trim().min(3, 'Board name is required'),
  terminalId: z.string().min(1, 'Terminal is required'),
  ordering: z.enum(['FIFO', 'SENIORITY', 'ROTATION']),
  type: z.enum(['REGULAR', 'SPARE', 'POOL', 'EXTRA_LIST', 'RELIEF', 'ASSIGNED_JOB']),
  craft: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});
type V = z.infer<typeof schema>;

export const ORDERING_LABEL: Record<Board['ordering'], string> = { FIFO: 'First in, first out', SENIORITY: 'Seniority', ROTATION: 'Rotation', UNKNOWN: 'Not provided' };

const known = <T extends string>(v?: T) => (v === 'UNKNOWN' ? undefined : (v as Exclude<T, 'UNKNOWN'> | undefined));

export function BoardForm({ open, onOpenChange, board, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; board?: Board; onCreated?: (id: string) => void }) {
  const terminals = useTerminals();
  const create = useCreateBoard();
  const update = useUpdateBoard();
  const defaults = (): V => ({ name: board?.name ?? '', terminalId: board?.terminalId ?? '', ordering: known(board?.ordering) ?? 'FIFO', type: known(board?.type) ?? 'SPARE', craft: board?.craft ?? '', status: known(board?.status) ?? 'ACTIVE' });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<V>({ resolver: zodResolver(schema), defaultValues: defaults() });
  useEffect(() => { if (open) reset(defaults()); }, [open, board]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = handleSubmit(async (v) => {
    if (board) await update.mutateAsync({ params: { id: board.id }, body: { ...v, craft: v.craft || undefined } });
    else {
      const created = await create.mutateAsync({ body: boardPayload(v) });
      onCreated?.(created?.id ?? '');
    }
    onOpenChange(false);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{board ? 'Board configuration' : 'Create crew board'}</DialogTitle>
          <DialogDescription>Ordering determines how the backend sequences the board. Changes are audited.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <FormGrid>
            <Field label="Board name" required error={errors.name?.message} htmlFor="b-name" className="sm:col-span-2">
              <Input id="b-name" {...register('name')} placeholder="e.g. North Bay Spare Board — Conductors" />
            </Field>
            <Field label="Terminal" required error={errors.terminalId?.message} htmlFor="b-term">
              <NativeSelect id="b-term" {...register('terminalId')} disabled={!!board}>
                <option value="">Select…</option>
                {(terminals.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Board type" htmlFor="b-type" hint={board ? undefined : 'Not supported by the backend yet'}>
              <NativeSelect id="b-type" {...register('type')} disabled={!board}>
                {BOARD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Ordering" required htmlFor="b-order">
              <NativeSelect id="b-order" {...register('ordering')}>
                {(['FIFO', 'SENIORITY', 'ROTATION'] as const).map((o) => <option key={o} value={o}>{ORDERING_LABEL[o]}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Classification" htmlFor="b-craft" hint={board ? undefined : 'Not supported by the backend yet'}>
              <NativeSelect id="b-craft" {...register('craft')} disabled={!board}>
                <option value="">Any</option>
                {CRAFTS.map((c) => <option key={c}>{c}</option>)}
              </NativeSelect>
            </Field>
            {board && (
              <Field label="Status" htmlFor="b-status">
                <NativeSelect id="b-status" {...register('status')}>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </NativeSelect>
              </Field>
            )}
          </FormGrid>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" endpoint={board ? 'boards.update' : 'boards.create'} loading={create.isPending || update.isPending}>{board ? 'Save configuration' : 'Create board'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
