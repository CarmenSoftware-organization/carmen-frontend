"use no memo";

import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";
import { GitCompare, Loader2, RefreshCw } from "lucide-react";
import { listReturnState } from "@/hooks/use-list-return";
import { useIsMobile } from "@/hooks/use-mobile";
import { useGridPagination } from "@/hooks/use-grid-pagination";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { useListFilters } from "@/hooks/use-list-filters";
import { useCan } from "@/hooks/use-can";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import {
  DataGrid,
  DataGridContainer,
  DataGridScrollArea,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { DataGridPagination } from "@/components/ui/data-grid/data-grid-pagination";
import { MultiSelectFilter } from "@/components/ui/multi-select-filter";
import { ErrorState } from "@/components/ui/error-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import EmptyComponent from "@/components/empty-component";
import { ListPageShell } from "@/components/share/list-page-shell";
import { listGridMaxH } from "@/components/share/list-grid-max-h";
import { DocumentListActions } from "@/components/share/document-list-actions";
import {
  ListCard,
  ListCardRow,
  ListCardSkeleton,
  ListCardStatusRow,
} from "@/components/share/list-card";
import { ListToolbar } from "@/components/list-filter/list-toolbar";
import { SaveViewDialog } from "@/components/list-filter/save-view-dialog";
import { LIST_PAGE_KEYS } from "@/constant/list-page-keys";
import { PERMISSIONS } from "@/constant/permissions";
import { cn } from "@/lib/utils";
import { rowNumber } from "@/lib/row-number";
import type { FilterFieldDef } from "@/types/list-filter";
import type { Budget, BudgetStatus } from "./budget-types";
import { useBudgets } from "./use-budget";
import { budgetChipStatus, useBudgetTable } from "./use-budget-table";
import { BudgetCreateDialog } from "./budget-create-dialog";

const DEFAULT_SORT = "fiscal_year:desc";
const STATUSES: BudgetStatus[] = ["draft", "active", "superseded"];

/** หน้ารายการชุดงบประมาณ GL — โครงเดียวกับ `JvTemplateList` */
export default function BudgetList() {
  const t = useTranslations("accounting.glBudget");
  const tc = useTranslations("common");
  const navigate = useNavigate();
  const { can, canWrite } = useCan();
  const formatAmount = useAmountFormatter();
  const [createOpen, setCreateOpen] = useState(false);
  const [displayMode, setDisplayMode] = useState<"list" | "grid">("list");
  const [saveViewDialogOpen, setSaveViewDialogOpen] = useState(false);
  const isMobile = useIsMobile();
  const isGridMode = isMobile || displayMode === "grid";
  const useInfiniteScroll = isGridMode;

  const perms = PERMISSIONS.accounting.gl_budget;
  const canCreate = canWrite && can(perms.create);
  // เทียบ revision ต้องอ่านชุดงบได้ — ไม่ต้องเขียน จึงใช้สิทธิ์ view
  const canCompare = can(perms.view);

  const { params, search, setSearch, tableConfig } = useDataGridState({
    defaultSort: DEFAULT_SORT,
  });

  const filterFields = useMemo<FilterFieldDef[]>(
    () => [
      {
        key: "fiscal_year",
        control: "custom",
        labelKey: "accounting.glBudget.fiscalYear",
        section: "listView.sectionDocument",
        toClause: (v) => `fiscal_year|number:${v}`,
        valueText: (v) => v,
        render: (value, onChange) => (
          <Input
            type="number"
            inputMode="numeric"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full"
          />
        ),
      },
      {
        key: "status",
        control: "custom",
        labelKey: "accounting.glBudget.statusLabel",
        section: "listView.sectionDocument",
        render: (value, onChange) => (
          <MultiSelectFilter
            value={value}
            onChange={onChange}
            options={STATUSES.map((s) => ({
              value: `status|string:${s}`,
              label: t(`status.${s}`),
              statusKey: budgetChipStatus(s),
            }))}
            className="w-full"
          />
        ),
      },
    ],
    [t],
  );

  const lf = useListFilters({
    pageKey: LIST_PAGE_KEYS.GL_BUDGET,
    fields: filterFields,
    defaultSort: DEFAULT_SORT,
  });

  const queryParams = { ...params, filter: lf.filterParam || undefined };

  const { data, isLoading, error, refetch } = useBudgets(queryParams, {
    enabled: !useInfiniteScroll,
  });
  const grid = useGridPagination<Budget>({
    useListHook: useBudgets,
    params: queryParams,
    enabled: useInfiniteScroll,
  });

  const budgets = useInfiniteScroll ? grid.items : (data?.data ?? []);
  const totalRecords = useInfiniteScroll
    ? grid.totalRecords
    : (data?.paginate?.total ?? 0);

  const openBudget = (budget: Budget) =>
    navigate(`/general-ledger/budget/${budget.id}`, listReturnState());

  const filteredYear = Number(lf.values.fiscal_year);
  const compareYear =
    Number.isInteger(filteredYear) && filteredYear > 0
      ? filteredYear
      : new Date().getFullYear();

  const table = useBudgetTable({
    budgets,
    totalRecords,
    params,
    tableConfig,
    onOpen: openBudget,
  });

  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      count={totalRecords}
      actions={
        <DocumentListActions
          hideExportPrint
          onAdd={() => setCreateOpen(true)}
          addLabel={t("add")}
          addDisabled={!canCreate}
          extraActions={
            canCompare ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  navigate(`/general-ledger/budget/compare?year=${compareYear}`)
                }
              >
                <GitCompare className="size-4" />
                {t("compareRevisions")}
              </Button>
            ) : undefined
          }
        />
      }
      toolbar={
        <ListToolbar
          search={search}
          onSearch={setSearch}
          lf={lf}
          fields={filterFields}
          onSaveViewClick={() => setSaveViewDialogOpen(true)}
          table={table}
          displayMode={displayMode}
          onDisplayModeChange={setDisplayMode}
          trailing={
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => (useInfiniteScroll ? grid.refetch?.() : refetch())}
              aria-label={tc("refresh")}
              title={tc("refresh")}
            >
              <RefreshCw className="size-4" />
            </Button>
          }
        />
      }
    >
      {!isGridMode && (
        <DataGrid
          table={table}
          recordCount={totalRecords}
          isLoading={isLoading}
          tableLayout={{ headerSticky: true }}
          emptyMessage={<EmptyComponent />}
        >
          <DataGridContainer
            className={cn(
              "flex flex-col",
              listGridMaxH(lf.activeFilters.length > 0),
            )}
          >
            <DataGridScrollArea>
              <DataGridTable />
            </DataGridScrollArea>
            <DataGridPagination />
          </DataGridContainer>
        </DataGrid>
      )}

      {isGridMode && (
        <>
          {(useInfiniteScroll ? grid.isLoading : isLoading) ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <ListCardSkeleton key={`skeleton-${i}`} />
              ))}
            </div>
          ) : budgets.length === 0 ? (
            <EmptyComponent />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {budgets.map((b, i) => (
                <ListCard
                  key={b.id}
                  rowNo={rowNumber(useInfiniteScroll ? undefined : params, i)}
                  title={`${b.fiscal_year} · ${t("revisionShort", { n: b.revision })}`}
                  onOpen={() => openBudget(b)}
                >
                  <ListCardStatusRow
                    status={budgetChipStatus(b.status)}
                    label={t(`status.${b.status}`)}
                  />
                  <ListCardRow label={t("name")}>{b.name}</ListCardRow>
                  <ListCardRow label={t("totalAmount")}>
                    <span className="font-semibold tabular-nums">
                      {formatAmount(b.total_amount)}
                    </span>
                  </ListCardRow>
                </ListCard>
              ))}
            </div>
          )}
          {useInfiniteScroll && grid.hasMore && (
            <div ref={grid.sentinelRef} className="flex justify-center py-4">
              {grid.isLoadingMore && (
                <Loader2 className="text-muted-foreground size-5 animate-spin" />
              )}
            </div>
          )}
        </>
      )}

      {canCreate && (
        <BudgetCreateDialog open={createOpen} onOpenChange={setCreateOpen} />
      )}

      <SaveViewDialog
        open={saveViewDialogOpen}
        onOpenChange={setSaveViewDialogOpen}
        canManageBu={lf.view.canManageBu}
        existingNames={lf.view.existingNames}
        onSave={lf.view.saveOrUpdate}
      />
    </ListPageShell>
  );
}
