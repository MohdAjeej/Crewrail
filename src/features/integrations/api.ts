import { useApiItem, useApiList, useApiMutation } from '@/lib/api/hooks';
import type { FailedMessage, FieldMapping, Integration, SyncRun } from '@/types/domain';

export interface Reconciliation {
  source: number;
  crewrail: number;
  matched: number;
  missingInCrewRail: string[];
  missingInSource: string[];
  mismatched: { id: string; field: string; source: string; crewrail: string }[];
}
export const useIntegrations = () => useApiList<Integration>(['integrations'], 'integrations.list', { refetchInterval: 60_000 });
export const useMappings = (key: string) => useApiList<FieldMapping>(['integrations', key, 'mappings'], 'integrations.mappings', { params: { key } });
export const useSyncRuns = (key: string) => useApiList<SyncRun>(['integrations', key, 'runs'], 'integrations.runs', { params: { key } });
export const useFailedMessages = () => useApiList<FailedMessage>(['integrations', 'failed'], 'integrations.failed');
export const useReconciliation = (key: string) => useApiItem<Reconciliation>(['integrations', key, 'reconciliation'], 'integrations.reconciliation', { params: { key } });
export const useSaveConfig = () => useApiMutation('integrations.updateConfig', { invalidate: [['integrations']], success: 'Configuration saved' });
export const useSaveMappings = () => useApiMutation('integrations.updateMappings', { invalidate: [['integrations']], success: 'Field mappings saved' });
export const useTestConnection = () => useApiMutation<{ ok: boolean; latencyMs: number; message: string }>('integrations.test');
export const useRetryMessage = () => useApiMutation('integrations.retry', { invalidate: [['integrations']], success: 'Retry requested' });
