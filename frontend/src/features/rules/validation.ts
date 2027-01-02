export interface RuleValidation { valid: boolean | null; conflicts: { ruleId: string; ruleName: string; message: string }[]; warnings: string[] }

/** An answer without a verdict stays null, so it is never shown as "no conflicts". */
export function normalizeValidation(raw: unknown): RuleValidation {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const conflicts = Array.isArray(r.conflicts) ? (r.conflicts as Record<string, unknown>[]).map((c) => ({ ruleId: String(c?.ruleId ?? ''), ruleName: String(c?.ruleName ?? ''), message: String(c?.message ?? 'Conflict') })) : [];
  return {
    valid: typeof r.valid === 'boolean' ? r.valid : null,
    conflicts,
    warnings: [...(Array.isArray(r.warnings) ? r.warnings.map(String) : []), ...(typeof r.valid === 'boolean' ? [] : ['The backend did not say whether the rule is valid.'])],
  };
}
