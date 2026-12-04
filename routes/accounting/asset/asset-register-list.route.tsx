import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import EmptyComponent from "@/components/empty-component";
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
import { useCan } from "@/hooks/use-can";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { useListFilters } from "@/hooks/use-list-filters";
import { listReturnState } from "@/hooks/use-list-return";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { useExportErrorToast } from "@/hooks/use-export-error-toast";
import { formatDate } from "@/lib/date-utils";
import { rowNumber } from "@/lib/row-number";
import type { FilterFieldDef } from "@/types/list-filter";
import type { ColumnDef } from "@tanstack/react-table";
import { ASSET_REGISTER_PATH } from "./asset-register-model";
import {
  ASSET_REGISTER_STATUS,
  ASSET_REGISTER_TYPES,
  useAssetRegisters,
  useExportAssetRegisters,
  type AssetRegisterRow,
} from "./use-asset-register";

const fields: FilterFieldDef[] = [
  {
    key: "date",
    labelKey: "accounting.assetRegister.docDate",
    control: "date-range",
    fieldKey: "doc_date",
  },
  {
    key: "status",
    labelKey: "common.status",
    control: "multi-select",
    options: ASSET_REGISTER_STATUS.map((value) => ({
      value,
      labelKey: `accounting.assetRegister.statuses.${value}`,
    })),
    toClause: (value) => `doc_status|string:${value}`,
  },
  {
    key: "type",
    labelKey: "accounting.assetRegister.registerType",
    control: "multi-select",
    options: ASSET_REGISTER_TYPES.map((value) => ({
      value,
      labelKey: `accounting.assetRegister.types.${value}`,
    })),
    toClause: (value) => `register_type|string:${value}`,
  },
];

export function Component() {
  "use no memo";
  const t = useTranslations("accounting.assetRegister");
  const tc = useTranslations("common");
  const exportErrorToast = useExportErrorToast();
  const { exportRegisters, isExporting } = useExportAssetRegisters();
  const navigate = useNavigate();
  const { canWrite } = useCan();
  const mobile = useIsMobile();
  const { dateFormat } = useProfile();
  const money = useAmountFormatter();
  const [display, setDisplay] = useState<"list" | "grid">("list");
  const [saveView, setSaveView] = useState(false);
  const { params, search, setSearch, tableConfig } = useDataGridState({
    defaultSort: "doc_date:desc",
  });
  const lf = useListFilters({ pageKey: LIST_PAGE_KEYS.ASSET_REGISTER, fields });
  const query = useAssetRegisters({ ...params, filter: lf.filterParam });
  const rows = query.data?.data ?? [];
  const total = query.data?.paginate.total ?? 0;
  const open = (row: AssetRegisterRow) =>
    navigate(`${ASSET_REGISTER_PATH}/${row.id}`, listReturnState());
  const baseTotal = (row: AssetRegisterRow) =>
    `${money(Number(row.base_total_amount ?? 0))} ${row.base_currency_code ?? ""}`.trim();
  const category = (row: AssetRegisterRow) =>
    [row.asset_category_code, row.asset_category_name]
      .filter(Boolean)
      .join(" · ");
  const column = (
    id: keyof AssetRegisterRow,
    label: string,
  ): ColumnDef<AssetRegisterRow> => ({
    accessorKey: id,
    header: ({ column }) => (
      <DataGridColumnHeader column={column} title={label} />
    ),
    meta: { headerTitle: label },
  });
  const columns: ColumnDef<AssetRegisterRow>[] = [
    {
      ...column("code", t("code")),
      cell: ({ row }) => (
        <CellAction onClick={() => open(row.original)}>
          {row.original.code}
        </CellAction>
      ),
    },
    {
      ...column("doc_date", t("docDate")),
      cell: ({ row }) => formatDate(row.original.doc_date, dateFormat),
    },
    {
      ...column("name", t("name")),
      cell: ({ row }) => (
        <span
          className="block max-w-64 min-w-40 truncate"
          title={row.original.name}
        >
          {row.original.name}
        </span>
      ),
    },
    {
      id: "category",
      header: t("category"),
      meta: { headerTitle: t("category") },
      cell: ({ row }) => category(row.original),
    },
    {
      ...column("register_type", t("registerType")),
      cell: ({ row }) => t(`types.${row.original.register_type}`),
    },
    {
      ...column("quantity", t("quantity")),
      meta: {
        headerTitle: t("quantity"),
        headerClassName: "text-right",
        cellClassName: "text-right tabular-nums",
      },
    },
    {
      ...column("base_total_amount", t("acquisitionCost")),
      meta: {
        headerTitle: t("acquisitionCost"),
        headerClassName: "text-right",
        cellClassName: "text-right tabular-nums",
      },
      cell: ({ row }) => baseTotal(row.original),
    },
    {
      ...column("doc_status", tc("status")),
      cell: ({ row }) => (
        <StatusChip
          status={row.original.doc_status}
          label={t(`statuses.${row.original.doc_status}`)}
        />
      ),
    },
  ];
  const table = useConfigTable({
    data: rows,
    columns,
    totalRecords: total,
    params,
    tableConfig,
    hideStatus: true,
  });
  async function handleExport() {
    try {
      const count = await exportRegisters(
        { ...params, filter: lf.filterParam },
        [
          { header: t("code"), value: (row) => row.code },
          { header: t("docDate"), value: (row) => row.doc_date },
          { header: t("name"), value: (row) => row.name },
          { header: t("category"), value: (row) => category(row) },
          {
            header: t("registerType"),
            value: (row) => t(`types.${row.register_type}`),
          },
          { header: t("quantity"), value: (row) => row.quantity },
          { header: t("currency"), value: (row) => row.currency_code },
          { header: t("totalCost"), value: (row) => row.total_amount },
          {
            header: t("acquisitionCost"),
            value: (row) => row.base_total_amount,
          },
          {
            header: tc("status"),
            value: (row) => t(`statuses.${row.doc_status}`),
          },
        ],
      );
      if (!count) toast.warning(tc("exportNoData"));
      else toast.success(tc("exportSuccess", { count }));
    } catch (error) {
      exportErrorToast(error);
    }
  }
  const cards = mobile || display === "grid";
  return (
    <ListPageShell
      title={t("title")}
      description={t("descriptionText")}
      count={query.data && total}
      actions={
        <DocumentListActions
          onAdd={() => {
            if (canWrite)
              navigate(`${ASSET_REGISTER_PATH}/new`, listReturnState());
          }}
          addLabel={t("newRegister")}
          addDisabled={!canWrite}
          onExport={() => void handleExport()}
          isExporting={isExporting}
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
                      title={row.code}
                      onOpen={() => open(row)}
                    >
                      <ListCardStatusRow
                        status={row.doc_status}
                        label={t(`statuses.${row.doc_status}`)}
                      />
                      <ListCardRow label={t("name")}>{row.name}</ListCardRow>
                      <ListCardRow label={t("category")}>
                        {category(row)}
                      </ListCardRow>
                      <ListCardRow label={t("docDate")}>
                        {formatDate(row.doc_date, dateFormat)}
                      </ListCardRow>
                      <ListCardRow label={t("quantity")}>
                        {row.quantity}
                      </ListCardRow>
                      <ListCardRow label={t("acquisitionCost")}>
                        {baseTotal(row)}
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
