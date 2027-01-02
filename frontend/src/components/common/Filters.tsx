import { useEffect, useState } from 'react';
import { format, subDays, addDays } from 'date-fns';
import { Search, X } from 'lucide-react';
import { Input, NativeSelect } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useDebounce } from '@/hooks';
import { cn } from '@/lib/utils';

export function FilterSelect({ label, value, onChange, options, allLabel = 'All', className }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; allLabel?: string | null; className?: string }) {
  return (
    <NativeSelect aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cn('h-9 w-auto min-w-[140px]', className)}>
      {allLabel !== null && <option value="">{label}: {allLabel}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </NativeSelect>
  );
}

/** Debounced search input: emits after the user stops typing. */
export function SearchInput({ value, onChange, placeholder = 'Search…', className, delay = 300, autoFocus }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string; delay?: number; autoFocus?: boolean }) {
  const [local, setLocal] = useState(value);
  const debounced = useDebounce(local, delay);
  useEffect(() => {
    if (debounced !== value) onChange(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  useEffect(() => setLocal(value), [value]);
  return (
    <div className={cn('relative', className)}>
      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
      <Input value={local} onChange={(e) => setLocal(e.target.value)} placeholder={placeholder} className="pl-8 pr-8" aria-label={placeholder} autoFocus={autoFocus} />
      {local && (
        <button type="button" onClick={() => setLocal('')} className="absolute right-2 top-2.5 text-muted-foreground hover:text-foreground" aria-label="Clear search">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export interface DateRange {
  from: string; // yyyy-MM-dd
  to: string;
}
const fmt = (d: Date) => format(d, 'yyyy-MM-dd');
export const presetRange = (days: number, forward = false): DateRange => (forward ? { from: fmt(new Date()), to: fmt(addDays(new Date(), days)) } : { from: fmt(subDays(new Date(), days - 1)), to: fmt(new Date()) });

export function DateRangePicker({ value, onChange, presets = [7, 14, 30, 90], className }: { value: DateRange; onChange: (r: DateRange) => void; presets?: number[]; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      <div className="flex items-center gap-1 rounded-md border bg-card px-2 shadow-sm">
        <input type="date" aria-label="From date" value={value.from} max={value.to} onChange={(e) => onChange({ ...value, from: e.target.value })} className="h-8 bg-transparent text-sm outline-none" />
        <span className="text-muted-foreground">–</span>
        <input type="date" aria-label="To date" value={value.to} min={value.from} onChange={(e) => onChange({ ...value, to: e.target.value })} className="h-8 bg-transparent text-sm outline-none" />
      </div>
      <div className="flex gap-1">
        {presets.map((p) => {
          const r = presetRange(p);
          const active = r.from === value.from && r.to === value.to;
          return (
            <Button key={p} type="button" size="sm" variant={active ? 'secondary' : 'ghost'} onClick={() => onChange(r)} aria-pressed={active}>
              {p}d
            </Button>
          );
        })}
      </div>
    </div>
  );
}
