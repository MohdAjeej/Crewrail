/** Order in which allocation criteria are applied. The backend does the allocation; this only records the chosen order. */
export const CRITERIA = { SENIORITY: 'Seniority', TERMINAL: 'Terminal limits', CRAFT: 'Classification', PREFERENCE: 'Order of preference', SUBMISSION: 'Time of submission' } as const;
export type Criterion = keyof typeof CRITERIA;
export interface CriterionSetting { key: Criterion; enabled: boolean }

/** The saved order, followed by any criterion the backend did not mention, switched off. */
export function criteriaOrder(saved?: CriterionSetting[]): CriterionSetting[] {
  const known = (saved ?? []).filter((c, i, all) => c.key in CRITERIA && all.findIndex((x) => x.key === c.key) === i);
  return [...known, ...(Object.keys(CRITERIA) as Criterion[]).filter((k) => !known.some((c) => c.key === k)).map((key) => ({ key, enabled: false }))];
}

export function moveCriterion(list: CriterionSetting[], index: number, by: -1 | 1): CriterionSetting[] {
  const to = index + by;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}
