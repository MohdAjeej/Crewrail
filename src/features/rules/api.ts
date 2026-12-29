import { format } from 'date-fns';
import { endpointAvailable } from '@/lib/api/client';
import { numberOrNull, useApiItem, useApiList, useApiMutation, useRecord } from '@/lib/api/hooks';
import type { Rule, RuleCondition, RuleSimulation } from '@/types/domain';

export function normalizeRule(raw: Partial<Rule> & Record<string, unknown>): Rule {
  const condition = (raw.condition ?? {}) as Record<string, unknown>;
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
    samples: Array.isArray(r.samples) ? (r.samples as RuleSimulation['samples']) : [],
  };
}

export interface RuleSchema {
  types: { type: string; category: string; fields: { key: string; label: string; unit: RuleCondition['unit'] }[] }[];
}

/** GET /v1/rules?date= is defined as "active rules", so a row without a status is active on that date. */
const normalizeActiveRule = (raw: Partial<Rule> & Record<string, unknown>) => normalizeRule({ ...raw, status: raw.status ?? 'ACTIVE' });

/** False when the backend cannot list drafts, approved and retired rules. */
export const RULE_CATALOGUE_AVAILABLE = endpointAvailable('rules.all');
export const useAllRules = () => useApiList<Rule>(['rules', 'all'], 'rules.all', { map: normalizeRule });
export const useActiveRules = (date: string) => useApiList<Rule>(['rules', 'active', date], 'rules.active', { query: { date }, map: normalizeActiveRule, enabled: !!date });
export const useRule = (id?: string) =>
  useRecord<Rule>(['rules', 'detail', id], 'rules.get', id, { kind: 'rule', map: normalizeRule, list: { id: 'rules.active', query: { date: format(new Date(), 'yyyy-MM-dd') }, map: normalizeActiveRule } });
export const useRuleVersions = (id: string) => useApiList<Rule>(['rules', 'versions', id], 'rules.versions', { params: { id }, map: normalizeRule });
export const useRuleSchema = () => useApiItem<RuleSchema>(['rules', 'schema'], 'rules.schema');
export const useDraftRule = () => useApiMutation<Rule>('rules.draft', { invalidate: [['rules']], remember: 'rule', success: 'Draft rule saved' });
export const useUpdateRule = () => useApiMutation<Rule>('rules.update', { invalidate: [['rules']], success: 'Draft updated (new version)' });
export const useSimulateRule = () => useApiMutation<unknown>('rules.simulate', { invalidate: [['rules']] });
export const useApproveRule = () => useApiMutation<Rule>('rules.approve', { invalidate: [['rules'], ['duty-rest'], ['dashboard']], remember: 'rule', success: 'Rule approved' });
export const useScheduleRule = () => useApiMutation<Rule>('rules.schedule', { invalidate: [['rules']], success: 'Activation scheduled' });
