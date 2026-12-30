import { useMemo, useState } from "react";
import { RefreshCw, Upload } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import EmptyComponent from "@/components/empty-component";
import { ListToolbar } from "@/components/list-filter/list-toolbar";
import { SaveViewDialog } from "@/components/list-filter/save-view-dialog";
import { ListPageShell } from "@/components/share/list-page-shell";
import {
  ListCard,
  ListCardRow,
  ListCardSkeleton,
  ListCardStatusRow,
} from "@/components/share/list-card";
import { listGridMaxH } from "@/components/share/list-grid-max-h";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { FieldDatePicker } from "@/components/ui/field";
import { StatusChip } from "@/components/ui/status-chip";
import { Textarea } from "@/components/ui/textarea";
import { LIST_PAGE_KEYS } from "@/constant/list-page-keys";
import { PERMISSIONS } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { useListFilters } from "@/hooks/use-list-filters";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { formatDate, isoToDateInput } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { rowNumber } from "@/lib/row-number";
import type { FilterFieldDef } from "@/types/list-filter";
import type { ColumnDef } from "@tanstack/react-table";
import {
  canRegisterLine,
  canUnvoidLine,
  canVoidLine,
  lineInvoiceDay,
} from "./asset-pre-register-model";
import { AssetPreRegisterRegisterDialog } from "./asset-pre-register-register-dialog";
import {
  ASSET_PRE_REGISTER_SOURCES,
  ASSET_PRE_REGISTER_STATUS,
  useAssetPreRegisterAction,
  useAssetPreRegisterKpi,
  useAssetPreRegisterLines,
  useImportAssetPreRegister,
  type AssetPreRegisterLine,
} from "./use-asset-pre-register";

const fields: FilterFieldDef[] = [
  {
    key: "date",
    labelKey: "accounting.assetPreRegister.invoiceDate",
    control: "date-range",
    fieldKey: "invoice_date",
  },
  {
    key: "status",
    labelKey: "common.status",
    control: "multi-select",
    options: ASSET_PRE_REGISTER_STATUS.map((value) => ({
      value,
      labelKey: `accounting.assetPreRegister.statuses.${value}`,
    })),
    toClause: (value) => `status|string:${value}`,
  },
  {
    key: "source",
    labelKey: "accounting.assetPreRegister.source",
    control: "multi-select",
    options: ASSET_PRE_REGISTER_SOURCES.map((value) => ({
      value,
      labelKey: `accounting.assetPreRegister.sources.${value}`,
    })),
    toClause: (value) => `source_module|string:${value}`,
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

const today = () => isoToDateInput(new Date().toISOString());

/** ดึงบรรทัดจาก AP / GRN ที่ commit แล้วตามช่วงวันที่ใบแจ้งหนี้ — แหล่งและบัญชีอ่านจากค่าตั้ง BU ที่ backend */
function ImportDialog({
  open,
  onOpenChange,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("accounting.assetPreRegister");
  const tc = useTranslations("common");
  const importLines = useImportAssetPreRegister();
  const [fromDate, setFromDate] = useState(() => `${today().slice(0, 8)}01`);
  const [toDate, setToDate] = useState(today);
  const result = importLines.data?.data;
  const invalidRange = !fromDate || !toDate || fromDate > toDate;

  function handleOpenChange(next: boolean) {
    if (importLines.isPending) return;
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("importTitle")}</DialogTitle>
          <DialogDescription>{t("importHint")}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">{t("fromDate")}</span>
            <FieldDatePicker
              className="w-full"
              value={fromDate}
              onValueChange={(value) => setFromDate(isoToDateInput(value))}
              hideClear
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">{t("toDate")}</span>
            <FieldDatePicker
              className="w-full"
              value={toDate}
              onValueChange={(value) => setToDate(isoToDateInput(value))}
              hideClear
            />
          </label>
        </div>
        {invalidRange && (
          <p className="text-warning-ink text-xs" role="alert">
            {t("invalidRange")}
          </p>
        )}
        {result && (
          <ul
            role="status"
            className="bg-muted/40 flex flex-col gap-1 rounded-md border p-3 text-sm"
          >
            <li>{t("importedCount", { count: result.imported })}</li>
            <li className="text-muted-foreground">
              {t("skippedExisting", { count: result.skipped_existing })}
            </li>
            <li className="text-muted-foreground">
              {t("skippedFraction", {
                count: result.skipped_non_integer_quantity,
              })}
            </li>
          </ul>
        )}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={importLines.isPending}
            onClick={() => handleOpenChange(false)}
          >
            {result ? t("closeDialog") : tc("cancel")}
          </Button>
          <Button
            type="button"
            disabled={importLines.isPending || invalidRange}
            onClick={() =>
              importLines.mutate({ from_date: fromDate, to_date: toDate })
            }
          >
            {t("importConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function VoidDialog({
  line,
  onOpenChange,
}: {
  readonly line: AssetPreRegisterLine | null;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("accounting.assetPreRegister");
  const tc = useTranslations("common");
  const action = useAssetPreRegisterAction();
  const [reason, setReason] = useState("");
  const registered = line?.status === "registered";
  return (
    <Dialog
      open={!!line}
      onOpenChange={(next) => {
        if (!action.isPending) onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("voidTitle")}</DialogTitle>
          <DialogDescription>
            {registered ? t("voidRegisteredHint") : t("voidHint")}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={reason}
          maxLength={500}
          aria-label={t("voidReason")}
          placeholder={t("voidReason")}
          onChange={(event) => setReason(event.target.value)}
        />
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={action.isPending}
            onClick={() => onOpenChange(false)}
          >
            {tc("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={action.isPending}
            onClick={() =>
              line &&
              action.mutate(
                {
                  id: line.id,
                  action: "void",
                  reason: reason.trim() || undefined,
                },
                {
                  onSuccess: () => {
                    toast.success(t("voided"));
                    setReason("");
                    onOpenChange(false);
                  },
                },
              )
            }
          >
            {t("voidConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function Component() {
  "use no memo";
  const t = useTranslations("accounting.assetPreRegister");
  const tc = useTranslations("common");
  const { canWrite, can } = useCan();
  const mobile = useIsMobile();
  const { dateFormat, defaultCurrencyCode } = useProfile();
  const money = useAmountFormatter();
  const [display, setDisplay] = useState<"list" | "grid">("list");
  const [saveView, setSaveView] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [registerLine, setRegisterLine] = useState<AssetPreRegisterLine | null>(
    null,
  );
  const [voidLine, setVoidLine] = useState<AssetPreRegisterLine | null>(null);
  const unvoid = useAssetPreRegisterAction();
  const { params, search, setSearch, tableConfig } = useDataGridState({
    defaultSort: "invoice_date:desc",
  });
  const lf = useListFilters({
    pageKey: LIST_PAGE_KEYS.ASSET_PRE_REGISTER,
    fields,
  });
  const query = useAssetPreRegisterLines({ ...params, filter: lf.filterParam });
  // "use no memo" — ต้อง memo เองไม่งั้น columns/data ใหม่ทุก render แล้วตารางค้างตอนเปลี่ยนหน้า
  const rows = useMemo(() => query.data?.data ?? [], [query.data]);
  const total = query.data?.paginate.total ?? 0;
  const kpi = useAssetPreRegisterKpi().data;
  const permission = PERMISSIONS.accounting.asset_pre_register;
  const mayImport = canWrite && can(permission.import);
  const mayRegister = canWrite && can(permission.create);
  const mayVoid = canWrite && can(permission.void);
  const amount = (value: number | string) => money(Number(value ?? 0));
  const productText = (row: AssetPreRegisterLine) =>
    [row.account_code, row.product_name].filter(Boolean).join(" · ");

  const rowActions = (row: AssetPreRegisterLine) => (
    <div className="flex flex-wrap items-center gap-1">
      {canRegisterLine(row) && mayRegister && (
        <Button size="xs" onClick={() => setRegisterLine(row)}>
          {t("register")}
        </Button>
      )}
      {canVoidLine(row) && mayVoid && (
        <Button size="xs" variant="outline" onClick={() => setVoidLine(row)}>
          {t("void")}
        </Button>
      )}
      {canUnvoidLine(row) && mayVoid && (
        <Button
          size="xs"
          variant="outline"
          disabled={unvoid.isPending}
          onClick={() =>
            unvoid.mutate(
              { id: row.id, action: "unvoid" },
              { onSuccess: () => toast.success(t("unvoided")) },
            )
          }
        >
          {t("unvoid")}
        </Button>
      )}
      {row.registers?.map((reg) => (
        <Link
          key={reg.id}
          to={`/asset/register/${reg.id}`}
          className="text-primary text-xs underline-offset-2 hover:underline"
        >
          {reg.code}
        </Link>
      ))}
    </div>
  );

  const columns = useMemo<ColumnDef<AssetPreRegisterLine>[]>(() => {
    const column = (
      id: keyof AssetPreRegisterLine,
      label: string,
    ): ColumnDef<AssetPreRegisterLine> => ({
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
      column("source_doc_no", t("sourceDocNo")),
      {
        ...column("source_module", t("source")),
        size: 110,
        cell: ({ row }) => t(`sources.${row.original.source_module}`),
      },
      {
        ...column("invoice_date", t("invoiceDate")),
        size: 130,
        cell: ({ row }) => formatDate(lineInvoiceDay(row.original), dateFormat),
      },
      column("vendor_name", t("vendor")),
      {
        id: "product",
        header: t("product"),
        meta: { headerTitle: t("product") },
        cell: ({ row }) => (
          <span
            className="block max-w-64 min-w-40 truncate"
            title={productText(row.original)}
          >
            {productText(row.original) || "—"}
          </span>
        ),
      },
      {
        ...column("quantity", t("quantity")),
        size: 110,
        meta: right(t("quantity")),
      },
      {
        ...column("total_amount", t("totalAmount")),
        // หัว "Amount (before VAT)" ยาว — กว้าง default 150 ทำหัวทับ Status ที่จอ 1366–1512
        size: 210,
        meta: right(t("totalAmount")),
        cell: ({ row }) => amount(row.original.total_amount),
      },
      {
        ...column("status", tc("status")),
        size: 110,
        cell: ({ row }) => (
          <StatusChip
            status={row.original.status}
            label={t(`statuses.${row.original.status}`)}
          />
        ),
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        meta: { headerTitle: t("actions") },
        cell: ({ row }) => rowActions(row.original),
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rowActions/amount เปลี่ยนตาม สิทธิ์/money/สถานะ mutation เท่านั้น
  }, [t, tc, dateFormat, money, mayRegister, mayVoid, unvoid.isPending]);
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
        can(permission.import) ? (
          <Button
            size="sm"
            disabled={!mayImport}
            onClick={() => setImportOpen(true)}
          >
            <Upload />
            {t("import")}
          </Button>
        ) : undefined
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
          className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6"
          aria-label={t("kpiLabel")}
        >
          <Kpi label={t("kpi.total")} value={String(total)} />
          <Kpi
            label={t("kpi.pending")}
            value={kpi ? String(kpi.pending_count) : "–"}
          />
          <Kpi
            label={t("kpi.pendingAmount", { currency })}
            value={kpi ? money(Number(kpi.pending_amount) || 0) : "–"}
          />
          <Kpi
            label={t("kpi.registered")}
            value={kpi ? String(kpi.registered_count) : "–"}
          />
          <Kpi
            label={t("kpi.void")}
            value={kpi ? String(kpi.void_count) : "–"}
          />
          <Kpi
            label={t("kpi.lastImport")}
            value={
              formatDate(kpi?.last_import_at, `${dateFormat} HH:mm`) || "–"
            }
          />
        </div>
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
                      title={row.source_doc_no}
                    >
                      <ListCardStatusRow
                        status={row.status}
                        label={t(`statuses.${row.status}`)}
                      />
                      <ListCardRow label={t("source")}>
                        {t(`sources.${row.source_module}`)}
                      </ListCardRow>
                      <ListCardRow label={t("invoiceDate")}>
                        {formatDate(lineInvoiceDay(row), dateFormat)}
                      </ListCardRow>
                      <ListCardRow label={t("vendor")}>
                        {row.vendor_name || "—"}
                      </ListCardRow>
                      <ListCardRow label={t("product")}>
                        {productText(row) || "—"}
                      </ListCardRow>
                      <ListCardRow label={t("quantity")}>
                        {row.quantity}
                      </ListCardRow>
                      <ListCardRow label={t("totalAmount")}>
                        {amount(row.total_amount)}
                      </ListCardRow>
                      <ListCardRow label={t("actions")}>
                        {rowActions(row)}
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
      <ImportDialog
        key={importOpen ? "open" : "closed"}
        open={importOpen}
        onOpenChange={setImportOpen}
      />
      {registerLine && (
        <AssetPreRegisterRegisterDialog
          key={registerLine.id}
          open
          onOpenChange={(next) => {
            if (!next) setRegisterLine(null);
          }}
          line={registerLine}
        />
      )}
      <VoidDialog
        key={voidLine?.id ?? "none"}
        line={voidLine}
        onOpenChange={(next) => {
          if (!next) setVoidLine(null);
        }}
      />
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
