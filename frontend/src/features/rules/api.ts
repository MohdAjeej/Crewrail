import { format } from 'date-fns';
import { endpointAvailable } from '@/lib/api/client';
import { numberOrNull, useApiItem, useApiList, useApiMutation, useCreatedRecords, useRecord } from '@/lib/api/hooks';
import type { Rule, RuleCondition, RuleSimulation } from '@/types/domain';

/** The contract sends an object. A server may store it as JSON text; other text is kept as it is. */
function readCondition(v: unknown): Record<string, unknown> {
  if (typeof v === 'string') {
    try { v = JSON.parse(v) as unknown; } catch { return v ? { condition: v } : {}; }
  }
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export function normalizeRule(raw: Partial<Rule> & Record<string, unknown>): Rule {
  const condition = readCondition(raw.condition);
  const conditions: RuleCondition[] =
    Array.isArray(raw.conditions) && raw.conditions.length
      ? raw.conditions
      : Object.entries(condition).map(([field, threshold]) => ({ field, operator: 'UNKNOWN', threshold: threshold as number, unit: 'NONE' }));
  return {
    id: String(raw.id ?? ''),
    type: String(raw.type ?? ''),
    scope: String(raw.scope ?? 'UNKNOWN'),
    condition,
    outcome: raw.outcome ?? 'UNKNOWN',
    effectiveFrom: String(raw.effectiveFrom ?? ''),
    effectiveTo: raw.effectiveTo ?? null,
    name: raw.name ?? String(raw.type ?? 'Rule'),
    category: raw.category ?? 'UNKNOWN',
    conditions,
    priority: numberOrNull(raw.priority),
    status: raw.status ?? 'UNKNOWN',
    version: numberOrNull(raw.version),
    createdBy: raw.createdBy,
    createdAt: raw.createdAt,
    approvedBy: raw.approvedBy ?? null,
    approvedAt: raw.approvedAt ?? null,
    description: raw.description,
  };
}

/** The collection has no example of a simulation result; figures that are missing stay null. */
export function normalizeSimulation(input: unknown): RuleSimulation {
  const r = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  return {
    ruleId: String(r.ruleId ?? ''),
    from: String(r.from ?? ''),
    to: String(r.to ?? ''),
    evaluatedAssignments: numberOrNull(r.evaluatedAssignments),
    affectedEmployees: numberOrNull(r.affectedEmployees),
    violationsBefore: numberOrNull(r.violationsBefore),
    violationsAfter: numberOrNull(r.violationsAfter),
    hardStopsAfter: numberOrNull(r.hardStopsAfter),
    byDay: Array.isArray(r.byDay) ? (r.byDay as RuleSimulation['byDay']) : [],
    matchedEvents: numberOrNull(r.matchedEvents),
    notes: Array.isArray(r.notes) ? r.notes.map(String) : [],
    samples: Array.isArray(r.samples) ? (r.samples as RuleSimulation['samples']) : [],
  };
}

export interface RuleSchema {
  types: { type: string; category: string; fields: { key: string; label: string; unit: RuleCondition['unit'] }[] }[];
}

/** The collection has no example of the schema. Rule types and fields are read when they are there; without them the editor takes typed values. */
export function normalizeSchema(raw: unknown): RuleSchema {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const named = (v: unknown, ...keys: string[]) => (typeof v === 'string' ? v : v && typeof v === 'object' ? String(keys.map((k) => (v as Record<string, unknown>)[k]).find(Boolean) ?? '') : '');
  const source = [raw, r.types, r.ruleTypes].find(Array.isArray) as unknown[] | undefined;
  return {
    types: (source ?? []).map((t) => {
      const o = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>;
      const fields = ([o.fields, o.conditions, o.parameters].find(Array.isArray) ?? []) as unknown[];
      return {
        type: named(t, 'type', 'key', 'name', 'code'),
        category: String(o.category ?? 'UNKNOWN'),
        fields: fields.map((f) => {
          const key = named(f, 'key', 'name', 'field');
          const d = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>;
          return { key, label: String(d.label ?? key), unit: (d.unit ?? 'NONE') as RuleCondition['unit'] };
        }).filter((f) => f.key),
      };
    }).filter((t) => t.type),
  };
}

/** GET /v1/rules?date= is defined as "active rules", so a row without a status is active on that date. */
const normalizeActiveRule = (raw: Partial<Rule> & Record<string, unknown>) => normalizeRule({ ...raw, status: raw.status ?? 'ACTIVE' });

/** False when the backend cannot list drafts, approved and retired rules. */
export const RULE_CATALOGUE_AVAILABLE = endpointAvailable('rules.all');
export const useAllRules = () => useApiList<Rule>(['rules', 'all'], 'rules.all', { map: normalizeRule, enabled: RULE_CATALOGUE_AVAILABLE });
/** Rules drafted or approved in this session; without a catalogue this is the only way back to them. */
export const useSessionRules = () => useCreatedRecords('rule', normalizeRule);
export const useActiveRules = (date: string) => useApiList<Rule>(['rules', 'active', date], 'rules.active', { query: { date }, map: normalizeActiveRule, enabled: !!date });
export const useRule = (id?: string) =>
  useRecord<Rule>(['rules', 'detail', id], 'rules.get', id, { kind: 'rule', map: normalizeRule, list: RULE_CATALOGUE_AVAILABLE ? { id: 'rules.all', map: normalizeRule } : { id: 'rules.active', query: { date: format(new Date(), 'yyyy-MM-dd') }, map: normalizeActiveRule } });
export const useRuleVersions = (id: string) => useApiList<Rule>(['rules', 'versions', id], 'rules.versions', { params: { id }, map: normalizeRule });
export const useRuleSchema = () => useApiItem<RuleSchema>(['rules', 'schema'], 'rules.schema', { map: normalizeSchema });
export const useDraftRule = () => useApiMutation<Rule>('rules.draft', { invalidate: [['rules']], remember: 'rule', success: 'Draft rule saved' });
export const useUpdateRule = () => useApiMutation<Rule>('rules.update', { invalidate: [['rules']], success: 'Draft updated (new version)' });
export const useSimulateRule = () => useApiMutation<unknown>('rules.simulate', { invalidate: [['rules']] });
export const useApproveRule = () => useApiMutation<Rule>('rules.approve', { invalidate: [['rules'], ['duty-rest'], ['dashboard']], remember: 'rule', rememberAs: (r) => ({ id: r?.id, status: r?.status, approvedBy: r?.approvedBy, approvedAt: r?.approvedAt, version: r?.version }), success: 'Rule approved' });
export const useScheduleRule = () => useApiMutation<Rule>('rules.schedule', { invalidate: [['rules'], ['duty-rest'], ['dashboard']], success: 'Activation scheduled' });
