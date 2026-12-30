import { useMemo, useState } from "react";
import { ClipboardList, ImageIcon, RefreshCw } from "lucide-react";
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
import { PERMISSIONS } from "@/constant/permissions";
import { useCan } from "@/hooks/use-can";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { useListFilters } from "@/hooks/use-list-filters";
import { listReturnState } from "@/hooks/use-list-return";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAmountFormatter } from "@/hooks/use-number-formatter";
import { useProfile } from "@/hooks/use-profile";
import { useExportErrorToast } from "@/hooks/use-export-error-toast";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatDate, isoToDateInput } from "@/lib/date-utils";
import { rowNumber } from "@/lib/row-number";
import type { FilterFieldDef } from "@/types/list-filter";
import type { ColumnDef } from "@tanstack/react-table";
import { ASSET_PRE_REGISTER_PATH } from "./asset-pre-register-model";
import { ASSET_REGISTER_PATH, isAssetExpired } from "./asset-register-model";
import { useAssetGroups } from "./use-asset-group";
import {
  ASSET_REGISTER_STATUS,
  ASSET_REGISTER_TYPES,
  useAssetRegisters,
  useExportAssetRegisters,
  type AssetRegisterRow,
} from "./use-asset-register";

/** ค่าใน URL ของตัวกรอง Group = id กลุ่ม หรือ "none" (ไม่สังกัดกลุ่ม) */
const NO_GROUP = "none";
const ALL_GROUPS = "__all__";

const staticFields: FilterFieldDef[] = [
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

function Kpi({
  label,
  value,
  hint,
}: {
  readonly label: string;
  readonly value: string;
  readonly hint?: string;
}) {
  return (
    <div className="bg-card min-w-0 rounded-xl border px-3 py-2 shadow-sm">
      <div className="text-muted-foreground truncate text-xs">{label}</div>
      <div className={cn("truncate text-base font-semibold tabular-nums")}>
        {value}
      </div>
      {hint && (
        <div className="text-warning-ink truncate text-xs tabular-nums">
          {hint}
        </div>
      )}
    </div>
  );
}

/** ตัวกรอง Group แบบเลือกค่าเดียว — backend รับ id เดียวหรือ "none" */
function GroupFilter({
  value,
  onChange,
  groups,
  noGroupLabel,
  allLabel,
}: {
  readonly value: string;
  readonly onChange: (v: string) => void;
  readonly groups: readonly { id: string; code: string; name: string }[];
  readonly noGroupLabel: string;
  readonly allLabel: string;
}) {
  return (
    <Select
      value={value || ALL_GROUPS}
      onValueChange={(v) => onChange(v === ALL_GROUPS ? "" : v)}
    >
      <SelectTrigger className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_GROUPS}>{allLabel}</SelectItem>
        <SelectItem value={NO_GROUP}>{noGroupLabel}</SelectItem>
        {groups.map((g) => (
          <SelectItem key={g.id} value={g.id}>
            {g.code} · {g.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function Component() {
  "use no memo";
  const t = useTranslations("accounting.assetRegister");
  const tc = useTranslations("common");
  const exportErrorToast = useExportErrorToast();
  const { exportRegisters, isExporting } = useExportAssetRegisters();
  const navigate = useNavigate();
  const { canWrite, can } = useCan();
  const canCreate = canWrite && can(PERMISSIONS.accounting.asset.create);
  const mobile = useIsMobile();
  const { dateFormat, defaultCurrencyCode } = useProfile();
  const money = useAmountFormatter();
  const [display, setDisplay] = useState<"list" | "grid">("list");
  const [saveView, setSaveView] = useState(false);
  const { params, search, setSearch, tableConfig } = useDataGridState({
    defaultSort: "doc_date:desc",
  });
  const groupsQuery = useAssetGroups({
    perpage: 100,
    sort: "code:asc",
  });
  const groupList = useMemo(
    () => groupsQuery.data?.data ?? [],
    [groupsQuery.data],
  );
  // "use no memo" — fields ต้อง memo เอง (ผูกกับรายการกลุ่มที่โหลดมา)
  const fields = useMemo<FilterFieldDef[]>(
    () => [
      ...staticFields,
      {
        key: "group",
        labelKey: "accounting.assetRegister.group.group",
        control: "custom",
        toClause: (value) => `asset_group_id|string:${value}`,
        valueText: (value) =>
          value === NO_GROUP
            ? t("noGroup")
            : (groupList.find((g) => g.id === value)?.code ?? ""),
        render: (value, onChange) => (
          <GroupFilter
            value={value}
            onChange={onChange}
            groups={groupList}
            noGroupLabel={t("noGroup")}
            allLabel={t("allGroups")}
          />
        ),
      },
    ],
    [groupList, t],
  );
  const lf = useListFilters({ pageKey: LIST_PAGE_KEYS.ASSET_REGISTER, fields });
  const query = useAssetRegisters({ ...params, filter: lf.filterParam });
  const kpi = query.data?.summary;
  const currency = defaultCurrencyCode;
  // "use no memo" — ต้อง memo เองไม่งั้น columns/data ใหม่ทุก render แล้วตารางค้างตอนเปลี่ยนหน้า
  const rows = useMemo(() => query.data?.data ?? [], [query.data]);
  const total = query.data?.paginate.total ?? 0;
  const open = useMemo(
    () => (row: AssetRegisterRow) =>
      navigate(`${ASSET_REGISTER_PATH}/${row.id}`, listReturnState()),
    [navigate],
  );
  const baseTotal = (row: AssetRegisterRow) =>
    `${money(Number(row.base_total_amount ?? 0))} ${row.base_currency_code ?? ""}`.trim();
  const category = (row: AssetRegisterRow) =>
    [row.asset_category_code, row.asset_category_name]
      .filter(Boolean)
      .join(" · ");
  const place = (code?: string | null, name?: string | null) =>
    [code, name].filter(Boolean).join(" · ");
  const locationDepartment = (row: AssetRegisterRow) =>
    [
      place(row.location_code, row.location_name),
      place(row.department_code, row.department_name),
    ]
      .filter(Boolean)
      .join(" / ");
  // กลุ่มของชิ้นแรกที่มีกลุ่ม + "+n" ของกลุ่มอื่น
  const groupText = (row: AssetRegisterRow) => {
    const groups = row.groups ?? [];
    if (groups.length === 0) return "";
    return groups.length > 1
      ? `${groups[0].code} +${groups.length - 1}`
      : groups[0].code;
  };
  const posted = (row: AssetRegisterRow) => row.doc_status === "posted";
  // ใบร่าง/รอตรวจ/void ยังไม่มีชิ้น → Depre? และ NBV เป็น "—"
  const depreText = (row: AssetRegisterRow) =>
    posted(row) && row.calc_depre !== undefined
      ? row.calc_depre
        ? t("depreYes")
        : t("depreNo")
      : "";
  const nbvText = (row: AssetRegisterRow) =>
    posted(row) && row.nbv != null ? money(row.nbv) : "";
  // วันนี้แบบ date-only ตามเวลาท้องถิ่น เทียบกับวันสิ้นอายุที่คิดบนสตริงวันที่
  const today = useMemo(() => isoToDateInput(new Date().toISOString()), []);
  // ป้าย Expired เฉพาะใบที่ลงบัญชีแล้ว (ใบร่าง/void ยังไม่มีชิ้นให้หมดอายุ)
  const expired = (row: AssetRegisterRow) =>
    row.doc_status === "posted" &&
    isAssetExpired(row.acquire_date, row.useful_life_years, today);
  const columns = useMemo<ColumnDef<AssetRegisterRow>[]>(() => {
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
    const text = (
      id: string,
      label: string,
      value: (row: AssetRegisterRow) => string,
    ): ColumnDef<AssetRegisterRow> => ({
      id,
      header: label,
      meta: { headerTitle: label },
      cell: ({ row }) => (
        <span className="block max-w-48 truncate" title={value(row.original)}>
          {value(row.original) || "—"}
        </span>
      ),
    });
    return [
      {
        id: "photo",
        header: () => <span className="sr-only">{t("photoColumn")}</span>,
        meta: { headerTitle: t("photoColumn") },
        size: 48,
        enableSorting: false,
        cell: ({ row }) => {
          const url = row.original.primary_photo?.url;
          return (
            <span className="bg-muted flex size-8 items-center justify-center overflow-hidden rounded border">
              {url ? (
                <img
                  src={url}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover"
                />
              ) : (
                <ImageIcon
                  className="text-muted-foreground size-4"
                  aria-hidden="true"
                />
              )}
            </span>
          );
        },
      },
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
          <span className="flex items-center gap-2">
            <span
              className="block max-w-64 min-w-40 truncate"
              title={row.original.name}
            >
              {row.original.name}
            </span>
            {expired(row.original) && (
              <Badge data-standard-chip="" variant="warning-light" size="sm">
                {t("expired")}
              </Badge>
            )}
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
        id: "location_department",
        header: t("locationDepartment"),
        meta: { headerTitle: t("locationDepartment") },
        cell: ({ row }) => {
          const loc = place(
            row.original.location_code,
            row.original.location_name,
          );
          const dep = place(
            row.original.department_code,
            row.original.department_name,
          );
          return (
            <span
              className="block max-w-64 min-w-40"
              title={locationDepartment(row.original)}
            >
              <span className="block truncate">{loc || "—"}</span>
              {dep && (
                <span className="text-muted-foreground block truncate text-xs">
                  {dep}
                </span>
              )}
            </span>
          );
        },
      },
      text("group", t("group.group"), groupText),
      text("holder", t("holder"), (row) => row.holder_name ?? ""),
      {
        ...column("register_type", t("registerType")),
        cell: ({ row }) => t(`types.${row.original.register_type}`),
      },
      {
        id: "calc_depre",
        header: t("depre"),
        meta: { headerTitle: t("depre") },
        cell: ({ row }) => depreText(row.original) || "—",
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
        id: "nbv",
        header: t("nbv"),
        meta: {
          headerTitle: t("nbv"),
          headerClassName: "text-right",
          cellClassName: "text-right tabular-nums",
        },
        cell: ({ row }) => nbvText(row.original) || "—",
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- helpers ด้านบนเปลี่ยนตาม t/money/today เท่านั้น
  }, [t, tc, open, dateFormat, money, today]);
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
            header: t("assetLocation"),
            value: (row) => place(row.location_code, row.location_name),
          },
          {
            header: t("assetDepartment"),
            value: (row) => place(row.department_code, row.department_name),
          },
          {
            header: t("group.group"),
            value: (row) => (row.groups ?? []).map((g) => g.code).join(", "),
          },
          { header: t("depre"), value: (row) => depreText(row) },
          { header: t("holder"), value: (row) => row.holder_name ?? "" },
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
            header: t("nbv"),
            value: (row) => (posted(row) && row.nbv != null ? row.nbv : ""),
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
            if (canCreate)
              navigate(`${ASSET_REGISTER_PATH}/new`, listReturnState());
          }}
          extraActions={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate(ASSET_PRE_REGISTER_PATH)}
            >
              <ClipboardList />
              {t("preAsset")}
            </Button>
          }
          addLabel={t("newRegister")}
          addDisabled={!canCreate}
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
      {kpi && (
        <div
          role="group"
          className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
          aria-label={t("kpiLabel")}
        >
          <Kpi
            label={t("kpi.active")}
            value={String(kpi.active_units)}
            hint={
              kpi.fully_depreciated_units > 0
                ? t("kpi.expired", { count: kpi.fully_depreciated_units })
                : undefined
            }
          />
          <Kpi
            label={t("kpi.cost", { currency })}
            value={money(kpi.total_cost)}
          />
          <Kpi
            label={t("kpi.accumDep", { currency })}
            value={money(kpi.total_accum_dep)}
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
                      <ListCardRow label={t("locationDepartment")}>
                        {locationDepartment(row) || "—"}
                      </ListCardRow>
                      <ListCardRow label={t("group.group")}>
                        {groupText(row) || "—"}
                      </ListCardRow>
                      <ListCardRow label={t("depre")}>
                        {depreText(row) || "—"}
                      </ListCardRow>
                      <ListCardRow label={t("holder")}>
                        {row.holder_name || "—"}
                      </ListCardRow>
                      {expired(row) && (
                        <ListCardRow label={t("expired")}>
                          <span className="text-warning-ink">
                            {t("expired")}
                          </span>
                        </ListCardRow>
                      )}
                      <ListCardRow label={t("docDate")}>
                        {formatDate(row.doc_date, dateFormat)}
                      </ListCardRow>
                      <ListCardRow label={t("quantity")}>
                        {row.quantity}
                      </ListCardRow>
                      <ListCardRow label={t("acquisitionCost")}>
                        {baseTotal(row)}
                      </ListCardRow>
                      <ListCardRow label={t("nbv")}>
                        {nbvText(row) || "—"}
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
