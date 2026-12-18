import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";
import EmptyComponent from "@/components/empty-component";
import { defineEntitySource } from "@/components/filter/entity-filter-source";
import { ListToolbar } from "@/components/list-filter/list-toolbar";
import { SaveViewDialog } from "@/components/list-filter/save-view-dialog";
import { DocumentListActions } from "@/components/share/document-list-actions";
import { ListPageShell } from "@/components/share/list-page-shell";
import {
  ListCard,
  ListCardRow,
  ListCardSkeleton,
  ListCardStatusRow,
} from "@/components/share/list-card";
import { listGridMaxH } from "@/components/share/list-grid-max-h";
import { Button } from "@/components/ui/button";
import { CellAction } from "@/components/ui/cell-action";
import {
  DataGrid,
  DataGridContainer,
  DataGridScrollArea,
} from "@/components/ui/data-grid/data-grid";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { DataGridPagination } from "@/components/ui/data-grid/data-grid-pagination";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { useConfigTable } from "@/components/ui/data-grid/use-config-table";
import { ErrorState } from "@/components/ui/error-state";
import { StatusChip } from "@/components/ui/status-chip";
import { LIST_PAGE_KEYS } from "@/constant/list-page-keys";
import { PERMISSIONS } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { assetLocationCrud } from "@/hooks/use-asset-master";
import { useListFilters } from "@/hooks/use-list-filters";
import { listReturnState } from "@/hooks/use-list-return";
import { useIsMobile } from "@/hooks/use-mobile";
import { useProfile } from "@/hooks/use-profile";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/date-utils";
import { rowNumber } from "@/lib/row-number";
import type { AssetLocationMaster } from "@/types/accounting-master";
import type { FilterFieldDef } from "@/types/list-filter";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ASSET_COUNT_PATH,
  RESULT_BADGE,
  type AssetCount,
  type AssetCountStatus,
} from "./asset-count-model";
import { useAssetCounts } from "./use-asset-count";

const COUNT_STATUS: readonly AssetCountStatus[] = [
  "draft",
  "completed",
  "void",
];

const labelOf = (row: { code: string; name: string }) =>
  `${row.code} · ${row.name}`;

const LOCATION_ENTITY = defineEntitySource<AssetLocationMaster>({
  fieldKey: "asset_location_id",
  useListHook: assetLocationCrud.useList,
  getLabel: labelOf,
});

const fields: FilterFieldDef[] = [
  {
    key: "status",
    labelKey: "common.status",
    control: "multi-select",
    options: COUNT_STATUS.map((value) => ({
      value,
      labelKey: `accounting.assetCount.statuses.${value}`,
    })),
    toClause: (value) => `status|string:${value}`,
  },
  {
    key: "location",
    labelKey: "accounting.assetCount.location",
    control: "entity",
    entity: LOCATION_ENTITY,
  },
];

function Kpi({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  return (
    <div className="bg-card min-w-0 rounded-xl border px-3 py-2 shadow-sm">
      <div className="text-muted-foreground truncate text-xs">{label}</div>
      <div className="truncate text-base font-semibold tabular-nums">
        {value}
      </div>
    </div>
  );
}

function ResultCounts({
  count,
  t,
}: {
  readonly count: AssetCount;
  readonly t: (key: string) => string;
}) {
  const { matched, wrong_location, not_found } = count.summary;
  const chip = (cls: string, value: number, title: string) => (
    <span
      title={title}
      className={cn(
        "inline-flex min-w-7 justify-center rounded px-1.5 text-xs font-medium tabular-nums",
        cls,
      )}
    >
      {value}
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1">
      {chip(RESULT_BADGE.matched, matched, t("matched"))}
      {chip(RESULT_BADGE.wrong_location, wrong_location, t("wrongLocation"))}
      {chip(RESULT_BADGE.not_found, not_found, t("notFound"))}
    </span>
  );
}

export function Component() {
  "use no memo";
  const t = useTranslations("accounting.assetCount");
  const tc = useTranslations("common");
  const navigate = useNavigate();
  const { can, canWrite } = useCan();
  const mobile = useIsMobile();
  const { dateFormat } = useProfile();
  const [display, setDisplay] = useState<"list" | "grid">("list");
  const [saveView, setSaveView] = useState(false);
  const canCreate = canWrite && can(PERMISSIONS.accounting.asset.create);
  const { params, search, setSearch, tableConfig } = useDataGridState({
    defaultSort: "count_date:desc",
  });
  const lf = useListFilters({ pageKey: LIST_PAGE_KEYS.ASSET_COUNT, fields });
  const query = useAssetCounts({ ...params, filter: lf.filterParam });
  // "use no memo" — ต้อง memo เองไม่งั้น columns/data ใหม่ทุก render แล้วตารางค้างตอนเปลี่ยนหน้า
  const rows = useMemo(() => query.data?.data ?? [], [query.data]);
  const total = query.data?.paginate.total ?? 0;
  const kpi = query.data?.summary;
  const open = useMemo(
    () => (row: AssetCount) =>
      navigate(`${ASSET_COUNT_PATH}/${row.id}`, listReturnState()),
    [navigate],
  );
  const columns = useMemo<ColumnDef<AssetCount>[]>(() => {
    const column = (
      id: keyof AssetCount,
      label: string,
    ): ColumnDef<AssetCount> => ({
      accessorKey: id,
      header: ({ column }) => (
        <DataGridColumnHeader column={column} title={label} />
      ),
      meta: { headerTitle: label },
    });
    const right = (label: string) => ({
      headerTitle: label,
      headerClassName: "text-right",
      cellClassName: "text-right tabular-nums",
    });
    return [
      {
        ...column("doc_no", t("docNo")),
        size: 170,
        cell: ({ row }) => (
          <CellAction onClick={() => open(row.original)}>
            {row.original.doc_no}
          </CellAction>
        ),
      },
      {
        ...column("count_date", t("countDate")),
        size: 150,
        cell: ({ row }) => formatDate(row.original.count_date, dateFormat),
      },
      {
        ...column("audit_cycle", t("auditCycle")),
        size: 150,
        cell: ({ row }) => row.original.audit_cycle || "—",
      },
      {
        id: "location",
        header: t("location"),
        size: 240,
        meta: { headerTitle: t("location") },
        cell: ({ row }) => {
          const text = row.original.asset_location
            ? labelOf(row.original.asset_location)
            : "";
          return (
            <span className="block max-w-64 min-w-32 truncate" title={text}>
              {text || "—"}
            </span>
          );
        },
      },
      {
        id: "line_count",
        header: t("lineCount"),
        size: 110,
        meta: right(t("lineCount")),
        cell: ({ row }) => row.original.summary.line_count,
      },
      {
        id: "results",
        header: t("results"),
        size: 190,
        meta: { headerTitle: t("results") },
        cell: ({ row }) => <ResultCounts count={row.original} t={t} />,
      },
      {
        ...column("status", tc("status")),
        size: 130,
        cell: ({ row }) => (
          <StatusChip
            status={row.original.status}
            label={t(`statuses.${row.original.status}`)}
          />
        ),
      },
    ];
  }, [t, tc, open, dateFormat]);
  const table = useConfigTable({
    data: rows,
    columns,
    totalRecords: total,
    params,
    tableConfig,
    hideStatus: true,
  });
  const cards = mobile || display === "grid";
  return (
    <ListPageShell
      title={t("title")}
      description={t("descriptionText")}
      count={query.data && total}
      actions={
        <DocumentListActions
          onAdd={() => {
            if (canCreate)
              navigate(`${ASSET_COUNT_PATH}/new`, listReturnState());
          }}
          addLabel={t("newCount")}
          addDisabled={!canCreate}
          hideExportPrint
        />
      }
      toolbar={
        <ListToolbar
          search={search}
          onSearch={setSearch}
          table={table}
          lf={lf}
          fields={fields}
          onSaveViewClick={() => setSaveView(true)}
          displayMode={display}
          onDisplayModeChange={setDisplay}
          trailing={
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => void query.refetch()}
              aria-label={tc("refresh")}
            >
              <RefreshCw className="size-4" />
            </Button>
          }
        />
      }
    >
      {kpi && (
        <div
          role="group"
          className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
          aria-label={t("kpiLabel")}
        >
          <Kpi label={t("kpi.total")} value={String(kpi.total_counts)} />
          <Kpi label={t("kpi.draft")} value={String(kpi.draft)} />
          <Kpi label={t("kpi.completed")} value={String(kpi.completed)} />
          <Kpi label={t("kpi.notFound")} value={String(kpi.not_found)} />
        </div>
      )}
      {kpi && (
        <p className="text-muted-foreground -mt-1 mb-3 text-xs">
          {t("kpiScope")}
        </p>
      )}
      {query.error ? (
        <ErrorState
          error={query.error}
          message={t("loadError")}
          onRetry={() => query.refetch()}
        />
      ) : (
        <DataGrid
          table={table}
          recordCount={total}
          isLoading={query.isPending}
          emptyMessage={<EmptyComponent />}
          tableLayout={{ headerSticky: true }}
          // 7 คอลัมน์ หัวที่ sort ได้ตัดบรรทัดไม่ได้ — ต่ำกว่านี้ให้เลื่อนแนวนอนแทนหัวทับกัน
          tableClassNames={{ base: "min-w-[1100px]" }}
        >
          <DataGridContainer
            className={
              cards ? undefined : listGridMaxH(lf.activeFilters.length > 0)
            }
          >
            {cards ? (
              query.isPending ? (
                <ListCardSkeleton />
              ) : rows.length === 0 ? (
                <EmptyComponent />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {rows.map((row, i) => (
                    <ListCard
                      rowNo={rowNumber(params, i)}
                      key={row.id}
                      title={row.doc_no}
                      onOpen={() => open(row)}
                    >
                      <ListCardStatusRow
                        status={row.status}
                        label={t(`statuses.${row.status}`)}
                      />
                      <ListCardRow label={t("countDate")}>
                        {formatDate(row.count_date, dateFormat)}
                      </ListCardRow>
                      <ListCardRow label={t("auditCycle")}>
                        {row.audit_cycle || "—"}
                      </ListCardRow>
                      <ListCardRow label={t("location")}>
                        {row.asset_location ? labelOf(row.asset_location) : "—"}
                      </ListCardRow>
                      <ListCardRow label={t("lineCount")}>
                        {row.summary.line_count}
                      </ListCardRow>
                      <ListCardRow label={t("results")}>
                        <ResultCounts count={row} t={t} />
                      </ListCardRow>
                    </ListCard>
                  ))}
                </div>
              )
            ) : (
              <DataGridScrollArea>
                <DataGridTable />
              </DataGridScrollArea>
            )}
            <DataGridPagination />
          </DataGridContainer>
        </DataGrid>
      )}
      <SaveViewDialog
        open={saveView}
        onOpenChange={setSaveView}
        canManageBu={lf.view.canManageBu}
        existingNames={lf.view.existingNames}
        onSave={lf.view.saveOrUpdate}
      />
    </ListPageShell>
  );
}
