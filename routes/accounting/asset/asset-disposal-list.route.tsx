import { useMemo, useState } from "react";
import { Layers, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";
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
import { PERMISSIONS } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { useListFilters } from "@/hooks/use-list-filters";
import { listReturnState } from "@/hooks/use-list-return";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { rowNumber } from "@/lib/row-number";
import type { FilterFieldDef } from "@/types/list-filter";
import type { ColumnDef } from "@tanstack/react-table";
import { ASSET_REGISTER_STATUS } from "./use-asset-register";
import { ASSET_DISPOSAL_PATH, disposalKpis } from "./asset-disposal-model";
import { isoToDateInput } from "@/lib/date-utils";
import { AssetDisposalBatchDialog } from "./asset-disposal-batch-dialog";
import {
  ASSET_DISPOSAL_TYPES,
  useAssetDisposals,
  useExpiredDisposalCandidates,
  type AssetDisposalDocument,
} from "./use-asset-disposal";

const fields: FilterFieldDef[] = [
  {
    key: "date",
    labelKey: "accounting.assetDisposal.docDate",
    control: "date-range",
    fieldKey: "doc_date",
  },
  {
    key: "status",
    labelKey: "common.status",
    control: "multi-select",
    options: ASSET_REGISTER_STATUS.map((value) => ({
      value,
      labelKey: `accounting.assetDisposal.statuses.${value}`,
    })),
    toClause: (value) => `doc_status|string:${value}`,
  },
  {
    key: "type",
    labelKey: "accounting.assetDisposal.disposalType",
    control: "multi-select",
    options: ASSET_DISPOSAL_TYPES.map((value) => ({
      value,
      labelKey: `accounting.assetDisposal.types.${value}`,
    })),
    toClause: (value) => `disposal_type|string:${value}`,
  },
];

/** ข้อความกำไร/ขาดทุน: กำไรสีเขียว ขาดทุนสีแดง (ใช้ -ink ให้ผ่าน contrast ทั้งสองธีม) */
const gainLossTone = (value: number) =>
  value > 0 ? "text-success-ink" : value < 0 ? "text-destructive" : undefined;

function Kpi({
  label,
  value,
  tone,
}: {
  readonly label: string;
  readonly value: string;
  readonly tone?: string;
}) {
  return (
    <div className="bg-card min-w-0 rounded-xl border px-3 py-2 shadow-sm">
      <div className="text-muted-foreground truncate text-xs">{label}</div>
      <div
        className={cn("truncate text-base font-semibold tabular-nums", tone)}
      >
        {value}
      </div>
    </div>
  );
}

export function Component() {
  "use no memo";
  const t = useTranslations("accounting.assetDisposal");
  const tc = useTranslations("common");
  const navigate = useNavigate();
  const { canWrite, can } = useCan();
  const canCreate = canWrite && can(PERMISSIONS.accounting.asset.create);
  const mobile = useIsMobile();
  const { dateFormat, defaultCurrencyCode } = useProfile();
  const money = useAmountFormatter();
  const [display, setDisplay] = useState<"list" | "grid">("list");
  const [saveView, setSaveView] = useState(false);
  const { params, search, setSearch, tableConfig } = useDataGridState({
    defaultSort: "disposal_date:desc",
  });
  const lf = useListFilters({ pageKey: LIST_PAGE_KEYS.ASSET_DISPOSAL, fields });
  const query = useAssetDisposals({ ...params, filter: lf.filterParam });
  // "use no memo" — ต้อง memo เองไม่งั้น columns/data ใหม่ทุก render แล้วตารางค้างตอนเปลี่ยนหน้า
  const rows = useMemo(() => query.data?.data ?? [], [query.data]);
  const total = query.data?.paginate.total ?? 0;
  const kpis = useMemo(() => disposalKpis(rows), [rows]);
  const [batchOpen, setBatchOpen] = useState(false);
  // การ์ด "หมดอายุรอจำหน่าย" = ชิ้นที่หมดอายุไม่เกินวันนี้และยังไม่มีใบค้าง
  const expiredRange = useMemo(
    () => ({ to: isoToDateInput(new Date().toISOString()) }),
    [],
  );
  const expired = useExpiredDisposalCandidates(expiredRange);
  const open = useMemo(
    () => (row: AssetDisposalDocument) =>
      navigate(`${ASSET_DISPOSAL_PATH}/${row.id}`, listReturnState()),
    [navigate],
  );
  const amount = (value: number | string) => money(Number(value ?? 0));
  const assetText = (row: AssetDisposalDocument) =>
    [row.asset_no, row.asset_name].filter(Boolean).join(" · ");
  const columns = useMemo<ColumnDef<AssetDisposalDocument>[]>(() => {
    const column = (
      id: keyof AssetDisposalDocument,
      label: string,
    ): ColumnDef<AssetDisposalDocument> => ({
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
        cell: ({ row }) => (
          <CellAction onClick={() => open(row.original)}>
            {row.original.doc_no}
          </CellAction>
        ),
      },
      {
        ...column("disposal_date", t("disposalDate")),
        size: 150,
        cell: ({ row }) => formatDate(row.original.disposal_date, dateFormat),
      },
      {
        id: "asset",
        header: t("asset"),
        meta: { headerTitle: t("asset") },
        cell: ({ row }) => (
          <span
            className="block max-w-64 min-w-40 truncate"
            title={assetText(row.original)}
          >
            {assetText(row.original) || "—"}
          </span>
        ),
      },
      {
        ...column("disposal_type", t("disposalType")),
        size: 160,
        cell: ({ row }) => t(`types.${row.original.disposal_type}`),
      },
      {
        ...column("quantity", t("quantity")),
        size: 110,
        meta: right(t("quantity")),
      },
      {
        ...column("cost_out", t("disposedCost")),
        size: 170,
        meta: right(t("disposedCost")),
        cell: ({ row }) => amount(row.original.cost_out),
      },
      {
        ...column("sale_amount", t("saleAmount")),
        // หัวคอลัมน์ตัวเลขชิดขวา ไอคอน sort อยู่ซ้ายติดคอลัมน์ก่อนหน้า — หัวยาวต้องกว้างพอที่จอ 1366–1512
        size: 220,
        meta: right(t("saleAmount")),
        cell: ({ row }) => amount(row.original.sale_amount),
      },
      {
        ...column("vat_amount", t("taxAmt")),
        size: 120,
        meta: right(t("taxAmt")),
        cell: ({ row }) => amount(row.original.vat_amount),
      },
      {
        ...column("nbv", t("nbv")),
        size: 170,
        meta: right(t("nbv")),
        cell: ({ row }) => amount(row.original.nbv),
      },
      {
        ...column("gain_loss", t("gainLoss")),
        size: 160,
        meta: right(t("gainLoss")),
        cell: ({ row }) => (
          <span className={gainLossTone(Number(row.original.gain_loss))}>
            {amount(row.original.gain_loss)}
          </span>
        ),
      },
      {
        ...column("doc_status", tc("status")),
        size: 110,
        cell: ({ row }) => (
          <StatusChip
            status={row.original.doc_status}
            label={t(`statuses.${row.original.doc_status}`)}
          />
        ),
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- amount/assetText เปลี่ยนตาม money เท่านั้น
  }, [t, tc, open, dateFormat, money]);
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
              navigate(`${ASSET_DISPOSAL_PATH}/new`, listReturnState());
          }}
          addLabel={t("newDisposal")}
          addDisabled={!canCreate}
          hideExportPrint
          extraActions={
            canCreate ? (
              <Button variant="outline" onClick={() => setBatchOpen(true)}>
                <Layers className="size-4" />
                {t("batch.open")}
              </Button>
            ) : null
          }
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
      {query.data && (
        <div
          role="group"
          className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5"
          aria-label={t("kpiLabel")}
        >
          <Kpi label={t("kpi.total")} value={String(total)} />
          <Kpi label={t("kpi.inReview")} value={String(kpis.inReview)} />
          <Kpi
            label={t("kpi.saleProceeds", { currency })}
            value={money(kpis.saleProceeds)}
          />
          <Kpi
            label={t("kpi.gainLoss", { currency })}
            value={money(kpis.gainLoss)}
            tone={gainLossTone(kpis.gainLoss)}
          />
          <Kpi
            label={t("kpi.expiredAwaiting")}
            value={expired.data ? String(expired.data.length) : "–"}
          />
        </div>
      )}
      <AssetDisposalBatchDialog open={batchOpen} onOpenChange={setBatchOpen} />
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
          // 11 คอลัมน์ หัวที่ sort ได้ตัดบรรทัดไม่ได้ — ต่ำกว่านี้ให้เลื่อนแนวนอนแทนหัวทับกัน
          tableClassNames={{ base: "min-w-[1280px]" }}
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
                        status={row.doc_status}
                        label={t(`statuses.${row.doc_status}`)}
                      />
                      <ListCardRow label={t("asset")}>
                        {assetText(row) || "—"}
                      </ListCardRow>
                      <ListCardRow label={t("disposalType")}>
                        {t(`types.${row.disposal_type}`)}
                      </ListCardRow>
                      <ListCardRow label={t("disposalDate")}>
                        {formatDate(row.disposal_date, dateFormat)}
                      </ListCardRow>
                      <ListCardRow label={t("quantity")}>
                        {row.quantity}
                      </ListCardRow>
                      <ListCardRow label={t("disposedCost")}>
                        {amount(row.cost_out)}
                      </ListCardRow>
                      <ListCardRow label={t("saleAmount")}>
                        {amount(row.sale_amount)}
                      </ListCardRow>
                      <ListCardRow label={t("taxAmt")}>
                        {amount(row.vat_amount)}
                      </ListCardRow>
                      <ListCardRow label={t("nbv")}>
                        {amount(row.nbv)}
                      </ListCardRow>
                      <ListCardRow label={t("gainLoss")}>
                        <span className={gainLossTone(Number(row.gain_loss))}>
                          {amount(row.gain_loss)}
                        </span>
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
