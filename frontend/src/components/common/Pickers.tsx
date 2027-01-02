import { forwardRef, useState, type SelectHTMLAttributes } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect } from '@/components/ui/input';
import { endpointAvailable } from '@/lib/api/client';
import type { EndpointId } from '@/lib/api/endpoints';
import { useCreatedRecords, type RecordKind } from '@/lib/api/hooks';
import { ChipSelect } from './Form';

export interface PickerOption { value: string; label: string }

interface IdFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size' | 'multiple'> {
  /** Endpoint that supplies the options. When the backend lacks it, the user types the ID instead. */
  source: EndpointId;
  options: PickerOption[];
  placeholder?: string;
  /** What the ID identifies, e.g. "job". */
  noun: string;
}

/** Dropdown of backend records, or a plain ID input where the backend has no list API. Works with register(). */
export const IdField = forwardRef<HTMLSelectElement | HTMLInputElement, IdFieldProps>(({ source, options, placeholder = 'Select…', noun, ...props }, ref) =>
  endpointAvailable(source) ? (
    <NativeSelect ref={ref as React.Ref<HTMLSelectElement>} {...props}>
      <option value="">{placeholder}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </NativeSelect>
  ) : (
    <Input ref={ref as React.Ref<HTMLInputElement>} {...(props as React.InputHTMLAttributes<HTMLInputElement>)} placeholder={`Enter the ${noun} ID`} autoComplete="off" />
  ),
);
IdField.displayName = 'IdField';

/** Chips of backend values, or a comma-separated input where the backend has no list API. */
export function CodesField({ source, options, value, onChange, disabled, ariaLabel, noun }: { source: EndpointId; options: PickerOption[]; value: string[]; onChange: (v: string[]) => void; disabled?: boolean; ariaLabel: string; noun: string }) {
  const [text, setText] = useState(() => value.join(', '));
  if (endpointAvailable(source)) return <ChipSelect ariaLabel={ariaLabel} options={options} value={value} onChange={onChange} disabled={disabled} />;
  const parse = (t: string) => [...new Set(t.split(',').map((s) => s.trim()).filter(Boolean))];
  // Show outside changes (form reset) without fighting the user's typing.
  const shown = parse(text).join() === value.join() ? text : value.join(', ');
  return <Input aria-label={ariaLabel} value={shown} disabled={disabled} autoComplete="off" placeholder={`Enter ${noun}, separated by commas`} onChange={(e) => { setText(e.target.value); onChange(parse(e.target.value)); }} />;
}

/** Shown in place of a list the backend cannot provide: open a record by ID, or one created in this session. */
export function OpenById({ kind, noun, to }: { kind: RecordKind; noun: string; to: (id: string) => string }) {
  const nav = useNavigate();
  const [id, setId] = useState('');
  const recent = useCreatedRecords<{ id: string; name?: string }>(kind);
  return (
    <form className="space-y-3 rounded-xl border bg-card p-4" onSubmit={(e) => { e.preventDefault(); if (id.trim()) nav(to(id.trim())); }}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="space-y-1.5 text-sm font-medium">
          <span className="block">Open a {noun} by ID</span>
          <Input value={id} onChange={(e) => setId(e.target.value)} autoComplete="off" placeholder={`Enter the ${noun} ID`} className="w-72 max-w-full" />
        </label>
        <Button type="submit" variant="outline" disabled={!id.trim()}>Open <ArrowRight /></Button>
      </div>
      {recent.length > 0 && (
        <div className="text-sm">
          <p className="text-xs text-muted-foreground">Created in this session</p>
          <ul>{recent.map((r) => <li key={r.id}><Link className="font-medium text-primary hover:underline" to={to(r.id)}>{r.name ?? r.id}</Link></li>)}</ul>
        </div>
      )}
    </form>
  );
}
