import { FilterSelect, DateRangePicker, type DateRange } from '@/components/common';
import { useTerminals } from '@/features/master-data/api';
import { useBoards } from '@/features/boards/api';
import { DASHBOARD_FILTERS_AVAILABLE } from '@/features/reports/api';
import { useUiStore } from '@/stores/ui';
import { CRAFTS } from '@/lib/constants';

export interface DashFilterState {
  range: DateRange;
  craft: string;
  boardId: string;
}

export function DashboardFilters({ value, onChange }: { value: DashFilterState; onChange: (v: DashFilterState) => void }) {
  const { terminalId, setTerminal } = useUiStore();
  const terminals = useTerminals();
  const boards = useBoards(terminalId || undefined);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2 shadow-card" role="group" aria-label="Dashboard filters">
      <fieldset disabled={!DASHBOARD_FILTERS_AVAILABLE} className="contents disabled:[&_*]:opacity-80">
      <DateRangePicker value={value.range} onChange={(range) => onChange({ ...value, range })} />
      <FilterSelect label="Terminal" value={terminalId} onChange={setTerminal} options={(terminals.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />
      <FilterSelect label="Classification" value={value.craft} onChange={(craft) => onChange({ ...value, craft })} options={CRAFTS.map((c) => ({ value: c, label: c }))} />
      <FilterSelect label="Board" value={value.boardId} onChange={(boardId) => onChange({ ...value, boardId })} options={(boards.data ?? []).map((b) => ({ value: b.id, label: b.name }))} className="max-w-[220px]" />
      </fieldset>
      {!DASHBOARD_FILTERS_AVAILABLE && <p className="text-xs text-muted-foreground">The backend does not filter dashboard figures yet; totals cover everything it reports.</p>}
    </div>
  );
}
