import { useApiList, useApiMutation } from '@/lib/api/hooks';
import type { SeniorityEntry, TieBreakerRule } from '@/types/domain';

export const useRoster = (f: { district?: string; terminalId?: string; craft?: string }) => useApiList<SeniorityEntry>(['seniority', 'roster', f], 'seniority.roster', { query: f });
export const useDistricts = () => useApiList<{ code: string; name: string; terminals: string[] }>(['seniority', 'districts'], 'seniority.districts', { staleTime: 600_000 });
export const useTieBreakers = () => useApiList<TieBreakerRule>(['seniority', 'tie-breakers'], 'seniority.tieBreakers');
export const useSaveTieBreakers = () => useApiMutation('seniority.updateTieBreakers', { invalidate: [['seniority', 'tie-breakers']], success: 'Tie-breaker configuration saved' });
export const useUpdateSeniority = () => useApiMutation('employees.updateSeniority', { invalidate: [['seniority'], ['employees'], ['vacancies'], ['boards'], ['dashboard']], success: 'Seniority updated' });
