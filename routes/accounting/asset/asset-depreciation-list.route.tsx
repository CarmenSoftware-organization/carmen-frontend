import { RefreshCw } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { useTranslations } from "use-intl";
import EmptyComponent from "@/components/empty-component";
import { DocumentListActions } from "@/components/share/document-list-actions";
import { ListPageShell } from "@/components/share/list-page-shell";
import {
  ListCard,
  ListCardRow,
  ListCardSkeleton,
  ListCardStatusRow,
} from "@/components/share/list-card";
import { Button } from "@/components/ui/button";
import { CellAction } from "@/components/ui/cell-action";
import {
  DataGrid,
  DataGridContainer,
  DataGridScrollArea,
} from "@/components/ui/data-grid/data-grid";
import { DataGridPagination } from "@/components/ui/data-grid/data-grid-pagination";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { useConfigTable } from "@/components/ui/data-grid/use-config-table";
import { ErrorState } from "@/components/ui/error-state";
import { StatusChip } from "@/components/ui/status-chip";
import { PERMISSIONS } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { listReturnState } from "@/hooks/use-list-return";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import { rowNumber } from "@/lib/row-number";
import type { ColumnDef } from "@tanstack/react-table";
import { ASSET_DEPRECIATION_PATH } from "./asset-depreciation-model";
import {
  useDepreciationRuns,
  type DepreciationRun,
} from "./use-asset-depreciation";

const JV_PATH = "/general-ledger/journal-voucher";

/** รายการรอบคิดค่าเสื่อม งวดใหม่สุดก่อน */
export function Component() {
  "use no memo";
  const t = useTranslations("accounting.assetDepreciation");
  const tc = useTranslations("common");
  const navigate = useNavigate();
  const { canWrite, can } = useCan();
  const canPost = canWrite && can(PERMISSIONS.accounting.asset.post);
  const mobile = useIsMobile();
  const { dateFormat, defaultCurrencyCode } = useProfile();
  const money = useAmountFormatter();
  const { params, tableConfig } = useDataGridState({
    defaultSort: "fiscal_year:desc",
  });
  const query = useDepreciationRuns(params);
  const rows = query.data?.data ?? [];
  const total = query.data?.paginate.total ?? 0;
  const open = (row: DepreciationRun) =>
    navigate(`${ASSET_DEPRECIATION_PATH}/${row.id}`, listReturnState());
  const amount = (row: DepreciationRun) =>
    `${money(row.total_amount)} ${defaultCurrencyCode ?? ""}`.trim();
  const status = (row: DepreciationRun) => (
    <StatusChip status={row.status} label={t(`statuses.${row.status}`)} />
  );
  const jv = (row: DepreciationRun) =>
    row.gl_jv_id ? (
      <Link
        className="text-primary hover:underline"
        to={`${JV_PATH}/${row.gl_jv_id}`}
        onClick={(event) => event.stopPropagation()}
      >
        {row.gl_jv_no}
      </Link>
    ) : (
      "—"
    );
  const columns: ColumnDef<DepreciationRun>[] = [
    {
      id: "period",
      header: t("period"),
      meta: { headerTitle: t("period") },
      cell: ({ row }) => (
        <CellAction onClick={() => open(row.original)}>
          {row.original.period_label}
        </CellAction>
      ),
    },
    {
      id: "run_date",
      header: t("runDate"),
      meta: { headerTitle: t("runDate") },
      cell: ({ row }) => formatDate(row.original.run_date, dateFormat),
    },
    {
      id: "asset_count",
      header: t("assetCount"),
      meta: {
        headerTitle: t("assetCount"),
        headerClassName: "text-right",
        cellClassName: "text-right tabular-nums",
      },
      cell: ({ row }) => row.original.asset_count,
    },
    {
      id: "total_amount",
      header: t("totalAmount"),
      meta: {
        headerTitle: t("totalAmount"),
        headerClassName: "text-right",
        cellClassName: "text-right tabular-nums",
      },
      cell: ({ row }) => amount(row.original),
    },
    {
      id: "journal",
      header: t("journal"),
      meta: { headerTitle: t("journal") },
      cell: ({ row }) => jv(row.original),
    },
    {
      id: "status",
      header: tc("status"),
      meta: { headerTitle: tc("status") },
      cell: ({ row }) => status(row.original),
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
  return (
    <ListPageShell
      title={t("title")}
      description={t("descriptionText")}
      count={query.data && total}
      actions={
        <DocumentListActions
          onAdd={() => {
            if (canPost)
              navigate(`${ASSET_DEPRECIATION_PATH}/new`, listReturnState());
          }}
          addLabel={t("newRun")}
          addDisabled={!canPost}
          showExport={false}
          hideExportPrint
          extraActions={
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
          <DataGridContainer>
            {mobile ? (
              query.isPending ? (
                <ListCardSkeleton />
              ) : rows.length === 0 ? (
                <EmptyComponent />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {rows.map((row, i) => (
                    <ListCard
                      rowNo={rowNumber(params, i)}
                      key={row.id}
                      title={row.period_label}
                      onOpen={() => open(row)}
                    >
                      <ListCardStatusRow
                        status={row.status}
                        label={t(`statuses.${row.status}`)}
                      />
                      <ListCardRow label={t("runDate")}>
                        {formatDate(row.run_date, dateFormat)}
                      </ListCardRow>
                      <ListCardRow label={t("assetCount")}>
                        {row.asset_count}
                      </ListCardRow>
                      <ListCardRow label={t("totalAmount")}>
                        {amount(row)}
                      </ListCardRow>
                      <ListCardRow label={t("journal")}>
                        {row.gl_jv_no ?? "—"}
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
    </ListPageShell>
  );
}
