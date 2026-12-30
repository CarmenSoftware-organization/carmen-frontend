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
import {
  assetCategoryLookupCrud,
  assetDepartmentCrud,
  assetLocationCrud,
} from "@/hooks/use-asset-master";
import { useListFilters } from "@/hooks/use-list-filters";
import { listReturnState } from "@/hooks/use-list-return";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { cn } from "@/lib/utils";
import { rowNumber } from "@/lib/row-number";
import type {
  AssetCategoryMaster,
  AssetDepartmentMaster,
  AssetLocationMaster,
} from "@/types/accounting-master";
import type { FilterFieldDef } from "@/types/list-filter";
import type { ColumnDef } from "@tanstack/react-table";
import { ASSET_GROUP_PATH, refText } from "./asset-group-model";
import {
  ASSET_GROUP_STATUS,
  useAssetGroups,
  type AssetGroup,
} from "./use-asset-group";

const labelOf = (row: { code: string; name: string }) =>
  `${row.code} · ${row.name}`;

const CATEGORY_ENTITY = defineEntitySource<AssetCategoryMaster>({
  fieldKey: "main_asset_category_id",
  useListHook: assetCategoryLookupCrud.useList,
  getLabel: labelOf,
});
const LOCATION_ENTITY = defineEntitySource<AssetLocationMaster>({
  fieldKey: "asset_location_id",
  useListHook: assetLocationCrud.useList,
  getLabel: labelOf,
});
const DEPARTMENT_ENTITY = defineEntitySource<AssetDepartmentMaster>({
  fieldKey: "asset_department_id",
  useListHook: assetDepartmentCrud.useList,
  getLabel: labelOf,
});

const fields: FilterFieldDef[] = [
  {
    key: "status",
    labelKey: "common.status",
    control: "multi-select",
    options: ASSET_GROUP_STATUS.map((value) => ({
      value,
      labelKey: `accounting.assetGroup.statuses.${value}`,
    })),
    toClause: (value) => `status|string:${value}`,
  },
  {
    key: "category",
    labelKey: "accounting.assetGroup.mainCategory",
    control: "entity",
    entity: CATEGORY_ENTITY,
  },
  {
    key: "location",
    labelKey: "accounting.assetGroup.location",
    control: "entity",
    entity: LOCATION_ENTITY,
  },
  {
    key: "department",
    labelKey: "accounting.assetGroup.department",
    control: "entity",
    entity: DEPARTMENT_ENTITY,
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
      <div className={cn("truncate text-base font-semibold tabular-nums")}>
        {value}
      </div>
    </div>
  );
}

export function Component() {
  "use no memo";
  const t = useTranslations("accounting.assetGroup");
  const tc = useTranslations("common");
  const navigate = useNavigate();
  const { can, canWrite } = useCan();
  const mobile = useIsMobile();
  const { defaultCurrencyCode } = useProfile();
  const money = useAmountFormatter();
  const [display, setDisplay] = useState<"list" | "grid">("list");
  const [saveView, setSaveView] = useState(false);
  const canCreate = canWrite && can(PERMISSIONS.accounting.asset_group.create);
  const { params, search, setSearch, tableConfig } = useDataGridState({
    defaultSort: "code:asc",
  });
  const lf = useListFilters({ pageKey: LIST_PAGE_KEYS.ASSET_GROUP, fields });
  const query = useAssetGroups({ ...params, filter: lf.filterParam });
  // "use no memo" — ต้อง memo เองไม่งั้น columns/data ใหม่ทุก render แล้วตารางค้างตอนเปลี่ยนหน้า
  const rows = useMemo(() => query.data?.data ?? [], [query.data]);
  const total = query.data?.paginate.total ?? 0;
  const kpi = query.data?.summary;
  const open = useMemo(
    () => (row: AssetGroup) =>
      navigate(`${ASSET_GROUP_PATH}/${row.id}`, listReturnState()),
    [navigate],
  );
  const columns = useMemo<ColumnDef<AssetGroup>[]>(() => {
    const column = (
      id: keyof AssetGroup,
      label: string,
    ): ColumnDef<AssetGroup> => ({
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
    const text = (
      id: string,
      label: string,
      pick: (row: AssetGroup) => string,
    ) =>
      ({
        id,
        header: label,
        meta: { headerTitle: label },
        cell: ({ row }) => (
          <span
            className="block max-w-64 min-w-32 truncate"
            title={pick(row.original)}
          >
            {pick(row.original) || "—"}
          </span>
        ),
      }) satisfies ColumnDef<AssetGroup>;
    return [
      {
        ...column("code", t("code")),
        cell: ({ row }) => (
          <CellAction onClick={() => open(row.original)}>
            {row.original.code}
          </CellAction>
        ),
      },
      column("name", t("name")),
      text("category", t("mainCategory"), (row) =>
        refText(row.main_asset_category),
      ),
      text("location", t("location"), (row) => refText(row.asset_location)),
      text("department", t("department"), (row) =>
        refText(row.asset_department),
      ),
      {
        id: "member_count",
        header: t("members"),
        meta: right(t("members")),
        cell: ({ row }) => row.original.summary.member_count,
      },
      {
        id: "total_cost",
        header: t("totalCost"),
        meta: right(t("totalCost")),
        cell: ({ row }) => money(row.original.summary.total_cost),
      },
      {
        id: "total_accum_dep",
        header: t("totalAccumDep"),
        meta: right(t("totalAccumDep")),
        cell: ({ row }) => money(row.original.summary.total_accum_dep),
      },
      {
        id: "total_nbv",
        header: t("totalNbv"),
        meta: right(t("totalNbv")),
        cell: ({ row }) => money(row.original.summary.total_nbv),
      },
      {
        ...column("status", tc("status")),
        cell: ({ row }) => (
          <StatusChip
            status={row.original.status}
            label={t(`statuses.${row.original.status}`)}
          />
        ),
      },
    ];
  }, [t, tc, open, money]);
  const table = useConfigTable({
    data: rows,
    columns,
    totalRecords: total,
    params,
    tableConfig,
    hideStatus: true,
  });
  const cards = mobile || display === "grid";
  const currency = defaultCurrencyCode ?? "";
  return (
    <ListPageShell
      title={t("title")}
      description={t("descriptionText")}
      count={query.data && total}
      actions={
        <DocumentListActions
          onAdd={() => {
            if (canCreate)
              navigate(`${ASSET_GROUP_PATH}/new`, listReturnState());
          }}
          addLabel={t("newGroup")}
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
          <Kpi label={t("kpi.groups")} value={String(kpi.total_groups)} />
          <Kpi label={t("kpi.members")} value={String(kpi.total_members)} />
          <Kpi
            label={t("kpi.cost", { currency })}
            value={money(kpi.total_cost)}
          />
          <Kpi
            label={t("kpi.nbv", { currency })}
            value={money(kpi.total_nbv)}
          />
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
                      title={`${row.code} · ${row.name}`}
                      onOpen={() => open(row)}
                    >
                      <ListCardStatusRow
                        status={row.status}
                        label={t(`statuses.${row.status}`)}
                      />
                      <ListCardRow label={t("mainCategory")}>
                        {refText(row.main_asset_category) || "—"}
                      </ListCardRow>
                      <ListCardRow label={t("location")}>
                        {refText(row.asset_location) || "—"}
                      </ListCardRow>
                      <ListCardRow label={t("members")}>
                        {row.summary.member_count}
                      </ListCardRow>
                      <ListCardRow label={t("totalCost")}>
                        {money(row.summary.total_cost)}
                      </ListCardRow>
                      <ListCardRow label={t("totalAccumDep")}>
                        {money(row.summary.total_accum_dep)}
                      </ListCardRow>
                      <ListCardRow label={t("totalNbv")}>
                        {money(row.summary.total_nbv)}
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
