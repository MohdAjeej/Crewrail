import { operationFields } from '@/lib/api/operationBody';
import { describe, expect, it } from 'vitest';
import { endpoints, type EndpointId } from '@/lib/api/endpoints';
import { PERMISSIONS, ROLE_ORDER, ROLE_PERMISSIONS } from '@/lib/auth/permissions';
import { statusTone } from '@/components/common/StatusBadge';
import { REGISTER_KEYS, firstStatus } from '@/mocks/registers';
import { ESCALATION_RULES, NOTICES } from '@/features/admin/notificationConfigs';
import { DUTY_EXCEPTIONS } from '@/features/duty-rest/exceptions';
import { OPERATIONAL_EVENTS } from '@/features/operations/config';
import { COACH, GROUPS, REGULATORY, SAFETY, SCENARIOS, TRAINING } from '@/features/optional/configs';
import { AVAILABILITY, PRIVACY } from '@/features/self-service/registers';
import { DATA_EXPORTS } from '@/features/service/exports';

const all = [...COACH, ...GROUPS, ...REGULATORY, ...SAFETY, ...TRAINING, SCENARIOS, OPERATIONAL_EVENTS, DUTY_EXCEPTIONS, ESCALATION_RULES, NOTICES, DATA_EXPORTS, AVAILABILITY, PRIVACY];
const list = <T,>(v: T | T[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

it('has a screen for every register endpoint', () => {
  expect(all.map((c) => c.key).sort()).toEqual([...REGISTER_KEYS].sort());
});

describe.each(all.map((c) => [c.key, c] as const))('%s', (key, c) => {
  const keys = c.fields.map((f) => f.key);
  it('refers only to fields that exist', () => {
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(c.titleField);
    for (const f of c.fields) {
      if (f.after) expect(keys).toContain(f.after);
      if (f.requiredWhen) expect(keys).toContain(f.requiredWhen.key);
      if (f.source) expect(endpoints).toHaveProperty([f.source]);
      if (f.type === 'select' || f.type === 'multi') expect(!!f.source || !!f.options?.length).toBe(true);
    }
  });
  it('documents every field in the API registry', () => {
    const request = endpoints[`${key}.create` as EndpointId].request ?? '';
    // The mock register supports extra event metadata. The live form uses only the collection fields.
    if (key === 'ops.events') {
      expect(request.split(', ')).toEqual(operationFields['ops.events.create']);
      for (const field of keys) expect(endpoints['ops.events.update'].request).toContain(field);
      return;
    }
    for (const f of c.fields) expect(request, f.key).toMatch(new RegExp(`\\b${f.key}\\b`));
  });
  it('can move a new record on, and uses real permissions', () => {
    if (c.transitions) expect(Object.keys(c.transitions)).toContain(firstStatus(key));
    const perms = [...list(c.write), ...list(c.create), ...Object.values(c.transitions ?? {}).flat().flatMap((t) => list(t.permission))];
    for (const p of perms) {
      expect(PERMISSIONS).toHaveProperty([p]);
      expect(ROLE_ORDER.some((r) => ROLE_PERMISSIONS[r].includes(p as never))).toBe(true);
    }
    for (const t of Object.values(c.transitions ?? {}).flat()) expect(typeof statusTone(t.to)).toBe('string');
  });
});
