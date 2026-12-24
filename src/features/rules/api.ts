import { useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import type { Rule, RuleCondition, RuleSimulation } from '@/types/domain';

export function normalizeRule(raw: Partial<Rule> & Record<string, unknown>): Rule {
  const condition = (raw.condition ?? {}) as Record<string, unknown>;
  const conditions: RuleCondition[] =
    Array.isArray(raw.conditions) && raw.conditions.length
      ? raw.conditions
      : Object.entries(condition).map(([field, threshold]) => ({ field, operator: 'GT', threshold: threshold as number, unit: 'NONE' }));
  return {
    id: String(raw.id ?? ''),
    type: String(raw.type ?? ''),
    scope: String(raw.scope ?? 'GLOBAL'),
    condition,
    outcome: raw.outcome ?? 'WARNING',
    effectiveFrom: String(raw.effectiveFrom ?? ''),
    effectiveTo: raw.effectiveTo ?? null,
    name: raw.name ?? String(raw.type ?? 'Rule'),
    category: raw.category ?? 'DUTY_HOURS',
    conditions,
    priority: Number(raw.priority ?? 3),
    status: raw.status ?? 'ACTIVE',
    version: Number(raw.version ?? 1),
    createdBy: raw.createdBy,
    createdAt: raw.createdAt,
    approvedBy: raw.approvedBy ?? null,
    approvedAt: raw.approvedAt ?? null,
    description: raw.description,
  };
}

export interface RuleSchema {
  types: { type: string; category: string; fields: { key: string; label: string; unit: RuleCondition['unit'] }[] }[];
}

export const useAllRules = () => useApiList<Rule>(['rules', 'all'], 'rules.all', { map: normalizeRule });
export const useActiveRules = (date: string) => useApiList<Rule>(['rules', 'active', date], 'rules.active', { query: { date }, map: normalizeRule });
export const useRule = (id?: string) => useApiItem<Rule>(['rules', 'detail', id], 'rules.get', { params: { id: id ?? '' }, map: normalizeRule, enabled: !!id });
export const useRuleVersions = (id: string) => useApiList<Rule>(['rules', 'versions', id], 'rules.versions', { params: { id }, map: normalizeRule });
export const useRuleSchema = () => useApiItem<RuleSchema>(['rules', 'schema'], 'rules.schema');
export const useDraftRule = () => useApiMutation<Rule>('rules.draft', { invalidate: [['rules']], success: 'Draft rule saved' });
export const useUpdateRule = () => useApiMutation<Rule>('rules.update', { invalidate: [['rules']], success: 'Draft updated (new version)' });
export const useSimulateRule = () => useApiMutation<RuleSimulation>('rules.simulate', { invalidate: [['rules']] });
export const useApproveRule = () => useApiMutation<Rule>('rules.approve', { invalidate: [['rules']], success: 'Rule approved' });
export const useScheduleRule = () => useApiMutation<Rule>('rules.schedule', { invalidate: [['rules']], success: 'Activation scheduled' });
