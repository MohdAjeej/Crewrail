# CrewRail — Component Guide

Shared building blocks. Import common components from `@/components/common`, primitives from `@/components/ui/*` and charts from `@/components/charts`.

## Page anatomy

```tsx
<div className="space-y-5">
  <PageHeader title="Vacancies" description="…" icon={<UserX />} sources={['vacancies.listOpen']} actions={<Can permission="vacancies:write"><Button>…</Button></Can>} />
  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
    <KpiCard label="Open" value={n} loading={q.isLoading} error={q.isError} />
  </div>
  <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} getRowId={(r) => r.id} caption="Open vacancies" />
</div>
```

- `sources` lists the endpoint ids the page reads. `PageHeader` shows a **MOCK** badge automatically if any of them is mocked in the current API mode.
- Every data view handles **loading** (skeleton), **error** (`ErrorState` with *Try again*), **empty** (`EmptyState`) and **success**.
- **Pass `error={q.isError}` to `KpiCard`.** A failed query must show "—" / *Unavailable*, never 0.

## Common components

| Component | Purpose / key props |
|---|---|
| `PageHeader` | Title, description, icon, `meta`, `actions`, `sources` (MOCK badge) |
| `KpiCard` | `label`, `value`, `tone`, `icon`, `href`, `loading`, **`error`**, `footer`, `delta` |
| `DataTable<T>` | Sorting, global search, column visibility, pagination, row selection + `bulkActions`, `onRowClick`, `virtualize` for large lists, `exportName` / `exportPermission` (CSV / XLSX / PDF of the visible rows), `toolbar`, `actions`, `empty`, `caption` (required for a11y) |
| `StatusBadge` | Any backend status string → tone + icon + label (never colour alone) |
| `EmptyState`, `ErrorState`, `TableSkeleton`, `CardsSkeleton`, `QueryState` | Standard states. `QueryState` renders a query's loading/error/empty/success. |
| `ConfirmDialog` | Irreversible actions. `requireReason` collects an audited reason (min length enforced); `destructive`; async `onConfirm`. |
| `Field`, `FormGrid`, `FormSection`, `ChipSelect` | Labelled form controls with `error` / `hint` / `required`, wired to `aria-describedby` |
| `FilterSelect`, `SearchInput`, `DateRangePicker` | Filter toolbar controls |
| `Can` | `<Can permission="x" fallback={…}>`: UI gating only; the backend still authorises |
| `Masked` | Shows a sensitive value only when `canView` is true (pass `usePermission('pii:view')` or `'qualifications:sensitive'`); otherwise the masked form |
| `WindowBar` | Duty/rest window usage against a **backend-supplied** limit |
| `Timeline` | History / audit trails |
| `MockBadge` | Marks data served by mocks (renders nothing in `live`) |
| `FileUpload` | Drag-and-drop with type/size validation (evidence, CSV import) |
| `KeyHint`, `InfoTip`, `StatPill`, `DescriptionList` | Small display helpers |

## Charts (`components/charts`)

`VizCard` wraps a chart with title, loading/error states, a **table view toggle** (accessibility) and the MOCK badge. Inside it, use `LineViz`, `AreaViz`, `BarViz` (`stacked`, `horizontal`) or `DonutViz`.
- Series colours come from `var(--series-1..8)` in fixed order.
- Status colours (`STATUS.good|warning|critical`) are reserved for state.
- There is one y-axis per chart.

## Primitives (`components/ui`)

`Button` (variants `default`, `outline`, `ghost`, `destructive`, `success`, `navy`, `link`; sizes `sm`, `lg`, `icon`, `icon-sm`; `loading`) · `Card` · `Dialog` · `Sheet` (use `SheetHeader` / `SheetBody` / `SheetFooter` for consistent padding) · `Tabs` (`variant="line"`) · `Table` · `Input` / `Textarea` / `NativeSelect` · `Checkbox` / `Switch` / `Progress` / `Avatar` / `Skeleton` · `Tooltip` · `Popover` · `DropdownMenu` · `Badge` (`tone`).

## Data hooks

```ts
// features/vacancies/api.ts
export const useOpenVacancies = (refetchInterval?: number) =>
  useApiList<Vacancy>(['vacancies', 'open'], 'vacancies.listOpen', { map: normalizeVacancy, refetchInterval });
export const useCreateVacancy = () =>
  useApiMutation<Vacancy>('vacancies.create', { invalidate: [['vacancies']], success: 'Vacancy created' });

// in a component
create.mutate({ body: {...}, params: { id }, query: {...}, idempotencyKey });
```

- Add new endpoints to `lib/api/endpoints.ts` first (status `proposed` unless they are in the Postman collection), then run `npm run docs:api`.
- Add a mock handler in `mocks/handlers.ts` for proposed endpoints so dev mode works. The handler map is typed by endpoint id.

## Conventions

- **Time.** Format with `fmtDateTime`, `fmtDayTime`, `fmtTime`, `fmtDate` and `fmtRelative`; convert form inputs with `localInputToIso` / `isoToLocalInput`. Never use `toLocaleString()` without the zone.
- **Text.** Use sentence case; keep strings plain for future French localisation.
- **Business decisions.** Never compute them in components. Show the backend's `explanation`, `ruleVersion` and reasons.
- **Forms.**
  - Zod schema plus inline errors.
  - Submit stays disabled while invalid or offline.
  - Audited changes require a reason.
- **Destructive or irreversible actions.** Use `ConfirmDialog`, usually with `requireReason`.
- **Tests.** Put unit tests next to the code (`*.test.ts(x)`) and e2e specs in `e2e/`.
