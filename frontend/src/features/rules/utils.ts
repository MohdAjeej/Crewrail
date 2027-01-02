import type { Rule } from '@/types/domain';

export const OP_LABEL: Record<string, string> = { GT: '>', GTE: '≥', LT: '<', LTE: '≤', EQ: '=', NEQ: '≠', IN: 'in' };
export const OUTCOME_LABEL: Record<string, string> = { BLOCK: 'Block', HARD_STOP: 'Hard stop', WARNING: 'Warning', REQUIRE_APPROVAL: 'Require approval', DEPRIORITIZE: 'Deprioritize', INFO: 'Information', UNKNOWN: 'Not provided' };
export const conditionText = (r: Pick<Rule, 'conditions' | 'condition'>) =>
  r.conditions.map((c) => c.operator === 'UNKNOWN' ? `${c.field}: ${String(c.threshold)}` : `${c.field} ${OP_LABEL[c.operator] ?? c.operator} ${c.threshold}${c.unit !== 'NONE' ? ` ${c.unit.toLowerCase()}` : ''}`).join(' AND ') || JSON.stringify(r.condition);
