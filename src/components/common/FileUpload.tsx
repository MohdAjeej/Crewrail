import { useRef, useState } from 'react';
import { FileUp, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function FileUpload({ accept, maxSizeMb = 10, onFile, label = 'Drop a file here or browse', hint, disabled }: { accept?: string; maxSizeMb?: number; onFile: (f: File | null) => void; label?: string; hint?: string; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  const accepts = (f: File) => {
    if (!accept) return true;
    return accept.split(',').map((a) => a.trim().toLowerCase()).some((a) => (a.startsWith('.') ? f.name.toLowerCase().endsWith(a) : f.type === a || (a.endsWith('/*') && f.type.startsWith(a.slice(0, -1)))));
  };
  const take = (f?: File | null) => {
    setError(null);
    if (!f) return;
    if (!accepts(f)) return setError(`Unsupported file type. Allowed: ${accept}`);
    if (f.size > maxSizeMb * 1024 * 1024) return setError(`File exceeds ${maxSizeMb} MB`);
    setFile(f);
    onFile(f);
  };

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-disabled={disabled}
        onClick={() => !disabled && ref.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !disabled && ref.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (!disabled) take(e.dataTransfer.files?.[0]); }}
        className={cn('flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed p-6 text-center transition-colors focus-visible:ring-2 focus-visible:ring-ring', drag ? 'border-primary bg-primary/5' : 'border-input hover:bg-muted/50', disabled && 'cursor-not-allowed opacity-50')}
      >
        <FileUp className="h-6 w-6 text-muted-foreground" aria-hidden />
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{hint ?? `${accept ?? 'Any file'} · max ${maxSizeMb} MB`}</p>
        <input ref={ref} type="file" accept={accept} className="sr-only" onChange={(e) => take(e.target.files?.[0])} disabled={disabled} />
      </div>
      {file && (
        <div className="mt-2 flex items-center justify-between rounded-md border bg-muted/40 px-3 py-1.5 text-sm">
          <span className="truncate">{file.name} <span className="text-xs text-muted-foreground">({(file.size / 1024).toFixed(1)} KB)</span></span>
          <Button variant="ghost" size="icon-sm" aria-label="Remove file" onClick={() => { setFile(null); onFile(null); if (ref.current) ref.current.value = ''; }}>
            <X />
          </Button>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}
