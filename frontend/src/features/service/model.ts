import { numberOrNull } from '@/lib/api/hooks';

type Text = string | null;
export interface ServiceInfo {
  environment: Text; version: Text; releasedAt: Text;
  components: { name: string; status: string; since: Text }[];
  availability: { targetPercent: number | null; last30DaysPercent: number | null; maintenanceWindow: Text };
  dataLocations: { purpose: Text; provider: Text; region: Text; country: Text }[];
  support: { hours: Text; email: Text; phone: Text; severities: { level: Text; definition: Text; response: Text; restoration: Text }[] };
  recovery: { backupFrequency: Text; lastBackupAt: Text; lastRestoreTestAt: Text; rpo: Text; rto: Text };
}
type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const rows = (v: unknown): Raw[] => (Array.isArray(v) ? v.map(obj) : []);
const text = (v: unknown): Text => (typeof v === 'string' && v.trim() ? v : null);

/** A value the service leaves out stays null and is shown as "Not provided". */
export function normalizeServiceInfo(raw: unknown): ServiceInfo {
  const r = obj(raw);
  const a = obj(r.availability);
  const s = obj(r.support);
  const b = obj(r.recovery);
  return {
    environment: text(r.environment), version: text(r.version), releasedAt: text(r.releasedAt),
    components: rows(r.components).map((c) => ({ name: text(c.name) ?? 'Unnamed', status: text(c.status) ?? 'UNKNOWN', since: text(c.since) })),
    availability: { targetPercent: numberOrNull(a.targetPercent), last30DaysPercent: numberOrNull(a.last30DaysPercent), maintenanceWindow: text(a.maintenanceWindow) },
    dataLocations: rows(r.dataLocations).map((l) => ({ purpose: text(l.purpose), provider: text(l.provider), region: text(l.region), country: text(l.country) })),
    support: { hours: text(s.hours), email: text(s.email), phone: text(s.phone), severities: rows(s.severities).map((x) => ({ level: text(x.level), definition: text(x.definition), response: text(x.response), restoration: text(x.restoration) })) },
    recovery: { backupFrequency: text(b.backupFrequency), lastBackupAt: text(b.lastBackupAt), lastRestoreTestAt: text(b.lastRestoreTestAt), rpo: text(b.rpo), rto: text(b.rto) },
  };
}
