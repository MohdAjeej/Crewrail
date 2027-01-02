import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type Row,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Columns3, Download, Search } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/misc';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { EmptyState, ErrorState, TableSkeleton } from './States';
import { exportRows, type ExportFormat } from '@/lib/export';
import { usePermission } from '@/lib/auth/store';
import type { Permission } from '@/lib/auth/permissions';
import { cn } from '@/lib/utils';

export interface DataTableProps<T> {
  columns: ColumnDef<T, unknown>[];
  data: T[] | undefined;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  getRowId?: (row: T) => string;
  onRowClick?: (row: T) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  toolbar?: ReactNode;
  actions?: ReactNode;
  exportName?: string;
  exportTitle?: string;
  exportColumns?: { key: string; label: string }[];
  pageSize?: number;
  selectable?: boolean;
  bulkActions?: (rows: T[], clear: () => void) => ReactNode;
  empty?: ReactNode;
  rowClassName?: (row: T) => string | undefined;
  initialSort?: SortingState;
  dense?: boolean;
  /** Disable pagination and virtualise rows (for long operational lists). */
  virtualize?: boolean;
  maxHeight?: number;
  className?: string;
  caption?: string;
  /** Permission required to export; defaults to any signed-in user (data already visible on screen). */
  exportPermission?: Permission;
}

/** One shared array: a new one per render makes the table reset its page endlessly and freezes the browser. */
const NO_ROWS: unknown[] = [];

export function DataTable<T>({
  columns, data, loading, error, onRetry, getRowId, onRowClick, searchable = true, searchPlaceholder = 'Search…', toolbar, actions,
  exportName, exportTitle, exportColumns, pageSize = 15, selectable, bulkActions, empty, rowClassName, initialSort = [], dense, virtualize, maxHeight = 560, className, caption, exportPermission,
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const [globalFilter, setGlobalFilter] = useState('');
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const [selection, setSelection] = useState<RowSelectionState>({});
  const canExport = usePermission(exportPermission);

  const cols = useMemo<ColumnDef<T, unknown>[]>(() => {
    if (!selectable) return columns;
    return [
      {
        id: '__select',
        enableSorting: false,
        enableHiding: false,
        size: 36,
        header: ({ table }) => (
          <Checkbox
            aria-label="Select all rows"
            checked={table.getIsAllPageRowsSelected() ? true : table.getIsSomePageRowsSelected() ? 'indeterminate' : false}
            onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
          />
        ),
        cell: ({ row }) => <Checkbox aria-label="Select row" checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(!!v)} onClick={(e) => e.stopPropagation()} />,
      },
      ...columns,
    ];
  }, [columns, selectable]);

  const table = useReactTable({
    data: data ?? (NO_ROWS as T[]),
    columns: cols,
    state: { sorting, globalFilter, columnVisibility: visibility, rowSelection: selection },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: setVisibility,
    onRowSelectionChange: setSelection,
    getRowId: getRowId ? (r) => getRowId(r) : undefined,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: virtualize ? undefined : getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
    enableRowSelection: !!selectable,
  });

  const rows = virtualize ? table.getFilteredRowModel().rows : table.getRowModel().rows;
  const selected = table.getSelectedRowModel().rows.map((r) => r.original);
  const filteredCount = table.getFilteredRowModel().rows.length;

  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({ count: virtualize ? rows.length : 0, getScrollElement: () => scrollRef.current, estimateSize: () => (dense ? 36 : 44), overscan: 12 });

  const doExport = async (format: ExportFormat) => {
    const found = table.getFilteredRowModel().rows;
    if (exportColumns) return exportRows(format, found.map((r) => r.original as Record<string, unknown>), exportColumns, exportName ?? 'crewrail-export', exportTitle);
    // Every visible data column, computed ones included. `meta.exportValue` replaces values that only make sense for sorting.
    const cols = table.getVisibleLeafColumns().filter((c) => c.id !== '__select' && !!c.accessorFn);
    const data = found.map((r) => Object.fromEntries(cols.map((c) => {
      const own = (c.columnDef.meta as { exportValue?: (row: T) => unknown } | undefined)?.exportValue;
      return [c.id, own ? own(r.original) : r.getValue(c.id)];
    })));
    await exportRows(format, data, cols.map((c) => ({ key: c.id, label: typeof c.columnDef.header === 'string' ? c.columnDef.header : c.id })), exportName ?? 'crewrail-export', exportTitle);
  };

  const renderRow = (row: Row<T>, style?: React.CSSProperties) => (
    <TableRow
      key={row.id}
      data-state={row.getIsSelected() ? 'selected' : undefined}
      onClick={onRowClick ? () => onRowClick(row.original) : undefined}
      onKeyDown={onRowClick ? (e) => (e.key === 'Enter' ? onRowClick(row.original) : undefined) : undefined}
      tabIndex={onRowClick ? 0 : undefined}
      className={cn(onRowClick && 'cursor-pointer focus-visible:bg-muted/60 focus-visible:outline-none', rowClassName?.(row.original))}
      style={style}
    >
      {row.getVisibleCells().map((cell) => (
        <TableCell key={cell.id} className={cn(dense && 'py-1.5', (cell.column.columnDef.meta as { className?: string } | undefined)?.className)}>
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </TableCell>
      ))}
    </TableRow>
  );

  return (
    <div className={cn('overflow-hidden rounded-xl border bg-card shadow-card', className)}>
      {(searchable || toolbar || actions || exportName) && (
        <div className="flex flex-col gap-2 border-b p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {searchable && (
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
                <Input value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} placeholder={searchPlaceholder} className="pl-8" aria-label="Search table" />
              </div>
            )}
            {toolbar}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectable && selected.length > 0 && bulkActions && (
              <div className="flex items-center gap-2 rounded-md bg-primary/5 px-2 py-1 text-xs">
                <span className="font-medium text-primary">{selected.length} selected</span>
                {bulkActions(selected, () => setSelection({}))}
              </div>
            )}
            {actions}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" aria-label="Choose columns">
                  <Columns3 /> <span className="hidden sm:inline">Columns</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
                <DropdownMenuLabel>Visible columns</DropdownMenuLabel>
                {table.getAllLeafColumns().filter((c) => c.getCanHide()).map((c) => (
                  <DropdownMenuCheckboxItem key={c.id} checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(!!v)} onSelect={(e) => e.preventDefault()}>
                    {typeof c.columnDef.header === 'string' ? c.columnDef.header : c.id}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            {exportName && canExport && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" disabled={!filteredCount}>
                    <Download /> <span className="hidden sm:inline">Export</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>{filteredCount} rows</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => doExport('CSV')}>CSV (.csv)</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => doExport('XLSX')}>Excel (.xlsx)</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => doExport('PDF')}>PDF (.pdf)</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <TableSkeleton cols={Math.min(cols.length, 6)} />
      ) : error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : (
        <div ref={scrollRef} className="relative scrollbar-thin overflow-auto" style={virtualize ? { maxHeight } : undefined}>
          <Table>
            {caption && <caption className="sr-only">{caption}</caption>}
            <TableHeader className={cn(virtualize && 'sticky top-0 z-10 bg-card')}>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="hover:bg-transparent">
                  {hg.headers.map((h) => {
                    const sorted = h.column.getIsSorted();
                    return (
                      <TableHead key={h.id} style={{ width: h.column.columnDef.size !== 150 ? h.column.columnDef.size : undefined }} aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}>
                        {h.isPlaceholder ? null : h.column.getCanSort() ? (
                          <button type="button" className="-ml-1 inline-flex items-center gap-1 rounded px-1 hover:text-foreground" onClick={h.column.getToggleSortingHandler()}>
                            {flexRender(h.column.columnDef.header, h.getContext())}
                            {sorted === 'asc' ? <ArrowUp className="h-3 w-3" /> : sorted === 'desc' ? <ArrowDown className="h-3 w-3" /> : <ChevronsUpDown className="h-3 w-3 opacity-40" />}
                          </button>
                        ) : (
                          flexRender(h.column.columnDef.header, h.getContext())
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={cols.length}>{empty ?? <EmptyState title={globalFilter ? 'No matching records' : 'No records yet'} description={globalFilter ? 'Try a different search term or clear filters.' : undefined} compact />}</TableCell>
                </TableRow>
              ) : virtualize ? (
                <>
                  {virtualizer.getVirtualItems()[0]?.start ? <tr style={{ height: virtualizer.getVirtualItems()[0].start }} /> : null}
                  {virtualizer.getVirtualItems().map((vi) => renderRow(rows[vi.index]))}
                  <tr style={{ height: virtualizer.getTotalSize() - (virtualizer.getVirtualItems().at(-1)?.end ?? 0) }} />
                </>
              ) : (
                rows.map((r) => renderRow(r))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {!loading && !error && !virtualize && filteredCount > 0 && (
        <div className="flex flex-col items-center justify-between gap-2 border-t px-3 py-2 text-xs text-muted-foreground sm:flex-row">
          <span>
            {table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}–
            {Math.min(filteredCount, (table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize)} of {filteredCount}
          </span>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5">
              Rows
              <NativeSelect className="h-8 w-[72px]" value={table.getState().pagination.pageSize} onChange={(e) => table.setPageSize(Number(e.target.value))} aria-label="Rows per page">
                {[10, 15, 25, 50, 100].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </NativeSelect>
            </label>
            <Button variant="outline" size="icon-sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="Previous page">
              <ChevronLeft />
            </Button>
            <span className="tabular">
              {table.getState().pagination.pageIndex + 1} / {table.getPageCount()}
            </span>
            <Button variant="outline" size="icon-sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="Next page">
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
      {virtualize && !loading && !error && <div className="border-t px-3 py-2 text-xs text-muted-foreground">{filteredCount} rows</div>}
    </div>
  );
}
